// Cartão de reserva dentro de #espaco/wake-park. A reserva em si fica em /wake-park.
import { rpc } from './api.js';

const CSS = `
:host{display:block;font-family:var(--t,'Barlow',Arial,sans-serif);color:var(--ink,#0D2B4D)}
.wk{padding:72px 0 40px}
.c{background:#fff;border:1px solid var(--line,#D6DBE1);border-top:4px solid #1B8F3A;border-radius:4px;padding:44px 24px;text-align:center;box-shadow:0 12px 32px rgba(13,43,77,.06)}
span{font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#276B22}
h3{margin:8px 0;font-family:var(--d,'Barlow Condensed',sans-serif);font-size:32px;line-height:1.05;text-transform:uppercase}
p{margin:0 auto;color:var(--mut,#5B6875);max-width:480px}
a{display:inline-flex;align-items:center;min-height:54px;margin-top:20px;padding:0 28px;border-radius:4px;background:#58B947;color:#0D2B4D;text-decoration:none;font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:20px;text-transform:uppercase}
a:focus-visible{outline:3px solid #0D2B4D;outline-offset:2px}`;

class PnmtWakeReserva extends HTMLElement {
  async connectedCallback() {
    if (this.shadowRoot) return;
    this.attachShadow({ mode: 'open' });
    let aberto = false, falhou = false;
    try { const p = await rpc('wake_publico'); aberto = !!(p && p.aberto === true); } catch { falhou = true; }
    // Avisa a página (botão do topo) se o público já pode reservar
    this.dispatchEvent(new CustomEvent('pnmt-wake-estado', { bubbles: true, composed: true, detail: { aberto } }));
    const [t, p] = aberto ? ['Garanta sua hora no lago', 'Escolha o dia e o horário, pague e receba o QR Code na hora.']
      : falhou ? ['Reservas indisponíveis no momento', 'Não foi possível carregar os horários. Atualize a página em alguns instantes.']
        : ['Reservas em breve', 'O agendamento on-line do Lago 2D será aberto assim que a operação for liberada.'];
    this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="wk"><div class="c"><span>Wake Park</span><h3>${t}</h3><p>${p}</p>${aberto ? '<a href="/wake-park">Reservar horário</a>' : ''}</div></div>`;
  }
}
if (!customElements.get('pnmt-wake-reserva')) customElements.define('pnmt-wake-reserva', PnmtWakeReserva);
