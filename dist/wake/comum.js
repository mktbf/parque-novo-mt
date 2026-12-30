// Peças usadas pela reserva (/wake-park) e pelo check-in (/instrutor)
import { formatarBRL, formatarDataCurta } from './store.js?v=20261228-3';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (r, s) => r.querySelector(s);
export const nomeDia = (iso) => { const d = formatarDataCurta(iso); return { ...d, longo: { Dom: 'Domingo', Seg: 'Segunda', Ter: 'Terça', Qua: 'Quarta', Qui: 'Quinta', Sex: 'Sexta', 'Sáb': 'Sábado' }[d.dow] || d.dow }; };
const curta = (m) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
const minutos = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + (b || 0); };
export const hora = (h) => curta(minutos(h));
export const faixa = (h, dur = 60) => `${curta(minutos(h))} às ${curta(minutos(h) + dur)}`;
export const quando = (r, dur) => { const d = nomeDia(r.data); return `${d.longo}, ${d.dia} ${d.mes}, ${faixa(r.hora, dur)}`; };
export const preco = (cent) => formatarBRL(cent).replace(/\u00a0/g, ' ').replace(/,00$/, '');
export const nomeTipo = (t) => (t === 'solo' ? 'Hora exclusiva' : 'Hora compartilhada');
export const primeiro = (n) => String(n || '').split(' ')[0];
