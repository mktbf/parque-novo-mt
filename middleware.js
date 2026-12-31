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

export default function middleware(request) {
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
  if (SO_TESTE(caminho)) return new Response('Pagina nao encontrada', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  // O Natal no Parque terminou: os endereços antigos do hotsite levam para a página inicial.
  if (PAGINAS_DO_NATAL.has(caminho)) return Response.redirect(new URL('/', url), 302);
  // Reserva do Wake Park ainda fechada ao público no domínio oficial.
  if (PAGINAS_DA_RESERVA.has(caminho)) return Response.redirect(new URL('/#espaco/wake-park', url), 302);
  // Todo o resto: o site institucional.
  return segue();
}
