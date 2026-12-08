// Domínio oficial (parquenovomt.com): só o hotsite do Natal fica no ar, em /natal2026.
// Todo o resto do domínio oficial continua mostrando a página "Nosso novo site vem aí",
// que fica no projeto parque-novo-mt-em-construcao da Vercel.
// Nos endereços .vercel.app o site segue igual (este arquivo não mexe neles).

export const config = { matcher: '/:path*' };

const HOSTS_OFICIAIS = new Set([
  'parquenovomt.com',
  'www.parquenovomt.com',
  'pnmt-natal-teste.vercel.app', // endereço de teste antes de trocar o domínio
]);
const EM_CONSTRUCAO = 'https://parque-novo-mt-em-construcao.vercel.app';

const segue = () => new Response(null, { headers: { 'x-middleware-next': '1' } });
const reescreve = (destino) => new Response(null, { headers: { 'x-middleware-rewrite': destino.toString() } });

// Arquivos que o hotsite do Natal usa e que precisam vir deste projeto.
const ARQUIVOS_DO_NATAL = ['/natalnoparque/', '/assets/natal/', '/assets/barlow-reference-'];


// Arquivos para buscadores (Google, Bing/ChatGPT) e assistentes de IA no domínio oficial.
const INDEXNOW_KEY = 'b486805429093d48f4db3d2ed528cf4c';
const ARQUIVOS_TEXTO = {
  '/robots.txt': ['text/plain', `User-agent: *
Allow: /natal2026
Disallow: /admin
Disallow: /admin.html

Sitemap: https://www.parquenovomt.com/sitemap.xml
`],
  '/sitemap.xml': ['application/xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://www.parquenovomt.com/natal2026</loc><lastmod>2026-12-08</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>
</urlset>
`],
  '/llms.txt': ['text/plain', `# Parque Novo Mato Grosso

> Site oficial do Parque Novo Mato Grosso, em Cuiabá (MT): https://www.parquenovomt.com

## 1º Natal no Parque Novo Mato Grosso (2026)
Página oficial: https://www.parquenovomt.com/natal2026
- Período: até 30 de dezembro de 2026, de quarta-feira a domingo, das 18h às 22h.
- Entrada, estacionamento e atrações gratuitos.
- Queima de fogos todas as noites às 20h30, em frente ao lago da Casa Cuiabana.
- Papai Noel na Casa Cuiabana todas as noites, das 18h às 22h, recebendo as famílias para fotos.
- Atrações: passeio de trenzinho pelo Parque, Vila das Nações iluminada, Casa Cuiabana, Parque da Família, apresentações culturais e praça de alimentação.
- Não é permitido entrar com comida e bebida.
- Local: Parque Novo Mato Grosso, Cuiabá, MT. Rota: https://www.google.com/maps/dir/?api=1&destination=-15.4578,-56.0767
- Realização: Governo de Mato Grosso (Secel), Parque Novo Mato Grosso e Assembleia Legislativa de Mato Grosso.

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
  if (!HOSTS_OFICIAIS.has(url.hostname)) return segue();

  const caminho = url.pathname;
  // Contador de acessos da Vercel (Web Analytics) e arquivos para buscadores/IAs.
  if (caminho.startsWith('/_vercel/')) return segue();
  if (ARQUIVOS_TEXTO[caminho]) {
    const [tipo, corpo] = ARQUIVOS_TEXTO[caminho];
    return new Response(corpo, { headers: { 'content-type': tipo + '; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  }
  // Enquanto o site completo não é lançado, quem entra em parquenovomt.com vai direto para o hotsite do Natal.
  // Redirecionamento temporário (302): quando o site completo for ao ar, é só apagar este bloco.
  if (caminho === '/' || caminho === '') {
    return Response.redirect(new URL('/natal2026' + url.search, url), 302);
  }
  if (caminho === '/natal2026' || caminho === '/natal2026/') {
    return reescreve(new URL('/natalnoparque/index.html', url));
  }
  if (caminho === '/natalnoparque' || caminho === '/natalnoparque/' || caminho === '/natalnoparque/index.html') {
    return Response.redirect(new URL('/natal2026', url), 308);
  }
  if (caminho === '/fonts.css' || ARQUIVOS_DO_NATAL.some((p) => caminho.startsWith(p))) {
    return segue();
  }
  return reescreve(new URL(caminho + url.search, EM_CONSTRUCAO));
}
