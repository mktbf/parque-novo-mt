// Proteções simples dos formulários do site.
// 1) Só aceita envio que vem do próprio site (bloqueia formulário falso hospedado em outro endereço).
// 2) Limita a quantidade de envios por pessoa e no total, para um robô não lotar a caixa do parque.
// O limite fica na memória do servidor: segura rajadas, mas não substitui um "não sou robô".
const JANELA_MS = 10 * 60 * 1000;
const MAX_POR_IP = 5; // envios por pessoa a cada 10 minutos
const MAX_GERAL = 60; // envios no total por hora
const SITES = /^(www\.)?parquenovomt\.com$|^(parque-novo-mt|pnmt-)[a-z0-9-]*\.vercel\.app$/;
const porIp = new Map();
let geral = [];

export function origemOk(req) {
  const origem = String(req.headers.origin || req.headers.referer || '');
  if (!origem) return true; // alguns navegadores não informam; o limite de envios continua valendo
  try {
    const h = new URL(origem).host.toLowerCase();
    const proprio = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
    return SITES.test(h) || (!!proprio && h === proprio);
  } catch (e) {
    return false;
  }
}

export function dentroDoLimite(req) {
  const agora = Date.now();
  const ip = String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'sem-ip').trim();
  const meus = (porIp.get(ip) || []).filter((t) => agora - t < JANELA_MS);
  geral = geral.filter((t) => agora - t < 60 * 60 * 1000);
  if (meus.length >= MAX_POR_IP || geral.length >= MAX_GERAL) { porIp.set(ip, meus); return false; }
  meus.push(agora); porIp.set(ip, meus); geral.push(agora);
  if (porIp.size > 5000) porIp.clear();
  return true;
}

export const MUITOS = { ok: false, error: 'Muitos envios em pouco tempo. Tente de novo em alguns minutos.' };
