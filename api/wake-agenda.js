import crypto from 'node:crypto';

// Integração com Google Agenda exclusiva da operação do Wake Park 2D.
// PRIVACIDADE: sincroniza APENAS horário e código da reserva.
// NUNCA envia nome, CPF, data de nascimento, WhatsApp ou e-mail.
//
// Variáveis de ambiente necessárias na Vercel (apenas quando for ativar):
//   WAKE_GCAL_ENABLED  -> 'true' para ativar (qualquer outro valor mantém desligado)
//   WAKE_GCAL_ID       -> ID do calendário exclusivo da operação no Google Agenda
//   GOOGLE_SA_EMAIL    -> e-mail da service account com permissão de editor no calendário
//   GOOGLE_SA_KEY      -> chave privada PEM da service account (com \n escapado)
//   SUPABASE_URL       -> ex.: https://ogsgkwskdrunpnjzcsqz.supabase.co
//   SUPABASE_ANON_KEY  -> chave publishable do Supabase

function addMinutesToTime(dataISO, horaHHMM, duracaoMin) {
  const [y, m, d] = String(dataISO).split('-').map(Number);
  const [hh, mm] = String(horaHHMM).slice(0, 5).split(':').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm + Number(duracaoMin || 20), 0));
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}:00`;
}

export function montarEvento({ codigo, data, hora, duracaoMin = 20 }) {
  const cod = String(codigo || '').trim();
  const h = String(hora || '').slice(0, 5);
  const startDt = `${data}T${h}:00`;
  const endDt = addMinutesToTime(data, h, duracaoMin);
  return {
    summary: `Wake 2D · ${cod}`,
    description: `Reserva ${cod}`,
    start: { dateTime: startDt, timeZone: 'America/Cuiaba' },
    end: { dateTime: endDt, timeZone: 'America/Cuiaba' },
  };
}

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

async function getGoogleAccessToken() {
  const email = process.env.GOOGLE_SA_EMAIL;
  const key = (process.env.GOOGLE_SA_KEY || '').replace(/\\n/g, '\n');
  if (!email || !key) throw new Error('GOOGLE_SA_EMAIL ou GOOGLE_SA_KEY ausentes');

  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64url(JSON.stringify({
    iss: email,
    scope: 'https://www.googleapis.com/auth/calendar.events',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  const signature = signer.sign(key).toString('base64url');
  const jwt = `${header}.${payload}.${signature}`;

  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!r.ok) throw new Error(`OAuth Google falhou (${r.status})`);
  const data = await r.json();
  return data.access_token;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Metodo nao permitido' });
  }
  if (process.env.WAKE_GCAL_ENABLED !== 'true') {
    return res.status(200).json({ ok: true, skipped: true });
  }

  try {
    const auth = String(req.headers?.authorization || '');
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (!token) return res.status(401).json({ ok: false, error: 'Nao autenticado' });

    const supaUrl = process.env.SUPABASE_URL;
    const supaKey = process.env.SUPABASE_ANON_KEY;
    const calId = process.env.WAKE_GCAL_ID;
    if (!supaUrl || !supaKey || !calId) {
      return res.status(500).json({ ok: false, error: 'Variaveis de ambiente incompletas' });
    }

    const supaHeaders = {
      apikey: supaKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    // Verifica se o usuário logado é administrador do site
    const admRes = await fetch(`${supaUrl}/rest/v1/rpc/is_site_admin`, {
      method: 'POST',
      headers: supaHeaders,
      body: '{}',
    });
    const isAdmin = admRes.ok ? await admRes.json() : false;
    if (isAdmin !== true) {
      return res.status(403).json({ ok: false, error: 'Sem permissao' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const acao = String(body.acao || '');
    const id = String(body.id || '').trim();
    if (!id || !['criar', 'remover'].includes(acao)) {
      return res.status(400).json({ ok: false, error: 'Parametros invalidos' });
    }

    // Lê somente campos estritamente necessários (sem PII)
    const qRes = await fetch(
      `${supaUrl}/rest/v1/wake_reservas?id=eq.${encodeURIComponent(id)}&select=codigo,data,hora,gcal_event_id`,
      { headers: supaHeaders }
    );
    if (!qRes.ok) return res.status(502).json({ ok: false, error: 'Falha ao consultar reserva' });
    const rows = await qRes.json();
    const reserva = rows && rows[0];
    if (!reserva) return res.status(404).json({ ok: false, error: 'Reserva nao encontrada' });

    const cfgRes = await fetch(`${supaUrl}/rest/v1/wake_config?id=eq.1&select=dados`, { headers: supaHeaders });
    const cfgRows = cfgRes.ok ? await cfgRes.json() : [];
    const duracaoMin = cfgRows?.[0]?.dados?.duracaoMin || 20;

    const gToken = await getGoogleAccessToken();
    const calBase = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`;

    if (acao === 'criar') {
      if (reserva.gcal_event_id) {
        return res.status(200).json({ ok: true, eventId: reserva.gcal_event_id, existed: true });
      }
      const evento = montarEvento({
        codigo: reserva.codigo,
        data: reserva.data,
        hora: reserva.hora,
        duracaoMin,
      });
      const evRes = await fetch(calBase, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(evento),
      });
      if (!evRes.ok) return res.status(502).json({ ok: false, error: `Google Agenda falhou (${evRes.status})` });
      const created = await evRes.json();

      await fetch(`${supaUrl}/rest/v1/rpc/wake_admin_evento`, {
        method: 'POST',
        headers: supaHeaders,
        body: JSON.stringify({ p_id: id, p_event_id: created.id }),
      });
      return res.status(200).json({ ok: true, eventId: created.id });
    }

    // acao === 'remover'
    if (reserva.gcal_event_id) {
      await fetch(`${calBase}/${encodeURIComponent(reserva.gcal_event_id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${gToken}` },
      });
      await fetch(`${supaUrl}/rest/v1/rpc/wake_admin_evento`, {
        method: 'POST',
        headers: supaHeaders,
        body: JSON.stringify({ p_id: id, p_event_id: null }),
      });
    }
    return res.status(200).json({ ok: true, removed: Boolean(reserva.gcal_event_id) });
  } catch (err) {
    console.error('[wake-agenda]', err?.message || err);
    return res.status(500).json({ ok: false, error: 'Erro interno na sincronizacao' });
  }
}
