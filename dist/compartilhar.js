/* Botão "Compartilhar" nas páginas de notícia.
   Usa o endereço de compartilhamento (parquenovomt.com/noticias/<id>), que mostra o título e a foto da notícia no WhatsApp. */
(function () {
  var SITE = 'https://www.parquenovomt.com';
  function alvo() { var m = /^#noticia\/([a-z0-9-]+)/.exec(location.hash); return m ? m[1] : null; }
  function montar() {
    var id = alvo(), velho = document.getElementById('pnmt-compartilhar');
    if (!id) { if (velho) velho.remove(); return; }
    var main = document.getElementById('main'), h1 = main && main.querySelector('h1');
    if (!h1) return;
    if (velho && velho.isConnected && velho.dataset.id === id) return;
    if (velho) velho.remove();
    var b = document.createElement('button');
    b.id = 'pnmt-compartilhar'; b.type = 'button'; b.dataset.id = id; b.textContent = 'Compartilhar';
    b.style.cssText = 'display:inline-flex;align-items:center;margin-top:16px;padding:10px 18px;border-radius:999px;border:1px solid #0D2B4D;background:#fff;color:#0D2B4D;font:600 14px/1 inherit;cursor:pointer';
    b.addEventListener('click', function () {
      var url = SITE + '/noticias/' + id, titulo = document.title.split('|')[0].trim();
      if (navigator.share) { navigator.share({ title: titulo, url: url }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { b.textContent = 'Link copiado'; setTimeout(function () { b.textContent = 'Compartilhar'; }, 2200); }).catch(function () {});
    });
    h1.insertAdjacentElement('afterend', b);
  }
  function iniciar() {
    var main = document.getElementById('main'); if (!main) return;
    montar();
    new MutationObserver(montar).observe(main, { childList: true });
    window.addEventListener('hashchange', function () { setTimeout(montar, 0); setTimeout(montar, 600); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
