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

export default function middleware(request) {
  const url = new URL(request.url);
  if (!HOSTS_OFICIAIS.has(url.hostname)) return segue();

  const caminho = url.pathname;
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
