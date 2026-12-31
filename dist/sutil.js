/* Ajustes sutis de uso (dez/2026): botão fixo "Como chegar" no celular e "Adicionar ao calendário" no evento em destaque. */
(function () {
  var MAPS = 'https://www.google.com/maps/dir/?api=1&destination=-15.4578,-56.0767';
  var pin = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>';
  var cal = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M12 14v4M10 16h4"/></svg>';

  // 2. Botão fixo "Como chegar" (só aparece no celular, pelo CSS)
  function botaoChegar() {
    if (document.querySelector('.sutil-chegar')) return;
    var a = document.createElement('a');
    a.className = 'sutil-chegar';
    a.href = MAPS; a.target = '_blank'; a.rel = 'noopener';
    a.innerHTML = pin + '<span>Como chegar</span>';
    document.body.appendChild(a);
    document.body.classList.add('sutil-com-chegar');
    // Some quando o rodapé aparece, para não cobrir os links dele
    var rodape = document.querySelector('footer');
    if (rodape && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { a.classList.toggle('is-escondido', es[0].isIntersecting); }).observe(rodape);
    }
  }

  // 3. "Adicionar ao calendário" no card do evento em destaque da home
  function hojeCuiaba() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cuiaba' }).format(new Date()); }
  function ics(D) {
    var hoje = hojeCuiaba();
    var ini = (D.dataInicio > hoje ? D.dataInicio : hoje).replace(/-/g, '');
    var fim = String(D.dataFim || D.dataInicio).replace(/-/g, '');
    var linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Parque Novo Mato Grosso//Agenda//PT', 'BEGIN:VEVENT',
      'UID:' + (D.id || 'evento') + '@parquenovomt.com',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''),
      'DTSTART;TZID=America/Cuiaba:' + ini + 'T180000',
      'DTEND;TZID=America/Cuiaba:' + ini + 'T220000',
      'RRULE:FREQ=DAILY;UNTIL=' + fim + 'T235959',
      'SUMMARY:' + D.nome,
      'LOCATION:Parque Novo Mato Grosso\\, Cuiabá - MT',
      'DESCRIPTION:' + [D.abertura, D.gratuito, 'Como chegar: ' + MAPS].filter(Boolean).join('\\n'),
      'END:VEVENT', 'END:VCALENDAR'];
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(linhas.join('\r\n'));
  }
  function botaoCalendario() {
    var D = window.PNMT_DESTAQUE;
    if (!D || !D.ativo || !D.dataFim || D.dataFim < hojeCuiaba()) return;
    var corpo = document.querySelector('.reference-event-featured-body');
    if (!corpo || corpo.querySelector('.sutil-cal')) return;
    var a = document.createElement('a');
    a.className = 'sutil-cal';
    a.href = ics(D);
    a.download = (D.id || 'evento') + '.ics';
    a.innerHTML = cal + '<span>Adicionar ao calendário</span>';
    a.addEventListener('click', function () { try { window.va && window.va('event', { name: 'Adicionar ao calendário' }); } catch (e) {} });
    corpo.appendChild(a);
  }

  // 31/12/2026: o botão fixo "Como chegar" saiu do celular (cobria o texto das páginas). O endereço com "Como chegar" continua no rodapé.
  function aplicar() { botaoCalendario(); }
  var agendado = false;
  new MutationObserver(function () { if (agendado) return; agendado = true; requestAnimationFrame(function () { agendado = false; botaoCalendario(); }); })
    .observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aplicar); else aplicar();
})();
