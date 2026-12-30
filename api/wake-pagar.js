// Pagamento do Wake Park pelo Asaas. O cliente paga na página do Asaas (Pix ou cartão);
// nenhum dado de cartão passa por este site.
//
// Chaves, só nas variáveis de ambiente da Vercel (nunca no código nem no navegador):
//   ASAAS_API_KEY              chave de API da conta Asaas do parque
//   SUPABASE_SERVICE_ROLE_KEY  chave de serviço do banco (Supabase > Settings > API)
// Opcionais:
//   ASAAS_AMBIENTE  'sandbox' ou 'producao'. Sem isso, chave com "hmlg" no nome usa o sandbox.
//   SUPABASE_URL    endereço do banco, se mudar
//   WAKE_EMAIL      e-mail que o Asaas avisa se o aviso de pagamento falhar
// Sem as duas chaves, responde PAGAMENTO_NAO_CONFIGURADO e o site segue sem cobrar.
import crypto from 'node:crypto';

const SUPA = () => (process.env.SUPABASE_URL || 'https://ogsgkwskdrunpnjzcsqz.supabase.co').replace(/\/+$/, '');
const sandbox = () => (process.env.ASAAS_AMBIENTE ? process.env.ASAAS_AMBIENTE === 'sandbox' : /hmlg|sandbox/i.test(process.env.ASAAS_API_KEY || ''));
const ASAAS = () => (process.env.ASAAS_URL || (sandbox() ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3')).replace(/\/+$/, '');
export const PAGO = ['CONFIRMED', 'RECEIVED', 'RECEIVED_IN_CASH'];
export const tokenWebhook = () => crypto.createHash('sha256').update(`${process.env.ASAAS_API_KEY}|${process.env.SUPABASE_SERVICE_ROLE_KEY}|wake-park`).digest('hex');

export async function banco(fn, args) {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await fetch(`${SUPA()}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: k, Authorization: `Bearer ${k}` }, body: JSON.stringify(args) });
  const t = await r.text();
  if (!r.ok) { const e = new Error(`banco ${fn} ${r.status}`); e.corpo = t.slice(0, 300); e.sessao = /WAKE_SESSAO/.test(t); throw e; }
  return t ? JSON.parse(t) : null;
}
export async function asaas(metodo, caminho, corpo) {
  const r = await fetch(`${ASAAS()}${caminho}`, { method: metodo, headers: { 'Content-Type': 'application/json', accept: 'application/json', access_token: process.env.ASAAS_API_KEY, 'User-Agent': 'parque-novo-mt-wake' }, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text();
  let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* resposta que não é JSON */ }
  if (!r.ok) { const e = new Error(`asaas ${metodo} ${caminho.split('?')[0]} ${r.status}`); e.detalhe = (j && j.errors && j.errors.map((x) => x.description).join(' ')) || ''; throw e; }
  return j;
}
export const formaDe = (pg) => (pg.billingType === 'PIX' ? 'pix' : /CARD/.test(pg.billingType || '') ? 'cartao' : 'manual');
export async function confirmar(pg) {
  return banco('wake_pg_confirmar', { p_id: pg.externalReference, p_asaas_id: pg.id, p_centavos: Math.round(Number(pg.value) * 100), p_forma: formaDe(pg) });
}

// Cadastra no Asaas, uma vez, o endereço que recebe o aviso de pagamento. Se falhar, o pagamento ainda
// é conferido quando o cliente volta para o site.
async function garantirWebhook(origem) {
  const url = `${origem}/api/wake-asaas`;
  const l = await asaas('GET', '/webhooks?limit=100');
  if (((l && l.data) || []).some((w) => w.url === url)) return;
  await asaas('POST', '/webhooks', { name: 'Wake Park - Parque Novo MT', url, email: process.env.WAKE_EMAIL || 'comunicacao@parquenovomt.com', enabled: true, interrupted: false, apiVersion: 3,
    authToken: tokenWebhook(), sendType: 'SEQUENTIALLY', events: ['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'] });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, erro: 'METODO' });
  if (!process.env.ASAAS_API_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(200).json({ ok: false, erro: 'PAGAMENTO_NAO_CONFIGURADO' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const token = String(b.token || ''), codigo = String(b.codigo || '').toUpperCase(), forma = b.forma === 'cartao' ? 'cartao' : 'pix';
    if (!/^[0-9a-f]{64}$/.test(token) || !/^WK[A-Z0-9]{4}$/.test(codigo)) return res.status(400).json({ ok: false, erro: 'DADOS' });
    let d;
    try { d = await banco('wake_pg_dados', { p_token: token, p_codigo: codigo }); } catch (e) { if (e.sessao) return res.status(200).json({ ok: false, erro: 'WAKE_SESSAO' }); throw e; }
    if (!d.ok) return res.status(200).json({ ok: false, erro: d.erro });
    if (d.status === 'pago') return res.status(200).json({ ok: true, pago: true });

    // Cliente voltou do Asaas: confere direto lá se já pagou
    if (b.conferir) {
      if (d.asaas_situacao === 'paga_sem_vaga') return res.status(200).json({ ok: true, pago: false, sem_vaga: true });
      if (!d.asaas_id) return res.status(200).json({ ok: true, pago: false });
      const pg = await asaas('GET', `/payments/${encodeURIComponent(d.asaas_id)}`);
      if (!PAGO.includes(pg.status)) return res.status(200).json({ ok: true, pago: false });
      const c = await confirmar(pg);
      return res.status(200).json({ ok: true, pago: !!(c.ok && !c.sem_vaga), sem_vaga: !!c.sem_vaga });
    }

    if (d.status !== 'aguardando' || d.expirado) return res.status(200).json({ ok: false, erro: 'WAKE_EXPIRADO' });
    if (d.asaas_url) return res.status(200).json({ ok: true, url: d.asaas_url });
    if (d.total_centavos < 500) return res.status(200).json({ ok: false, erro: 'PAGAMENTO_VALOR' });

    const origem = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
    const achados = await asaas('GET', `/customers?cpfCnpj=${encodeURIComponent(d.cpf)}&limit=1`);
    let cliente = achados && achados.data && achados.data[0] && achados.data[0].id;
    if (!cliente) cliente = (await asaas('POST', '/customers', { name: d.nome, cpfCnpj: d.cpf, email: d.email, mobilePhone: d.whatsapp, notificationDisabled: true })).id;
    const hoje = new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10); // dia em Cuiabá
    const pg = await asaas('POST', '/payments', { customer: cliente, billingType: forma === 'pix' ? 'PIX' : 'CREDIT_CARD', value: d.total_centavos / 100, dueDate: hoje,
      description: `Wake Park - reserva ${d.codigo}`, externalReference: d.id, callback: { successUrl: `${origem}/reservawake#pago=${d.codigo}`, autoRedirect: true } });
    if (!pg || !pg.id || !pg.invoiceUrl) throw new Error('asaas sem invoiceUrl');
    const g = await banco('wake_pg_registrar', { p_id: d.id, p_asaas_id: pg.id, p_url: pg.invoiceUrl });
    if (!g.ok) return res.status(200).json({ ok: false, erro: g.erro });
    try { await garantirWebhook(origem); } catch (e) { console.warn('[wake] aviso de pagamento não cadastrado no Asaas:', e.message); }
    return res.status(200).json({ ok: true, url: pg.invoiceUrl });
  } catch (e) {
    console.error('[wake-pagar]', e.message, e.detalhe || e.corpo || '');
    return res.status(502).json({ ok: false, erro: 'PAGAMENTO_FALHOU' });
  }
}
