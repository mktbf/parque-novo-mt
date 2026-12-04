/* Lista de espacos por grupo, usada no fim da pagina Conheca os Espacos (espacos/espacos.js). O menu suspenso ao passar o mouse foi retirado. */
(function () {
  var GRUPOS = [['esporte', 'Esporte', '#3E9E36'], ['lazer', 'Lazer', '#1E86D0'], ['cultura', 'Cultura e Eventos', '#D9822B']];
  var SLUG = {autodromo:'autodromo',motocross:'motocross',kartodromo:'kartodromo',bmx:'bmx',skate:'skate-park',wake:'wake-park',familia:'parque-da-familia',vila:'vila-das-nacoes',roda:'roda-gigante',arvore:'arvore-da-vida',splash:'splash-parque',praca:'praca-de-alimentacao',arena:'arena-show',eventos:'centro-de-eventos',casa:'casa-cuiabana',agroplace:'agroplace',museus:'museus',circo:'circo-do-futuro',quadras:'arenas-beach'};
  var CURTO = {autodromo: 'Autódromo Internacional'};
  // A pagina Conheca os Espacos usa a mesma lista no fim da pagina (espacos/espacos.js).
  window.PNMT_MENU_ESPACOS = {grupos: GRUPOS, slug: SLUG, curto: CURTO};
})();
