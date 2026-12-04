/* Entrada da logo: simples. A logo fixa do topo aparece com um fade curto.
   (A vinheta em vídeo antiga foi retirada; backup em .pnmt-interno/vinheta-video-backup.js) */
(function () {
  function inicia() {
    try {
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    } catch (e) { return; }
    var logo = document.querySelector('.site-header .brand .logo-claro');
    if (!logo) return;
    logo.style.setProperty('opacity', '0', 'important');
    logo.style.transition = 'opacity .5s ease';
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        logo.style.removeProperty('opacity');
        setTimeout(function () { logo.style.removeProperty('transition'); }, 600);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicia);
  else inicia();
})();
