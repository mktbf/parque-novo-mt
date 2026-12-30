// Aviso de pagamento do Asaas (webhook). O Asaas chama este endereço quando uma cobrança é paga.
// Não confia no que chega: confere o token e busca a cobrança de novo no Asaas antes de confirmar a reserva.
import crypto from 'node:crypto';
import { asaas, confirmar, tokenWebhook, PAGO } from './wake-pagar.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  if (!process.env.ASAAS_API_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(503).json({ ok: false });
  const veio = Buffer.from(String(req.headers['asaas-access-token'] || '')), certo = Buffer.from(tokenWebhook());
  if (veio.length !== certo.length || !crypto.timingSafeEqual(veio, certo)) return res.status(401).json({ ok: false });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const id = b.payment && b.payment.id;
    if (!id || !['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'].includes(b.event)) return res.status(200).json({ ok: true, ignorado: true });
    const pg = await asaas('GET', `/payments/${encodeURIComponent(id)}`);
    // Cobrança que não é do Wake Park (sem referência de pedido) ou ainda não paga: nada a fazer
    if (!PAGO.includes(pg.status) || !/^[0-9a-f-]{36}$/.test(String(pg.externalReference || ''))) return res.status(200).json({ ok: true, ignorado: true });
    const c = await confirmar(pg);
    return res.status(200).json({ ok: true, confirmado: !!(c && c.ok && !c.sem_vaga) });
  } catch (e) {
    console.error('[wake-asaas]', e.message, e.detalhe || e.corpo || '');
    return res.status(500).json({ ok: false }); // o Asaas tenta de novo
  }
}
