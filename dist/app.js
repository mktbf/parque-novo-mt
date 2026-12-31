(() => {
  'use strict';

  // === DATA & CONFIG ===
  const data = window.PNMT_CONTENT;
  const config = window.PNMT_CONFIG;
  const main = document.getElementById('main');
  const nav = document.getElementById('primary-nav');

  // === VISITAS: chave para ligar/desligar a página "Visite o parque" ===
  // false = página oculta (menu, rodapé, botões e busca somem; #visitar volta para o início)
  // true  = página volta a aparecer normalmente
  const VISITAS_ATIVAS = false;
  document.documentElement.classList.toggle('visitas-off', !VISITAS_ATIVAS);

  let adminData = window.PNMT_ADMIN_DATA?.getData();

  function syncDataFromAdmin() {
    adminData = window.PNMT_ADMIN_DATA?.getData();
    if (adminData) {
      if (adminData.spaces && adminData.spaces.length) data.spaces = adminData.spaces;
      if (adminData.events) data.events = adminData.events;
      if (adminData.news) data.news = adminData.news;
      if (adminData.gallery) data.gallery = adminData.gallery;
      if (adminData.values) data.values = adminData.values;
      if (adminData.agenda && adminData.agenda.length) data.agenda = adminData.agenda;
      if (Array.isArray(adminData.jobs)) data.jobs = adminData.jobs;
      if (Array.isArray(adminData.carrossel) && adminData.carrossel.length) data.carrossel = adminData.carrossel;
      if (adminData.general) {
        const g = adminData.general;
        if (g.videoId) {
          config.videoId = g.videoId;
          config.youtubeId = g.videoId;
        }
        if (g.instagram) config.instagram = g.instagram;
        if (g.facebook) config.facebook = g.facebook;
        if (g.youtube) config.youtube = g.youtube;
        if (g.mapUrl) config.map = g.mapUrl;
        if (Array.isArray(g.videos)) config.videos = g.videos;
      }
    }
  }
  syncDataFromAdmin();

  // === HELPER FUNCTIONS ===
  const supportsWebP = (() => {
    try {
      return document.createElement('canvas').toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch {
      return false;
    }
  })();

  const webpAvailable = new Set([
    'aerial', 'arena', 'circus', 'entrance', 'events',
    'footer-left', 'footer-right', 'map', 'skate', 'track',
    'wheel', 'wheel-cutout'
  ]);

  const asset = (name) => {
    if (!name) return '';
    if (typeof name === 'string' && (name.startsWith('data:image/') || name.startsWith('/') || name.startsWith('http://') || name.startsWith('https://') || name.startsWith('assets/') || name.startsWith('espacos/'))) {
      return name;
    }
    if (window.PNMT_ASSETS?.[name]) return window.PNMT_ASSETS[name];
    if (['autodromo-real', 'corrida-real', 'aerial-real'].includes(name)) return `assets/${name}.jpg`;
    if (supportsWebP && webpAvailable.has(name)) return `assets/${name}.webp`;
    return `assets/${name}.png`;
  };

  // Textos editáveis pelo painel (com o padrão em content.js).
  const T = (k) => {
    const v = adminData && adminData.textos && adminData.textos[k];
    if (v != null && String(v).trim() !== '') return v;
    const d = data.textosPadrao && data.textosPadrao[k];
    return d ? d.valor : '';
  };

  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );

  const normal = (s) =>
    String(s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  const fmt = (s) =>
    new Date(s + 'T12:00:00').toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const external = (url, label, cls = 'text-link') =>
    `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${label} ↗</a>`;

  const byId = (id) => data.spaces.find((s) => s.id === id);

  // === INITIAL DATA ENRICHMENT ===
  byId('autodromo').image = 'autodromo-real';
  byId('autodromo').credit = 'Secom-MT · registro de novembro de 2025';

  data.gallery.push(
    {
      image: 'autodromo-real',
      title: 'Circuito e paddock',
      category: 'Vista aérea',
      credit: 'Secom-MT · novembro de 2025',
      type: 'Fotografia',
      source:
        'https://pagina12.com.br/cotidiano/2025/11/13/30040-governo-de-mt-inaugura-pista-iluminada-do-autodromo-internacional-de-mato-grosso-nesta-sexta-feira14',
    },
    {
      image: 'corrida-real',
      title: 'Stock Car: uma noite histórica',
      category: 'Eventos',
      credit: 'Mayke Toscano / Secom-MT · novembro de 2025',
      type: 'Fotografia',
      source:
        'https://pagina12.com.br/esportes/2025/11/16/30074-ja-corri-24h-em-dubai-e-nao-vi-essa-iluminacao-nem-la-e-maravilhosa-afirma-1-campeao-da-stock-car-no-autodromo-internacional-de-mt',
    }
  );

  data.events.push({
    id: 'stock-car-2025',
    name: 'Stock Car — etapa de Cuiabá',
    category: 'Automobilismo',
    date: '2025-11-15',
    location: 'Autódromo Internacional de Mato Grosso',
    ticket: 'Evento encerrado',
    url: 'https://www.band.com.br/esportes/automobilismo/stock-car/noticias/stock-car-etapa-de-cuiaba-202511141533',
  });

  // === APPLICATION STATE ===
  let state = {
    route: 'inicio',
    spaceFilter: 'Todos',
    spaceQuery: '',
    homeSpaceGroup: 'todos',
    galleryFilter: 'Todos',
    agendaFilter: 'Todos',
    agendaPeriod: 'upcoming',
    newsFilter: 'Todos',
    selectedSpace: '',
  };

  // === UI TEMPLATES & COMPONENTS ===
  const crumb = (label) => `<p class="crumb"><a href="#inicio">Página inicial</a> / ${label}</p>`;

  const intro = (title, subtitle = '', label = title, foto = '') =>
    `<section class="page-intro${foto ? ' has-photo' : ''}"${foto ? ` style="--hero-img:url('${esc(asset(foto))}')"` : ''}>${crumb(label)}<h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</section>`;

  const heading = (label, title, text = '') =>
    `<div class="section-head"><div><span class="kicker">${label}</span><h2>${title}</h2></div>${text ? `<p>${text}</p>` : ''}</div>`;

  const filters = (items, current, type) =>
    `<div class="filterbar" role="group" aria-label="Filtrar ${type}">${items
      .map(
        (v) =>
          `<button class="filter" data-filter="${type}" data-value="${esc(v)}" aria-pressed="${v === current}">${v}</button>`
      )
      .join('')}</div>`;

  function featured(s) {
    return `<a class="space-card" href="#espaco/${esc(s.id)}"><img src="${asset(s.image)}" alt="${esc(s.name)}" loading="lazy"><div><span class="kicker">${esc(s.category)}</span><h3>${esc(s.short || s.name)}</h3><p>${esc(s.tagline)}</p><span class="circle-arrow" aria-hidden="true">↗</span></div></a>`;
  }

  function catalogCard(s) {
    const media = s.image
      ? `<div class="catalog-image"><img loading="lazy" decoding="async" src="${asset(s.image)}" alt="">${s.kind ? `<span class="image-note">${esc(s.kind)}</span>` : ''}</div>`
      : `<div class="catalog-image catalog-placeholder" aria-hidden="true"><img src="${asset('symbol')}" alt="" loading="lazy"><span>${esc(s.category)}</span><small>Parque Novo Mato Grosso</small></div>`;
    return `<a class="catalog-card catalog-card--portal" href="#espaco/${esc(s.id)}">${media}<div class="catalog-copy"><span class="kicker">${esc(s.category)}</span><h3>${esc(s.name)}</h3><p>${esc(s.tagline)}</p><span class="catalog-cta">Ver detalhes <span aria-hidden="true">↗</span></span></div></a>`;
  }

  const videoBlock = () =>
    `<div class="video-section"><img src="${asset('entrance')}" alt="Pórtico de entrada do parque" loading="lazy"><button data-action="video"><span class="play" aria-hidden="true">▶</span> Assista ao vídeo de apresentação</button></div><div class="video-caption"><p>Um novo olhar sobre Mato Grosso.</p>${external('https://www.youtube.com/watch?v=' + config.videoId, 'Assistir no YouTube', '')}</div>`;

  const visitStrip = () =>
    `<section class="visit-strip"><div><h2>${esc(T('inicio.faixaTitulo'))}</h2><p>${esc(T('inicio.faixaTexto'))}</p></div><a class="button light" href="#visitar">Planeje sua visita <span>↗</span></a></section>`;

  // Filtros do carrossel da home: usam a classificação do guia "Conheça os Espaços"
  // (campo g de espacos/dados.js + endereços de menu-espacos.js). Não há lista de categorias própria.
  function homeSpaceGroupOf(cardId) {
    const M = window.PNMT_MENU_ESPACOS;
    const base = window.PNMT_ESPACOS_BASE;
    if (!M || !M.slug || !Array.isArray(base)) return '';
    const e = base.find((x) => (M.slug[x.id] || x.id) === cardId);
    return e ? e.g : '';
  }

  function homeCarouselList() {
    return (data.carrossel || []).filter((c) => c && c.visivel !== false && c.id);
  }

  function referenceCards(group = 'todos') {
    // Cards do carrossel: padrão em content.js (carrossel), editável no painel.
    const all = homeCarouselList();
    const list = group && group !== 'todos' ? all.filter((c) => homeSpaceGroupOf(c.id) === group) : all;
    return list
      .map(
        (s, i) =>
          `<a class="reference-space-card reference-card-${i % 6} ${s.image ? '' : 'reference-card-type'}" href="#espaco/${esc(s.id)}" aria-label="Conhecer ${esc(s.label)}">${s.image ? `<div class="reference-space-card-media"><img src="${esc(asset(s.image))}" alt="" loading="lazy"${s.pos ? ` style="object-position:${esc(s.pos)}"` : ''}></div>` : ''}<div class="reference-space-card-copy"><span class="reference-space-card-cat">${esc(s.category)}</span><h3>${esc(s.label)}</h3><p>${esc(s.copy)}</p></div></a>`
      )
      .join('');
  }

  function homeSpaceFilterOptions() {
    const M = window.PNMT_MENU_ESPACOS;
    if (!M || !Array.isArray(M.grupos)) return [];
    const all = homeCarouselList();
    const groups = M.grupos
      .map(([k, nome]) => ({ k, nome, n: all.filter((c) => homeSpaceGroupOf(c.id) === k).length }))
      .filter((o) => o.n > 0);
    if (!groups.length) return [];
    return [{ k: 'todos', nome: 'Todos os espaços', n: all.length }].concat(groups);
  }

  function referenceFilters() {
    const opts = homeSpaceFilterOptions();
    if (!opts.length) { state.homeSpaceGroup = 'todos'; return ''; }
    if (!opts.some((o) => o.k === state.homeSpaceGroup)) state.homeSpaceGroup = 'todos';
    return `<div class="reference-space-filters" role="group" aria-label="Filtrar espaços por categoria">${opts
      .map((o) => `<button type="button" class="reference-space-filter" data-space-group="${esc(o.k)}" aria-pressed="${o.k === state.homeSpaceGroup}" aria-controls="reference-space-window">${esc(o.nome)} <span class="reference-space-filter-count">(${o.n})</span></button>`)
      .join('')}</div><span class="sr-only" id="reference-space-status" aria-live="polite"></span>`;
  }

  function setHomeSpaceGroup(group) {
    const opt = homeSpaceFilterOptions().find((o) => o.k === group);
    if (!opt || group === state.homeSpaceGroup) return;
    state.homeSpaceGroup = group;
    document.querySelectorAll('[data-space-group]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.spaceGroup === group)));
    const track = document.querySelector('.reference-space-track');
    if (!track) return;
    track.innerHTML = referenceCards(group);
    const win = document.getElementById('reference-space-window');
    if (win) win.scrollLeft = 0;
    track.classList.remove('is-filtering');
    void track.offsetWidth;
    track.classList.add('is-filtering');
    const status = document.getElementById('reference-space-status');
    if (status) status.textContent = `${opt.n} ${opt.n === 1 ? 'espaço' : 'espaços'}${group === 'todos' ? '' : ': ' + opt.nome}`;
  }

  function getTodayCuiabaISO() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Cuiaba',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const map = {};
    for (const p of parts) map[p.type] = p.value;
    return `${map.year}-${map.month}-${map.day}`;
  }

  function eventSpacePhoto(espaco) {
    const n = normal(espaco || "");
    if (n.includes('autodromo')) return 'assets/autodromo-real.jpg';
    if (n.includes('kartodromo')) return 'assets/gallery/kartodromo-01.jpg';
    if (n.includes('motocross')) return 'assets/fotos/motocross-aerea.jpg';
    if (n.includes('arena show')) return 'assets/gallery/arena-show-01.jpg';
    if (n.includes('complexo de skate')) return 'assets/gallery/skate-park-01.jpg';
    return 'espacos/ft/aerial-por-do-sol.jpg';
  }

  function formatEventDateParts(isoDate) {
    const [y, m, d] = String(isoDate || '').split('-').map(Number);
    const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
    const weekdayLong = utc.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'UTC' });
    const weekdayShortRaw = utc.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
    const weekdayShort = weekdayShortRaw.charAt(0).toUpperCase() + weekdayShortRaw.slice(1);
    const monthLong = utc.toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });
    const monthShort = utc.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase();
    const day2 = String(d || 1).padStart(2, "0");
    const fullLabel = `${weekdayLong.charAt(0).toUpperCase() + weekdayLong.slice(1)}, ${d} de ${monthLong}`;
    return { day2, monthShort, weekdayShort, fullLabel };
  }

  function homeUpcomingEvents() {
    const todayStr = getTodayCuiabaISO();
    const upcoming = ((data.agenda || []) || [])
      .filter((e) => e && e.status === 'confirmado' && String(e.dataFim || e.dataInicio || '') >= todayStr)
      .slice()
      .sort((a, b) => String(a.dataInicio).localeCompare(String(b.dataInicio)));

    // Evento em destaque (evento-destaque.js): ocupa o card grande e a agenda fica só com ele
    const ED = window.PNMT_DESTAQUE;
    if (ED && ED.ativo && ED.exclusivoAgenda) {
      const c = ED.cardHome();
      upcoming.length = 0;
      upcoming.push({ nome: c.nome, foto: c.foto, espaco: c.local, dataInicio: todayStr, _label: c.dataLabel, _destaque: true, _link: c.link });
    }

    if (!upcoming.length) upcoming.push({ nome: 'Em breve, a programação do novo ano.', foto: 'espacos/ft/autodromo-noite.jpg', espaco: 'Parque Novo Mato Grosso', dataInicio: todayStr, _label: 'Agenda 2027', _destaque: true, _embreve: true });

    const feat = upcoming[0];
    const featParts = formatEventDateParts(feat.dataInicio);
    const isToday = !feat._destaque && String(feat.dataInicio) <= todayStr;
    const featPhoto = feat.foto || eventSpacePhoto(feat.espaco);
    const nextFour = upcoming.slice(1, 5);
    const pinSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`;

    const rowsHtml = nextFour
      .map((ev) => {
        const p = formatEventDateParts(ev.dataInicio);
        return `<a class="reference-event-row" href="#agenda"><div class="reference-event-date"><span class="reference-event-day">${esc(p.day2)}</span><span class="reference-event-month">${esc(p.monthShort)}</span></div><div class="reference-event-info"><span class="reference-event-cat">${esc(ev.categoria)}</span><h4>${esc(ev.nome)}</h4><p class="reference-event-meta">${pinSvg}<span>${esc(ev.espaco)} · ${esc(p.weekdayShort)}</span></p></div><span class="reference-event-arrow" aria-hidden="true">→</span></a>`;
      })
      .join('');

    return `<section class="reference-home-events" aria-label="Próximos eventos"><div class="reference-home-events-inner"><div class="reference-home-events-head"><div class="reference-home-events-titles"><div class="reference-home-events-kicker"><span class="reference-home-events-bar" aria-hidden="true"></span><span>AGENDA DO PARQUE</span></div><h2><strong>Próximos</strong> eventos</h2></div>${feat._embreve ? '' : '<a class="reference-home-events-all" href="#agenda">Ver agenda completa <span aria-hidden="true">→</span></a>'}</div><div class="reference-home-events-grid"><article class="reference-event-featured"><img src="${asset(featPhoto)}" alt="${esc(feat.espaco)}" loading="lazy">${isToday ? '<span class="reference-event-featured-today">HOJE</span>' : ''}<div class="reference-event-featured-body"><p class="reference-event-featured-date">${esc(feat._label || (featParts.fullLabel + ' · ' + feat.espaco))}</p><h3>${esc(feat.nome)}</h3><p class="reference-event-featured-loc">${pinSvg}<span>${esc(feat.espaco)}</span></p><a class="reference-event-featured-cta" href="#agenda">${feat._embreve ? 'Acompanhe a agenda' : 'Saiba mais e como chegar'} <span aria-hidden="true">→</span></a></div></article><div class="reference-events-list">${rowsHtml}${nextFour.length < 4 ? `<div class="reference-events-promo"><span class="reference-home-events-kicker"><span class="reference-home-events-bar" aria-hidden="true"></span><span>REALIZE NO PARQUE</span></span><h4>Seu evento pode ser o próximo da agenda.</h4><p>Shows, competições, feiras e encontros corporativos.</p><div class="reference-events-promo-actions"><a class="reference-event-featured-cta" href="#contato">Quero realizar meu evento <span aria-hidden="true">→</span></a>${feat._embreve ? '' : '<a class="reference-events-promo-link" href="#agenda">Ver o que já aconteceu</a>'}</div></div>` : ''}</div></div></div></section>`;
  }

  function brandWheelBlock() {
    return `<div class="reference-brand-wheel"><svg viewBox="0 0 775 469" aria-hidden="true"><defs><linearGradient id="pnmt-roda-g" gradientUnits="userSpaceOnUse" x1="235" y1="0" x2="555" y2="0"><stop offset="0" stop-color="#58B947"/><stop offset=".35" stop-color="#1B8F3A"/><stop offset=".7" stop-color="#1261A0"/><stop offset="1" stop-color="#0D2B4D"/></linearGradient><mask id="pnmt-roda-m" maskUnits="userSpaceOnUse" x="0" y="0" width="775" height="469"><rect x="0" y="0" width="775" height="191" fill="black"/><g stroke="white" fill="none" stroke-linecap="round"><g id="pnmt-roda-aro"><circle cx="393" cy="163" r="150" stroke-width="6"/><g stroke-width="4.2"><line x1="417.0" y1="163.0" x2="529.0" y2="163.0"/><line x1="413.8" y1="151.0" x2="510.8" y2="95.0"/><line x1="405.0" y1="142.2" x2="461.0" y2="45.2"/><line x1="393.0" y1="139.0" x2="393.0" y2="27.0"/><line x1="381.0" y1="142.2" x2="325.0" y2="45.2"/><line x1="372.2" y1="151.0" x2="275.2" y2="95.0"/><line x1="369.0" y1="163.0" x2="257.0" y2="163.0"/><line x1="372.2" y1="175.0" x2="275.2" y2="231.0"/><line x1="381.0" y1="183.8" x2="325.0" y2="280.8"/><line x1="393.0" y1="187.0" x2="393.0" y2="299.0"/><line x1="405.0" y1="183.8" x2="461.0" y2="280.8"/><line x1="413.8" y1="175.0" x2="510.8" y2="231.0"/></g></g><g id="pnmt-roda-cabines" fill="black" stroke-width="5.5"></g></g></mask></defs><rect x="0" y="0" width="775" height="191" fill="url(#pnmt-roda-g)" mask="url(#pnmt-roda-m)"/></svg><img src="assets/logo-sem-roda.png" alt="Parque Novo Mato Grosso" loading="lazy"></div>`;
  }

  // === PAGES & VIEWS ===
  function home() {
    const g = adminData?.general || {};
    const vid = config.videoId || config.youtubeId || 'ncTJbHQNq6M';
    const heroTitles = (g.heroTitles || [
      'MAIOR PARQUE',
      'MULTIEVENTOS',
      'DA AMÉRICA LATINA.',
    ]).map((t) => (String(t).trim().toUpperCase() === 'MAIOR COMPLEXO' ? 'MAIOR PARQUE' : t));
    const heroTexts = [];
    const areaTotal = g.areaTotal || '500';
    const areaUnit = g.areaUnit || 'HECTARES';
    const areaText = g.areaText || 'ENTRE LAGOS,<br>CONSTRUÇÃO<br>E ACESSOS';
    const address = (g.address || 'AVENIDA PARQUE NOVO MATO GROSSO, S/N, CUIABÁ-MT').replace(/^ESTRADA PARQUE/i, 'AVENIDA PARQUE');
    const statement = g.statement || 'O LUGAR ONDE MATO GROSSO<br>SE APRESENTA PARA O MUNDO';
    const signoff = (g.signoff || 'EM OBRAS. JÁ EM MOVIMENTO.').replace(/^AINDA EM OBRAS\.\s*/i, 'EM OBRAS. ');
    const sunsetPhoto = g.sunsetPhoto || 'espacos/ft/aerial-por-do-sol.jpg';

    return `<section class="reference-home">
  <section class="reference-hero" aria-label="Apresentação do parque">
    <img class="hero-fallback" src="${asset('aerial-real')}" alt="Vista aérea do Parque Novo Mato Grosso">
    <div class="hero-video-wrap">
      <iframe id="hero-video" src="https://www.youtube.com/embed/${vid}?autoplay=1&mute=1&loop=1&playlist=${vid}&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&cc_load_policy=3&cc_lang_pref=none&disablekb=1&fs=0&enablejsapi=1" frameborder="0" allow="autoplay; encrypted-media" allowfullscreen title="Vídeo institucional do Parque Novo Mato Grosso"></iframe>
    </div>
    <button class="hero-play-overlay" data-action="video" aria-label="Assistir ao vídeo completo com áudio">
      <span class="hero-play-circle" title="Clique para assistir ao vídeo completo com áudio">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="white" aria-hidden="true"><polygon points="6,4 20,12 6,20"/></svg>
      </span>
      <span class="hero-play-badge">
        <span class="play-mini-icon">▶</span> Assistir com áudio
      </span>
    </button>
    <button class="hero-sound-btn" data-action="toggle-sound" aria-label="Ativar som">
      <span class="sound-icon" aria-hidden="true">🔇</span> <span class="sound-label">Ativar som</span>
    </button>
    <h1 class="reference-hero-title">
      ${heroTitles.map((t) => `<span>${esc(t)}</span>`).join('\n      ')}
    </h1>
    ${heroTexts.length ? `<p class="reference-hero-text">
      ${heroTexts.map((t) => `<span>${esc(t)}</span>`).join('\n      ')}
    </p>` : ''}
  </section>
  <section class="reference-facts" aria-label="Área e localização"><div class="reference-area"><span>ÁREA TOTAL:</span><strong>${esc(areaTotal)}</strong><small>${esc(areaUnit)}</small></div><p class="reference-area-text">${areaText}</p><div class="reference-address"><svg viewBox="0 0 30 38" width="34" height="43" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 35S3 21 3 13a12 12 0 0 1 24 0c0 8-12 22-12 22Z"/><circle cx="15" cy="13" r="4"/></svg><p>${address}</p></div></section>
  <section class="reference-spaces" aria-label="Espaços do parque"><h2><strong>Cada espaço</strong> nasce com <strong>um propósito.</strong></h2><p>Conheça os espaços do parque</p>${referenceFilters()}<div class="reference-carousel" role="region" aria-roledescription="carousel" aria-label="Carrossel de espaços do complexo"><button class="reference-carousel-arrow" data-action="spaces-previous" aria-label="Espaços anteriores">‹</button><div class="reference-carousel-window" id="reference-space-window" tabindex="0" aria-label="Navegue pelos espaços com as setas do teclado ou deslizando"><div class="reference-space-track">${referenceCards(state.homeSpaceGroup)}</div></div><button class="reference-carousel-arrow" data-action="spaces-next" aria-label="Próximos espaços">›</button></div></section>
  ${homeUpcomingEvents()}
  ${brandWheelBlock()}
  <div class="reference-statement"><p>${String(statement).replace(/\s*<br\s*\/?>\s*/gi, ' <br>')}</p></div>
  <div class="reference-closing">
    <p class="reference-signoff">${signoff}</p>
    <figure class="reference-aerial-panoramic"><img src="${asset(sunsetPhoto)}" alt="Vista aérea do Parque Novo Mato Grosso ao pôr do sol" loading="lazy"></figure>
  </div>
</section>
`;
  }

  function about() {
    const g = adminData?.general || {};
    const aboutTitle = g.aboutTitle || 'O Novo Começa Aqui';
    const aboutLead = g.aboutLead || 'NO CENTRO GEODÉSICO DA AMÉRICA DO SUL,<br>A NATUREZA E A INOVAÇÃO SE ENCONTRAM.<br><span>AQUI, MATO GROSSO SE APRESENTA PARA O MUNDO.</span>';
    const aboutCopy1 = g.aboutCopy1 || 'O Parque Novo Mato Grosso é um marco onde a grandeza de nossa terra se revela em sua maior escala. Com aproximadamente 500 hectares — sendo 130 hectares de espelho d\'água e 330 hectares de infraestrutura construída — este é o maior parque multieventos da América Latina.';
    const aboutCopy2 = g.aboutCopy2 || 'para celebrar o esporte, a cultura, os negócios e o lazer.<br>O complexo transforma o coração do continente no ponto de encontro do Brasil e do mundo,<br>oferecendo uma experiência monumental à altura da vocação do estado.';

    return `<section class="reference-about">
      <figure class="reference-about-aerial">
        <img src="${asset('aerial')}" alt="Vista panorâmica do Parque Novo Mato Grosso">
      </figure>
      <section class="qs-origem">
        <div class="qs-w">
          <div class="qs-txt">
            <span class="qs-tag">Quem somos</span>
            <h2>${aboutLead}</h2>
            <p class="qs-lead">${aboutCopy1}</p>
          </div>
          <figure class="qs-mapa"><img src="${asset('map')}" alt="Mato Grosso, sua natureza e sua produção"></figure>
        </div>
      </section>
      <section class="qs-nasceu">
        <div class="qs-w">
          <p class="qs-frase">Foi dessa grandeza que nasceu o <span>Parque Novo Mato Grosso:</span></p>
          <p class="qs-copy">${String(aboutCopy2).replace(/<br\s*\/?>/gi, ' ')}</p>
        </div>
      </section>
    </section>`;
  }

  function spacesPage() {
    return `<section class="page-intro spaces-intro">${crumb('Conheça os espaços')}<div class="spaces-intro-row"><div><h1>Conheça os espaços</h1><p>Explore o mapa e descubra o que você pode viver no parque.</p></div><div class="spaces-shortcuts" role="group" aria-label="Explorar os espaços"><button type="button" data-pnmt-jump="mapa">Explorar o mapa <span aria-hidden="true">↓</span></button><button type="button" data-pnmt-jump="catalogo">Ver todos os espaços <span aria-hidden="true">↓</span></button></div></div></section>
      <section class="wrap spaces-catalog" id="catalogo-espacos" aria-labelledby="catalog-title"><div class="catalog-tools"><div><span class="kicker">ENCONTRE SUA PRÓXIMA EXPERIÊNCIA</span><h2 id="catalog-title">Qual espaço você quer conhecer?</h2><p>Escolha uma categoria ou busque pelo nome.</p></div><div class="catalog-search"><label for="space-search">Buscar um espaço</label><input id="space-search" type="search" placeholder="Ex.: autódromo, arena, skate…" value="${esc(state.spaceQuery)}" aria-controls="space-results" autocomplete="off"></div></div>${filters(['Todos', 'Esportes', 'Eventos', 'Cultura', 'Família', 'Experiências', 'Convivência'], state.spaceFilter, 'espaços')}<div class="catalog-results-bar"><p class="result-count" id="space-count" aria-live="polite" aria-atomic="true"></p><button type="button" id="clear-space-filters" data-action="reset-spaces" hidden>Limpar busca e filtros</button></div><div class="catalog-grid" id="space-results"></div></section>${visitStrip()}`;
  }

  function updateSpaces() {
    const list = data.spaces.filter(
      (s) =>
        (state.spaceFilter === 'Todos' || s.category === state.spaceFilter) &&
        normal(s.name + ' ' + s.tagline).includes(normal(state.spaceQuery))
    );

    document.getElementById('space-count').textContent = `${list.length} ${
      list.length === 1 ? 'espaço encontrado' : 'espaços encontrados'
    }`;

    const clearFilters = document.getElementById('clear-space-filters');
    if (clearFilters) clearFilters.hidden = !state.spaceQuery && state.spaceFilter === 'Todos';

    document.getElementById('space-results').innerHTML = list.length
      ? list.map(catalogCard).join('')
      : `<div class="empty-state"><h3>Vamos encontrar outro caminho?</h3><p>Nenhum espaço corresponde à busca. Tente outro nome ou categoria.</p><button class="button secondary" data-action="reset-spaces">Limpar filtros</button></div>`;
  }

  function detail(id) {
    const s = byId(id);
    if (!s) return notFound();

    const hero = s.image
      ? `<section class="space-hero"><img src="${asset(s.image)}" alt="${esc(s.name)}"><div class="space-hero-copy">${crumb(`<a href="#espacos">Espaços</a> / ${esc(s.name)}`)}<span class="kicker">${esc(s.category)}</span><h1>${esc(s.name)}</h1><p class="image-note">${esc(s.credit || s.kind || 'Imagem da proposta do parque')}</p></div></section>`
      : intro(esc(s.name), esc(s.tagline), `<a href="#espacos">Espaços</a> / ${esc(s.name)}`);

    let related = data.spaces.filter((x) => x.category === s.category && x.id !== s.id).slice(0, 3);
    if (!related.length) related = data.spaces.filter((x) => x.id !== s.id).slice(0, 3);

    return (
      hero +
      `<section class="wrap detail-layout"><article class="prose">${s.id === 'autodromo' ? `<img class="endorsement" src="${asset('autodromo-logo')}" alt="Autódromo Internacional de Mato Grosso — submarca do parque">` : ''}${s.image ? `<h2>${esc(s.tagline)}</h2>` : ''}${s.text.map((p) => `<p>${esc(p)}</p>`).join('')}${s.numbers ? `<div class="detail-numbers">${s.numbers.map((n) => `<div><strong>${esc(n[0])}</strong><p>${esc(n[1])}</p></div>`).join('')}</div>` : ''}</article><aside class="detail-aside"><span class="kicker">SUA PRÓXIMA EXPERIÊNCIA</span><h3>Viva o parque de perto.</h3><p>Visitas mediante agendamento e confirmação das áreas liberadas.</p><a class="button" href="#visitar">Quero visitar <span>↗</span></a><a class="button secondary" href="#evento/${esc(s.id)}">Realize seu evento <span>↗</span></a><a class="text-link" href="#agenda">Confira a agenda ↗</a></aside></section>${s.gallery && s.gallery.length > 0 ? `<section class="wrap detail-gallery"><div class="related-header"><h2>Galeria do Espaço</h2></div><div class="space-photo-grid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap:16px; margin-bottom: 60px;">${s.gallery.map((img, i) => lbThumb(img, 'espaco-' + s.id, s.name, i)).join('')}</div></section>` : ''}${s.news && s.news.length ? `<section class="wrap detail-news"><div class="related-header"><h2>Na Mídia</h2></div><div class="news-list">${s.news.map(n => `<a href="#noticia/${n.id}" class="news-card-link" style="text-decoration:none;"><article class="news-card"><span class="kicker">${n.source}</span><h4>${n.title}</h4></article></a>`).join('')}</div></section>` : ''}<section class="related"><div class="wrap">${heading('CONTINUE EXPLORANDO', 'Outros espaços.<br>Novas descobertas.')}<div class="catalog-grid">${related.map(catalogCard).join('')}</div></div></section>`
    );
  }

  // === FORM BUILDERS ===
    const field = (name, label, type = 'text', options, isRequired = true, extraAttrs = '') =>
    '<label class="field">' + label + (isRequired ? ' *' : ' <small style="font-weight:400;opacity:0.75">(opcional)</small>') + (options ? '<select name="' + name + '"' + (isRequired ? ' required' : '') + '><option value="">Selecione</option>' + options.map(o => '<option value="' + esc(typeof o === 'string' ? o : o.id) + '" ' + (state.selectedSpace === (o.id || o) ? 'selected' : '') + '>' + (typeof o === 'string' ? o : o.name) + '</option>').join('') + '</select>' : type === 'textarea' ? '<textarea name="' + name + '"' + (isRequired ? ' required' : '') + ' maxlength="4000"></textarea>' : '<input name="' + name + '" type="' + type + '"' + (isRequired ? ' required' : '') + (type === 'date' ? ' min="' + today() + '"' : '') + (type === 'number' ? ' min="1" max="1000000"' : type === 'tel' ? ' autocomplete="tel" minlength="8" maxlength="25"' : type === 'email' ? ' autocomplete="email" maxlength="254"' : type === 'file' ? ' accept="' + extraAttrs + '"' : ' maxlength="200"') + '>') + '</label>';

  const formEnd = (kind, label) =>
    `<input type="text" name="_gotcha_honey" style="display:none !important; opacity:0; position:absolute; left:-9999px;" tabindex="-1" autocomplete="off" aria-hidden="true"><label class="check full"><input type="checkbox" name="consentimento" required><span>Autorizo o uso dos dados informados para atendimento desta solicitação conforme a <a href="#privacidade" target="_blank" rel="noopener">política de privacidade</a>.</span></label><p class="form-note full">${(kind === 'newsletter' ? config.newsletterEndpoint : config.formsEndpoint) ? 'O envio será confirmado nesta página.' : 'Nesta versão de apresentação, você pode preencher e gerar uma cópia da solicitação. Os dados não são enviados ao parque.'}</p><div class="form-actions full"><button class="button" type="submit">${(kind === 'newsletter' ? config.newsletterEndpoint : config.formsEndpoint) ? label : 'Preparar solicitação'} <span>↗</span></button><p class="form-status" role="status"></p></div>`;

  function newsletter(topic) {
    return `<section class="newsletter"><div><span class="kicker">FIQUE POR PERTO</span><h3>${topic === 'galeria' ? 'Não perca o próximo capítulo.' : 'Não encontrou o que procura?'}</h3><p>${topic === 'galeria' ? 'Acompanhe os novos registros do parque.' : 'Escolha o que você quer viver e deixe seu interesse registrado.'}</p></div><form data-form="newsletter"><input type="hidden" name="origem" value="${topic}">${field('nome', 'Seu nome')}${field('email', 'Seu e-mail', 'email')}${field('interesse', 'Tenho interesse em', 'text', ['Todos', 'Shows e Música', 'Automobilismo', 'Esporte', 'Cultura e Família', 'Corporativo', 'AgroPlace', 'Galeria'])}${formEnd('newsletter', 'Quero ser avisado')}</form></section>`;
  }

  // === AGENDA ===\n
window.downloadICS = function(eventId) {
  const eventsData = window.PNMT_DESTAQUE ? window.PNMT_DESTAQUE.agenda(data.agenda || []) : ((data.agenda || []) || []);
  const event = eventsData.find(e => e.id === eventId);
  if (!event) return;
  const formatDate = (date, endOfDay) => {
    const d = new Date(date);
    if (endOfDay) d.setHours(23, 59, 59, 999);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth()+1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
  };
  const start = new Date(event.dataInicio + 'T00:00:00-04:00');
  const end = new Date((event.dataFim || event.dataInicio) + 'T00:00:00-04:00');
  const ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Parque Novo MT//Agenda//PT\r\nBEGIN:VEVENT\r\nUID:${event.id}@parquenovomt.com\r\nDTSTAMP:${formatDate(new Date())}\r\nDTSTART:${formatDate(start)}\r\nDTEND:${formatDate(end, true)}\r\nSUMMARY:${event.nome}\r\nLOCATION:${event.espaco} - Parque Novo Mato Grosso\r\nDESCRIPTION:Categoria: ${event.categoria}\r\nEND:VEVENT\r\nEND:VCALENDAR`;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = window.URL.createObjectURL(blob);
  link.setAttribute('download', `${event.id}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

  function agenda() {
  return `<div id="agenda-root" class="agenda-root"></div>`;
}


// true: enquanto não houver evento futuro confirmado, a página da Agenda mostra só "em breve" (sem a lista do que já aconteceu).
const AGENDA_SO_EM_BREVE = true;

async function updateAgenda() {
  const root = document.getElementById('agenda-root');
  if (!root) return;

  const now = new Date();
  const parseDate = (dstr) => new Date(dstr + 'T00:00:00-04:00');

  const agendaBase = window.PNMT_DESTAQUE ? window.PNMT_DESTAQUE.agenda(data.agenda || []) : (data.agenda || []);
  const events = agendaBase.map(e => {
    const parsedStart = parseDate(e.dataInicio);
    const parsedEnd = e.dataFim ? parseDate(e.dataFim) : parsedStart;
    const endOfDay = new Date(parsedEnd);
    endOfDay.setHours(23, 59, 59, 999);
    const isPast = (e.status === 'concluido') || (e.status === 'confirmado' && endOfDay < now);
    return { ...e, parsedStart, parsedEnd, endOfDay, isPast };
  });

  if (!window.agendaInit) {
    const hasFuture = events.some(e => !e.isPast);
    state.agendaPeriod = (hasFuture || AGENDA_SO_EM_BREVE) ? 'upcoming' : 'past';
    state.agendaFilter = 'Todos';
    window.agendaInit = true;
    window.lastAgendaPeriod = state.agendaPeriod;
  }

  if (window.lastAgendaPeriod !== state.agendaPeriod) {
    state.agendaFilter = 'Todos';
    window.lastAgendaPeriod = state.agendaPeriod;
  }

  const soBreve = AGENDA_SO_EM_BREVE && !events.some(e => !e.isPast);
  if (soBreve) state.agendaPeriod = 'upcoming';
  const currentTabEvents = events.filter(e => state.agendaPeriod === 'upcoming' ? !e.isPast : e.isPast);
  
  if (state.agendaPeriod === 'upcoming') {
    currentTabEvents.sort((a, b) => a.parsedStart - b.parsedStart);
  } else {
    currentTabEvents.sort((a, b) => b.parsedStart - a.parsedStart);
  }

  const availableCats = ['Todos', ...new Set(currentTabEvents.map(e => e.categoria))];
  const list = currentTabEvents.filter(e => state.agendaFilter === 'Todos' || e.categoria === state.agendaFilter);

  const formatMonth = (d) => {
    const m = d.toLocaleString('pt-BR', { month: 'long', timeZone: 'America/Cuiaba' });
    return m.charAt(0).toUpperCase() + m.slice(1) + ' ' + d.getFullYear();
  };

  const realized2026 = events.filter(e => e.isPast && e.parsedStart.getFullYear() === 2026).length;
  const confirmedDec = events.filter(e => e.status === 'confirmado' && !e.isPast).length;

  const proximoTopo = events.filter((e) => !e.isPast).sort((a, b) => a.parsedStart - b.parsedStart)[0];
  const FOTO_TOPO_ESPACO = { autodromo: 'espacos/ft/autodromo-noite.jpg', kartodromo: 'espacos/ft/v-kartodromo-1.jpg', motocross: 'espacos/ft/topo-motocross.jpg', 'arena-show': 'espacos/ft/topo-arena-azul.jpg', 'complexo-de-skate': 'espacos/ft/topo-skate.jpg', 'pista-de-bmx': 'espacos/ft/topo-bmx.jpg', 'centro-de-eventos': 'espacos/ft/v-eventos.jpg' };
  const fotoTopo = T('agenda.foto') || (proximoTopo && FOTO_TOPO_ESPACO[proximoTopo.slugEspaco]) || 'espacos/ft/autodromo-noite.jpg';
  const headerHtml = `
    <section class="agenda-hero has-photo" style="--hero-img:url('${esc(asset(fotoTopo))}')">
      <div class="agenda-hero-content">
        ${crumb('<a href="#agenda">Agenda</a>')}
        <h1>${esc(T('agenda.titulo'))}</h1>
        <p>${esc(T('agenda.subtitulo'))}</p>
      </div>
      <div class="agenda-hero-stats"${soBreve ? ' style="display:none"' : ''}>
        <div class="stat-box">
          <span class="stat-num green-lime">${realized2026}</span>
          <span class="stat-lbl">eventos realizados em 2026</span>
        </div>
        <div class="stat-box">
          <span class="stat-num">${confirmedDec === 0 ? '2027' : confirmedDec}</span>
          <span class="stat-lbl">${confirmedDec === 0 ? 'agenda em breve' : (confirmedDec === 1 ? 'próximo evento confirmado' : 'próximos eventos confirmados')}</span>
        </div>
      </div>
      <div class="agenda-tabs"${soBreve ? ' style="display:none"' : ''}>
        <button class="agenda-tab ${state.agendaPeriod === 'upcoming' ? 'active' : ''}" data-period="upcoming">
          Próximos eventos ${events.some(e => !e.isPast) ? '(' + events.filter(e => !e.isPast).length + ')' : '· em breve'}
        </button>
        <button class="agenda-tab ${state.agendaPeriod === 'past' ? 'active' : ''}" data-period="past">
          Já aconteceu (${events.filter(e => e.isPast).length})
        </button>
      </div>
    </section>
  `;

  const filtersHtml = `
    <div class="agenda-filters wrap"${soBreve ? ' style="display:none"' : ''}>
      ${availableCats.map(c => {
        const count = c === 'Todos' ? currentTabEvents.length : currentTabEvents.filter(e => e.categoria === c).length;
        return `<button class="filter ${state.agendaFilter === c ? 'active' : ''}" data-filter="agenda" data-value="${c}">${c} (${count})</button>`;
      }).join('')}
    </div>
  `;

  let contentHtml = '';

  if (state.agendaPeriod === 'upcoming') {
    if (list.length === 0) {
      contentHtml = `<div class="empty-state wrap">
        <span class="kicker">AGENDA 2027 · EM BREVE</span>
        <h3>A agenda 2027 chega em breve.</h3>
        ${soBreve ? '' : '<button class="button secondary" data-period="past">Ver o que já aconteceu</button>'}
      </div>`;
    } else {
      const nextEvent = list[0];
      const daysLeft = Math.ceil((nextEvent.parsedStart - now) / (1000 * 60 * 60 * 24));
      const isLive = nextEvent.parsedStart <= now && now <= nextEvent.endOfDay;
      const tagDias = isLive ? 'Acontecendo agora' : (daysLeft <= 1 ? 'É amanhã' : `Faltam ${daysLeft} dias`);
      let dateExt = nextEvent.parsedStart.toLocaleString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Cuiaba' });
      if (nextEvent.dataFim && nextEvent.dataFim !== nextEvent.dataInicio) {
        dateExt += ' a ' + nextEvent.parsedEnd.toLocaleString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Cuiaba' });
      }
      
      const spaceLink = nextEvent.slugEspaco ? `<a href="#espaco/${nextEvent.slugEspaco}" class="button secondary">Conhecer o ${nextEvent.espaco} ↗</a>` : '';

      const firstMonth = formatMonth(nextEvent.parsedStart);
      const destaqueHtml = `
        <div class="agenda-destaque wrap">
          ${/^[\w-]{11}$/.test(nextEvent.video || '')
            ? `<div class="destaque-img destaque-video"><iframe src="https://www.youtube-nocookie.com/embed/${nextEvent.video}?rel=0" title="Vídeo: ${esc(nextEvent.nome)}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`
            : `<img src="${esc(nextEvent.foto || asset('assets/gallery/' + (nextEvent.slugEspaco || 'parque-da-familia') + '-01.jpg'))}" alt="${esc(nextEvent.espaco)}" class="destaque-img" onerror="this.onerror=null;this.src='assets/gallery/parque-da-familia-01.jpg'">`}
          <div class="destaque-info">
            <div class="destaque-tags">
              <span class="tag-proximo">${isLive ? 'Hoje no parque' : 'Próximo evento'}</span>
              <span class="tag-dias">${tagDias}</span>
            </div>
            <h2>${nextEvent.nome}</h2>
            <p>${dateExt.charAt(0).toUpperCase() + dateExt.slice(1)} • ${nextEvent.espaco}</p>
            <div class="destaque-actions">
              ${nextEvent.link ? `<a class="button" href="${esc(nextEvent.link)}">Ver tudo sobre o evento ↗</a>` : ''}
              <button class="button${nextEvent.link ? ' secondary' : ''}" onclick="window.downloadICS('${nextEvent.id}')">Adicionar à minha agenda</button>
              ${spaceLink}
            </div>
          </div>
        </div>
        <h3 class="agenda-month-title wrap">${firstMonth.toUpperCase()}</h3>
      `;

      const rest = list;
      let listHtml = '';
      let lastMonth = firstMonth;
      for (const e of rest) {
        const m = formatMonth(e.parsedStart);
        if (m !== lastMonth) {
          listHtml += `<h3 class="agenda-month-title wrap">${m.toUpperCase()}</h3>`;
          lastMonth = m;
        }
        const startDay = String(e.parsedStart.getDate()).padStart(2, '0');
        const endDay = e.dataFim ? String(e.parsedEnd.getDate()).padStart(2, '0') : '';
        const shortMonth = e.parsedStart.toLocaleString('pt-BR', { month: 'short', timeZone: 'America/Cuiaba' }).toUpperCase().replace('.', '');
        const dayStr = endDay && endDay !== startDay ? `${startDay}-${endDay}` : startDay;
        
        listHtml += `
          <article class="agenda-list-card wrap">
            <div class="card-date-box">
              <span class="day">${dayStr}</span>
              <span class="month">${shortMonth}</span>
            </div>
            <div class="card-info">
              <span class="category green">${e.categoria}</span>
              <h4>${e.nome}</h4>
              <p class="location"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> ${e.espaco}</p>
            </div>
            <div class="card-status">
              <span class="tag-confirmado">Confirmado</span>
            </div>
            <div class="card-action">
              ${e.link ? `<a class="button secondary" href="${esc(e.link)}">Ver o evento ↗</a>` : `<button class="button secondary" onclick="document.querySelector('#form-aviso select').value='${e.categoria}'; document.querySelector('#form-aviso').scrollIntoView({behavior:'smooth'})">Quero ser avisado</button>`}
            </div>
          </article>
        `;
      }

      contentHtml = destaqueHtml + listHtml;
    }
  } else {
    if (list.length === 0) {
      contentHtml = `<div class="empty-state wrap">
        <span class="kicker">MEMÓRIAS DO PARQUE</span>
        <h3>Nenhum registro nesta categoria.</h3>
        <p>Escolha outra categoria para explorar os eventos registrados.</p>
      </div>`;
    } else {
      let listHtml = '';
      let lastMonth = '';
      listHtml += '<div class="wrap past-grid">';
      for (const e of list) {
        const m = formatMonth(e.parsedStart);
        if (m !== lastMonth) {
          if (lastMonth !== '') listHtml += '</div><div class="wrap past-grid">';
          listHtml += `<h3 class="agenda-month-title full-width">${m.toUpperCase()}</h3>`;
          lastMonth = m;
        }
        
        const startDay = String(e.parsedStart.getDate()).padStart(2, '0');
        const endDay = e.dataFim ? String(e.parsedEnd.getDate()).padStart(2, '0') : '';
        const shortMonth = e.parsedStart.toLocaleString('pt-BR', { month: 'short', timeZone: 'America/Cuiaba' }).toUpperCase().replace('.', '');
        const dayStr = endDay && endDay !== startDay ? `${startDay}-${endDay}` : startDay;
        
        const cobertura = e.linkCobertura ? `<a href="${e.linkCobertura}" class="cobertura-link">Ver cobertura →</a>` : '';

        listHtml += `
          <article class="past-card">
            <img src="${esc(asset(e.foto || eventSpacePhoto(e.espaco)))}" alt="${esc(e.espaco)}" class="past-card-img" loading="lazy" onerror="this.onerror=null;this.src='espacos/ft/aerial-por-do-sol.jpg'">
            <div class="past-card-content">
              <span class="past-date">${dayStr} ${shortMonth} ${e.parsedStart.getFullYear()}</span>
              <span class="past-category">${e.categoria}</span>
              <h4>${e.nome}</h4>
              <p class="past-location">${e.espaco}</p>
              ${cobertura}
            </div>
          </article>
        `;
      }
      listHtml += '</div>';
      contentHtml = listHtml;
    }
  }

  const allCategories = ['Todos', 'Automobilismo', 'Motociclismo', 'Esporte', 'Corridas de rua', 'Festivais e Agro', 'Corporativo'];

  const footerHtml = `
    <section class="agenda-footer wrap">
      <div class="agenda-newsletter">
        <span class="kicker">FIQUE POR PERTO</span>
        <h3>Não encontrou o que procura?</h3>
        <p>Escolha o que você quer viver e deixe seu interesse registrado.</p>
        <form id="form-aviso" data-form="newsletter">
          <input type="hidden" name="origem" value="agenda">
          ${field('nome', 'Seu nome')}
          ${field('email', 'Seu e-mail', 'email')}
          ${field('interesse', 'Tenho interesse em', 'text', allCategories)}
          ${formEnd('newsletter', 'Quero ser avisado')}
        </form>
      </div>
      <div class="agenda-realize">
        <span class="kicker">QUERO REALIZAR MEU EVENTO</span>
        <h3>Shows, feiras, competições e grandes encontros.</h3>
        <p>Conte o que você quer fazer. A nossa equipe retorna com a melhor estrutura para a sua transmissão, espaço e operação.</p>
        <a href="#evento" class="button">Realize seu evento ↗</a>
      </div>
    </section>
  `;

  root.innerHTML = headerHtml + filtersHtml + contentHtml + footerHtml;
}

  // === IMPRENSA / NEWS ===
  function press() {
    const introHtml = `
      <section class="page-intro has-photo press-intro" style="padding: 55px 5% 45px; background: var(--navy); color: white;${T('imprensa.foto') ? ` --hero-img:url('${esc(asset(T('imprensa.foto')))}');` : ''}">
        <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 20px;">
          <div style="flex: 1 1 500px;">
            ${crumb('Imprensa')}
            <h1>${esc(T('imprensa.titulo'))}</h1>
            <p style="color: #dce5ec; max-width: 620px; margin-top: 20px; font-size: 16px;">${esc(T('imprensa.subtitulo'))}</p>
          </div>
          <div style="margin-bottom: 20px;">
            <button type="button" class="button" onclick="document.getElementById('assessoria').scrollIntoView({behavior:'smooth'})" style="background-color: #1B8F3A; color: white; border: none; white-space: nowrap;">Pauta, entrevista e credenciamento &nearr;</button>
          </div>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-top: 30px;">
          <button class="filter" onclick="document.getElementById('noticias').scrollIntoView({behavior:'smooth'})" style="text-decoration:none">Not&iacute;cias e cobertura</button>
          <button class="filter" onclick="document.getElementById('galeria-secao').scrollIntoView({behavior:'smooth'})" style="text-decoration:none">Galeria de fotos</button>
          <button class="filter" onclick="document.getElementById('videos-secao').scrollIntoView({behavior:'smooth'})" style="text-decoration:none">V&iacute;deos</button>
          <button class="filter" onclick="document.getElementById('kit').scrollIntoView({behavior:'smooth'})" style="text-decoration:none">Kit de imprensa</button>
          <button class="filter" onclick="document.getElementById('assessoria').scrollIntoView({behavior:'smooth'})" style="text-decoration:none">Fale com a assessoria</button>
        </div>
      </section>
    `;

    const newsHtml = `
      <section id="noticias" class="wrap" style="padding-top: 60px;">
        ${heading('NOT&Iacute;CIAS E COBERTURA', 'O que acontece<br>ganha o mundo.')}
        <div id="news-filters"></div>
        <div id="news-results" style="margin-top: 30px;"></div>
      </section>
    `;

    const galleryHtml = `
      <section id="galeria-secao" class="wrap" style="background: #f4f7f9; padding-top: 60px; padding-bottom: 60px; border-radius: 12px; margin-bottom: 60px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 20px; margin-bottom: 30px;">
          <div style="flex: 1 1 400px;">
            ${heading('IMPRENSA', 'Galeria de fotos', 'Imagens oficiais do projeto para uso editorial. Cr&eacute;dito obrigat&oacute;rio: Parque Novo Mato Grosso.')}
          </div>
        </div>
        <div id="gallery-albums"></div>
      </section>
    `;

    const footerHtml = `
      <section class="wrap" style="display: flex; flex-wrap: wrap; gap: 30px; margin-bottom: 80px;">
        <div id="kit" style="flex: 1 1 300px; background: var(--navy); color: white; padding: 40px; border-radius: 12px; display: flex; flex-direction: column;">
          <span class="kicker" style="color: #bde5b5;">KIT DE IMPRENSA</span>
          <h3 style="font-size: 32px; margin: 15px 0;">Material para conhecer a marca.</h3>
          <p style="color: #dce5ec; margin-bottom: 30px;">Logos extra&iacute;dos do manual, ficha institucional, cr&eacute;ditos e orienta&ccedil;&otilde;es. Confira o conte&uacute;do e as condi&ccedil;&otilde;es de uso no pacote.</p>
          <ul style="list-style: none; padding: 0; margin: 0 0 40px 0; color: #dce5ec;">
            <li style="margin-bottom: 10px; display:flex; gap:10px;"><svg width="18" height="18" fill="none" stroke="#1B8F3A" stroke-width="2" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg> Logos</li>
            <li style="margin-bottom: 10px; display:flex; gap:10px;"><svg width="18" height="18" fill="none" stroke="#1B8F3A" stroke-width="2" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg> Ficha institucional</li>
            <li style="margin-bottom: 10px; display:flex; gap:10px;"><svg width="18" height="18" fill="none" stroke="#1B8F3A" stroke-width="2" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg> Cr&eacute;ditos e orienta&ccedil;&otilde;es</li>
          </ul>
          <a href="${config.kit || '#'}" download class="button" style="background: white; color: var(--navy); text-align: center; margin-top: auto; border: none; border-radius: 100px;">Baixar kit de imprensa &darr;</a>
        </div>

        <div id="assessoria" style="flex: 2 1 500px; border: 1px solid #bdcbd6; padding: 40px; border-radius: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 20px;">
            <div>
              <span class="kicker">FALE COM A ASSESSORIA</span>
              <h2 style="font-size: 36px; margin: 10px 0 30px 0;">Pauta, entrevista e credenciamento.</h2>
            </div>
            <div style="background: #e8f5e9; color: #1B8F3A; padding: 8px 12px; border-radius: 6px; font-size: 13px; font-weight: bold; max-width: 250px;">
              A equipe responde em at&eacute; dois dias &uacute;teis ap&oacute;s o recebimento.
            </div>
          </div>
          <form data-form="imprensa" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px;">
            <div>${field('nome', 'Nome')}</div>
            <div>${field('veiculo', 'Ve&iacute;culo')}</div>
            <div>${field('email', 'E-mail', 'email')}</div>
            <div>${field('telefone', 'Telefone', 'tel')}</div>
            <div>${field('tipo', 'Tipo de solicita&ccedil;&atilde;o', 'text', ['Entrevista', 'Visita técnica', 'Credenciamento', 'Informações'])}</div>
            <div>${field('editoria', 'Editoria (opcional)', 'text', null, false)}</div>
            
            <div style="grid-column: 1 / -1;">${field('prazo', 'Prazo de fechamento', 'date', null, false)}</div>
            <div style="grid-column: 1 / -1; margin-bottom: 10px;">${field('mensagem', 'Mensagem', 'textarea')}</div>
            
            <div style="grid-column: 1 / -1;">
              <input type="text" name="_gotcha_honey" style="display:none !important; opacity:0; position:absolute; left:-9999px;" tabindex="-1" autocomplete="off" aria-hidden="true">
              <label class="check full" style="display: flex; gap: 10px; margin-bottom: 20px; align-items: center;"><input type="checkbox" name="consentimento" required><span style="font-size: 13px;">Autorizo o uso dos dados informados para atendimento desta pauta e li a <a href="#privacidade" target="_blank" rel="noopener">política de privacidade</a>.</span></label>
              <div class="form-actions full" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 20px; flex-direction: row-reverse;">
                <button class="button" type="submit" style="background-color: #1B8F3A !important; color: #fff !important; border: none;">Enviar solicita&ccedil;&atilde;o &nearr;</button>
                <p class="form-note full" style="margin: 0; color: #666; font-size: 14px;">O envio ser&aacute; confirmado nesta p&aacute;gina.</p>
              </div>
              <p class="form-status" role="status"></p>
            </div>
          </form>
        </div>
      </section>
      <style>
        #assessoria .field.full, #assessoria .check.full { grid-column: 1 / -1; }
      </style>
    `;

    // Videos: lista do canal do YouTube (config.videos). O video so carrega quando a pessoa clica.
    const vids = (config.videos || []).filter(v => v && /^[\w-]{11}$/.test(v.id));
    const videosHtml = vids.length ? `
      <section id="videos-secao" class="wrap" style="padding-top: 20px; padding-bottom: 60px; margin-bottom: 60px;">
        <div style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 20px; margin-bottom: 30px;">
          <div style="flex: 1 1 400px;">
            ${heading('IMPRENSA', 'V&iacute;deos', 'V&iacute;deos oficiais do parque, publicados no canal do YouTube.')}
          </div>
          ${config.youtube ? `<a class="inline-link" href="${esc(config.youtube)}" target="_blank" rel="noopener" style="color: #1B8F3A; font-weight: bold; font-size: 14px;">Ver canal no YouTube &nearr;</a>` : ''}
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 30px;">
          ${vids.map(v => `
            <article>
              <button type="button" class="yt-card" data-yt="${esc(v.id)}" aria-label="Assistir: ${esc(v.titulo || '')}" style="display:block; position:relative; width:100%; aspect-ratio:16/9; padding:0; border:0; border-radius:8px; overflow:hidden; background:#0d2b4d; cursor:pointer; margin-bottom:15px;">
                <img src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy" style="width:100%; height:100%; object-fit:cover; display:block;">
                <span aria-hidden="true" style="position:absolute; left:50%; top:50%; width:64px; height:64px; margin:-32px 0 0 -32px; border-radius:50%; background:rgba(255,255,255,.92); display:flex; align-items:center; justify-content:center;"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="#0d2b4d"/></svg></span>
                ${v.duracao ? `<span style="position:absolute; right:10px; bottom:10px; background:rgba(13,43,77,.85); color:#fff; font-size:12px; font-weight:bold; padding:3px 7px; border-radius:4px;">${esc(v.duracao)}</span>` : ''}
              </button>
              <h4 style="font-size: 18px; color: var(--navy); margin-bottom: 5px;">${esc(v.titulo || '')}</h4>
              <p style="color: #666; font-size: 13px; margin: 0;">YouTube &middot; Parque Novo Mato Grosso</p>
            </article>`).join('')}
        </div>
      </section>` : '';

    return introHtml + newsHtml + galleryHtml + videosHtml + footerHtml;
  }
  
  // Corpo da matéria (31/12/2026): texto, foto no meio do texto, assinatura e fotos do fim.
  // n.fotos = [{ src, legenda }]: a 1ª entra depois do 2º parágrafo, as outras vão para o fim.
  function newsCorpo(n) {
    const pars = (Array.isArray(n.fullText) && n.fullText.length ? n.fullText : [n.description]).filter(Boolean);
    const fotos = (Array.isArray(n.fotos) ? n.fotos : []).filter((f) => f && f.src);
    const grupo = 'noticia-' + n.id;
    const botao = (f, i) => `<button type="button" class="lb-trigger" data-lb="${esc(grupo)}" data-lb-src="${esc(asset(f.src))}" data-lb-title="${esc(n.title || 'Imagem')}" data-lb-caption="${esc(f.legenda || '')}" aria-label="Ampliar foto ${i + 1}"><img src="${esc(asset(f.src))}" alt="${esc(f.legenda || n.title || 'Foto')}" loading="lazy"></button>`;
    const figura = (f, i) => `<figure class="news-figure">${botao(f, i)}${f.legenda ? `<figcaption>${esc(f.legenda)}</figcaption>` : ''}</figure>`;
    const depoisDe = Math.min(1, pars.length - 1);
    let html = pars.map((p, i) => `<p>${esc(p)}</p>` + (fotos.length && i === depoisDe ? figura(fotos[0], 0) : '')).join('');
    if (!pars.length && fotos.length) html += figura(fotos[0], 0);
    const a = n.assinatura || {};
    if (a.nome || a.cargo) html += `<div class="news-assinatura">${a.nome ? `<strong>${esc(a.nome)}</strong>` : ''}${a.cargo ? `<span>${esc(a.cargo)}</span>` : ''}</div>`;
    const resto = fotos.slice(1);
    if (resto.length === 1) html += `<div class="news-fotos"><span class="kicker">Foto da matéria</span>${figura(resto[0], 1)}</div>`;
    else if (resto.length > 1) html += `<div class="news-fotos"><span class="kicker">Fotos da matéria</span><div class="news-fotos-grid">${resto.map((f, i) => botao(f, i + 1)).join('')}</div></div>`;
    return html;
  }

  function newsArticle(id) {
    const n = data.news?.find(x => x.id === id);
    if (!n) return notFound();

    // Make hero image clickable if we can't find a gallery, otherwise just show it
    const hero = `<section class="space-hero news-hero" style="min-height: 60vh; padding-top: 140px; cursor: zoom-in;" data-lb-hero="noticia-${esc(n.id)}" data-lb-src="${esc(asset(n.image))}" data-lb-title="${esc(n.title)}" data-lb-caption="${esc(n.source ? 'Fonte: ' + n.source : '')}"><img src="${asset(n.image)}" alt="${esc(n.title)}"><div class="space-hero-copy" style="padding-top: 0;">${crumb(`<a href="#imprensa">Imprensa</a> / ${esc(n.title)}`)}<span class="kicker">${esc(n.category)} &middot; ${fmt(n.date)}</span><h1>${esc(n.title)}</h1><p class="image-note">Fonte: ${esc(n.source)}</p></div></section>`;

    // Try to find related space
    const relatedSpace = (n.spaceId && data.spaces.find(s => s.id === n.spaceId)) || data.spaces.find(s => (s.gallery || []).includes(n.image) || s.image === n.image) || data.spaces.find(s => normal(n.title).includes(normal(s.name)));
    
    // Try to find related events
    const relatedEvents = data.events ? data.events.filter(e => (e.category || e.categoria || "").toLowerCase().includes((n.category || "").toLowerCase()) || (e.title || e.name || "").toLowerCase().includes((n.category || "").toLowerCase())).slice(0, 2) : [];
    
    // If news has its own gallery, or if we can borrow the space's gallery
    const gallery = n.gallery || (relatedSpace ? relatedSpace.gallery : null);

    return (
      hero +
      `<section class="wrap detail-layout">
        <article class="prose news-prose">${newsCorpo(n)}</article>
        <aside class="detail-aside">
          <span class="kicker">ASSESSORIA DE IMPRENSA</span>
          <h3>Fale com a equipe.</h3>
          <p>Solicite credenciamento, entrevistas ou informa&ccedil;&otilde;es detalhadas sobre as coberturas e obras do parque.</p>
          <a class="button" href="#imprensa">Acessar portal <span>&nearr;</span></a>
          
          ${relatedSpace ? `
            <div style="margin-top: 40px; padding-top: 30px; border-top: 1px solid #bdcbd6;">
              <span class="kicker">ESPA&Ccedil;O RELACIONADO</span>
              <h3 style="margin: 10px 0;">${esc(relatedSpace.name)}</h3>
              <p>${esc(relatedSpace.tagline)}</p>
              <a class="text-link" href="#espaco/${relatedSpace.id}">Conhecer espa&ccedil;o &nearr;</a>
            </div>
          ` : ''}
          
          ${relatedEvents.length ? `
            <div style="margin-top: 40px; padding-top: 30px; border-top: 1px solid #bdcbd6;">
              <span class="kicker">AGENDA</span>
              <h3 style="margin: 10px 0;">Pr&oacute;ximos eventos</h3>
              <ul style="list-style:none; padding:0; margin:0;">
                ${relatedEvents.map(e => `<li style="margin-bottom: 15px;"><strong style="display:block; color:var(--navy);">${esc(e.title || e.name)}</strong><small style="color:#666;">${fmt(e.date)}</small></li>`).join('')}
              </ul>
              <a class="text-link" href="#agenda">Ver agenda completa &nearr;</a>
            </div>
          ` : ''}
        </aside>
      </section>
      
      ${gallery && gallery.length > 0 ? `
        <section class="wrap detail-gallery" style="margin-top: 20px;">
          <div class="related-header"><h2>Galeria de fotos</h2></div>
          <div class="space-photo-grid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap:16px; margin-bottom: 60px;">
            ${gallery.map((img, i) => lbThumb(img, 'noticia-' + n.id, n.title, i)).join('')}
          </div>
        </section>
      ` : ''}
      `
    );
  }

  window.toggleMoreNews = function() {
    const el = document.getElementById('more-news-container');
    const btn = document.getElementById('more-news-btn');
    if (el) el.style.display = 'grid';
    if (btn) btn.style.display = 'none';
  };

  function updateNews() {
    if (!data.news || !data.news.length) return;

    const sortedNews = [...data.news].sort((a, b) => new Date(b.date) - new Date(a.date));

    const validCategories = [...new Set(sortedNews.map(n => n.category))];
    const categories = ['Todos', ...validCategories];
    
    const filtersContainer = document.getElementById('news-filters');
    if (filtersContainer) {
      filtersContainer.innerHTML = filters(categories, state.newsFilter, 'not&iacute;cias');
    }

    const filteredNews = sortedNews.filter((n) => state.newsFilter === 'Todos' || state.newsFilter === n.category);

    const resultsContainer = document.getElementById('news-results');
    if (!resultsContainer) return;

    if (filteredNews.length === 0) {
      resultsContainer.innerHTML = '<p>Nenhuma mat&eacute;ria encontrada.</p>';
      return;
    }

    const featured = filteredNews[0];
    const rest = filteredNews.slice(1);
    const firstFour = rest.slice(0, 4);
    const hidden = rest.slice(4);

    let html = `
      <div class="featured-news" style="display: flex; flex-wrap: wrap; gap: 30px; margin-bottom: 40px; background: #fff; border: 1px solid #bdcbd6; border-radius: 12px; overflow: hidden;">
        <div style="flex: 1 1 400px; min-height: 300px;">
          <img src="${asset(featured.image)}" alt="${esc(featured.title)}" style="width: 100%; height: 100%; object-fit: cover;">
        </div>
        <div style="flex: 1 1 400px; padding: 40px; display: flex; flex-direction: column; justify-content: center;">
          <div style="margin-bottom: 15px;">
            <span style="background: #1B8F3A; color: white; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; text-transform: uppercase; margin-right: 10px;">Mais recente</span>
            <span class="kicker" style="color: #666;">${esc(featured.category)} &middot; ${fmt(featured.date)} &middot; ${esc(featured.source)}</span>
          </div>
          <h3 style="font-size: 28px; margin-bottom: 15px; color: var(--navy);">${esc(featured.title)}</h3>
          <p style="color: #666; margin-bottom: 25px;">${esc(featured.description)}</p>
          <a href="#noticia/${featured.id}" style="color: #1B8F3A; font-weight: bold; text-decoration: none;">Ler mat&eacute;ria completa &rarr;</a>
        </div>
      </div>
    `;

    if (firstFour.length > 0) {
      html += `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 30px;">`;
      
      const renderCard = (n) => `
        <article style="display: flex; flex-direction: column; gap: 15px;">
          <div style="border-radius: 8px; overflow: hidden; aspect-ratio: 16/9;">
            <img src="${asset(n.image)}" alt="${esc(n.title)}" style="width: 100%; height: 100%; object-fit: cover;">
          </div>
          <div>
            <div class="kicker" style="color: #666; margin-bottom: 8px;">${esc(n.category)} &middot; ${fmt(n.date)}</div>
            <h4 style="font-size: 18px; margin-bottom: 15px; color: var(--navy);">${esc(n.title)}</h4>
            <a href="#noticia/${n.id}" style="color: #1B8F3A; font-weight: bold; text-decoration: none; font-size: 14px;">Ler mat&eacute;ria completa &rarr;</a>
          </div>
        </article>
      `;

      html += firstFour.map(renderCard).join('');
      html += `</div>`;

      if (hidden.length > 0) {
        html += `
          <div style="text-align: center; margin-top: 40px;">
            <button id="more-news-btn" class="button light" onclick="toggleMoreNews()" style="background: white; border: 1px solid #bdcbd6; border-radius: 100px; padding: 10px 20px;">Ver mais not&iacute;cias (${hidden.length})</button>
          </div>
          <div id="more-news-container" style="display: none; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 30px; margin-top: 40px;">
            ${hidden.map(renderCard).join('')}
          </div>
        `;
      }
    }

    resultsContainer.innerHTML = html;
  }

  function updateImprensaGallery() {
    const resultsContainer = document.getElementById('gallery-albums');
    if (!resultsContainer || !data.gallery) return;

    const imagesWithIndex = data.gallery.map((g, i) => ({...g, originalIndex: i}));
    const albums = {};
    imagesWithIndex.forEach(img => {
      const space = img.title || 'Geral';
      if (!albums[space]) albums[space] = [];
      albums[space].push(img);
    });

    let html = `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 30px;">`;
    const nomesAlbuns = Object.keys(albums);
    nomesAlbuns.slice(0, 6).forEach(space => {
      const imgs = albums[space];
      const mainImg = imgs[0];
      const smallImgs = imgs.slice(1, 3);
      const remaining = imgs.length - 3;

      let mosaicHtml = `
        <div style="display: flex; gap: 4px; height: 200px; border-radius: 8px; overflow: hidden; margin-bottom: 15px; cursor: pointer;" onclick="showPhoto(${mainImg.originalIndex})">
          <div style="flex: 2; height: 100%;">
            <img src="${asset(mainImg.image)}" alt="${esc(mainImg.title)}" style="width: 100%; height: 100%; object-fit: cover;">
          </div>
      `;

      if (smallImgs.length > 0) {
        mosaicHtml += `<div style="flex: 1; display: flex; flex-direction: column; gap: 4px; height: 100%;">`;
        smallImgs.forEach((img, idx) => {
          const isLast = idx === 1;
          mosaicHtml += `
            <div style="flex: 1; position: relative; height: ${smallImgs.length === 1 ? '100%' : 'calc(50% - 2px)'};">
              <img src="${asset(img.image)}" alt="${esc(img.title)}" style="width: 100%; height: 100%; object-fit: cover;">
              ${isLast && remaining > 0 ? `<div style="position: absolute; inset: 0; background: rgba(13, 43, 77, 0.7); color: white; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: bold;">+${remaining}</div>` : ''}
            </div>
          `;
        });
        mosaicHtml += `</div>`;
      }
      mosaicHtml += `</div>`;

      const creditText = mainImg.credit ? esc(mainImg.credit) : 'Divulgação PNMT';
      html += `
        <article>
          ${mosaicHtml}
          <h4 style="font-size: 18px; color: var(--navy); margin-bottom: 5px;">${esc(space)}</h4>
          <p style="color: #666; font-size: 13px; margin-bottom: 10px;">${imgs.length} imagens &middot; ${creditText}</p>
          <button class="inline-link" onclick="showPhoto(${mainImg.originalIndex})" style="color: #1B8F3A; font-weight: bold; font-size: 14px; background: none; border: none; padding: 0; cursor: pointer;">Ver álbum &nearr;</button>
        </article>
      `;
    });
    html += `</div>`;
    if (nomesAlbuns.length > 6) html += `<div class="press-albums-more"><a class="button secondary" href="#galeria">Ver todos os ${nomesAlbuns.length} álbuns na Galeria ↗</a></div>`;
    resultsContainer.innerHTML = html;
  }

  function gallery() {
    return (
      intro(esc(T('galeria.titulo')), esc(T('galeria.subtitulo')), 'Galeria de fotos', T('galeria.foto')) +
      `<section class="wrap">${filters(['Todos', ...galeriaAmbientes().map((a) => a.nome)], state.galleryFilter, 'galeria')}<div id="gallery-results" aria-live="polite"></div><div class="gallery-more" id="gallery-more" hidden></div><div class="section-bottom"><p>Fotografias e perspectivas identificadas. Créditos e fontes acompanham cada imagem.</p><a class="text-link" href="#imprensa">Acesse o kit de imprensa ↗</a></div>${newsletter('galeria')}</section>`
    );
  }

  

  // Galeria por ambiente: cada ambiente reúne as mesmas fotos da aba Fotos da página do espaço
  // (o álbum do espaço é a foto da galeria cujo título é o nome do espaço).
  const GALERIA_AMBIENTES = [
    ['Autódromo Internacional', 'autodromo'], ['Motocross', 'motocross'], ['Kartódromo', 'kartodromo'], ['Pista BMX', 'bmx'],
    ['Complexo de Skate', 'skate-park'], ['Wake Park', 'wake-park'], ['Quadras de Areia', 'arenas-beach'], ['Parque da Família', 'parque-da-familia'],
    ['Vila das Nações', 'vila-das-nacoes'], ['Roda-Gigante', 'roda-gigante'], ['Árvore da Vida', 'arvore-da-vida'], ['Splash Parque', 'splash-parque'],
    ['Praça de Alimentação', 'praca-de-alimentacao'], ['Arena Show', 'arena-show'], ['Centro de Eventos', 'centro-de-eventos'], ['Casa Cuiabana', 'casa-cuiabana'],
    ['AgroPlace', 'agroplace'], ['Museus', 'museus'], ['Circo do Futuro', 'circo-do-futuro'],
  ];

  function galeriaAmbientes() {
    const ordemFoto = (g) => (g.category === 'Projeto' ? 2 : g.category === 'Vista aérea' ? 1 : 0);
    const porNome = new Map();
    (data.gallery || []).forEach((g, index) => {
      if (!g || !g.image || !g.title) return;
      if (!porNome.has(g.title)) porNome.set(g.title, []);
      porNome.get(g.title).push({ ...g, index });
    });
    const conhecidos = GALERIA_AMBIENTES.map(([nome]) => nome);
    const nomes = [...conhecidos.filter((n) => porNome.has(n)), ...[...porNome.keys()].filter((n) => !conhecidos.includes(n))];
    return nomes.map((nome) => {
      const par = GALERIA_AMBIENTES.find(([n]) => n === nome);
      const fotos = porNome.get(nome).slice().sort((a, b) => ordemFoto(a) - ordemFoto(b) || a.index - b.index);
      return { nome, rota: par ? par[1] : '', fotos };
    });
  }

  function updateGallery() {
    const alvo = document.getElementById('gallery-results');
    if (!alvo) return;
    const ambientes = galeriaAmbientes();
    if (state.galleryFilter !== 'Todos' && !ambientes.some((a) => a.nome === state.galleryFilter)) state.galleryFilter = 'Todos';
    const more = document.getElementById('gallery-more');
    if (more) more.hidden = true;
    const item = (g) =>
      `<button class="gallery-item" data-photo="${g.index}" aria-label="Ampliar ${esc(g.title)}"><img loading="lazy" src="${asset(g.image)}" alt="${esc(g.title)}"><strong>${esc(g.title)} ↗</strong><small>${esc([g.type, g.credit].filter(Boolean).join(' · '))}</small></button>`;
    const cabeca = (a) =>
      `<div class="gal-amb-head"><div><h2>${esc(a.nome)}</h2><span>${a.fotos.length} ${a.fotos.length === 1 ? 'foto' : 'fotos'}</span></div>${a.rota ? `<a class="text-link" href="#espaco/${a.rota}">Conhecer o espaço ↗</a>` : ''}</div>`;
    const POR_AMBIENTE = 6;
    if (state.galleryFilter === 'Todos') {
      alvo.innerHTML = ambientes
        .map((a) => `<section class="gal-amb">${cabeca(a)}<div class="gallery-grid">${a.fotos.slice(0, POR_AMBIENTE).map(item).join('')}</div>${a.fotos.length > POR_AMBIENTE ? `<button type="button" class="button secondary gal-amb-mais" data-filter="galeria" data-value="${esc(a.nome)}">Ver as ${a.fotos.length} fotos de ${esc(a.nome)}</button>` : ''}</section>`)
        .join('');
    } else {
      const a = ambientes.find((x) => x.nome === state.galleryFilter);
      alvo.innerHTML = `<section class="gal-amb">${cabeca(a)}<div class="gallery-grid">${a.fotos.map(item).join('')}</div><button type="button" class="button secondary gal-amb-mais" data-filter="galeria" data-value="Todos">← Ver todos os ambientes</button></section>`;
      const top = alvo.getBoundingClientRect().top + window.scrollY - 180;
      if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
    }
  }

  // === VISITAS ===
  function visits() {
    return (
      intro(esc(T('visitar.titulo')), esc(T('visitar.subtitulo')), 'Quero visitar', T('visitar.foto')) +
      `<section class="wrap">${heading('VISITAS GUIADAS', 'Um roteiro.<br>Muitas descobertas.', 'Acompanhamento da nossa equipe do começo ao fim, pelas principais estruturas e áreas liberadas.')}<div class="service-cards"><article class="service-card"><span class="kicker">GRUPOS ESCOLARES</span><h3>Uma aula a céu aberto.</h3><p>Estudantes do ensino fundamental, médio e técnico percorrem o parque com foco em arquitetura, sustentabilidade, agro, esporte e cultura.</p><p>AgroPlace, museus e grandes estruturas compõem a proposta de roteiro, conforme liberação das áreas e faixa etária.</p></article><article class="service-card"><span class="kicker">GRUPOS DE TURISMO</span><h3>Mato Grosso em um só lugar.</h3><p>Operadoras, agências e caravanas encontram um roteiro que reúne atrações do estado dentro do mesmo complexo.</p><p>Mirantes, Vila das Nações, Casa Cuiabana e arenas, com paradas para foto e alimentação, conforme disponibilidade.</p></article><article class="service-card"><span class="kicker">GRUPOS CORPORATIVOS E TÉCNICOS</span><h3>Por dentro da operação.</h3><p>Empresas, entidades e delegações técnicas conhecem arenas, backstage, acessos, estacionamento e capacidade operacional.</p><p>A visita indicada para quem avalia realizar um evento no parque.</p></article></div></section><section class="related"><div class="wrap service-layout"><div class="service-copy"><span class="kicker">COMO FUNCIONA</span><h2>Simples de organizar.</h2><div class="service-steps"><p>Conte sobre o grupo e indique a data pretendida.</p><p>A equipe verifica disponibilidade, roteiro e grupo mínimo.</p><p>Com a confirmação, você recebe as orientações de acesso.</p></div><div class="faq">${[1, 2, 3].filter((n) => T('visitar.faq' + n + 'p')).map((n) => `<details${n === 1 ? ' open' : ''}><summary>${esc(T('visitar.faq' + n + 'p'))}</summary><p>${esc(T('visitar.faq' + n + 'r'))}</p></details>`).join('')}</div></div><div class="service-form"><h3>Planeje sua visita.</h3><p>A solicitação está sujeita à confirmação de data e roteiro pela equipe.</p><form data-form="visita">${field('nome', 'Nome do responsável')}${field('instituicao', 'Instituição ou empresa', 'text', null, false)}${field('grupo', 'Tipo de grupo', 'text', ['Escolar', 'Turismo', 'Corporativo ou técnico'])}${field('quantidade', 'Quantidade de pessoas', 'number')}${field('faixaEtaria', 'Faixa etária', 'text', null, false)}${field('data', 'Data pretendida', 'date')}${field('telefone', 'Telefone', 'tel')}${field('email', 'E-mail', 'email')}<div class="full">${field('observacoes', 'Observações', 'textarea', null, false)}</div>${formEnd('visita', 'Agendar minha visita')}</form></div></div></section>`
    );
  }

  // === EVENTOS & CONTATO ===
    function eventForm() {
    const eventSpaces = [
      { id: 'orientacao', name: '- Preciso de orienta\u00e7\u00e3o da equipe -' },
      { id: 'arena-show', name: 'Arena Show' },
      { id: 'centro-de-eventos', name: 'Centro de Eventos' },
      { id: 'autodromo', name: 'Aut\u00f3dromo Internacional' },
      { id: 'circo-do-futuro', name: 'Teatro de Arena / Circo do Futuro' },
      { id: 'agroplace', name: 'AgroPlace' },
      { id: 'arenas-beach', name: 'Quadras de Areia' },
      { id: 'skate-park', name: 'Complexo de Skate' },
      { id: 'kartodromo', name: 'Kart\u00f3dromo' },
      { id: 'outro', name: 'Outro espa\u00e7o do parque' },
    ];
    return '<div class="service-form"><h3>Vamos construir seu evento.</h3><form data-form="evento">' + field('nome', 'Nome') + field('empresa', 'Empresa ou institui\u00e7\u00e3o', 'text', null, false) + field('telefone', 'Telefone', 'tel') + field('email', 'E-mail', 'email') + field('tipo', 'Tipo de evento', 'text', ['Show', 'Feira', 'Congresso ou conven\u00e7\u00e3o', 'Competi\u00e7\u00e3o esportiva', 'Encontro corporativo', 'Outro']) + field('espaco', 'Espa\u00e7o desejado', 'text', eventSpaces, false) + field('publico', 'P\u00fablico estimado', 'number', null, false) + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:15px;" class="full">' + field('data_evento_inicio', 'Data do evento (in\u00edcio)', 'date') + field('data_evento_fim', 'Data do evento (fim)', 'date') + '</div><details class="full form-details"><summary>J\u00e1 sabe as datas de montagem e desmontagem? <small>(opcional)</small></summary><div style="display:grid;grid-template-columns:1fr 1fr;gap:15px;">' + field('data_mob_inicio', 'Montagem (in\u00edcio)', 'date', null, false) + field('data_mob_fim', 'Montagem (fim)', 'date', null, false) + field('data_desmob_inicio', 'Desmontagem (in\u00edcio)', 'date', null, false) + field('data_desmob_fim', 'Desmontagem (fim)', 'date', null, false) + '</div></details><div class="full">' + field('mensagem', 'Conte sobre o evento', 'textarea', null, false) + '</div>' + formEnd('evento', 'Enviar solicita\u00e7\u00e3o') + '</form></div>';
  }

  // === MAPA INTERATIVO (PÁGINA DEDICADA) ===
  function mapPage() {
    return `<section class="map-page-section">
      <div class="map-page-header">
        ${crumb('Mapa Interativo')}
        <div class="map-page-title-row">
          <div>
            <h1>Explore o Parque em Perspectiva</h1>
            <p>Visualizador interativo em 2.5D baseado na Planta de Implantação Oficial R81 · 500 Hectares em Cuiabá-MT</p>
          </div>
          <div class="map-page-top-actions">
            <a href="#espacos" class="button secondary">Catálogo de Espaços</a>
            <a href="#contato?tipo=evento" class="button cta-primary">Realize seu evento</a>
          </div>
        </div>
      </div>
      <div class="map-interactive-container" id="map-interactive-container"></div>
    </section>`;
  }

  function eventMapCard() {
    return `
      <div class="event-map-card">
        <div class="event-map-header">
          <div class="event-map-kicker-row">
            <span class="event-map-badge">EXPLORE O PARQUE</span>
            <span class="event-map-live-tag"><span class="event-map-live-dot"></span> MAPA 3D</span>
          </div>
          <h3>Mapa geral do parque</h3>
          <p>Conheça a distribuição dos polos de eventos, shows, convenções e competições.</p>
        </div>

        <a href="#mapa" class="event-map-preview" title="Abrir visualizador interativo em perspectiva 3D" aria-label="Abrir mapa interativo do Parque Novo Mato Grosso">
          <img src="assets/aerial-real.jpg" alt="Fotografia aérea do Parque Novo Mato Grosso" loading="lazy" width="600" height="400">
          
          <div class="event-map-overlay">
            <span class="event-map-overlay-btn">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
              Explorar Mapa Interativo 3D
            </span>
          </div>
        </a>

        <div class="event-venues-pills">
          <div class="venue-pill">
            <span class="venue-pill-icon">🏟️</span>
            <div class="venue-pill-info">
              <span class="venue-pill-name">Arena Show</span>
              <span class="venue-pill-cap">Shows e grandes festivais</span>
            </div>
          </div>
          <div class="venue-pill">
            <span class="venue-pill-icon">🏛️</span>
            <div class="venue-pill-info">
              <span class="venue-pill-name">Centro de Eventos</span>
              <span class="venue-pill-cap">Feiras, congressos e convenções</span>
            </div>
          </div>
          <div class="venue-pill">
            <span class="venue-pill-icon">🏎️</span>
            <div class="venue-pill-info">
              <span class="venue-pill-name">Autódromo</span>
              <span class="venue-pill-cap">4.500 m · homologado pela FIA</span>
            </div>
          </div>
        </div>

        <div class="event-map-footer">
          <a href="#mapa" class="event-map-cta-btn">
            <span>Explorar no Mapa 3D</span>
            <span class="arrow">→</span>
          </a>
          <a href="${config.map}" target="_blank" rel="noopener" class="event-map-geo-link" title="Abrir localização no Google Maps">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            <span>Avenida Parque Novo Mato Grosso, s/n, Cuiabá-MT · Como chegar</span>
          </a>
        </div>
      </div>
    `;
  }

  function contact(event = false) {
    return (
      intro(
        esc(event ? T('contato.tituloEvento') : T('contato.titulo')),
        esc(T('contato.subtitulo')),
        'Contato',
        T('contato.foto')
      ) +
      `<section class="wrap" style="padding-bottom:0"><span class="kicker">COMO PODEMOS AJUDAR?</span><div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:14px"><button class="button" type="button" onclick="var f=document.querySelector('.service-form');window.scrollTo({top:f.getBoundingClientRect().top+window.scrollY-170,behavior:'smooth'})">Quero realizar um evento</button><a class="button secondary" href="#imprensa">Sou da imprensa</a><a class="button secondary" href="#outros-assuntos">Outros assuntos</a></div></section><section class="wrap service-layout"><div class="service-copy"><span class="kicker">QUERO REALIZAR MEU EVENTO</span><h2>Shows, feiras,<br>competições e<br>grandes encontros.</h2><p>Conte o que você quer fazer. A nossa equipe retorna com a melhor estrutura para o seu formato, do espaço à operação.</p><p>Se preferir, escreva para <a href="mailto:comunicacao@parquenovomt.com" style="font-weight:600;text-decoration:underline">comunicacao@parquenovomt.com</a>.</p></div>${eventForm()}<div class="service-map">${eventMapCard()}</div></section><section class="wrap" style="padding-top:0"><h2>Outros caminhos.</h2><div class="contact-paths"><a href="#visitar"><h3>Quero visitar o parque.</h3><p>Visitas guiadas para grupos escolares, de turismo e corporativos.</p><span>Ir para visitas ↗</span></a><a href="#imprensa"><h3>Pauta e entrevista.</h3><p>Solicitações da imprensa e acesso ao material oficial.</p><span>Ir para imprensa ↗</span></a><a href="#outros-assuntos"><h3>Vamos conversar.</h3><p>Fornecedores, propostas comerciais, parcerias e assuntos institucionais.</p><span>Outros assuntos ↗</span></a></div></section>`
    );
  }

  function otherContact() {
    return (
      intro('Vamos conversar.', 'Fornecedores, parcerias e institucional.', 'Outros assuntos') +
      `<section class="wrap service-layout"><div class="service-copy"><h2>Novas conexões<br>começam aqui.</h2><p>Propostas comerciais, parcerias e assuntos institucionais também chegam por este canal.</p>${external(config.instagram, 'Acompanhe o parque')}</div><div class="service-form"><h3>Como podemos ajudar?</h3><form data-form="contato">${field('nome', 'Nome')}${field('empresa', 'Empresa ou instituição', 'text', null, false)}${field('telefone', 'Telefone', 'tel')}${field('email', 'E-mail', 'email')}${field('assunto', 'Assunto', 'text', ['Fornecedor', 'Parceria', 'Institucional', 'Outro'])}<div class="full">${field('mensagem', 'Mensagem', 'textarea')}</div>${formEnd('contato', 'Enviar solicitação')}</form></div></section>`
    );
  }

  // === TRABALHE CONOSCO / VAGAS ===
  function careers() {
    const jobs = window.PNMT_CONTENT.jobs || [];
    const activeJobs = jobs.filter(j => j.status !== 'encerrada');
    const jobsCount = activeJobs.length;

    const jobOptions = ['Banco de talentos (candidatura espontânea)', ...activeJobs.map(j => j.title)];

    const areaOptions = [
      'Operações e Produção de Eventos',
      'Engenharia, Elétrica e Manutenção Predial',
      'Hospitalidade, Recepção e Atendimento',
      'Comunicação, Mídia e Marketing',
      'Administrativo, Suprimentos e Financeiro',
      'Sustentabilidade e Paisagismo',
      'Segurança Operacional e Patrimonial',
      'Outra área de atuação',
    ];

    window.scrollToForm = function(vaga, slug) {
      const select = document.querySelector('[name=vaga_interesse]');
      if (select) {
        select.value = vaga;
        select.dispatchEvent(new Event('change'));
      }
      document.getElementById('cadastro-vagas').scrollIntoView({behavior:'smooth'});
    };

    window.handleFileChange = function(input) {
      const area = document.getElementById('cv-drop-area');
      const text = document.getElementById('cv-text');
      const error = document.getElementById('cv-error');
      error.style.display = 'none';
      area.classList.remove('has-file');
      area.classList.remove('invalid-file');

      if (input.files && input.files.length > 0) {
        const file = input.files[0];
        const sizeMB = file.size / 1024 / 1024;
        const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        const ext = file.name.split('.').pop().toLowerCase();
        const validExts = ['pdf', 'doc', 'docx'];

        if (!validTypes.includes(file.type) && !validExts.includes(ext)) {
           error.textContent = 'Formato inválido. Por favor, envie PDF, DOC ou DOCX.';
           error.style.display = 'block';
           input.value = '';
           text.innerHTML = 'Arraste seu currículo aqui ou clique para escolher';
           return;
        }
        if (sizeMB > 3) {
           error.textContent = 'O arquivo é muito grande. O limite é 3 MB.';
           error.style.display = 'block';
           input.value = '';
           text.innerHTML = 'Arraste seu currículo aqui ou clique para escolher';
           return;
        }

        text.innerHTML = '<strong>' + file.name + '</strong> anexado.';
        area.classList.add('has-file');
      } else {
        text.innerHTML = 'Arraste seu currículo aqui ou clique para escolher';
      }
    };

        async function enviarCandidaturaEmail(fields) {
      const fileInput = document.getElementById('cv-file');
      const file = fileInput && fileInput.files && fileInput.files[0];
      let cv = null;
      if (file) {
        const data = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result).split(',')[1]);
          r.onerror = reject;
          r.readAsDataURL(file);
        });
        cv = { name: file.name, type: file.type, data };
      }
      const resp = await fetch('/api/candidatura', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields, cv }) });
      const out = await resp.json().catch(() => ({}));
      if (!resp.ok || !out.ok) throw new Error(out.error || 'Falha no envio');
    }

    window.submitCareerForm = async function(btn) {
      const form = btn.closest('form');
      form.classList.add('was-validated');
      
      if (!form.reportValidity()) return;

      const fileInput = document.getElementById('cv-file');
      const linkedinInput = form.querySelector('[name=linkedin]');
      const linkedin = linkedinInput.value.trim();
      const cvArea = document.getElementById('cv-drop-area');
      
      if (!fileInput.files.length && !linkedin) {
        cvArea.classList.add('invalid-file');
        linkedinInput.style.borderColor = '#d32f2f';
        cvArea.scrollIntoView({behavior:'smooth', block: 'center'});
        return;
      }
      cvArea.classList.remove('invalid-file');
      linkedinInput.style.borderColor = '';
      
      const kind = form.dataset.form;
      const fields = Object.fromEntries(new FormData(form).entries());
      
      if (fields._gotcha_honey) {
        form.reset();
        return;
      }
      delete fields._gotcha_honey;
      delete fields.cv_file;

      for (const [key, value] of Object.entries(fields)) {
        if (typeof value === 'string') fields[key] = value.trim().slice(0, 4000);
      }

      const endpoint = typeof config !== 'undefined' && config.formsEndpoint ? config.formsEndpoint : null;
      
      const payload = {
        kind,
        submittedAt: new Date().toISOString(),
        fields,
      };

      const vaga = form.querySelector('[name=vaga_interesse]').value;
      btn.disabled = true;
      const origText = btn.innerHTML;
      btn.innerHTML = 'Enviando...';
      
      try {
         await enviarCandidaturaEmail(fields);
         if (!endpoint) {
           throw new Error('Envio nao configurado');
         }
         
         if (endpoint === '__supabase__' && window.PNMT_SUPABASE) {
           const result = await window.PNMT_SUPABASE.submitForm(payload);
           if (!result.ok) throw new Error(result.error || 'Erro na submissão');
         } else {
           const res = await fetch(endpoint, {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify(payload)
           });
           if (!res.ok) throw new Error('Erro HTTP ' + res.status);
           const json = await res.json();
           if (json.ok === false) throw new Error(json.error || 'Erro na submissão');
         }
         
         document.getElementById('main-form-content').style.display = 'none';
         document.getElementById('form-success-screen').style.display = 'block';
         document.getElementById('form-success-vaga').textContent = vaga;
         form.reset();
         document.getElementById('cv-drop-area').classList.remove('has-file');
         document.getElementById('cv-text').innerHTML = 'Arraste seu currículo aqui ou clique para escolher';
         form.classList.remove('was-validated');
      } catch (e) {
         alert('Ocorreu um erro ao enviar. Tente novamente.');
      } finally {
         btn.disabled = false;
         btn.innerHTML = origText;
      }
    };

    const jobsHtml = jobs.map(job => {
      const isClosed = job.status === 'encerrada';
      const slug = job.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return `
        <article class="job-card ${isClosed ? 'closed' : ''}" id="vaga-${slug}">
          <div class="job-art-wrapper">
             ${job.image ? `<img src="${esc(job.image)}" alt="Vaga para ${esc(job.title)}" class="job-image" ${isClosed ? 'style="filter: grayscale(100%); opacity: 0.8;"' : ''}>` : `<div class="job-art-fallback"><span>Oportunidade de emprego</span><strong>${esc(job.title)}</strong></div>`}
             ${isClosed ? '<span class="closed-badge">Vaga encerrada</span>' : ''}
          </div>
          <div class="job-content">
            <h3 class="visually-hidden">${job.title}</h3>
            <div class="job-tags">
              <span class="job-badge" style="background: #e8f5e9; color: #1b8f3a;">${esc(job.type || 'Tempo integral')}</span>
              <span class="job-badge" style="background: #f0f4f8; color: #5a6c7d;">CLT (44h semanais)</span>
              <span class="job-badge" style="background: #f0f4f8; color: #5a6c7d;">Parque Novo Mato Grosso</span>
            </div>
            
            <div class="job-desc-wrapper">
              <p class="job-desc" style="white-space: pre-wrap;">${(job.description || '').split(/\n\s*\n/)[0].trim()}</p>
            </div>
            
            <button class="mobile-toggle-btn" style="display: none;" onclick="this.previousElementSibling.classList.toggle('expanded'); this.textContent = this.textContent === 'Ver detalhes' ? 'Ocultar detalhes' : 'Ver detalhes'">Ver detalhes</button>

            ${!isClosed ? `
            
            <button type="button" class="button job-apply-btn" onclick="window.scrollToForm('${job.title}', '${slug}')">Candidatar-se &rarr;</button>
            ` : `
            <button type="button" class="button light job-apply-btn" onclick="window.scrollToForm('Banco de talentos (candidatura espontânea)', null)">Cadastrar no Banco de Talentos &nearr;</button>
            `}
          </div>
        </article>
      `;
    }).join('');

    const css = `
      <style>
        .jobs-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 30px;
        }
        .job-card {
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          overflow: hidden;
          background: #fff;
          display: flex;
          flex-direction: column;
          transition: border-color 0.3s, background-color 0.3s;
        }
        .job-card.active-card {
          border-color: #1b8f3a;
          background-color: #f3faf5;
        }
        .job-art-wrapper {
          position: relative;
          aspect-ratio: 4 / 5;
        }
        .job-art-wrapper img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .closed-badge {
          position: absolute;
          top: 10px;
          right: 10px;
          background: #d32f2f;
          color: #fff;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: bold;
        }
        .job-content {
          padding: 20px;
          display: flex;
          flex-direction: column;
          flex: 1;
        }
        .visually-hidden {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          border: 0;
        }
        .job-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 15px;
        }
        .job-badge {
          font-size: 11px;
          font-weight: 600;
          padding: 4px 8px;
          border-radius: 4px;
        }
        .job-desc-wrapper {
          margin-bottom: 15px;
          flex: 1;
        }
        .job-desc {
          font-size: 14px;
          line-height: 1.5;
        }
        
        .job-apply-btn {
          width: 100%;
          text-align: center;
          display: block;
          margin-top: auto;
        }
        .how-it-works-cards {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin-top: 20px;
          margin-bottom: 40px;
        }
        .hiw-card {
          background: #f8fafc;
          padding: 24px;
          border-radius: 8px;
          display: flex;
          align-items: flex-start;
          gap: 15px;
        }
        .hiw-num {
          background: #1b2838; 
          color: #fff;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          font-weight: bold;
          flex-shrink: 0;
        }
        
        .cv-area {
          border: 2px dashed #cbd5e1;
          border-radius: 6px;
          padding: 30px 20px;
          text-align: center;
          background: #f8fafc;
          cursor: pointer;
          transition: all 0.2s;
        }
        .cv-area:hover, .cv-area.dragover {
          border-color: #1b8f3a;
          background: #f0fdf4;
        }
        .cv-area.has-file {
          border-color: #1b8f3a;
          border-style: solid;
        }
        .cv-area.invalid-file {
          border-color: #d32f2f;
        }

        .form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 15px;
          grid-column: 1 / -1;
        }
        .form-grid > .full {
          grid-column: 1 / -1;
        }
        
        @media (max-width: 1200px) {
          .jobs-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 768px) {
          .jobs-grid { grid-template-columns: 1fr; }
          .how-it-works-cards { grid-template-columns: 1fr; }
          .form-grid { grid-template-columns: 1fr; }
          
          .job-desc-wrapper {
            max-height: 80px;
            overflow: hidden;
            position: relative;
          }
          .job-desc-wrapper::after {
            content: '';
            position: absolute;
            bottom: 0;
            left: 0;
            width: 100%;
            height: 40px;
            background: linear-gradient(transparent, #fff);
          }
          .job-desc-wrapper.expanded {
            max-height: none;
          }
          .job-desc-wrapper.expanded::after {
            display: none;
          }
          .mobile-toggle-btn {
            display: block !important;
            background: none;
            border: none;
            color: #1b8f3a;
            text-decoration: underline;
            padding: 0;
            margin-bottom: 15px;
            cursor: pointer;
            font-weight: 500;
          }
        }
      </style>
    `;

    return css + 
      intro(esc(T('trabalhe.titulo')), esc(T('trabalhe.subtitulo')), 'Trabalhe Conosco', T('trabalhe.foto')).replace('</section>', 
      `<div style="display: flex; gap: 10px; flex-wrap: wrap; margin-top: 30px;">
          <button class="button" style="background-color: #1B8F3A; color: white; border: none; white-space: nowrap;${jobsCount ? '' : ' display:none;'}" onclick="document.querySelector('.jobs-board').scrollIntoView({behavior:'smooth'})">Ver vagas abertas (${jobsCount})</button>
          <button class="button light" style="white-space: nowrap; border: 1px solid white;" onclick="window.scrollToForm('Banco de talentos (candidatura espontânea)', null)">Cadastrar no Banco de Talentos &nearr;</button>
        </div></section>`) + 
      `<section class="wrap">
        <span class="kicker">COMO FUNCIONA</span>
        <h2>Talentos que movem grandes experiências.</h2>
        <div class="how-it-works-cards">
          <div class="hiw-card"><div class="hiw-num">1</div><p>Preencha seus dados de contato e trajetória profissional.</p></div>
          <div class="hiw-card"><div class="hiw-num">2</div><p>Indique sua área de interesse e adicione o link do seu LinkedIn ou currículo online.</p></div>
          <div class="hiw-card"><div class="hiw-num">3</div><p>Nosso time de Gente & Gestão entrará em contato quando surgirem vagas compatíveis com seu perfil.</p></div>
        </div>
      </section>
      <section class="wrap jobs-board" style="padding-top: 0;${jobsCount ? '' : ' display:none;'}">
        ${heading('OPORTUNIDADES', `${jobsCount} vagas abertas`, 'Oportunidades presenciais e operacionais em Cuiabá-MT.')}
        ${jobsCount > 0 ? `
          <div class="jobs-grid">
            ${jobsHtml}
          </div>
        ` : `
          <p>Não há vagas abertas no momento.</p>
        `}
      </section>
      <section class="related" id="cadastro-vagas">
        <div class="wrap service-layout">
          <div class="service-copy">
            <span class="kicker">BANCO DE TALENTOS</span>
            <h2>Cadastre seu currículo para novas oportunidades.</h2>
            <p>Mesmo que você não encontre uma vaga imediata para o seu perfil hoje, nosso banco de talentos é consultado continuamente à medida que novas fases e atrações entram em operação.</p>
            <hr style="margin: 30px 0; border: none; border-top: 1px solid #e2e8f0;" />
            <p style="font-size: 14px; color: #475569;">Todas as vagas do Parque Novo Mato Grosso seguem critérios de igualdade de oportunidades e respeito à diversidade.</p>
          </div>

          <div id="form-container" class="service-form" style="position: relative;">
            <div id="form-success-screen" style="display: none; text-align: center; padding: 40px 20px;">
                <div style="font-size: 48px; color: #1b8f3a; margin-bottom: 20px;">&#10004;</div>
                <h3 id="form-success-title">Candidatura enviada!</h3>
                <p style="font-weight: bold; margin: 15px 0;" id="form-success-vaga"></p>
                <p style="margin-bottom: 30px;" id="form-success-text">Nosso time de Gente & Gestão entrará em contato quando surgirem vagas compatíveis com seu perfil.</p>
                <button type="button" class="button light" onclick="document.getElementById('form-success-screen').style.display='none'; document.getElementById('main-form-content').style.display='block';">Voltar ao formulário</button>
            </div>
            
            <div id="main-form-content">
              <form data-form="trabalhe-conosco" onsubmit="return false;" novalidate>
                <div class="form-grid">
                  <div class="full">
                    ${field('vaga_interesse', 'Vaga de interesse', 'select', jobOptions)}
                  </div>
                  <div>${field('nome', 'Nome completo')}</div>
                  <div>${field('email', 'Seu melhor e-mail', 'email')}</div>
                  <div>${field('telefone', 'Telefone / WhatsApp', 'tel')}</div>
                  <div>${field('cidade', 'Cidade onde reside (ex: Cuiabá-MT)')}</div>
                  <div class="full">
                    ${field('area', 'Área de maior interesse', 'select', areaOptions)}
                  </div>
                  
                  <div class="full" style="margin-top: 15px;">
                    <label style="display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 8px;">
                      <span style="font-weight: bold;">Currículo (anexo)</span>
                      <span style="color: #1261A0; font-size: 13px; font-weight: 500;">Envie o anexo ou o link abaixo. Pelo menos um dos dois.</span>
                    </label>
                    <div class="cv-area" id="cv-drop-area" onclick="document.getElementById('cv-file').click()" ondragover="event.preventDefault(); this.classList.add('dragover')" ondragleave="this.classList.remove('dragover')" ondrop="event.preventDefault(); this.classList.remove('dragover'); document.getElementById('cv-file').files = event.dataTransfer.files; document.getElementById('cv-file').dispatchEvent(new Event('change'));">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1b8f3a" stroke-width="2" style="margin-bottom: 10px;"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
                      <p style="margin: 10px 0; font-weight: 500;" id="cv-text">Arraste seu currículo aqui ou clique para escolher</p>
                      <p style="font-size: 12px; color: #64748b;">PDF, DOC ou DOCX, até 3 MB</p>
                    </div>
                    <input type="file" id="cv-file" name="cv_file" accept=".pdf,.doc,.docx" style="display: none;" onchange="window.handleFileChange(this)">
                    <p id="cv-error" style="color: #d32f2f; font-size: 13px; margin-top: 5px; display: none;"></p>
                  </div>
                  
                  <div class="full">
                    ${field('linkedin', 'Link do LinkedIn ou Currículo online', 'url', null, false)}
                  </div>
                  
                  <div class="full" style="margin-top: 15px;">
                    ${field('mensagem', 'Conte brevemente sobre sua trajetória e por que quer fazer parte do Parque Novo MT', 'textarea', null, false)}
                  </div>
                  
                  <div class="full" style="margin-top: 15px;">
                     <label style="display: flex; gap: 10px; align-items: flex-start; font-size: 13px;">
                       <input type="checkbox" required name="privacy" style="margin-top: 4px;">
                       <span>Autorizo o uso dos dados informados para atendimento desta solicitação conforme a <a href="#privacidade" target="_blank" rel="noopener">política de privacidade</a>.</span>
                     </label>
                  </div>

                  <div class="full" style="margin-top: 20px;">
                    <button type="button" class="button" id="submit-career-btn" onclick="window.submitCareerForm(this)">Cadastrar no Banco de Talentos &nearr;</button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
      
      <script>
        setTimeout(() => {
          const select = document.querySelector('[name=vaga_interesse]');
          if (select) {
            select.addEventListener('change', (e) => {
               const btn = document.getElementById('submit-career-btn');
               if (e.target.value === 'Banco de talentos (candidatura espontânea)') {
                 btn.innerHTML = 'Cadastrar no Banco de Talentos &nearr;';
               } else {
                 btn.innerHTML = 'Enviar candidatura &nearr;';
               }
               document.querySelectorAll('.job-card').forEach(c => c.classList.remove('active-card'));
               if (e.target.value !== 'Banco de talentos (candidatura espontânea)') {
                 const jobs = ${JSON.stringify(jobs)};
                 const job = jobs.find(j => j.title === e.target.value);
                 if (job) {
                   const slug = job.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                   const card = document.getElementById('vaga-' + slug);
                   if (card) card.classList.add('active-card');
                 }
               }
            });
          }
        }, 100);
      </script>`}
function credits() {
    return (
      intro('Créditos e informações.', 'As referências que dão forma a este site.', 'Créditos') +
      `<section class="wrap credits-list"><article><h3>Identidade e conteúdo</h3><p>Manual de Aplicação da Marca PNMT, PNMT_Textos_Site_Completo e proposta de layout fornecidos pelo parque. Logos preservados a partir do manual. Informações sinalizadas para confirmação no documento original foram retiradas do texto público até validação.</p></article><article><h3>Fotografias do autódromo</h3><p>Vista do circuito: Secom-MT. Corrida noturna: Mayke Toscano / Secom-MT. Registros de novembro de 2025.</p>${data.gallery.filter((g) => g.source).map((g) => `<p>${external(g.source, g.title)}</p>`).join('')}<p>O crédito não substitui autorização de uso. Consulte os responsáveis pelos arquivos para republicação.</p></article><article><h3>Imagens da proposta</h3><p>Vista aérea, pórtico e demais imagens foram fornecidos na proposta PNMT. Perspectivas e referências estão identificadas e não representam necessariamente o estágio atual do parque.</p></article><article><h3>Vídeo de apresentação</h3><p>Parque Novo Mato Grosso, canal oficial no YouTube.</p>${external('https://www.youtube.com/watch?v=' + config.videoId, 'Assistir ao vídeo')}</article><article><h3>Formulários</h3><p>As solicitações enviadas pelos formulários chegam à equipe do parque. Visitas, eventos e credenciamentos só ficam confirmados depois do retorno da equipe.</p></article></section>`
    );
  }

  function privacy() {
    return (
      intro('Política de Privacidade.', 'Como tratamos os dados que você informa neste site.', 'Política de Privacidade') +
      `<section class="wrap credits-list">
        <article><p>O Parque Novo Mato Grosso respeita a sua privacidade. Esta política explica, de forma simples, como tratamos os dados pessoais informados neste site, de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p></article>
        <article><h3>Quais dados coletamos</h3><p>Coletamos apenas os dados que você informa nos formulários do site, como nome, e-mail, telefone, empresa ou instituição, a mensagem enviada e, no Trabalhe Conosco, o currículo ou o perfil do LinkedIn.</p></article>
        <article><h3>Para que usamos</h3><p>Usamos esses dados para responder ao seu contato, organizar visitas e eventos, atender a imprensa, avaliar candidaturas e, se você pedir, enviar novidades do parque. Não vendemos nem cedemos seus dados para fins de propaganda.</p></article>
        <article><h3>Com quem compartilhamos</h3><p>Os dados são acessados apenas pela equipe do parque e pelos fornecedores que mantêm o site funcionando, como hospedagem e armazenamento. Também podemos compartilhar quando a lei exigir.</p></article>
        <article><h3>Por quanto tempo guardamos</h3><p>Guardamos os dados apenas pelo tempo necessário para atender ao seu pedido ou cumprir obrigações legais. Depois disso, eles são excluídos.</p></article>
        <article><h3>Seus direitos</h3><p>Você pode, a qualquer momento, pedir acesso, correção ou exclusão dos seus dados, ou deixar de receber nossas novidades. Basta escrever para <a href="mailto:comunicacao@parquenovomt.com">comunicacao@parquenovomt.com</a>.</p></article>
        <article><h3>Cookies</h3><p>O site não usa cookies de propaganda. O vídeo do YouTube e o mapa do Google podem usar cookies próprios, conforme as políticas do Google.</p></article>
        <article><h3>Contato</h3><p>Associação Parque Novo Mato Grosso, CNPJ 66.040.667/0001-26, Rodovia Emanuel Pinheiro (MT-251), km 11, Jardim Vitória, Cuiabá/MT, CEP 78.055-733. E-mail: <a href="mailto:comunicacao@parquenovomt.com">comunicacao@parquenovomt.com</a>.</p><p>Esta política pode ser atualizada. Última atualização: novembro de 2026.</p></article>
      </section>`
    );
  }

  function notFound() {
    return (
      intro('Vamos voltar ao parque?', '', 'Página não encontrada') +
      `<section class="wrap"><div class="empty-state"><h3>Este caminho não foi encontrado.</h3><p>Explore os espaços e encontre sua próxima experiência.</p><a class="button" href="#espacos">Conheça os espaços ↗</a></div></section>`
    );
  }

  // === ROUTER & NAVIGATION ===
  function render() {
    let rawRoute;
    try {
      rawRoute = decodeURIComponent(location.hash.slice(1) || 'inicio');
    } catch {
      rawRoute = '404';
    }

    const [routePart, queryPart] = rawRoute.split('?');
    let route = routePart || 'inicio';
    if (!VISITAS_ATIVAS && route === 'visitar') {
      history.replaceState(null, '', '#inicio');
      route = 'inicio';
    }
    const params = new URLSearchParams(queryPart || '');

    if (route === 'main') {
      route = 'inicio';
      requestAnimationFrame(() => {
        main.focus();
        main.scrollIntoView({ behavior: 'smooth' });
      });
    }

    // Clean up active 3D map if leaving map page
    if (state.activeMapViewer) {
      state.activeMapViewer.destroy();
      state.activeMapViewer = null;
    }

    state.route = route;
    state.selectedSpace = params.get('espaco') || (route.startsWith('evento/') ? route.split('/')[1] : '');

    const titles = {
      'inicio': 'Início',
      'quem-somos': 'Onde estamos',
      'espacos': 'Espaços',
      'mapa': 'Mapa Interativo',
      'agenda': 'Agenda',
      'imprensa': 'Imprensa',
      'galeria': 'Galeria',
      'visitar': 'Quero visitar',
      'trabalhe-conosco': 'Trabalhe Conosco',
      'contato': 'Contato',
      'evento': 'Realize seu evento',
      'outros-assuntos': 'Outros assuntos',
      'creditos': 'Créditos',
      'privacidade': 'Política de Privacidade',
    };

    if (route === 'admin') {
      window.location.href = 'admin.html';
      return;
    }

    let html;
    if (route === 'inicio') {
      html = home();
    } else if (route === 'mapa') {
      html = mapPage();
    } else if (route === 'quem-somos') {
      html = about();
    } else if (route === 'espacos') {
      html = spacesPage();
    } else if (route.startsWith('noticia/')) {
      html = newsArticle(route.split('/')[1]);
    } else if (route.startsWith('espaco/')) {
      html = detail(route.split('/')[1]);
    } else if (route === 'agenda') {
      html = agenda();
    } else if (route === 'imprensa') {
      html = press();
    } else if (route === 'galeria') {
      html = gallery();
    } else if (route === 'visitar') {
      html = visits();
    } else if (route === 'trabalhe-conosco') {
      html = careers();
    } else if (route === 'contato' || route === 'evento' || route.startsWith('evento/')) {
      html = contact(route === 'evento' || route.startsWith('evento/') || params.get('tipo') === 'evento');
    } else if (route === 'outros-assuntos') {
      html = otherContact();
    } else if (route === 'privacidade') {
      html = privacy();
    } else if (route === 'creditos') {
      html = credits();
    } else {
      html = notFound();
    }

    main.innerHTML = html;
    document.body.dataset.route = route;
    if (route === 'inicio' && window.PNMT_DESTAQUE) window.PNMT_DESTAQUE.abrirPopup();
    document.title = `${titles[route] || (route.startsWith('noticia/') ? data.news?.find((x) => x.id === route.split('/')[1])?.title : '') || byId(route.split('/')[1])?.name || 'Parque'} | Parque Novo Mato Grosso`;

    nav.querySelectorAll('a').forEach((a) => {
      a.removeAttribute('aria-current');
      const r = a.hash.slice(1).split('?')[0];
      if (
        r === route ||
        (r === 'espacos' && route.startsWith('espaco/')) ||
        (r === 'contato' && (route === 'evento' || route.startsWith('evento/') || params.get('tipo') === 'evento'))
      ) {
        a.setAttribute('aria-current', 'page');
      }
    });

    closeMenu();

    if (route === 'mapa') {
      const root = document.getElementById('map-interactive-container');
      if (root && window.PNMTMapViewer) {
        state.activeMapViewer = new window.PNMTMapViewer(root);
      }
    }

    if (route === 'espacos') updateSpaces();
    if (route === 'agenda') updateAgenda();
    if (route === 'imprensa') { updateNews(); updateImprensaGallery();
      document.querySelectorAll('.yt-card').forEach(b => b.onclick = () => {
        const id = b.dataset.yt; if (!/^[\w-]{11}$/.test(id)) return;
        const f = document.createElement('iframe');
        f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
        f.title = b.getAttribute('aria-label') || 'Vídeo'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
        f.style.cssText = 'display:block; width:100%; aspect-ratio:16/9; border:0; border-radius:8px; margin-bottom:15px;';
        b.replaceWith(f);
      });
    }
    if (route === 'galeria') updateGallery();

  function disableCaptionsOnIframe(iframe) {
    if (!iframe || !iframe.contentWindow) return;
    const send = (func, args) => {
      try {
        iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
      } catch (e) {}
    };
    send('unloadModule', ['captions']);
    send('unloadModule', ['cc']);
    send('setOption', ['captions', 'track', {}]);
    send('setOption', ['captions', 'reload', false]);
    send('setOption', ['cc', 'track', {}]);
  }

    // Disable YouTube auto-captions via postMessage after player loads
    if (route === 'inicio') {
      const heroIframe = document.getElementById('hero-video');
      if (heroIframe) {
        [300, 800, 1500, 2500, 4000].forEach((ms) => {
          setTimeout(() => disableCaptionsOnIframe(heroIframe), ms);
        });
      }
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function closeMenu() {
    nav.classList.remove('open');
    document.body.classList.remove('nav-open');
    const t = document.querySelector('[data-action=menu]');
    if (t) {
      t.setAttribute('aria-expanded', 'false');
      t.setAttribute('aria-label', 'Abrir menu');
      t.textContent = '☰';
    }
  }

  // === FILTERS ===
  function setFilter(type, value) {
    const key = {
      'espaços': 'spaceFilter',
      'agenda': 'agendaFilter',
      'galeria': 'galleryFilter',
      'notícias': 'newsFilter',
    }[type];
    if (!key) return;

    state[key] = value;

    document.querySelectorAll(`[data-filter="${type}"]`).forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.value === value));
    });

    if (type === 'espaços') updateSpaces();
    if (type === 'agenda') updateAgenda();
    if (type === 'galeria') updateGallery();
    if (type === 'notícias') updateNews();
  }

  // === MEDIA MODALS ===
  function showVideo() {
    const dlg = document.getElementById('media-dialog');
    if (!dlg) return;

    // Pause hero background video while modal is open
    const heroIframe = document.getElementById('hero-video');
    if (heroIframe) {
      try {
        heroIframe.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*');
      } catch (e) {}
    }

    const rawVid = String(config.videoId || config.youtubeId || 'ncTJbHQNq6M').trim();
    const vid = /^[\w-]{11}$/.test(rawVid) ? rawVid : 'ncTJbHQNq6M';
    document.getElementById('media-title').textContent = 'Vídeo de apresentação — Parque Novo Mato Grosso';
    document.getElementById('media-content').innerHTML =
      `<div class="modal-video-wrap"><iframe id="modal-video-iframe" src="https://www.youtube.com/embed/${vid}?autoplay=1&rel=0&cc_load_policy=3&iv_load_policy=3&hl=pt-BR&enablejsapi=1" title="Vídeo de apresentação — Parque Novo Mato Grosso" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div><p style="margin-top:14px;color:#52687a;font-size:14px;">Vídeo institucional do canal Parque Novo Mato Grosso.</p>${external('https://www.youtube.com/watch?v=' + vid, 'Abrir diretamente no YouTube')}`;

    if (!dlg.open) {
      if (typeof dlg.showModal === 'function') {
        dlg.showModal();
      } else {
        dlg.setAttribute('open', '');
      }
    }

    const modalIframe = document.getElementById('modal-video-iframe');
    if (modalIframe) {
      [400, 1000, 2200].forEach((ms) => {
        setTimeout(() => disableCaptionsOnIframe(modalIframe), ms);
      });
    }
  }


  // === VISUALIZADOR DE FOTOS (único para o site todo) ===
  const lb = { items: [], index: 0 };

  (function injectLightboxStyles() {
    if (document.getElementById('lb-styles')) return;
    const st = document.createElement('style');
    st.id = 'lb-styles';
    st.textContent = [
      '.lb-trigger{display:block;width:100%;padding:0;border:0;background:#e9eef2;border-radius:12px;overflow:hidden;cursor:zoom-in}',
      '.lb-trigger img{display:block;width:100%;height:220px;object-fit:cover;transition:transform .35s ease}',
      '.lb-trigger:hover img,.lb-trigger:focus-visible img{transform:scale(1.04)}',
      '.lb-trigger:focus-visible{outline:3px solid #1B8F3A;outline-offset:2px}',
      '#media-dialog.is-lightbox{width:min(1200px,96vw);padding:14px 18px 18px;background:#0b1622;color:#fff}',
      '#media-dialog.is-lightbox .dialog-top{margin-bottom:10px}',
      '#media-dialog.is-lightbox .dialog-top h2{font-size:20px;color:#fff}',
      '#media-dialog.is-lightbox .icon-button{color:#fff;background:transparent;border-color:rgba(255,255,255,.4)}',
      '.lb-stage{position:relative;display:flex;align-items:center;justify-content:center;background:#000;border-radius:10px;min-height:220px;touch-action:pan-y}',
      '#media-content .lb-img{display:block;background:transparent;max-width:100%;max-height:min(72vh,calc(90vh - 200px));width:auto;height:auto;object-fit:contain;border-radius:10px;user-select:none}',
      '.lb-nav{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:48px;border-radius:50%;border:0;background:rgba(255,255,255,.92);color:#0d2b4d;font-size:32px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.35)}',
      '.lb-nav:hover{background:#fff}.lb-prev{left:12px}.lb-next{right:12px}',
      '.lb-bar{display:flex;align-items:center;gap:16px;margin-top:12px;font-size:14px;color:rgba(255,255,255,.85)}',
      '.lb-counter{font-weight:700;white-space:nowrap}',
      '.lb-caption{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '#media-content .lb-download{margin-top:0;font-size:14px;color:#fff;text-decoration:underline;white-space:nowrap}',
      '.lb-source{margin-top:8px;font-size:13px}#media-content .lb-source a{color:#9fd3ff}',
      '.lb-thumbs{display:flex;gap:6px;overflow-x:auto;margin-top:12px;padding-bottom:4px;scrollbar-width:thin}',
      '.lb-thumb{flex:0 0 auto;width:72px;height:50px;padding:0;border:2px solid transparent;border-radius:6px;overflow:hidden;background:none;cursor:pointer;opacity:.55}',
      '#media-content .lb-thumb img{width:100%;height:100%;max-height:none;object-fit:cover;display:block;background:#1d2a38}',
      '.lb-thumb.is-active{border-color:#fff;opacity:1}.lb-thumb:hover{opacity:1}',
      '@media (max-width:640px){.lb-nav{width:38px;height:38px;font-size:26px}.lb-prev{left:6px}.lb-next{right:6px}.lb-img{max-height:62vh}.lb-thumbs,.lb-caption{display:none}#media-dialog.is-lightbox{padding:12px}}'
    ].join('');
    document.head.appendChild(st);
  })();

  // Miniatura padrão (espaços e notícias). Itens do mesmo grupo navegam juntos.
  function lbThumb(img, group, title, i) {
    const g = (data.gallery || []).find((x) => x.image === img);
    const caption = g ? [g.type, g.credit].filter(Boolean).join(' · ') : '';
    const src = asset(img);
    return `<button type="button" class="lb-trigger" data-lb="${esc(group)}" data-lb-src="${esc(src)}" data-lb-title="${esc(title || 'Imagem')}" data-lb-caption="${esc(caption)}" aria-label="Ampliar foto ${i + 1}"><img src="${esc(src)}" alt="${esc(title || 'Foto')}" loading="lazy"></button>`;
  }

  function renderLightbox() {
    const it = lb.items[lb.index];
    if (!it) return;
    const total = lb.items.length;
    const multi = total > 1;
    document.getElementById('media-title').textContent = it.title || 'Imagem';
    document.getElementById('media-content').innerHTML =
      `<div class="lb">` +
      `<div class="lb-stage"><img class="lb-img" src="${esc(it.src)}" alt="${esc(it.title || 'Imagem')}">` +
      (multi ? `<button type="button" class="lb-nav lb-prev" data-action="photo-prev" aria-label="Foto anterior">&#8249;</button><button type="button" class="lb-nav lb-next" data-action="photo-next" aria-label="Próxima foto">&#8250;</button>` : '') +
      `</div>` +
      `<div class="lb-bar"><span class="lb-counter">${multi ? `${lb.index + 1} / ${total}` : ''}</span><span class="lb-caption">${esc(it.caption || '')}</span><a class="lb-download" href="${esc(it.src)}" download>Baixar</a></div>` +
      (it.source ? `<div class="lb-source">${external(it.source, 'Consulte a fonte e os créditos')}</div>` : '') +
      (multi && total <= 120 ? `<div class="lb-thumbs">${lb.items.map((x, i) => `<button type="button" class="lb-thumb${i === lb.index ? ' is-active' : ''}" data-lb-go="${i}" aria-label="Ver foto ${i + 1}"><img src="${esc(x.src)}" alt="" loading="lazy"></button>`).join('')}</div>` : '') +
      `</div>`;
    const strip = document.querySelector('#media-content .lb-thumbs');
    const active = strip && strip.querySelector('.is-active');
    if (active) strip.scrollLeft = active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2;
    if (multi) {
      [1, -1].forEach((d) => {
        const nx = lb.items[(lb.index + d + total) % total];
        if (nx) new Image().src = nx.src;
      });
    }
  }

  function openLightbox(items, index) {
    lb.items = (items || []).filter((x) => x && x.src);
    if (!lb.items.length) return;
    lb.index = Math.min(Math.max(0, Number(index) || 0), lb.items.length - 1);
    const dlg = document.getElementById('media-dialog');
    if (!dlg) return;
    dlg.classList.add('is-lightbox');
    renderLightbox();
    if (!dlg.open) {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    }
  }

  function stepLightbox(d) {
    if (lb.items.length < 2) return;
    lb.index = (lb.index + d + lb.items.length) % lb.items.length;
    renderLightbox();
  }

  function openLightboxGroup(group, el) {
    const seen = new Set();
    const nodes = [...document.querySelectorAll('[data-lb-hero], [data-lb]')]
      .filter((x) => (x.dataset.lbHero || x.dataset.lb) === group)
      .filter((x) => x.dataset.lbSrc && !seen.has(x.dataset.lbSrc) && seen.add(x.dataset.lbSrc));
    const start = Math.max(0, nodes.findIndex((x) => x.dataset.lbSrc === el.dataset.lbSrc));
    openLightbox(nodes.map((x) => ({ src: x.dataset.lbSrc, title: x.dataset.lbTitle || 'Imagem', caption: x.dataset.lbCaption || '' })), start);
  }

  const galleryItem = (g) => ({ src: asset(g.image), title: g.title || 'Imagem', caption: [g.type, g.credit].filter(Boolean).join(' · '), source: g.source || '' });

  window.openLightbox = openLightbox;
  window.showSimplePhoto = function (url, title) {
    openLightbox([{ src: url, title: title || 'Imagem' }], 0);
  };

  // Abre uma foto da galeria geral. Sem escopo: navega pelo álbum (mesmo título).
  window.showPhoto = function showPhoto(index, scope) {
    const g = data.gallery[index];
    if (!g) return;
    const idxs = Array.isArray(scope) && scope.length
      ? scope
      : data.gallery.map((_, i) => i).filter((i) => (data.gallery[i].title || '') === (g.title || ''));
    openLightbox(idxs.map((i) => galleryItem(data.gallery[i])), Math.max(0, idxs.indexOf(index)));
  };
  
  function updateSearch() {
    const rawVal = document.getElementById('search-input').value.trim();
    if (!rawVal) {
      document.getElementById('search-results').innerHTML =
        '<p class="search-hint" style="color:var(--muted);padding:14px 0;">Digite uma palavra-chave para buscar atrações, espaços, notícias e páginas.</p>';
      return;
    }

    const q = normal(rawVal);
    const pages = [
      ['Onde estamos', 'quem-somos', 'onde fica como chegar institucional história valores'],
      ['Conheça os espaços', 'espacos', 'catálogo todos os espaços atrações'],
      ['Agenda', 'agenda', 'programação eventos corridas shows datas'],
      ['Galeria de fotos', 'galeria', 'fotos imagens perspectivas registros'],
      ['Imprensa', 'imprensa', 'notícias assessoria kit pauta'],
      ...(VISITAS_ATIVAS ? [['Quero visitar', 'visitar', 'visitas turismo escolas grupos agendamento']] : []),
      ['Contato e eventos', 'contato', 'shows eventos realização orçamento'],
      ['Trabalhe Conosco', 'trabalhe-conosco', 'vagas empregos carreiras currículo oportunidades banco talentos processo seletivo'],
      ['Outros assuntos', 'outros-assuntos', 'comercial fornecedores parcerias'],
    ].map(([name, id, extra]) => ({ name, id, category: 'Página', searchContent: extra }));

    const spaceItems = data.spaces.map((s) => ({
      name: s.name,
      id: 'espaco/' + s.id,
      category: s.category,
      tagline: s.tagline,
      searchContent: (s.text || []).join(' '),
    }));

    const eventItems = data.events.map((e) => ({
      name: e.name,
      id: 'agenda',
      category: 'Evento',
      tagline: `${e.category} · ${fmt(e.date)}`,
      searchContent: `${e.location} ${e.ticket}`,
    }));

    const newsItems = data.news.map((n) => ({
      name: n.title,
      id: 'imprensa',
      category: 'Notícia',
      tagline: `${n.category} · ${fmt(n.date)}`,
      searchContent: n.description,
    }));

    const found = [
      ...pages,
      ...spaceItems,
      ...eventItems,
      ...newsItems,
    ].filter((x) => normal(`${x.name} ${x.tagline || ''} ${x.searchContent || ''}`).includes(q));

    document.getElementById('search-results').innerHTML = found.length
      ? found.map((x) => `<a href="#${esc(x.id)}">${esc(x.name)} ↗<small>${esc(x.category)}${x.tagline ? ' · ' + esc(x.tagline) : ''}</small></a>`).join('')
      : '<p>Nenhum resultado. Tente outro nome ou assunto.</p>';
  }

  // === CALENDAR & DOWNLOADS ===
  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function makeCalendar(id) {
    const e = data.events.find((x) => x.id === id);
    if (!e) return;

    const date = e.date.replaceAll('-', '');
    const next = new Date(e.date + 'T12:00:00');
    next.setDate(next.getDate() + 1);
    const end = next.toISOString().slice(0, 10).replaceAll('-', '');
    const safe = (s) =>
      s
        .replace(/\\/g, '\\\\')
        .replace(/\n/g, '\\n')
        .replace(/,/g, '\\,')
        .replace(/;/g, '\\;');

    download(
      'evento-pnmt.ics',
      `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//PNMT//Agenda//PT\r\nBEGIN:VEVENT\r\nUID:${e.id}@pnmt.local\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}\r\nDTSTART;VALUE=DATE:${date}\r\nDTEND;VALUE=DATE:${end}\r\nSUMMARY:${safe(e.name)}\r\nLOCATION:${safe(e.location)}\r\nURL:${e.url}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`,
      'text/calendar;charset=utf-8'
    );
  }

  // === FORM HANDLING ===
  async function handleForm(form) {
    form.classList.add('was-validated');
    if (!form.reportValidity()) return;

    const kind = form.dataset.form;
    const fields = Object.fromEntries(new FormData(form).entries());

    // Intercept automated bots via honeypot
    if (fields._gotcha_honey) {
      console.warn('[PNMT] Bot interceptado silenciosamente via honeypot.');
      form.reset();
      const st = form.querySelector('.form-status');
      if (st) {
        st.style.color = '#1b8f3a';
        st.textContent = 'Solicitação recebida. Obrigado.';
      }
      return;
    }
    delete fields._gotcha_honey;

    for (const [key, value] of Object.entries(fields)) {
      if (typeof value === 'string') fields[key] = value.trim().slice(0, 4000);
    }

    for (const [key, value] of Object.entries(fields)) {
      if (typeof value === 'string' && !value) {
        const el = form.elements.namedItem(key);
        if (el && el.required) {
          el.setCustomValidity('Preencha este campo.');
          el.reportValidity();
          el.addEventListener('input', () => el.setCustomValidity(''), { once: true });
          return;
        }
      }
    }

    const endpoint = kind === 'newsletter' ? config.newsletterEndpoint : config.formsEndpoint;
    const status = form.querySelector('.form-status');
    status.textContent = '';

    const payload = {
      kind,
      submittedAt: new Date().toISOString(),
      fields,
    };

    if (endpoint) {
      const button = form.querySelector('[type=submit]');
      button.disabled = true;
      const original = button.innerHTML;
      button.textContent = 'Enviando…';

      try {
        let result;

        // Supabase integration
        if (endpoint === '__supabase__' && window.PNMT_SUPABASE) {
          result = kind === 'newsletter'
            ? await window.PNMT_SUPABASE.submitNewsletter(payload)
            : await window.PNMT_SUPABASE.submitForm(payload);
          if (!result.ok) throw new Error(result.error || 'Envio não confirmado');
        } else {
          // Generic REST endpoint
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          result = await response.json();
          if (!response.ok || result.ok !== true) throw new Error('Envio não confirmado');
        }

        status.style.color = '#1b8f3a';
        status.textContent =
          kind === 'visita'
            ? 'Solicitação recebida. Aguarde a confirmação da data pela equipe.'
            : kind === 'newsletter'
              ? 'Cadastro realizado! Você receberá novidades em breve.'
              : kind === 'trabalhe-conosco'
                ? '✓ Candidatura cadastrada com sucesso no Banco de Talentos! Nossa equipe de Gente & Gestão entrará em contato.'
                : 'Solicitação recebida. Obrigado pelo contato.';
        form.reset();
      } catch {
        status.style.color = '#a33022';
        status.textContent =
          'Não foi possível confirmar o envio. Seus dados continuam no formulário. Tente novamente.';
      } finally {
        button.disabled = false;
        button.innerHTML = original;
      }
      return;
    }

    const text =
      'PARQUE NOVO MATO GROSSO\nSolicitação: ' +
      kind +
      '\n\n' +
      Object.entries(fields)
        .filter(([k]) => k !== 'consentimento')
        .map(([k, v]) => `${k}: ${k === 'espaco' ? byId(v)?.name || v : v}`)
        .join('\n') +
      '\n\nPreparada localmente. Ainda não enviada ao parque.';

    document.getElementById('request-title').textContent = 'Solicitação preparada';
    document.getElementById('request-content').innerHTML =
      '<p>Confira os dados abaixo. Nenhuma solicitação foi enviada ao parque e nenhum agendamento ou aviso foi ativado.</p><label class="sr-only" for="request-text">Conteúdo da solicitação</label><textarea id="request-text" readonly></textarea><div class="form-actions"><button class="button" data-action="copy-request">Copiar solicitação</button><button class="button secondary" data-action="download-request">Baixar cópia</button></div><p id="copy-status" role="status"></p>';
    document.getElementById('request-text').value = text;
    document.getElementById('request-dialog').showModal();
  }

  // === EVENT LISTENERS ===
  document.addEventListener('click', async (e) => {
    const close = e.target.closest('[data-close]');
    if (close) {
      close.closest('dialog').close();
      return;
    }

    // Hero video click: allow clicking the play button OR anywhere on the hero card (except sound button)
    const heroCard = e.target.closest('.reference-hero');
    if (heroCard && !e.target.closest('.hero-sound-btn')) {
      e.preventDefault();
      showVideo();
      return;
    }

    const lbHero = e.target.closest('[data-lb-hero]');
    if (lbHero && !e.target.closest('a, button')) {
      openLightboxGroup(lbHero.dataset.lbHero, lbHero);
      return;
    }

    const b = e.target.closest('button');
    if (b) {
      if (b.dataset.filter) {
        setFilter(b.dataset.filter, b.dataset.value);
        return;
      }

      if (b.dataset.spaceGroup) {
        setHomeSpaceGroup(b.dataset.spaceGroup);
        return;
      }

      if (b.dataset.period) {
        state.agendaPeriod = b.dataset.period;
        document.querySelectorAll('[data-period]').forEach((x) =>
          x.setAttribute('aria-pressed', String(x.dataset.period === state.agendaPeriod))
        );
        updateAgenda();
        return;
      }

      if (b.dataset.lbGo !== undefined) {
        lb.index = Number(b.dataset.lbGo);
        renderLightbox();
        return;
      }

      if (b.dataset.lb) {
        openLightboxGroup(b.dataset.lb, b);
        return;
      }

      if (b.dataset.photo !== undefined) {
        const scopeRoot = b.closest('#gallery-results') || b.parentElement;
        const scope = [...scopeRoot.querySelectorAll('[data-photo]')].map((x) => Number(x.dataset.photo));
        showPhoto(Number(b.dataset.photo), scope);
        return;
      }

      if (b.dataset.calendar) {
        makeCalendar(b.dataset.calendar);
        return;
      }

      const action = b.dataset.action;
      if (action === 'menu') {
        const open = nav.classList.toggle('open');
        b.setAttribute('aria-expanded', String(open));
        b.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
        b.textContent = open ? '✕' : '☰';
        document.body.classList.toggle('nav-open', open);
      } else if (action === 'close-menu') {
        closeMenu();
        return;
      } else if (action === 'search') {
        document.getElementById('search-input').value =
          document.getElementById('header-search')?.value || '';
        updateSearch();
        document.getElementById('search-dialog').showModal();
        document.getElementById('search-input').focus();
      } else if (action === 'gallery-more') {
        state.galleryShown = (state.galleryShown || 24) + 24;
        updateGallery();
        return;
      } else if (action === 'video') {
        showVideo();
      } else if (action === 'toggle-sound') {
        const iframe = document.getElementById('hero-video');
        if (!iframe) return;
        state.heroMuted = state.heroMuted === undefined ? false : !state.heroMuted;
        const cmd = state.heroMuted ? 'mute' : 'unMute';
        iframe.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: cmd, args: [] }), '*');
        const icon = b.querySelector('.sound-icon');
        const label = b.querySelector('.sound-label');
        if (icon) icon.textContent = state.heroMuted ? '🔇' : '🔊';
        if (label) label.textContent = state.heroMuted ? 'Ativar som' : 'Desativar som';
        b.setAttribute('aria-label', state.heroMuted ? 'Ativar som' : 'Desativar som');
      } else if (action === 'spaces-next' || action === 'spaces-previous') {
        const viewport = document.getElementById('reference-space-window');
        viewport.scrollBy({
          left: (action === 'spaces-next' ? 1 : -1) * (viewport.clientWidth * 0.8),
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
      } else if (action === 'photo-prev') {
        stepLightbox(-1);
      } else if (action === 'photo-next') {
        stepLightbox(1);
      } else if (action === 'reset-spaces') {
        state.spaceQuery = '';
        document.getElementById('space-search').value = '';
        setFilter('espaços', 'Todos');
        document.getElementById('space-search').focus({ preventScroll: true });
      } else if (action === 'copy-request') {
        const t = document.getElementById('request-text');
        try {
          await navigator.clipboard.writeText(t.value);
          document.getElementById('copy-status').textContent = 'Solicitação copiada.';
        } catch {
          t.select();
          document.getElementById('copy-status').textContent = 'Selecione e copie o texto acima.';
        }
      } else if (action === 'download-request') {
        download(
          'solicitacao-pnmt.txt',
          document.getElementById('request-text').value,
          'text/plain;charset=utf-8'
        );
      }
    }

    if (nav.classList.contains('open') && !e.target.closest('#primary-nav') && !e.target.closest('[data-action=menu]')) {
      closeMenu();
    }

    const link = e.target.closest('a');
    if (link && link.getAttribute('href')?.startsWith('#')) {
      const dlg = link.closest('dialog');
      if (dlg) dlg.close();
      if (link.getAttribute('href') === location.hash) {
        closeMenu();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'space-search') {
      state.spaceQuery = e.target.value;
      updateSpaces();
    }
    if (e.target.id === 'search-input') {
      updateSearch();
    }
    if (e.target.id === 'header-search') {
      document.getElementById('search-input').value = e.target.value;
    }
    if (e.target.type === 'tel') {
      const v = e.target.value.replace(/\D/g, '').slice(0, 11);
      if (v.length > 10) {
        e.target.value = `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
      } else if (v.length > 6) {
        e.target.value = `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`;
      } else if (v.length > 2) {
        e.target.value = `(${v.slice(0, 2)}) ${v.slice(2)}`;
      } else if (v.length > 0) {
        e.target.value = `(${v}`;
      }
    }
  });

  document.addEventListener('submit', (e) => {
    if (e.target.matches('form[data-form]')) {
      e.preventDefault();
      handleForm(e.target);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenu();
    }
    if (e.key === 'Enter' && e.target.id === 'header-search') {
      e.preventDefault();
      document.querySelector('[data-action=search]').click();
    }
    const mediaDlg = document.getElementById('media-dialog');
    if (mediaDlg && mediaDlg.open && lb.items.length > 1) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepLightbox(1);
      }
    }
  });

  document.querySelectorAll('dialog').forEach((d) => {
    d.addEventListener('click', (e) => {
      if (e.target === d) {
        const r = d.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        ) {
          d.close();
        }
      }
    });

    d.addEventListener('close', () => {
      if (d.id === 'media-dialog') {
        document.getElementById('media-content').innerHTML = '';
        lb.items = [];
        d.classList.remove('is-lightbox');
        const heroIframe = document.getElementById('hero-video');
        if (heroIframe) {
          try {
            heroIframe.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
          } catch (e) {}
        }
      }
    });
  });

  (function lightboxSwipe() {
    const d = document.getElementById('media-dialog');
    if (!d) return;
    let x0 = null;
    let y0 = null;
    d.addEventListener('touchstart', (e) => {
      if (lb.items.length < 2) return;
      x0 = e.changedTouches[0].clientX;
      y0 = e.changedTouches[0].clientY;
    }, { passive: true });
    d.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      const dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) stepLightbox(dx < 0 ? 1 : -1);
    }, { passive: true });
  })();

  // === INITIALIZATION ===
  window.addEventListener('pnmt:content-updated', () => {
    syncDataFromAdmin();
    render();
  });

  window.addEventListener('hashchange', () => {
    render();
    main.focus({ preventScroll: true });
  });

  render();

  // === SCROLL REVEAL ANIMATIONS ===
  function initReveal() {
    const sections = main.querySelectorAll(
      '.reference-hero, .reference-facts, .reference-spaces, .reference-statement, ' +
      '.reference-film, .reference-signoff, .reference-about-title, .reference-origin, ' +
      '.reference-values, .reference-about-aerial, .split, .catalog-grid, ' +
      '.space-hero, .newsletter, .contact-grid, .steps, .faq'
    );

    const staggerContainers = main.querySelectorAll(
      '.reference-values-grid, .reference-space-track'
    );

    sections.forEach((el) => el.classList.add('reveal'));
    staggerContainers.forEach((el) => el.classList.add('reveal-stagger'));

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -60px 0px' }
    );

    sections.forEach((el) => observer.observe(el));
    staggerContainers.forEach((el) => observer.observe(el));
  }

  // === BACK TO TOP ===
  const backToTop = document.getElementById('back-to-top');
  if (backToTop) {
    window.addEventListener('scroll', () => {
      backToTop.classList.toggle('show', window.scrollY > 500);
    }, { passive: true });

    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Init reveal on first render and after route changes
  window.addEventListener('hashchange', () => {
    requestAnimationFrame(() => initReveal());
  });
  requestAnimationFrame(() => initReveal());
})();
