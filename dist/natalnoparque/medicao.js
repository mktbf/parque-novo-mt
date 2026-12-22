// Contador do hotsite do Natal: envia os mesmos cliques para o Vercel Web Analytics e para o Google Analytics 4.
// Registra os cliques que importam para a campanha. Cada evento tem no máximo 2 informações.
(function () {
  const nomeGA = { "Como chegar": "como_chegar", "Rede social": "rede_social", "Ver atrações": "ver_atracoes", "Informações da visita": "informacoes_visita", "Vídeo com som": "video_com_som", "Atração aberta": "atracao_aberta", "Pergunta aberta": "pergunta_aberta" };
  const registra = (nome, dados) => {
    try { window.va && window.va("event", { name: nome, data: dados || {} }); } catch (e) {}
    try { typeof window.gtag === "function" && window.gtag("event", nomeGA[nome] || nome, dados || {}); } catch (e) {}
  };
  const onde = (el) => el.closest("header") ? "topo" : el.closest("#servico") ? "servico" : el.closest("#visita") ? "sua visita" : el.closest("footer") ? "rodape" : el.closest(".mobile-menu") ? "menu" : "pagina";

  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("a");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    if (href.includes("google.com/maps")) return registra("Como chegar", { local: onde(a) });
    if (a.classList.contains("rede")) return registra("Rede social", { rede: a.getAttribute("title") || href, local: onde(a) });
    if (href === "#atracoes") return registra("Ver atrações", { local: onde(a) });
    if (href === "#servico") return registra("Informações da visita", { local: onde(a) });
  }, { capture: true });

  const video = document.querySelector("#video-natal");
  if (video) {
    let somContado = false;
    video.addEventListener("volumechange", () => { if (!video.muted && !somContado) { somContado = true; registra("Vídeo com som"); } });
  }

  document.addEventListener("toggle", (ev) => {
    const d = ev.target;
    if (d.classList && d.classList.contains("attraction") && d.open) {
      const t = d.querySelector("summary"); registra("Atração aberta", { atracao: (t && t.textContent.trim()) || "" });
    }
    if (d.classList && d.classList.contains("qa") && d.open) {
      const t = d.querySelector("summary"); registra("Pergunta aberta", { pergunta: (t && t.textContent.trim()) || "" });
    }
  }, true);
})();
