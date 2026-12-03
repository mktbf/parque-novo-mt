/* Evento em destaque do site.
   Quando "ativo" é true:
   - a home abre um popup do evento (uma vez por visita) e o card grande de "Próximos eventos" mostra o evento;
   - se "exclusivoAgenda" for true, a página #agenda vira a página do evento (a agenda normal fica guardada).
   Para o próximo evento, troque os dados abaixo. Para voltar ao normal, ponha ativo: false. */
(function () {
  var D = {
    ativo: true,
    exclusivoAgenda: true,
    id: 'natal-no-parque-2026',
    url: '/natalnoparque',
    dataInicio: '2026-12-05',
    dataFim: '2026-12-30',
    categoria: 'Natal',
    nome: '1º Natal no Parque Novo Mato Grosso',
    chamada: 'Vem viver essa magia',
    periodo: 'De 5 a 30 de dezembro',
    abertura: 'Abertura sábado, 5/12, às 18h',
    dias: 'Quarta a domingo, das 18h às 22h',
    gratuito: 'Entrada e estacionamento gratuitos',
    local: 'Parque Novo Mato Grosso – Cuiabá/MT',
    img: {
      popup: '/assets/natal/popup-natal.webp',
      banner: '/assets/natal/banner-natal.webp',
      cena: '/assets/natal/cena-natal.webp',
      vila: '/assets/natal/vila-natal.webp',
      testeira: '/assets/natal/testeira-natal.webp',
      apoios: '/assets/natal/logos-natal.webp',
    },
    // Vídeo vertical que aparece embaixo do título na página do evento. Para tirar, apague o bloco ou deixe src vazio.
    video: { src: '/assets/natal/chamada-natal.mp4', capa: '/assets/natal/chamada-natal.webp', titulo: 'Vídeo: chamada do 1º Natal no Parque' },
    altArte: '1º Natal no Parque Novo Mato Grosso: de 5 a 30 de dezembro, quarta a domingo, das 18h às 22h',
    texto: [
      'No próximo sábado, dia 5 de dezembro, a partir das 18h, o Governo do Estado dá início ao 1º Natal no Parque Novo Mato Grosso, em Cuiabá, com uma programação especial e a tão esperada chegada do Papai Noel.',
      'Com entrada e estacionamento gratuitos, o evento foi preparado para proporcionar momentos de lazer, diversão e encantamento para toda a família.',
      'O público poderá desfrutar de diversas atrações, experiências natalinas, decoração temática, Casa do Papai Noel, Parque da Família com diversas estações de brinquedos, Vila das Nações, praça de alimentação, transporte interno de trenzinho, além das aventuras dos personagens Agro e Vó Nena.',
      'A programação acontecerá de quarta-feira a domingo, das 18h às 22h, proporcionando ao público a oportunidade de conhecer e aproveitar os espaços do Parque Novo Mato Grosso em um ambiente especialmente preparado para celebrar o Natal.',
    ],
    atracoes: [
      ['Casa do Papai Noel', 'Experiências natalinas e decoração temática.'],
      ['Parque da Família', 'Diversas estações de brinquedos.'],
      ['Vila das Nações', 'Praça de alimentação para toda a família.'],
      ['Agro, Vó Nena e trenzinho', 'Aventuras dos personagens e transporte interno.'],
    ],
    servico: [
      ['Evento', '1º Natal no Parque Novo Mato Grosso'],
      ['Abertura e chegada do Papai Noel', 'Sábado, 5 de dezembro de 2026'],
      ['Horário de abertura', '18h'],
      ['Funcionamento', 'De quarta-feira a domingo, das 18h às 22h'],
      ['Período', 'De 5 a 30 de dezembro'],
      ['Local', 'Parque Novo Mato Grosso – Cuiabá/MT'],
      ['Entrada', 'Gratuita'],
      ['Estacionamento', 'Gratuito'],
    ],
    encerramento: 'Natal no Parque. <span>Vem viver essa magia!</span>',
  };

  var ICON = {
    cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    clock: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    ticket: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9V6h18v3a3 3 0 0 0 0 6v3H3v-3a3 3 0 0 0 0-6z"/></svg>',
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };

  // O popup abre sempre que a pessoa entra no site pela home (ou recarrega a página).
  // Navegando dentro do site e voltando para a home, não abre de novo.
  var popupJaAbriu = false;

  D.popupHTML = function () {
    return '<div class="ed-overlay" id="ed-popup" role="dialog" aria-modal="true" aria-labelledby="ed-popup-titulo">' +
      '<div class="ed-popup">' +
        '<button type="button" class="ed-fechar" data-ed-fechar aria-label="Fechar">' + ICON.x + '</button>' +
        '<a class="ed-popup-arte" href="' + D.url + '" data-ed-ir><img src="' + D.img.popup + '" alt="' + D.altArte + '"></a>' +
        '<div class="ed-popup-info">' +
          '<h2 id="ed-popup-titulo">' + D.nome + '</h2>' +
          '<p class="ed-chamada">' + D.chamada + '</p>' +
          '<ul class="ed-lista">' +
            '<li>' + ICON.cal + '<span><strong>' + D.abertura + '</strong>, com a chegada do Papai Noel</span></li>' +
            '<li>' + ICON.clock + '<span>' + D.periodo + ' · ' + D.dias.charAt(0).toLowerCase() + D.dias.slice(1) + '</span></li>' +
            '<li>' + ICON.ticket + '<span>' + D.gratuito + '</span></li>' +
          '</ul>' +
          '<a class="ed-botao" href="' + D.url + '" data-ed-ir>Ver programação →</a>' +
          '<button type="button" class="ed-agora-nao" data-ed-fechar>Agora não</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  };

  D.abrirPopup = function () {
    if (!D.ativo || document.getElementById('ed-popup')) return;
    if (popupJaAbriu) return;
    popupJaAbriu = true;
    var wrap = document.createElement('div');
    wrap.innerHTML = D.popupHTML();
    var el = wrap.firstChild;
    document.body.appendChild(el);
    document.body.classList.add('ed-travado');
    var anterior = document.activeElement;
    function fechar() {
      document.removeEventListener('keydown', tecla);
      document.body.classList.remove('ed-travado');
      if (el.parentNode) el.parentNode.removeChild(el);
      if (anterior && anterior.focus) { try { anterior.focus(); } catch (e) {} }
    }
    function tecla(ev) { if (ev.key === 'Escape') fechar(); }
    el.addEventListener('click', function (ev) {
      if (ev.target === el || ev.target.closest('[data-ed-fechar]') || ev.target.closest('[data-ed-ir]')) fechar();
    });
    document.addEventListener('keydown', tecla);
    requestAnimationFrame(function () { el.classList.add('is-aberto'); var b = el.querySelector('.ed-fechar'); if (b) b.focus(); });
  };

  // Evento no formato da agenda do site
  D.evento = function () {
    return { id: D.id, nome: D.nome, dataInicio: D.dataInicio, dataFim: D.dataFim, espaco: 'Parque Novo Mato Grosso', slugEspaco: '', categoria: D.categoria, status: 'confirmado', foto: D.img.cena, link: D.url };
  };

  // Agenda com o destaque: mantém o que já aconteceu e, nos próximos, deixa só o evento em destaque
  D.agenda = function (lista) {
    lista = lista || [];
    if (!D.ativo || !D.exclusivoAgenda) return lista;
    var hoje = new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 10);
    var passados = lista.filter(function (e) {
      return e && e.id !== D.id && (e.status === 'concluido' || String(e.dataFim || e.dataInicio || '') < hoje);
    });
    return passados.concat([D.evento()]);
  };

  D.cardHome = function () {
    return {
      nome: D.nome,
      foto: D.img.cena,
      dataLabel: D.periodo + ' · ' + D.abertura.replace('Abertura ', 'abertura '),
      local: 'Parque Novo Mato Grosso',
      link: D.url,
    };
  };

  D.paginaHTML = function (mapUrl) {
    var mapa = mapUrl || 'https://www.google.com/maps/dir/?api=1&destination=-15.4578,-56.0767';
    var p = D.texto.map(function (t) { return '<p>' + t + '</p>'; }).join('');
    var at = D.atracoes.map(function (a) { return '<div class="ed-atracao"><h3>' + a[0] + '</h3><p>' + a[1] + '</p></div>'; }).join('');
    var vid = (D.video && D.video.src) ? '<video class="ed-video" src="' + D.video.src + '"' + (D.video.capa ? ' poster="' + D.video.capa + '"' : '') + ' controls playsinline preload="none" aria-label="' + (D.video.titulo || D.nome) + '"></video>' : '';
    var sv = D.servico.map(function (s) { return '<div><dt>' + s[0] + '</dt><dd>' + s[1] + '</dd></div>'; }).join('');
    return '<div class="ed-pagina">' +
      '<section class="ed-topo" aria-label="' + D.nome + '">' +
        '<nav class="ed-crumb" aria-label="Você está em"><a href="/#inicio">Parque Novo Mato Grosso</a> / <span>Natal no Parque</span></nav>' +
        '<h1><picture><source media="(max-width: 760px)" srcset="' + D.img.popup + '"><img src="' + D.img.banner + '" alt="' + D.altArte + '"></picture></h1>' +
      '</section>' +
      '<section class="ed-faixa" aria-label="Informações rápidas"><div class="ed-faixa-in">' +
        '<div class="ed-info">' + ICON.cal + '<div><p class="ed-rot">Abertura</p><p class="ed-val">Sábado, 5/12, às 18h</p><p class="ed-sub">Chegada do Papai Noel</p></div></div>' +
        '<div class="ed-info">' + ICON.clock + '<div><p class="ed-rot">Funcionamento</p><p class="ed-val">' + D.periodo + '</p><p class="ed-sub">' + D.dias + '</p></div></div>' +
        '<div class="ed-info">' + ICON.ticket + '<div><p class="ed-rot">Entrada e estacionamento</p><p class="ed-val">Gratuitos</p><p class="ed-sub">Para toda a família</p></div></div>' +
        '<div class="ed-acoes"><a class="ed-botao" href="' + mapa + '" target="_blank" rel="noopener">Como chegar →</a></div>' +
      '</div></section>' +
      '<section class="ed-sobre" aria-label="Sobre o evento"><div class="ed-sobre-tit"><p class="ed-kicker">— NATAL NO PARQUE</p><h2>' + D.nome + ' – ' + D.chamada + '</h2>' + vid + '</div><div class="ed-sobre-txt">' + p + '</div></section>' +
      '<section class="ed-atracoes" aria-label="Atrações"><h2>O que você vai encontrar</h2><div class="ed-grid">' + at + '</div></section>' +
      '<section class="ed-servico" aria-label="Serviço"><div class="ed-servico-in"><div class="ed-servico-tit"><p class="ed-kicker ed-kicker-verde">— SERVIÇO</p><h2>Tudo para você se programar.</h2><a class="ed-botao" href="' + mapa + '" target="_blank" rel="noopener">Como chegar →</a></div><dl>' + sv + '</dl></div></section>' +
      '<section class="ed-fim" aria-label="Encerramento"><p>' + D.encerramento + '</p><div class="ed-fim-faixa" style="--ed-testeira:url(\'' + D.img.testeira + '\')"><img class="ed-fim-testeira" src="' + D.img.testeira + '" alt="Realização: Governo de Mato Grosso, Parque Novo Mato Grosso e ALMT" loading="lazy"><img class="ed-fim-logos" src="' + D.img.apoios + '" alt="Realização: Governo de Mato Grosso, Parque Novo Mato Grosso e ALMT" loading="lazy"></div></section>' +
    '</div>';
  };

  window.PNMT_DESTAQUE = D;
})();
