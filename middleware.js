// Domínio oficial (parquenovomt.com): o site institucional completo está no ar desde 31/12/2026.
// O hotsite do 1º Natal no Parque (/natal2026) terminou em 30/12/2026 e agora leva para a página inicial.
// A reserva do Wake Park ainda não está aberta ao público: no domínio oficial, /reservawake leva para a página do Wake Park.
// Nos endereços .vercel.app o site segue igual (este arquivo não mexe neles).

export const config = { matcher: '/:path*' };

const HOSTS_OFICIAIS = new Set([
  'parquenovomt.com',
  'www.parquenovomt.com',
  'pnmt-natal-teste.vercel.app', // endereço de teste do comportamento do domínio oficial
]);

const segue = () => new Response(null, { headers: { 'x-middleware-next': '1' } });
// Endereços de teste (.vercel.app): seguem funcionando, mas pedem aos buscadores para não aparecerem no Google.
const segueSemBusca = () => new Response(null, { headers: { 'x-middleware-next': '1', 'x-robots-tag': 'noindex, nofollow' } });
// Arquivos de teste e cópias antigas que não devem abrir no domínio oficial.
const SO_TESTE = (c) => c === '/abertura-teste.html' || c.startsWith('/pnmt-mapa-backup-');

const PAGINAS_DO_NATAL = new Set(['/natal2026', '/natal2026/', '/natalnoparque', '/natalnoparque/', '/natalnoparque/index.html']);
const PAGINAS_DA_RESERVA = new Set(['/reservawake', '/reservawake/', '/wake-teste', '/wake/teste.html']);

// Arquivos para buscadores (Google, Bing/ChatGPT) e assistentes de IA no domínio oficial.
const INDEXNOW_KEY = 'b486805429093d48f4db3d2ed528cf4c';
const ARQUIVOS_TEXTO = {
  '/robots.txt': ['text/plain', `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin.html
Disallow: /reservawake
Disallow: /instrutor

Sitemap: https://www.parquenovomt.com/sitemap.xml
`],
  '/sitemap.xml': ['application/xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://www.parquenovomt.com/</loc><lastmod>2026-12-31</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>
</urlset>
`],
  '/llms.txt': ['text/plain', `# Parque Novo Mato Grosso

> Site oficial do Parque Novo Mato Grosso, em Cuiabá (MT): https://www.parquenovomt.com

## O parque
Parque em Cuiabá, Mato Grosso, com espaços de esporte, lazer e cultura.
- Conheça os espaços: https://www.parquenovomt.com/#espacos
- Agenda: https://www.parquenovomt.com/#agenda
- Imprensa: https://www.parquenovomt.com/#imprensa
- Contato: https://www.parquenovomt.com/#contato
- Rota: https://www.google.com/maps/dir/?api=1&destination=-15.4578,-56.0767

## 1º Natal no Parque Novo Mato Grosso (2026)
Evento encerrado em 30 de dezembro de 2026.

## Redes oficiais
- Instagram: https://www.instagram.com/parquenovomt/
- Facebook: https://www.facebook.com/profile.php?id=61591199398539
- YouTube: https://www.youtube.com/@ParqueNovoMatoGrosso
- TikTok: https://www.tiktok.com/@parquenovomatogrosso
- LinkedIn: https://www.linkedin.com/company/parque-novo-mato-grosso/
`],
  ['/' + INDEXNOW_KEY + '.txt']: ['text/plain', INDEXNOW_KEY],
};

// Endereços de compartilhamento: /noticias/<id> e /espacos/<id>.
// O WhatsApp, o Facebook e outros leitores de link não enxergam o que vem depois do # do endereço.
// Estes endereços entregam a eles o título, o resumo e a foto da notícia (ou do espaço) e levam o leitor para a página de sempre.
// A chave abaixo é a chave pública do site (a mesma de dist/supabase.js): só lê o conteúdo publicado.
const SITE = 'https://www.parquenovomt.com';
const BANCO = 'https://ogsgkwskdrunpnjzcsqz.supabase.co';
const CHAVE_PUBLICA = 'sb_publishable_pmpX2WdRzAVOIgVUnSZ7gA_dT1R1NRP';
const FOTO_PADRAO = SITE + '/assets/compartilhar-home.jpg';
const COMPARTILHAR = /^\/(noticias|espacos)\/([a-z0-9-]{1,80})\/?$/;
const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fotoAbs = (v) => {
  const s = String(v || '');
  if (/^https:\/\//.test(s)) return s;
  if (/^(assets|espacos)\//.test(s)) return SITE + '/' + s;
  return FOTO_PADRAO;
};

async function paginaDeCompartilhar(tipo, id, url) {
  const noticia = tipo === 'noticias';
  let item = null;
  try {
    const r = await fetch(`${BANCO}/rest/v1/site_content?id=eq.main&select=lista:content->${noticia ? 'news' : 'spaces'}`, { headers: { apikey: CHAVE_PUBLICA, Authorization: `Bearer ${CHAVE_PUBLICA}` } });
    if (r.ok) { const j = await r.json(); item = ((j[0] && j[0].lista) || []).find((x) => x && x.id === id) || null; }
  } catch (e) { /* sem conteúdo: cai no redirecionamento abaixo */ }
  if (!item) return Response.redirect(new URL(noticia ? '/#imprensa' : '/#espacos', url), 302);
  const destino = '/#' + (noticia ? 'noticia/' : 'espaco/') + id;
  const titulo = escH(noticia ? item.title : item.name);
  const resumo = escH(String((noticia ? item.description : item.tagline) || '').slice(0, 300));
  const foto = escH(fotoAbs(item.image));
  const aqui = `${SITE}/${tipo}/${id}`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} | Parque Novo Mato Grosso</title>
<meta name="description" content="${resumo}">
<link rel="canonical" href="${aqui}">
<meta property="og:type" content="${noticia ? 'article' : 'website'}">
<meta property="og:site_name" content="Parque Novo Mato Grosso">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${titulo}">
<meta property="og:description" content="${resumo}">
<meta property="og:url" content="${aqui}">
<meta property="og:image" content="${foto}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${titulo}">
<meta name="twitter:description" content="${resumo}">
<meta name="twitter:image" content="${foto}">
<script>location.replace(${JSON.stringify(destino)});</script>
</head><body style="font-family:Arial,sans-serif;margin:40px;color:#0D2B4D"><h1>${titulo}</h1><p>${resumo}</p><p><a href="${destino}">Abrir no site do Parque Novo Mato Grosso</a></p></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

export default async function middleware(request) {
  const url = new URL(request.url);
  if (!HOSTS_OFICIAIS.has(url.hostname)) {
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    return segueSemBusca();
  }

  const caminho = url.pathname;
  if (ARQUIVOS_TEXTO[caminho]) {
    const [tipo, corpo] = ARQUIVOS_TEXTO[caminho];
    return new Response(corpo, { headers: { 'content-type': tipo + '; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  }
  const comp = COMPARTILHAR.exec(caminho);
  if (comp) return paginaDeCompartilhar(comp[1], comp[2], url);
  if (SO_TESTE(caminho)) return new Response('Pagina nao encontrada', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  // O Natal no Parque terminou: os endereços antigos do hotsite levam para a página inicial.
  if (PAGINAS_DO_NATAL.has(caminho)) return Response.redirect(new URL('/', url), 302);
  // Reserva do Wake Park ainda fechada ao público no domínio oficial.
  if (PAGINAS_DA_RESERVA.has(caminho)) return Response.redirect(new URL('/#espaco/wake-park', url), 302);
  // Todo o resto: o site institucional.
  return segue();
}
