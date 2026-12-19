/* Transição "morph" para as páginas dos espaços.
   Ao tocar num card da home ou num ponto do mapa, a imagem cresce e vira o
   vídeo do topo da página do espaço; depois a página aparece por baixo e o
   vídeo/foto do topo assume sem corte. Sem efeito para quem pede menos movimento. */
(() => {
  'use strict';
  if (window.pnmtMorph) return;

  // Vídeo do topo de cada página (mesmos nomes de espacos/espacos.js). m = tem versão em pé para celular.
  const CAPA = {
    'autodromo': { n: 'autodromo-capa' },
    'arena-show': { n: 'arena-capa', m: 1 },
    'skate-park': { n: 'skate-capa', m: 1 },
    'complexo-de-skate': { n: 'skate-capa', m: 1 },
    'bmx': { n: 'bmx-capa', m: 1 },
    'pista-de-bmx': { n: 'bmx-capa', m: 1 },
    'motocross': { n: 'motocross-capa', m: 1 },
    'vila-das-nacoes': { n: 'vila-noite-capa', m: 1 },
    'casa-cuiabana': { n: 'casa-capa', m: 1 },
    'parque-da-familia': { n: 'familia-capa', m: 1 },
    'arvore-da-vida': { n: 'arvore-capa' },
    'circo-do-futuro': { n: 'circo-capa' },
    'praca-de-alimentacao': { n: 'praca-capa' }
  };
  const VB = 'pnmt-mapa/real/videos/';
  const reduz = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const emPe = () => matchMedia('(max-aspect-ratio: 1/1)').matches;
  const EASE = 'cubic-bezier(.65,0,.25,1)';

  const css = document.createElement('style');
  css.textContent = '.pm-ov{position:fixed;z-index:9999;overflow:hidden;background:#0a1a2c;pointer-events:none;will-change:left,top,width,height,clip-path}' +
    '.pm-ov img,.pm-ov video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}' +
    '.pm-ov video{opacity:0;transition:opacity .45s ease}.pm-ov video.on{opacity:1}' +
    'html.pm-busy,html.pm-busy body{cursor:progress}';
  document.head.appendChild(css);

  let ocupado = false;

  function topo() {
    const hd = document.querySelector('.site-header');
    const t = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0;
    return { left: 0, top: t, width: innerWidth, height: Math.max(320, innerHeight - t) };
  }
  const px = r => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });

  // Procura o topo da página nova (vídeo ou foto) para entregar a imagem no lugar certo.
  function acharCapa() {
    const host = document.querySelector('pnmt-espacos');
    const c = host && host.shadowRoot && host.shadowRoot.querySelector('.cover');
    if (c) return { el: c, media: c.querySelector('video, img') };
    const m = document.getElementById('main');
    const h = m && m.querySelector('.detail-hero, .space-hero, .page-hero, header img, section img');
    if (h) return { el: h, media: h.matches('img,video') ? h : h.querySelector('video, img') };
    return null;
  }
  function pronta(media) {
    if (!media) return true;
    if (media.tagName === 'VIDEO') return media.readyState >= 2;
    return media.complete && media.naturalWidth > 0;
  }

  function fim(ov) {
    const t0 = performance.now();
    const passo = () => {
      const c = acharCapa();
      const esperou = performance.now() - t0;
      if (c && (pronta(c.media) || esperou > 2600)) {
        const r = c.el.getBoundingClientRect();
        const alvo = { left: r.left, top: r.top, width: r.width, height: Math.min(r.height, innerHeight) };
        const a = ov.animate([px(ov.getBoundingClientRect()), px(alvo)], { duration: 260, easing: EASE, fill: 'forwards' });
        a.onfinish = () => {
          const b = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease', fill: 'forwards' });
          b.onfinish = limpa;
        };
        return;
      }
      if (esperou > 4000) { const b = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }); b.onfinish = limpa; return; }
      requestAnimationFrame(passo);
    };
    const limpa = () => { ov.remove(); ocupado = false; document.documentElement.classList.remove('pm-busy'); };
    requestAnimationFrame(passo);
  }

  // slug: página do espaço; de: {rect, raio, skew} (card) ou {x, y} (ponto do mapa); img: imagem de partida.
  function morph(slug, de, img) {
    const destino = '#espaco/' + slug;
    if (ocupado) return;
    if (reduz() || !document.body.animate) { location.hash = destino; return; }
    ocupado = true;
    document.documentElement.classList.add('pm-busy');

    const ov = document.createElement('div');
    ov.className = 'pm-ov';
    const c = CAPA[slug];
    const nome = c ? (c.m && emPe() ? c.n + '-mobile' : c.n) : null;
    const foto = document.createElement('img');
    foto.alt = '';
    foto.src = img || (nome ? VB + nome + '.jpg' : '');
    ov.appendChild(foto);
    if (nome && !(navigator.connection && navigator.connection.saveData)) {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
      v.poster = VB + nome + '.jpg'; v.src = VB + nome + '.mp4';
      // O vídeo só assume depois que a foto já cresceu boa parte do caminho (continuidade do morph).
      const t0 = performance.now();
      v.addEventListener('playing', () => setTimeout(() => v.classList.add('on'), Math.max(0, 480 - (performance.now() - t0))), { once: true });
      ov.appendChild(v);
      v.play().catch(() => {});
    }
    document.body.appendChild(ov);

    const alvo = topo();
    let anim;
    if (de && de.rect) {
      // Card da home: a foto sai do card (inclinado) e cresce até ocupar o topo da tela.
      const r = de.rect;
      Object.assign(ov.style, px(r), { borderRadius: (de.raio || 0) + 'px' });
      anim = ov.animate([
        Object.assign(px(r), { borderRadius: (de.raio || 0) + 'px', transform: de.skew ? `skewX(${de.skew}deg)` : 'none' }),
        Object.assign(px(alvo), { borderRadius: '0px', transform: 'none' })
      ], { duration: 820, easing: EASE, fill: 'forwards' });
    } else {
      // Ponto do mapa: o take abre em círculo a partir do ponto, junto com o zoom da foto aérea.
      Object.assign(ov.style, px(alvo));
      const x = (de ? de.x : innerWidth / 2) - alvo.left, y = (de ? de.y : innerHeight / 2) - alvo.top;
      const R = Math.hypot(Math.max(x, alvo.width - x), Math.max(y, alvo.height - y));
      anim = ov.animate([
        { clipPath: `circle(0px at ${x}px ${y}px)` },
        { clipPath: `circle(${R}px at ${x}px ${y}px)` }
      ], { duration: 900, easing: EASE, fill: 'forwards' });
    }
    anim.onfinish = () => {
      if (location.hash === destino) window.dispatchEvent(new HashChangeEvent('hashchange'));
      else location.hash = destino;
      window.scrollTo(0, 0);
      fim(ov);
    };
  }
  window.pnmtMorph = morph;

  // Cards "Cada espaço nasce com um propósito." da home.
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a.reference-space-card[href^="#espaco/"]');
    if (!a) return;
    const media = a.querySelector('.reference-space-card-media') || a;
    const imgEl = media.querySelector('img');
    const st = getComputedStyle(a);
    let skew = 0;
    const m = /matrix\(([^)]+)\)/.exec(st.transform || '');
    if (m) { const v = m[1].split(',').map(Number); skew = Math.atan(v[2]) * 180 / Math.PI; }
    e.preventDefault();
    const bb = media.getBoundingClientRect(), w = media.offsetWidth || bb.width, h = media.offsetHeight || bb.height;
    morph(a.getAttribute('href').slice(8), {
      rect: { left: bb.left + bb.width / 2 - w / 2, top: bb.top + bb.height / 2 - h / 2, width: w, height: h },
      raio: parseFloat(getComputedStyle(media).borderTopLeftRadius) || parseFloat(st.borderTopLeftRadius) || 0,
      skew
    }, imgEl ? (imgEl.currentSrc || imgEl.src) : '');
  });
})();
