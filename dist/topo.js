(() => {
  'use strict';
  // Topo sempre azul, desde a abertura e em todas as paginas (sem transicao do branco para o azul).
  const header = document.querySelector('.site-header.reference-header');
  if (header) header.classList.add('is-scrolled');
})();
