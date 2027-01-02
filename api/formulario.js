import nodemailer from 'nodemailer';
import { origemOk, dentroDoLimite, MUITOS } from './_guarda.js';
import { registrarMensagem } from './_mensagens.js';

// Recebe os formularios do site (contato, evento, visita, imprensa, newsletter)
// e envia cada um por e-mail para a caixa do parque, pela mesma conta Gmail usada no Trabalhe Conosco.
// Cada envio tambem fica guardado no banco, para aparecer na Central de Mensagens do painel.
const DESTINO = process.env.FORM_DESTINO || 'comunicacao@parquenovomt.com';
// Pedido de evento vai para a comunicacao e tambem para o comercial (31/12/2026).
const COMERCIAL = process.env.FORM_COMERCIAL || 'comercial@parquenovomt.com';
const destinoPara = (kind) => (kind === 'evento' ? [...new Set([DESTINO, COMERCIAL])].join(', ') : DESTINO);
const TITULOS = {
  contato: 'Contato pelo site',
  evento: 'Pedido de evento pelo site',
  visita: 'Pedido de visita pelo site',
  imprensa: 'Pedido da imprensa pelo site',
  newsletter: 'Novo cadastro para receber novidades',
};
const esc = (s) => String(s ?? '').slice(0, 4000).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Metodo nao permitido' });
  if (!origemOk(req)) return res.status(403).json({ ok: false, error: 'Origem nao permitida' });
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const kind = String(body.kind || 'contato').slice(0, 40);
    const fields = body.fields && typeof body.fields === 'object' ? body.fields : {};
    if (fields._gotcha_honey) return res.status(200).json({ ok: true });
    // A candidatura ja e enviada por /api/candidatura, com o curriculo anexo.
    if (kind === 'trabalhe-conosco') return res.status(200).json({ ok: true });
    const entries = Object.entries(fields).filter(([k, v]) => k !== '_gotcha_honey' && typeof v !== 'object').slice(0, 40);
    if (!entries.length) return res.status(400).json({ ok: false, error: 'Formulario vazio' });
    if (!dentroDoLimite(req)) return res.status(429).json(MUITOS);
    const nome = String(fields.nome || fields.name || 'Sem nome').slice(0, 120);
    const email = String(fields.email || '').trim();
    const rows = entries
      .map(([k, v]) => `<tr><td style="padding:6px 12px;background:#f1f5f9;font-weight:bold">${esc(k)}</td><td style="padding:6px 12px">${esc(v)}</td></tr>`)
      .join('');
    const titulo = TITULOS[kind] || 'Formulario do site';
    const html = `<h2 style="font-family:Arial;color:#0D2B4D">${esc(titulo)}</h2><table style="font-family:Arial;font-size:14px;border-collapse:collapse">${rows}</table><p style="font-family:Arial;font-size:12px;color:#64748b">Enviado pelo site parquenovomt.com em ${esc(new Date().toLocaleString('pt-BR', { timeZone: 'America/Cuiaba' }))}.</p>`;
    // O e-mail e o registro no painel sao independentes: se um falhar, o outro segura a mensagem.
    let enviado = false;
    if (user && pass) {
      try {
        const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
        await transporter.sendMail({
          from: `"Site Parque Novo MT" <${user}>`,
          to: destinoPara(kind),
          replyTo: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : undefined,
          subject: `${titulo}: ${nome}`,
          html,
        });
        enviado = true;
      } catch (err) {
        console.error('[formulario] e-mail', err && err.message);
      }
    }
    const guardado = await registrarMensagem(kind, fields, enviado);
    if (!enviado && !guardado) return res.status(500).json({ ok: false, error: 'Falha no envio' });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[formulario]', err && err.message);
    return res.status(500).json({ ok: false, error: 'Falha no envio' });
  }
}
