import { WAKE } from './config.js?v=20261228-3';
import {
  AVISO_PRIVACIDADE,
  agoraCuiaba,
  cpfValido,
  criarStore,
  formatarBRL,
  formatarCPF,
  formatarDataCurta,
  formatarWhats,
  idadeEm,
  mascararCPF,
  normalizaNome,
  proximasDatas,
  soDigitos,
} from './store.js?v=20261228-3';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CSS = `
:host{display:block;font-family:var(--t,'Barlow',Arial,sans-serif);color:var(--ink,#0D2B4D);box-sizing:border-box}
*,*::before,*::after{box-sizing:border-box}
.wk{padding:72px 0 40px}
.wk-hd{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px 24px;margin-bottom:20px}
.wk-ey{display:inline-flex;align-items:center;gap:10px;font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:13px;letter-spacing:2px;text-transform:uppercase;color:var(--esporte,#3E9E36)}
.wk-ey::before{content:"";width:24px;height:3px;background:var(--esporte,#3E9E36);border-radius:2px}
.wk-hd h2{margin:8px 0 6px;font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:clamp(34px,4.6vw,52px);line-height:.98;text-transform:uppercase;color:var(--ink,#0D2B4D)}
.wk-sub{margin:0;color:var(--mut,#6B7A8C);font-size:16px}
.wk-sub strong{color:var(--ink,#0D2B4D)}
.wk-demo{margin:0 0 20px;padding:12px 16px;border-radius:12px;background:#FFF7E6;border:1px solid #F2D08B;color:#6E4700;font-size:14px;line-height:1.45;display:flex;gap:10px;align-items:flex-start}
.wk-demo b{white-space:nowrap}
.wk-card{background:#fff;border:1px solid var(--line,#D6DBE1);border-radius:18px;padding:28px;box-shadow:0 12px 32px rgba(13,43,77,.06)}
.wk-soon{text-align:center;padding:44px 24px}
.wk-ir{display:flex;flex-wrap:wrap;gap:16px 28px;align-items:center;justify-content:space-between;margin-top:20px}
.wk-ir h3{margin:0 0 4px;font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:600;font-size:30px;line-height:1;text-transform:uppercase}
.wk-ir p{margin:0;color:#33475E}
.wk-ir a.wk-btn{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;min-height:56px;padding:0 36px;font-size:21px}
.wk-soon h3{margin:8px 0 8px;font-family:var(--d,'Barlow Condensed',sans-serif);font-size:32px;text-transform:uppercase}
.wk-soon p{margin:0;color:var(--mut,#6B7A8C);max-width:480px;margin-inline:auto}

.wk-steps{display:flex;gap:8px;margin:0 0 22px;padding:0;list-style:none;overflow-x:auto;scrollbar-width:none}
.wk-steps::-webkit-scrollbar{display:none}
.wk-steps li{flex:1 0 auto;min-width:110px;display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:12px;border:1px solid var(--line,#D6DBE1);font-size:13.5px;font-weight:600;color:var(--mut,#6B7A8C);background:#FAF9F6}
.wk-steps li span{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:#E6EAF0;color:var(--ink,#0D2B4D);flex:0 0 auto}
.wk-steps li.on{background:var(--ink,#0D2B4D);border-color:var(--ink,#0D2B4D);color:#fff}
.wk-steps li.on span{background:var(--green,#58B947);color:#0D2B4D}
.wk-steps li.ok{color:var(--ink,#0D2B4D);border-color:rgba(62,158,54,.45);background:#F2FAF1}
.wk-steps li.ok span{background:var(--esporte,#3E9E36);color:#fff}

.wk-resumo{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;padding:12px 16px;margin-bottom:22px;border-radius:12px;background:#F4F6F9;font-size:15px}
.wk-resumo button{background:none;border:0;color:var(--esporte,#3E9E36);font-weight:700;font-family:inherit;font-size:14px;cursor:pointer;padding:6px 4px;text-decoration:underline;min-height:44px}

.wk-step-t{margin:0 0 6px;font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:28px;line-height:1.05;text-transform:uppercase;color:var(--ink,#0D2B4D)}
.wk-step-t:focus{outline:none}
.wk-horas.cheia{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.wk-horas.cheia .wk-hora-row{display:block}
.wk-horas.cheia .wk-hora-lab{display:none}
.wk-horas.cheia .wk-slot{width:100%}
.wk-help{margin:0 0 18px;font-size:15px;color:var(--mut,#6B7A8C)}

.wk-pistas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:22px}
.wk-pista{padding:16px;border-radius:14px;border:1.5px solid var(--line,#D6DBE1);background:#fff;text-align:left}
.wk-pista.sel{border-color:var(--ink,#0D2B4D);background:#F5F8FC;box-shadow:0 0 0 1px var(--ink,#0D2B4D)}
.wk-pista.off{opacity:.72;background:#F6F6F5;cursor:not-allowed}
.wk-pista-top{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px}
.wk-pista b{font-size:16px;color:var(--ink,#0D2B4D)}
.wk-pista small{display:block;font-size:13.5px;color:var(--mut,#6B7A8C);line-height:1.4}
.wk-tag{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;padding:4px 9px;border-radius:999px;background:#E8F4E6;color:#276B22;white-space:nowrap}
.wk-tag.fase{background:#ECEEF1;color:#4C5A6A}

.wk-lbl{font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mut,#6B7A8C);margin:0 0 10px}
.wk-dias{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 10px;margin-bottom:16px;scrollbar-width:thin}
.wk-dia{flex:0 0 auto;min-width:86px;min-height:66px;padding:10px 12px;border-radius:14px;border:1.5px solid var(--line,#D6DBE1);background:#fff;color:var(--ink,#0D2B4D);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-family:inherit;transition:background .18s,border-color .18s,color .18s}
.wk-dia:hover:not(:disabled){border-color:var(--ink,#0D2B4D)}
.wk-dia.on{background:var(--ink,#0D2B4D);border-color:var(--ink,#0D2B4D);color:#fff}
.wk-dia:disabled{opacity:.48;cursor:not-allowed;background:#F3F4F6}
.wk-dia span{font-size:12px;font-weight:600;opacity:.8}
.wk-dia b{font-size:20px;line-height:1;font-family:var(--d,'Barlow Condensed',sans-serif)}
.wk-dia em{font-style:normal;font-size:11px;text-transform:uppercase;opacity:.75}

.wk-horas{display:grid;gap:10px}
.wk-hora-row{display:grid;grid-template-columns:64px repeat(3,minmax(0,1fr));gap:8px;align-items:center}
.wk-hora-lab{font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:19px;color:var(--ink,#0D2B4D)}
.wk-slot{min-height:48px;padding:8px 10px;border-radius:12px;border:1.5px solid var(--line,#D6DBE1);background:#fff;color:var(--ink,#0D2B4D);font-family:inherit;font-size:15px;font-weight:700;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1;transition:background .18s,border-color .18s,color .18s}
.wk-slot small{font-size:11px;font-weight:500;color:var(--mut,#6B7A8C);margin-top:2px}
.wk-slot:hover:not(:disabled){border-color:var(--esporte,#3E9E36);background:#F2FAF1}
.wk-slot:disabled{background:#F3F4F6;color:#8D99A6;border-color:#E5E9EE;cursor:not-allowed;font-weight:600}
.wk-slot.on{background:var(--ink,#0D2B4D);border-color:var(--ink,#0D2B4D);color:#fff}
.wk-slot.on small{color:#BFD3EA}
.wk-legenda{display:flex;flex-wrap:wrap;gap:14px;margin-top:14px;font-size:13px;color:var(--mut,#6B7A8C)}
.wk-legenda i{display:inline-block;width:11px;height:11px;border-radius:3px;border:1px solid var(--line,#D6DBE1);margin-right:6px;vertical-align:-1px;background:#fff}
.wk-legenda i.occ{background:#F3F4F6;border-color:#DCE1E7}

.wk-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 16px}
.wk-f{display:flex;flex-direction:column;gap:6px}
.wk-f.full{grid-column:1 / -1}
.wk-f label{font-size:14px;font-weight:700;color:var(--ink,#0D2B4D)}
.wk-f input,.wk-f select{min-height:48px;padding:10px 14px;border-radius:12px;border:1.5px solid var(--line,#D6DBE1);background:#fff;font-family:inherit;font-size:16px;color:var(--ink,#0D2B4D);width:100%}
.wk-f input:focus,.wk-f select:focus{outline:2px solid var(--green,#58B947);outline-offset:1px;border-color:var(--ink,#0D2B4D)}
.wk-f input[aria-invalid="true"],.wk-f select[aria-invalid="true"]{border-color:#C0392B;background:#FFF7F6}
.wk-err{color:#B3261E;font-size:13px;font-weight:600;min-height:0}
.wk-resp{margin-top:18px;padding:18px;border-radius:14px;background:#F4F8F3;border:1px solid rgba(62,158,54,.35)}
.wk-resp h4{margin:0 0 4px;font-size:16px;color:var(--ink,#0D2B4D)}
.wk-resp p{margin:0 0 14px;font-size:13.5px;color:#3E5440}

.wk-termo-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px}
.wk-ver{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ink,#0D2B4D);background:#EAEFF5;padding:4px 10px;border-radius:999px}
.wk-termo-box{max-height:240px;overflow-y:auto;padding:16px;border-radius:12px;border:1px solid var(--line,#D6DBE1);background:#FAF9F6;font-size:14px;line-height:1.55;white-space:pre-wrap;color:#223447;margin-bottom:14px}
.wk-check{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:12px;border:1px solid var(--line,#D6DBE1);background:#fff;cursor:pointer;margin-bottom:14px;font-size:15px;line-height:1.4;min-height:48px}
.wk-check input{width:20px;height:20px;margin:2px 0 0;flex:0 0 auto;accent-color:var(--ink,#0D2B4D)}
.wk-priv{margin-top:18px;border:1px solid var(--line,#D6DBE1);border-radius:12px;overflow:hidden}
.wk-priv summary{padding:12px 14px;cursor:pointer;font-weight:700;font-size:14.5px;color:var(--ink,#0D2B4D);background:#F8F9FB;min-height:44px;display:flex;align-items:center}
.wk-priv div{padding:12px 14px;font-size:13.5px;line-height:1.5;white-space:pre-wrap;color:#33475E;border-top:1px solid var(--line,#D6DBE1)}

.wk-rev{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:18px}
.wk-rev-box{padding:14px 16px;border-radius:12px;background:#F7F8FA;border:1px solid var(--line,#D6DBE1)}
.wk-rev-box dt{font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--mut,#6B7A8C);margin:0 0 4px}
.wk-rev-box dd{margin:0;font-size:15px;font-weight:600;color:var(--ink,#0D2B4D);line-height:1.4}
.wk-rev-box small{display:block;font-weight:400;color:var(--mut,#6B7A8C);margin-top:2px;font-size:13px}
.wk-msg{padding:12px 14px;border-radius:12px;background:#FDF2F2;border:1px solid #F3C4C4;color:#8E1E1E;font-size:14px;font-weight:600;margin-bottom:16px}

.wk-actions{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-top:22px;padding-top:18px;border-top:1px solid var(--line,#D6DBE1)}
.wk-btn{min-height:48px;padding:0 24px;border-radius:999px;border:1.5px solid transparent;font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:17px;letter-spacing:.05em;text-transform:uppercase;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;text-decoration:none}
.wk-btn-pri{background:var(--ink,#0D2B4D);color:#fff}
.wk-btn-pri:hover:not(:disabled){background:#143D6D}
.wk-btn-pri:disabled{opacity:.45;cursor:not-allowed}
.wk-btn-sec{background:#fff;border-color:var(--line,#D6DBE1);color:var(--ink,#0D2B4D)}
.wk-btn-sec:hover{border-color:var(--ink,#0D2B4D)}
.wk-btn-grn{background:var(--green,#58B947);color:#0D2B4D}

.wk-voucher{border:2px dashed var(--ink,#0D2B4D);border-radius:18px;padding:28px;background:#FAFBF9}
.wk-v-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
.wk-v-selo{font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;padding:5px 12px;border-radius:999px;background:#FFF3CD;color:#7A4F01;border:1px solid #F0D27A}
.wk-v-code{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:10px 0 6px}
.wk-v-code strong{font-family:var(--d,'Barlow Condensed',sans-serif);font-size:clamp(40px,8vw,56px);letter-spacing:.08em;line-height:1;color:var(--ink,#0D2B4D)}
.wk-v-copy{min-height:44px;padding:0 16px;border-radius:999px;border:1.5px solid var(--ink,#0D2B4D);background:#fff;color:var(--ink,#0D2B4D);font-family:inherit;font-weight:700;font-size:14px;cursor:pointer}
.wk-v-inst{margin:18px 0 0;padding:16px;border-radius:12px;background:#fff;border:1px solid var(--line,#D6DBE1);font-size:14.5px;line-height:1.55;color:#223447}
.wk-v-inst b{display:block;margin-bottom:4px;color:var(--ink,#0D2B4D)}
.wk-v-btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}

button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:2px solid var(--green,#58B947);outline-offset:2px}
@media (max-width:700px){
  .wk{padding:48px 0 28px}
  .wk-card{padding:20px 16px;border-radius:16px}
  .wk-pistas,.wk-grid,.wk-rev{grid-template-columns:1fr}
  .wk-hora-row{grid-template-columns:52px repeat(3,minmax(0,1fr));gap:6px}
  .wk-slot{font-size:14px;padding:6px 4px}
  .wk-actions{flex-direction:column-reverse;align-items:stretch}
  .wk-btn{width:100%}
  .wk-voucher{padding:20px 16px}
}
@media (prefers-reduced-motion:reduce){
  .wk-dia,.wk-slot{transition:none}
}
@media print{
  :host *{visibility:visible}
  .wk-hd,.wk-demo,.wk-steps,.wk-v-btns,.wk-no-print{display:none!important}
  .wk-card{border:0;box-shadow:none;padding:0}
  .wk-voucher{border:2px solid #000}
}
/* Mesmo padrão visual do restante do site: cantos retos e botão verde */
.l2{margin-bottom:20px}
.wk-card,.wk-demo,.wk-steps li,.wk-resumo,.wk-dia,.wk-slot,.wk-f input,.wk-f select,.wk-resp,.wk-termo-box,.wk-check,.wk-priv,.wk-rev-box,.wk-msg,.wk-btn,.wk-voucher,.wk-v-copy,.wk-v-inst,.wk-ver{border-radius:4px}
.wk-card{border-top:4px solid #1B8F3A}
.wk-btn-pri{background:var(--green,#58B947);color:#0D2B4D}
.wk-btn-pri:hover:not(:disabled){background:#6BCB59}
.wk-hd h2,.wk-step-t,.wk-btn{font-weight:600}
@media print{.l2{display:none}}

.wk-arte{position:relative;overflow:hidden;display:flex;align-items:flex-end;min-height:540px;border-radius:4px;background:#0D2B4D;color:#fff;box-shadow:0 18px 44px rgba(13,43,77,.22)}
.wk-arte>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:70% 50%}
.wk-arte::before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(9,30,56,.94) 0%,rgba(9,30,56,.78) 30%,rgba(9,30,56,.18) 58%,rgba(9,30,56,0) 72%),linear-gradient(0deg,rgba(9,30,56,.55) 0%,rgba(9,30,56,0) 38%)}
.wk-arte-t{position:relative;z-index:2;display:flex;flex-direction:column;align-items:flex-start;gap:18px;padding:56px 56px 52px;max-width:820px}
.wk-arte .wk-ey{color:#8FDB80}
.wk-arte .wk-ey::before{background:#58B947}
.wk-arte h2{margin:0;font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:800;font-size:clamp(44px,6.2vw,88px);line-height:.9;letter-spacing:-.5px;text-transform:uppercase;color:#fff;text-shadow:0 2px 24px rgba(0,0,0,.35)}
.wk-arte h2 em{display:block;font-style:normal;color:#6FD45C}
.wk-arte p{margin:0;max-width:440px;font-size:20px;line-height:1.4;color:#F1F5F9;text-shadow:0 1px 10px rgba(0,0,0,.4)}
.wk-arte-a{display:flex;flex-wrap:wrap;align-items:center;gap:16px 26px;margin-top:10px}
.wk-arte-a a{display:inline-flex;align-items:center;justify-content:center;gap:14px;min-height:72px;padding:0 38px;background:#58B947;color:#0D2B4D;border-radius:4px;font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:28px;letter-spacing:.5px;text-transform:uppercase;text-decoration:none;white-space:nowrap;box-shadow:0 12px 32px rgba(0,0,0,.38);transition:background .15s,transform .15s}
.wk-arte-a a:hover{background:#6BCB59;transform:translateY(-2px)}
.wk-arte-a a:focus-visible{outline:3px solid #fff;outline-offset:3px}
.wk-arte-a span{font-size:15px;line-height:1.2;color:#F1F5F9}
.wk-arte-a span b{display:block;font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:32px;line-height:1;color:#fff}
.wk-arte-s{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border:2px solid #6FD45C;border-radius:4px;background:rgba(9,30,56,.55);font-family:var(--d,'Barlow Condensed',sans-serif);font-weight:700;font-size:21px;letter-spacing:1.5px;text-transform:uppercase;color:#8FDB80}
.wk-arte-i{position:absolute;right:12px;bottom:12px;z-index:2;padding:5px 10px;border-radius:4px;background:rgba(9,30,56,.72);font-size:12px;font-weight:600;color:#fff}
@media (max-width:820px){
  .wk-arte{display:block;min-height:0}
  .wk-arte>img{position:static;height:250px;object-position:76% 60%}
  .wk-arte::before{display:none}
  .wk-arte-t{padding:28px 22px 34px;max-width:none}
  .wk-arte p{font-size:17px}
  .wk-arte-a{align-self:stretch}
  .wk-arte-a a{width:100%;padding:0 18px;font-size:25px;min-height:66px}
  .wk-arte-i{bottom:auto;top:214px}
}
@media (prefers-reduced-motion:reduce){.wk-arte-a a{transition:none}.wk-arte-a a:hover{transform:none}}
@media print{.wk-arte{display:none!important}}`;

// Site de teste (Vercel): o botão da reserva aparece para todos. A reserva em /reservawake é de demonstração.
// A abertura de verdade continua travada no painel (termo definitivo, pagamento etc.). Para esconder de novo, troque para false.
const BOTAO_PARA_TODOS = true;

const OBS_VALOR = 'O valor é individual. Os equipamentos de iniciante estão inclusos.';
const textoDuracao = (min) => (Number(min) % 60 === 0 ? `${Number(min) / 60} ${Number(min) === 60 ? 'hora' : 'horas'}` : `${min} minutos`);
const textoSessao = (cfg) => (Number(cfg.vagasPorHorario) > 1
  ? `Sessão de ${textoDuracao(cfg.duracaoMin)} compartilhada (com até ${cfg.vagasPorHorario} pessoas)`
  : `Sessão de ${textoDuracao(cfg.duracaoMin)} para 1 pessoa`);

function criarICS(v, duracaoMin) {
  const [y, m, d] = v.data.split('-').map(Number);
  const [hh, mm] = v.hora.slice(0, 5).split(':').map(Number);
  const pad = (n) => String(n).padStart(2, '0');
  const start = `${y}${pad(m)}${pad(d)}T${pad(hh)}${pad(mm)}00`;
  const endDt = new Date(Date.UTC(y, m - 1, d, hh, mm + Number(duracaoMin || 20), 0));
  const end = `${endDt.getUTCFullYear()}${pad(endDt.getUTCMonth() + 1)}${pad(endDt.getUTCDate())}T${pad(endDt.getUTCHours())}${pad(endDt.getUTCMinutes())}00`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Parque Novo Mato Grosso//Wake Park//PT-BR',
    'BEGIN:VEVENT',
    `UID:${v.codigo}@parquenovomt.com`,
    `DTSTART;TZID=America/Cuiaba:${start}`,
    `DTEND;TZID=America/Cuiaba:${end}`,
    `SUMMARY:Wake Park · ${v.codigo}`,
    `DESCRIPTION:Reserva ${v.codigo}. Chegue 20 min antes no Complexo Sunset.`,
    'LOCATION:Wake Park - Parque Novo Mato Grosso, Cuiabá-MT',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `wake-park-${v.codigo}.ics`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

class PnmtWakeReserva extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.store = null;
    this.teste = false;
    this.state = {
      loading: true,
      fechado: false,
      falhou: false,
      aberto: false,
      config: null,
      termo: null,
      disp: [],
      passo: 1,
      data: '',
      hora: '',
      nome: '',
      cpf: '',
      nascimento: '',
      whatsapp: '',
      email: '',
      resp_nome: '',
      resp_cpf: '',
      resp_parentesco: '',
      termo_aceito: false,
      termo_assinante: '',
      privacidade_ciente: false,
      erros: {},
      erroGeral: '',
      enviando: false,
      voucher: null,
      copiado: false,
    };
  }

  connectedCallback() {
    this.teste = this.hasAttribute('teste');
    this.store = criarStore(this.teste ? 'demo' : WAKE.modo);
    this.carregar();
  }

  async carregar() {
    try {
      const pub = await this.store.publico();
      this.state.aberto = pub.aberto === true;
      if (!this.teste) {
        // Avisa a página (botão do topo) se o público já pode reservar
        this.dispatchEvent(new CustomEvent('pnmt-wake-estado', { bubbles: true, composed: true, detail: { aberto: this.state.aberto || BOTAO_PARA_TODOS, equipe: pub.equipe === true } }));
        if (!pub.aberto && !pub.equipe) {
          // Visitante com as reservas fechadas no painel
          if (BOTAO_PARA_TODOS) { this.state.vitrine = true; this.state.config = pub.config || null; } else this.state.fechado = true;
          this.state.loading = false;
          this.render();
          return;
        }
      }
      this.state.config = pub.config;
      this.state.termo = pub.termo;
      const datas = proximasDatas(pub.config, agoraCuiaba().dataISO);
      if (datas.length) {
        this.state.disp = await this.store.disponibilidade(datas[0], datas[datas.length - 1]);
        // Seleciona a primeira data que tenha ao menos 1 horário livre e futuro
        const primeiraLivre = datas.find((d) => this.temVagaNoDia(d));
        this.state.data = this.state.data && datas.includes(this.state.data) ? this.state.data : (primeiraLivre || datas[0]);
      }
      this.state.loading = false;
    } catch (e) {
      this.state.loading = false;
      this.state.falhou = true;
    }
    this.render();
  }

  async recarregarDisp() {
    const datas = proximasDatas(this.state.config, agoraCuiaba().dataISO);
    if (!datas.length) return;
    this.state.disp = await this.store.disponibilidade(datas[0], datas[datas.length - 1]);
  }

  slotPassado(dataISO, hora) {
    const ag = agoraCuiaba();
    const [y, m, d] = dataISO.split('-').map(Number);
    const [hh, mm] = hora.slice(0, 5).split(':').map(Number);
    const slotMs = Date.UTC(y, m - 1, d, hh, mm, 0);
    return slotMs < ag.cbaMs + Number(this.state.config?.antecedenciaMinHoras || 0) * 3600 * 1000;
  }

  temVagaNoDia(dataISO) {
    return this.state.disp.some((s) => s.data === dataISO && !s.bloqueado && s.ocupadas < s.vagas && !this.slotPassado(s.data, s.hora));
  }

  isMenor() {
    if (!this.state.nascimento || !this.state.data) return false;
    const idade = idadeEm(this.state.nascimento, this.state.data);
    return idade !== null && idade < 18;
  }

  assinanteEsperado() {
    return this.isMenor() ? this.state.resp_nome : this.state.nome;
  }

  irPara(passo) {
    this.state.passo = passo;
    this.state.erroGeral = '';
    this.render();
    const t = this.root.querySelector('.wk-step-t');
    if (t) t.focus({ preventScroll: false });
  }

  validarDados() {
    const s = this.state;
    const erros = {};
    const ag = agoraCuiaba();
    const nome = s.nome.replace(/\s+/g, ' ').trim();
    if (nome.split(' ').length < 2 || nome.length < 5) erros.nome = 'Informe nome e sobrenome.';
    if (!cpfValido(s.cpf)) erros.cpf = 'CPF inválido. Confira os 11 dígitos.';
    const idade = idadeEm(s.nascimento, s.data);
    if (idade === null || s.nascimento >= ag.dataISO || s.nascimento < '1900-01-01') {
      erros.nascimento = 'Informe uma data de nascimento válida.';
    }
    const wh = soDigitos(s.whatsapp);
    if (wh.length < 10 || wh.length > 11) erros.whatsapp = 'Informe DDD e número válidos.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email.trim())) erros.email = 'Informe um e-mail válido.';

    if (idade !== null && idade < 18) {
      const rn = s.resp_nome.replace(/\s+/g, ' ').trim();
      if (rn.split(' ').length < 2 || rn.length < 5) erros.resp_nome = 'Informe o nome completo do responsável legal.';
      if (!cpfValido(s.resp_cpf)) erros.resp_cpf = 'CPF do responsável inválido.';
      if (!s.resp_parentesco) erros.resp_parentesco = 'Selecione o parentesco.';
    }
    s.erros = erros;
    return Object.keys(erros).length === 0;
  }

  termoValido() {
    const s = this.state;
    const esperado = this.assinanteEsperado();
    return Boolean(
      s.termo_aceito &&
      s.privacidade_ciente &&
      s.termo_assinante.trim() &&
      normalizaNome(s.termo_assinante) === normalizaNome(esperado)
    );
  }

  async confirmar() {
    if (this.state.enviando) return;
    this.state.enviando = true;
    this.state.erroGeral = '';
    this.render();
    try {
      const s = this.state;
      const res = await this.store.reservar({
        data: s.data,
        hora: s.hora,
        nome: s.nome,
        cpf: s.cpf,
        nascimento: s.nascimento,
        whatsapp: s.whatsapp,
        email: s.email,
        resp_nome: this.isMenor() ? s.resp_nome : null,
        resp_cpf: this.isMenor() ? s.resp_cpf : null,
        resp_parentesco: this.isMenor() ? s.resp_parentesco : null,
        termo_versao: s.termo.versao,
        termo_aceito: s.termo_aceito,
        termo_assinante: s.termo_assinante,
        privacidade_ciente: s.privacidade_ciente,
        ambiente: WAKE.ambiente,
      });
      this.state.enviando = false;
      if (!res.ok) {
        if (res.erro === 'WAKE_ESGOTADO' || res.erro === 'WAKE_BLOQUEADO' || res.erro === 'WAKE_DIA_INDISPONIVEL') {
          await this.recarregarDisp();
          this.state.hora = '';
          this.state.passo = 1;
          this.state.erroGeral = res.mensagem;
        } else if (res.erro === 'WAKE_FECHADO') {
          this.state.fechado = true;
        } else if (res.erro === 'WAKE_TERMO') {
          // O termo mudou no meio do caminho: mostra a versão nova e pede o aceite de novo
          this.state.termo = (await this.store.publico()).termo;
          this.state.termo_aceito = false;
          this.state.passo = 3;
          this.state.erroGeral = res.mensagem;
        } else {
          this.state.erroGeral = res.mensagem;
        }
        this.render();
        return;
      }
      this.state.voucher = {
        ...res,
        nome: s.nome,
        menor: this.isMenor(),
        resp_nome: s.resp_nome,
        termo_assinante: s.termo_assinante,
      };
      await this.recarregarDisp();
      this.render();
      const vEl = this.root.querySelector('.wk-v-code strong');
      if (vEl) vEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {
      this.state.enviando = false;
      this.state.erroGeral = 'Erro ao registrar a reserva. Tente novamente.';
      this.render();
    }
  }

  resetNova() {
    this.state.voucher = null;
    this.state.hora = '';
    this.state.passo = 1;
    this.state.termo_aceito = false;
    this.state.termo_assinante = '';
    this.state.privacidade_ciente = false;
    this.state.erros = {};
    this.state.erroGeral = '';
    this.state.copiado = false;
    this.render();
  }

  renderPassos() {
    const labels = ['Horário', 'Seus dados', 'Termo', 'Confirmar'];
    return `<ol class="wk-steps" aria-label="Etapas da reserva">${labels
      .map((l, i) => {
        const n = i + 1;
        const cls = n === this.state.passo ? 'on' : n < this.state.passo ? 'ok' : '';
        return `<li class="${cls}"${n === this.state.passo ? ' aria-current="step"' : ''}><span>${n < this.state.passo ? '✓' : n}</span>${l}</li>`;
      })
      .join('')}</ol>`;
  }

  renderResumo() {
    if (this.state.passo === 1 || !this.state.data || !this.state.hora) return '';
    const dt = formatarDataCurta(this.state.data);
    const val = formatarBRL(this.state.config.precoCentavos);
    return `<div class="wk-resumo"><span><strong>Lago 2D</strong> · ${esc(dt.label)} · <strong>${esc(this.state.hora)}</strong> · ${esc(val)}</span><button type="button" data-alterar-hora>Alterar horário</button></div>`;
  }

  renderPasso1() {
    const cfg = this.state.config;
    const datas = proximasDatas(cfg, agoraCuiaba().dataISO);
    const slotsDia = this.state.disp.filter((s) => s.data === this.state.data);
    const porHora = new Map();
    for (const s of slotsDia) {
      const h = s.hora.slice(0, 2) + 'h';
      if (!porHora.has(h)) porHora.set(h, []);
      porHora.get(h).push(s);
    }

    const umPorHora = Number(cfg.duracaoMin) === 60;

    return `
      <h3 class="wk-step-t" tabindex="-1" style="margin-bottom:18px">1. Escolha o dia e o horário</h3>
      <p class="wk-lbl">Escolha o dia</p>
      <div class="wk-dias" role="group" aria-label="Datas disponíveis">
        ${datas.map((d) => {
          const info = formatarDataCurta(d);
          const livre = this.temVagaNoDia(d);
          return `<button type="button" class="wk-dia${d === this.state.data ? ' on' : ''}" data-dia="${esc(d)}" aria-pressed="${d === this.state.data}"${livre ? '' : ' disabled'}><span>${esc(info.dow)}</span><b>${esc(info.dia)}</b><em>${livre ? esc(info.mes) : 'Esgotado'}</em></button>`;
        }).join('')}
      </div>

      <p class="wk-lbl">Escolha o horário (${esc(formatarDataCurta(this.state.data).label)})</p>
      <div class="wk-horas${umPorHora ? ' cheia' : ''}" role="group" aria-label="Horários disponíveis">
        ${[...porHora.entries()].map(([hLab, lista]) => `
          <div class="wk-hora-row">
            <span class="wk-hora-lab">${esc(hLab)}</span>
            ${lista.map((sl) => {
              const past = this.slotPassado(sl.data, sl.hora);
              const off = sl.bloqueado || sl.ocupadas >= sl.vagas || past;
              const motivo = sl.bloqueado ? 'Bloqueado' : sl.ocupadas >= sl.vagas ? 'Esgotado' : past ? 'Indisp.' : sl.vagas > 1 ? (sl.vagas - sl.ocupadas === 1 ? '1 vaga' : `${sl.vagas - sl.ocupadas} vagas`) : 'Livre';
              const on = this.state.hora === sl.hora && !off;
              return `<button type="button" class="wk-slot${on ? ' on' : ''}" data-hora="${esc(sl.hora)}"${off ? ' disabled' : ''} aria-label="${esc(sl.hora)} — ${motivo}">${umPorHora ? `${parseInt(sl.hora, 10)}h às ${parseInt(sl.hora, 10) + 1}h` : esc(sl.hora)}<small>${motivo}</small></button>`;
            }).join('')}
          </div>
        `).join('')}
      </div>
      <div class="wk-legenda" aria-hidden="true"><span><i></i>Disponível</span><span><i class="occ"></i>Esgotado ou bloqueado</span></div>
    `;
  }

  renderPasso2() {
    const s = this.state;
    const e = s.erros;
    const menor = this.isMenor();
    const field = (id, label, val, attrs = '', errKey = id) => `
      <div class="wk-f${['nome', 'email', 'resp_nome'].includes(id) ? ' full' : ''}">
        <label for="wk-${id}">${label}</label>
        <input id="wk-${id}" name="${id}" value="${esc(val)}" ${attrs}${e[errKey] ? ` aria-invalid="true" aria-describedby="wk-e-${errKey}"` : ''}>
        ${e[errKey] ? `<span class="wk-err" id="wk-e-${errKey}" role="alert">${esc(e[errKey])}</span>` : ''}
      </div>`;

    return `
      <h3 class="wk-step-t" tabindex="-1">2. Pré-cadastro do participante</h3>
      <p class="wk-help">Não é necessário criar conta nem senha.</p>
      <div class="wk-grid">
        ${field('nome', 'Nome completo *', s.nome, 'type="text" autocomplete="name" placeholder="Nome e sobrenome"')}
        ${field('cpf', 'CPF *', s.cpf, 'type="text" inputmode="numeric" maxlength="14" placeholder="000.000.000-00"')}
        ${field('nascimento', 'Data de nascimento *', s.nascimento, 'type="date" max="' + agoraCuiaba().dataISO + '"')}
        ${field('whatsapp', 'WhatsApp *', s.whatsapp, 'type="tel" inputmode="tel" maxlength="15" placeholder="(65) 99999-9999"')}
        ${field('email', 'E-mail *', s.email, 'type="email" autocomplete="email" placeholder="seu@email.com"')}
      </div>

      ${menor ? `
        <div class="wk-resp">
          <h4>Dados do responsável legal</h4>
          <p>Participante menor de 18 anos na data escolhida. O WhatsApp e o e-mail acima devem ser do responsável.</p>
          <div class="wk-grid">
            ${field('resp_nome', 'Nome completo do responsável *', s.resp_nome, 'type="text" placeholder="Nome e sobrenome"')}
            ${field('resp_cpf', 'CPF do responsável *', s.resp_cpf, 'type="text" inputmode="numeric" maxlength="14" placeholder="000.000.000-00"')}
            <div class="wk-f">
              <label for="wk-resp_parentesco">Parentesco *</label>
              <select id="wk-resp_parentesco" name="resp_parentesco"${e.resp_parentesco ? ' aria-invalid="true" aria-describedby="wk-e-resp_parentesco"' : ''}>
                <option value="">Selecione</option>
                ${['Mãe', 'Pai', 'Tutor legal'].map((op) => `<option value="${op}"${s.resp_parentesco === op ? ' selected' : ''}>${op}</option>`).join('')}
              </select>
              ${e.resp_parentesco ? `<span class="wk-err" id="wk-e-resp_parentesco" role="alert">${esc(e.resp_parentesco)}</span>` : ''}
            </div>
          </div>
        </div>
      ` : ''}

      <div class="wk-actions">
        <button type="button" class="wk-btn wk-btn-sec" data-voltar="1">← Voltar</button>
        <button type="button" class="wk-btn wk-btn-pri" data-avancar-dados>Continuar →</button>
      </div>
    `;
  }

  renderPasso3() {
    const s = this.state;
    const menor = this.isMenor();
    const esperado = this.assinanteEsperado();
    const assMismatch = s.termo_assinante.trim() && normalizaNome(s.termo_assinante) !== normalizaNome(esperado);

    return `
      <h3 class="wk-step-t" tabindex="-1">3. Termo de ciência de risco</h3>
      <div class="wk-termo-head">
        <span class="wk-help" style="margin:0">Leia o texto completo antes de confirmar.</span>
        <span class="wk-ver">Versão ${esc(s.termo.versao)}</span>
      </div>
      <div class="wk-termo-box" tabindex="0" aria-label="Texto do Termo de Ciência de Risco">${esc(s.termo.texto)}</div>

      <label class="wk-check">
        <input type="checkbox" id="wk-termo-ok"${s.termo_aceito ? ' checked' : ''}>
        <span>Li o Termo de Ciência de Risco e estou ciente dos riscos da atividade.</span>
      </label>

      <div class="wk-f" style="margin-bottom:14px">
        <label for="wk-assinante">Nome completo de quem assina${menor ? ' (responsável legal)' : ''} *</label>
        <input id="wk-assinante" type="text" value="${esc(s.termo_assinante)}" placeholder="Digite exatamente: ${esc(esperado)}"${assMismatch ? ' aria-invalid="true" aria-describedby="wk-e-ass"' : ''}>
        ${assMismatch ? `<span class="wk-err" id="wk-e-ass" role="alert">O nome deve corresponder exatamente a: ${esc(esperado)}</span>` : ''}
      </div>

      <details class="wk-priv">
        <summary>Aviso de privacidade (LGPD)</summary>
        <div>${esc(s.config.privacidade || AVISO_PRIVACIDADE)}</div>
      </details>
      <label class="wk-check" style="margin-top:10px">
        <input type="checkbox" id="wk-priv-ok"${s.privacidade_ciente ? ' checked' : ''}>
        <span>Li o aviso de privacidade sobre o uso dos dados desta reserva.</span>
      </label>

      <div class="wk-actions">
        <button type="button" class="wk-btn wk-btn-sec" data-voltar="2">← Voltar</button>
        <button type="button" class="wk-btn wk-btn-pri" id="wk-go-4"${this.termoValido() ? '' : ' disabled'}>Continuar →</button>
      </div>
    `;
  }

  renderPasso4() {
    const s = this.state;
    const dt = formatarDataCurta(s.data);
    const val = formatarBRL(s.config.precoCentavos);
    const agoraLabel = new Date().toLocaleString('pt-BR', { timeZone: 'America/Cuiaba', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    return `
      <h3 class="wk-step-t" tabindex="-1">4. Revise e confirme</h3>
      <p class="wk-help">Confira as informações abaixo antes de emitir o voucher.</p>
      <dl class="wk-rev">
        <div class="wk-rev-box"><dt>Pista e horário</dt><dd>Lago 2D · ${esc(dt.label)} às ${esc(s.hora)}</dd><small>${esc(textoSessao(s.config))}</small></div>
        <div class="wk-rev-box"><dt>Valor preliminar</dt><dd>${esc(val)} por pessoa</dd><small>${OBS_VALOR} Nada é cobrado agora.</small></div>
        <div class="wk-rev-box"><dt>Participante</dt><dd>${esc(s.nome)}</dd><small>CPF ${esc(mascararCPF(s.cpf))} · ${esc(s.whatsapp)} · ${esc(s.email)}</small></div>
        <div class="wk-rev-box"><dt>Termo de ciência</dt><dd>Versão ${esc(s.termo.versao)}</dd><small>Assinado por ${esc(s.termo_assinante)} (${esc(agoraLabel)})</small></div>
        ${this.isMenor() ? `<div class="wk-rev-box" style="grid-column:1/-1"><dt>Responsável legal</dt><dd>${esc(s.resp_nome)} (${esc(s.resp_parentesco)})</dd><small>CPF ${esc(mascararCPF(s.resp_cpf))}</small></div>` : ''}
      </dl>

      <div class="wk-actions">
        <button type="button" class="wk-btn wk-btn-sec" data-voltar="3">← Voltar</button>
        <button type="button" class="wk-btn wk-btn-grn" id="wk-confirmar"${s.enviando ? ' disabled' : ''}>${s.enviando ? 'Registrando...' : 'Confirmar reserva'}</button>
      </div>
    `;
  }

  renderVoucher() {
    const v = this.state.voucher;
    const dt = formatarDataCurta(v.data);
    return `
      <div class="wk-voucher">
        <div class="wk-v-top">
          <span class="wk-ey">Pré-reserva recebida</span>
          ${this.teste || !this.state.aberto ? '<span class="wk-v-selo">TESTE</span>' : ''}
        </div>
        <p style="margin:0;color:var(--mut,#6B7A8C);font-size:15px">A equipe confirma pelo WhatsApp. Guarde seu código:</p>
        <div class="wk-v-code">
          <strong>${esc(v.codigo)}</strong>
          <button type="button" class="wk-v-copy" id="wk-copy">${this.state.copiado ? 'Copiado ✓' : 'Copiar código'}</button>
        </div>
        <dl class="wk-rev" style="margin-top:16px">
          <div class="wk-rev-box"><dt>Data e horário</dt><dd>${esc(dt.label)} às ${esc(v.hora)}</dd><small>Lago 2D · ${esc(textoDuracao(this.state.config.duracaoMin))}</small></div>
          <div class="wk-rev-box"><dt>Valor preliminar</dt><dd>${esc(formatarBRL(v.valor_centavos))}</dd><small>Pagamento: a definir (sem cobrança agora)</small></div>
          <div class="wk-rev-box"><dt>Participante</dt><dd>${esc(v.nome)}</dd>${v.menor ? `<small>Responsável: ${esc(v.resp_nome)}</small>` : ''}</div>
          <div class="wk-rev-box"><dt>Termo registrado</dt><dd>Versão ${esc(v.termo_versao)}</dd><small>Assinado por ${esc(v.termo_assinante)}</small></div>
        </dl>
        <div class="wk-v-inst">
          <b>Instruções de chegada</b>
          ${esc(this.state.config.instrucoes)}
        </div>
        <div class="wk-v-btns">
          <button type="button" class="wk-btn wk-btn-pri" id="wk-print">Salvar / Imprimir voucher</button>
          <button type="button" class="wk-btn wk-btn-sec" id="wk-ics">Adicionar à minha agenda</button>
          <button type="button" class="wk-btn wk-btn-sec" id="wk-nova">Fazer outra reserva</button>
        </div>
      </div>
    `;
  }

  render() {
    if (this.state.fechado || this.state.falhou) {
      const [t, p] = this.state.fechado
        ? ['Reservas em breve', 'O agendamento on-line do Lago 2D será aberto assim que a operação for liberada.']
        : ['Reservas indisponíveis no momento', 'Não foi possível carregar os horários. Atualize a página em alguns instantes.'];
      this.root.innerHTML = this.state.fechado
        ? `<style>${CSS}</style><div class="wk"><div class="wk-arte">
            <img src="/wake/visual/reserva-arte.jpg" alt="Pessoa andando de wakeboard no lago, puxada pelo cabo, no fim da tarde" loading="lazy"><span class="wk-arte-i">Imagem ilustrativa</span>
            <div class="wk-arte-t"><span class="wk-ey">Wake Park · Lago 2D</span><h2>Wake Park. <em>Reservas em breve.</em></h2><p>Logo você escolhe seu horário aqui e vem andar de wake com a gente.</p></div>
          </div></div>`
        : `<style>${CSS}</style><div class="wk"><div class="wk-card wk-soon"><span class="wk-ey">Wake Park</span><h3>${t}</h3><p>${p}</p></div></div>`;
      return;
    }

    const s = this.state;
    const cfg = s.config;
    const body = s.loading
      ? `<div class="wk-card"><p style="margin:0;color:var(--mut,#6B7A8C)">Carregando horários...</p></div>`
      : s.voucher
        ? `<div class="wk-card">${this.renderVoucher()}</div>`
        : `<div class="wk-arte">
            <img src="/wake/visual/reserva-arte.jpg" alt="Pessoa andando de wakeboard no lago, puxada pelo cabo, no fim da tarde" loading="lazy"><span class="wk-arte-i">Imagem ilustrativa</span>
            <div class="wk-arte-t">
              <span class="wk-ey">Wake Park · Lago 2D</span>
              <h2>Wake Park aberto. <em>Reserve seu horário.</em></h2>
              <p>Escolha o dia, chame a turma e venha andar de wake com a gente.</p>
              <div class="wk-arte-a">
                <a href="/reservawake" target="_blank" rel="noopener" aria-label="Reservar agora (abre em nova aba)">Reservar agora <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a>
                ${cfg ? `<span>A partir de <b>${esc(formatarBRL(cfg.precoCentavos).replace(/,00$/, ''))}</b></span>` : ''}
              </div>
            </div>
          </div>`; // a reserva roda na página própria (/reservawake)

    this.root.innerHTML = `
      <style>${CSS}</style>
      <div class="wk">
        ${s.loading || s.voucher ? '<div class="wk-hd"><div><span class="wk-ey">Reserva</span><h2>Reserve seu horário no Wake Park.</h2></div></div>' : ''}
        ${this.teste
          ? '<div class="wk-demo" role="note"><b>Ambiente de teste:</b><span>Dados fictícios, salvos só neste navegador. Nenhuma reserva é real e nada é cobrado.</span></div>'
          : !s.aberto && !s.vitrine
            ? '<div class="wk-demo" role="note"><b>Só a equipe vê isto:</b><span>o botão já aparece para todos, mas a reserva ainda é de demonstração. A abertura de verdade segue fechada no painel.</span></div>'
            : ''}
        ${body}
      </div>
    `;

    this.bind();
  }

  bind() {
    const r = this.root;
    r.querySelectorAll('[data-dia]').forEach((b) => {
      b.onclick = () => { this.state.data = b.dataset.dia; this.state.hora = ''; this.render(); };
    });
    r.querySelectorAll('[data-hora]').forEach((b) => {
      b.onclick = () => { this.state.hora = b.dataset.hora; this.irPara(2); };
    });
    r.querySelectorAll('[data-voltar]').forEach((b) => {
      b.onclick = () => this.irPara(Number(b.dataset.voltar));
    });
    const alt = r.querySelector('[data-alterar-hora]');
    if (alt) alt.onclick = () => this.irPara(1);

    // Passo 2 inputs
    const bindInput = (id, key, fmt) => {
      const el = r.querySelector(`#wk-${id}`);
      if (!el) return;
      el.addEventListener('input', () => {
        const val = fmt ? fmt(el.value) : el.value;
        if (fmt && el.value !== val) el.value = val;
        this.state[key] = val;
        if (this.state.erros[key]) delete this.state.erros[key];
      });
    };
    bindInput('nome', 'nome');
    bindInput('cpf', 'cpf', formatarCPF);
    bindInput('whatsapp', 'whatsapp', formatarWhats);
    bindInput('email', 'email');
    bindInput('resp_nome', 'resp_nome');
    bindInput('resp_cpf', 'resp_cpf', formatarCPF);

    const nasc = r.querySelector('#wk-nascimento');
    if (nasc) {
      nasc.addEventListener('change', () => {
        const antes = this.isMenor();
        this.state.nascimento = nasc.value;
        if (antes !== this.isMenor()) this.render();
      });
    }
    const par = r.querySelector('#wk-resp_parentesco');
    if (par) par.addEventListener('change', () => { this.state.resp_parentesco = par.value; });

    const btnDados = r.querySelector('[data-avancar-dados]');
    if (btnDados) {
      btnDados.onclick = () => {
        if (this.validarDados()) this.irPara(3);
        else {
          this.render();
          const inv = this.root.querySelector('[aria-invalid="true"]');
          if (inv) inv.focus();
        }
      };
    }

    // Passo 3
    const updateGo4 = () => {
      const b = r.querySelector('#wk-go-4');
      if (b) b.disabled = !this.termoValido();
    };
    const ckT = r.querySelector('#wk-termo-ok');
    if (ckT) ckT.addEventListener('change', () => { this.state.termo_aceito = ckT.checked; updateGo4(); });
    const ckP = r.querySelector('#wk-priv-ok');
    if (ckP) ckP.addEventListener('change', () => { this.state.privacidade_ciente = ckP.checked; updateGo4(); });
    const ass = r.querySelector('#wk-assinante');
    if (ass) {
      ass.addEventListener('input', () => {
        this.state.termo_assinante = ass.value;
        const esperado = this.assinanteEsperado();
        const mismatch = ass.value.trim() && normalizaNome(ass.value) !== normalizaNome(esperado);
        ass.setAttribute('aria-invalid', String(Boolean(mismatch)));
        let errEl = r.querySelector('#wk-e-ass');
        if (mismatch) {
          if (!errEl) {
            errEl = document.createElement('span');
            errEl.className = 'wk-err';
            errEl.id = 'wk-e-ass';
            errEl.setAttribute('role', 'alert');
            ass.parentElement.appendChild(errEl);
          }
          errEl.textContent = `O nome deve corresponder exatamente a: ${esperado}`;
        } else if (errEl) {
          errEl.remove();
        }
        updateGo4();
      });
    }
    const go4 = r.querySelector('#wk-go-4');
    if (go4) go4.onclick = () => { if (this.termoValido()) this.irPara(4); };

    // Passo 4
    const conf = r.querySelector('#wk-confirmar');
    if (conf) conf.onclick = () => this.confirmar();

    // Voucher
    const cp = r.querySelector('#wk-copy');
    if (cp) {
      cp.onclick = async () => {
        try { await navigator.clipboard.writeText(this.state.voucher.codigo); } catch (e) {}
        this.state.copiado = true;
        cp.textContent = 'Copiado ✓';
      };
    }
    const pr = r.querySelector('#wk-print');
    if (pr) pr.onclick = () => window.print();
    const ics = r.querySelector('#wk-ics');
    if (ics) ics.onclick = () => criarICS(this.state.voucher, this.state.config.duracaoMin);
    const nova = r.querySelector('#wk-nova');
    if (nova) nova.onclick = () => this.resetNova();
  }
}

if (!customElements.get('pnmt-wake-reserva')) {
  customElements.define('pnmt-wake-reserva', PnmtWakeReserva);
}
