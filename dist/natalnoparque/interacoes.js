
const root = document.documentElement;
root.classList.add("js");

function setupMotion() {
  // Sem botão de pausa: as luzes animam sempre; param só quando a abertura sai da tela
  // e respeitam quem pediu menos movimento no aparelho (regra no CSS).
  if ("IntersectionObserver" in window) {
    const hero = document.querySelector(".hero");
    const observer = new IntersectionObserver(([entry]) => hero.classList.toggle("is-away", !entry.isIntersecting));
    observer.observe(hero);
  }
}


function setupIntroVideo() {
  // Vídeo dos personagens rodando em loop dentro da moldura. Se não tocar, fica a arte do evento.
  const video = document.querySelector(".hero-video");
  if (!video) return;
  const finish = () => video.classList.add("is-done");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { video.remove(); return; }
  video.addEventListener("error", finish);
  const tryPlay = video.play();
  if (tryPlay && tryPlay.catch) tryPlay.catch(finish);
}

function setupNavigation() {
  const menu = document.querySelector(".mobile-menu");
  menu.querySelectorAll("nav a").forEach(link => {
    link.addEventListener("click", () => {
      menu.open = false;
      const target = document.querySelector(link.hash);
      if (target) {
        target.tabIndex = -1;
        requestAnimationFrame(() => target.focus({ preventScroll: true }));
      }
    });
  });
  document.addEventListener("click", event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (menu.open && event.key === "Escape") {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  window.matchMedia("(max-width: 700px)").addEventListener?.("change", () => { menu.open = false; });

  if (!("IntersectionObserver" in window)) return;
  const links = Array.from(document.querySelectorAll(".desk-nav a"));
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const link of links) {
        if (link.hash === "#" + entry.target.id) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }
  }, { rootMargin: "-16% 0px -65% 0px" });
  for (const target of document.querySelectorAll(".hero, #evento, #atracoes, #visita")) observer.observe(target);
}

function setupAttractions() {
  const items = Array.from(document.querySelectorAll(".attraction"));
  const figure = document.getElementById("attraction-img");
  const credit = document.getElementById("attraction-credit");
  let active = items.find(item => item.open);

  function select(item) {
    if (!item.open || item === active) return;
    active = item;
    for (const other of items) if (other !== item && other.open) other.open = false;
    const inline = item.querySelector(".attraction-inline");
    figure.src = item.dataset.photo;
    figure.alt = inline.alt;
    credit.textContent = item.dataset.credit;
    figure.classList.remove("changing");
    requestAnimationFrame(() => {
      if (item === active) figure.classList.add("changing");
      // No celular, ao abrir uma atração, traz o título dela para o topo da tela.
      if (window.matchMedia("(max-width: 700px)").matches && item.getBoundingClientRect().top < 70) {
        item.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    });
  }

  for (const item of items) {
    item.querySelector("summary").addEventListener("click", event => {
      if (item.open) event.preventDefault();
    });
    item.addEventListener("toggle", () => select(item));
  }
  figure.addEventListener("animationend", () => figure.classList.remove("changing"));
}

function setupAboutText() {
  // No celular, o texto do evento mostra os dois primeiros parágrafos e um botão para ler o resto.
  const box = document.querySelector(".about-text");
  if (!box || box.querySelectorAll("p").length < 3) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "about-more";
  button.setAttribute("aria-expanded", "false");
  button.textContent = "Continuar lendo";
  button.addEventListener("click", () => {
    box.classList.remove("is-collapsed");
    button.remove();
  });
  box.classList.add("is-collapsed");
  box.appendChild(button);
}

function setupPapaiVideo() {
  // Vídeo dentro do celular do Papai Noel: roda sozinho, sem som; o botão liga e desliga o som.
  const video = document.querySelector(".papai-video");
  const botao = document.querySelector(".papai-som");
  if (!video || !botao) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { video.removeAttribute("autoplay"); video.pause(); }
  botao.addEventListener("click", () => {
    video.muted = !video.muted;
    if (!video.muted) video.play().catch(() => {});
    botao.setAttribute("aria-pressed", String(!video.muted));
    botao.setAttribute("aria-label", video.muted ? "Ligar o som do vídeo" : "Desligar o som do vídeo");
    botao.querySelector("span").textContent = video.muted ? "🔇" : "🔊";
  });
}

setupMotion();
setupPapaiVideo();
setupIntroVideo();
setupNavigation();
setupAttractions();
setupAboutText();
