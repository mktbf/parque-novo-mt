/* Menu suspenso de "Conheça os Espaços": lista cada espaço por grupo, com link direto. So no computador. */
(function () {
  var GRUPOS = [['esporte', 'Esporte', '#3E9E36'], ['lazer', 'Lazer', '#1E86D0'], ['cultura', 'Cultura e Eventos', '#D9822B']];
  var SLUG = {autodromo:'autodromo',motocross:'motocross',kartodromo:'kartodromo',bmx:'bmx',skate:'skate-park',wake:'wake-park',familia:'parque-da-familia',vila:'vila-das-nacoes',roda:'roda-gigante',arvore:'arvore-da-vida',splash:'splash-parque',praca:'praca-de-alimentacao',arena:'arena-show',eventos:'centro-de-eventos',casa:'casa-cuiabana',agroplace:'agroplace',museus:'museus',circo:'circo-do-futuro',quadras:'arenas-beach'};
  var CURTO = {autodromo: 'Autódromo Internacional'};
  // A pagina Conheca os Espacos usa a mesma lista no fim da pagina (espacos/espacos.js).
  window.PNMT_MENU_ESPACOS = {grupos: GRUPOS, slug: SLUG, curto: CURTO};
  function montar() {
    var header = document.querySelector('.site-header');
    var link = document.querySelector('#primary-nav > a[href="#espacos"]');
    var base = window.PNMT_ESPACOS_BASE || [];
    if (!header || !link || !base.length || document.querySelector('.mega-esp')) return;
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
    var cols = GRUPOS.map(function (g) {
      var itens = base.filter(function (s) { return s.g === g[0] && SLUG[s.id]; });
      return '<div class="mega-col" style="--c:' + g[2] + '"><p class="mega-g"><i></i>' + g[1] + '</p><ul>' +
        itens.map(function (s) { return '<li><a href="#espaco/' + SLUG[s.id] + '">' + esc(CURTO[s.id] || s.nome) + '</a></li>'; }).join('') + '</ul></div>';
    }).join('');
    var painel = document.createElement('div');
    painel.className = 'mega-esp';
    painel.setAttribute('aria-label', 'Espaços do parque');
    painel.innerHTML = '<div class="mega-in"><div class="mega-intro"><p class="mega-t">Conheça os espaços</p><p>Esporte, lazer, cultura e grandes eventos num só lugar.</p><a class="mega-all" href="#espacos">Ver o mapa do parque &rarr;</a></div>' + cols + '</div>';
    header.appendChild(painel);
    var t;
    var desktop = function () { return window.matchMedia('(min-width: 901px)').matches; };
    var abrir = function () { if (!desktop()) return; clearTimeout(t); header.classList.add('mega-on'); };
    var fechar = function (j) { clearTimeout(t); t = setTimeout(function () { header.classList.remove('mega-on'); }, j ? 0 : 160); };
    link.addEventListener('mouseenter', abrir);
    link.addEventListener('mouseleave', function () { fechar(); });
    painel.addEventListener('mouseenter', abrir);
    painel.addEventListener('mouseleave', function () { fechar(); });
    link.addEventListener('focus', abrir);
    painel.addEventListener('focusout', function (e) { if (!painel.contains(e.relatedTarget) && e.relatedTarget !== link) fechar(true); });
    painel.addEventListener('click', function (e) { if (e.target.closest('a')) fechar(true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(true); });
    window.addEventListener('hashchange', function () { fechar(true); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
