// Teste do fluxo novo de reserva do Wake Park (só /wake-teste).
// Sessão de 1 hora, sexta a domingo, compartilhada ou exclusiva. Tudo fica salvo só neste navegador.
// Não fala com o banco do parque nem com o Asaas: o pagamento é simulado.
import {
  soDigitos, cpfValido, formatarCPF, mascararCPF, formatarWhats, formatarBRL,
  normalizaNome, agoraCuiaba, idadeEm, proximasDatas, formatarDataCurta, AVISO_PRIVACIDADE,
} from './store.js?v=20261228-3';
import { qrcode } from './qrcode.js?v=1';

export const CHAVE = 'pnmt_wake_demo_v4';
const TERMO_VERSAO = 'PROVISÓRIO-02';
const OBS = 'O valor é individual. Os equipamentos de iniciante estão inclusos.';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (r, s) => r.querySelector(s);
const nomeDia = (iso) => { const d = formatarDataCurta(iso); return { ...d, longo: { Dom: 'Domingo', Seg: 'Segunda', Ter: 'Terça', Qua: 'Quarta', Qui: 'Quinta', Sex: 'Sexta', 'Sáb': 'Sábado' }[d.dow] || d.dow }; };
const faixa = (h) => `${h}h às ${h + 1}h`;
const quando = (r) => { const d = nomeDia(r.data); return `${d.longo}, ${d.dia} ${d.mes}, ${faixa(r.hora)}`; };
const preco = (cent) => formatarBRL(cent).replace(/\u00a0/g, ' ').replace(/,00$/, '');

const EXEMPLO = {
  adulto: { nome: 'Carla Souza Lima', cpf: '52998224725', nascimento: '1995-04-18', whatsapp: '65900000000', email: 'carla@exemplo.com' },
  menor: { nome: 'Lucas Almeida Prado', cpf: '11144477735', nascimento: '2013-03-14', whatsapp: '65900000000', email: 'marina@exemplo.com', resp_nome: 'Marina Almeida Prado', resp_cpf: '39053344705', resp_parentesco: 'Mãe' },
};

function semente() {
  const config = { dias: [5, 6, 0], inicio: 9, fim: 17, vagas: 3, preco: 6000, precoSolo: 18000, antecedenciaMinHoras: 2, diasAFrente: 45, cupom: { codigo: 'TESTE10', pct: 10 } };
  const d = proximasDatas(config);
  const r = (id, nome, data, hora, tipo, status, forma) => ({ id, codigo: id, cpf: '', nome, data, hora, tipo, valor: tipo === 'solo' ? config.precoSolo : config.preco, status, forma, whatsapp: '', termo_em: new Date().toISOString(), imagem: false });
  return {
    config, pessoas: {}, bloqueios: [{ data: d[1], hora: 13 }],
    reservas: [
      r('WK2A7C', 'Pessoa de exemplo 1', d[1], 10, 'comp', 'paga', 'Pix'),
      r('WK5D9E', 'Pessoa de exemplo 2', d[1], 10, 'comp', 'paga', 'Cartão'),
      r('WK8F3H', 'Pessoa de exemplo 3', d[1], 11, 'comp', 'paga', 'Pix'),
      r('WK4J6K', 'Pessoa de exemplo 4', d[1], 15, 'solo', 'paga', 'Pix'),
      r('WK9L2M', 'Pessoa de exemplo 5', d[2], 9, 'comp', 'paga', 'Cartão'),
    ],
  };
}

// QR Code: leva o número da reserva e os horários. Nenhum dado pessoal vai no código.
const ORIGEM = 'https://parque-novo-mt.vercel.app/wake-teste';
const linkCheckin = (rs) => `${/^https?:$/.test(location.protocol) ? location.origin + location.pathname : ORIGEM}#checkin=${rs[0].codigo}${rs.map((r) => `.${r.data.replace(/-/g, '')}-${r.hora}-${r.tipo === 'solo' ? 's' : 'c'}`).join('')}`;
function qrSVG(texto, rotulo) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  const n = q.getModuleCount(), m = 4; let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + m * 2} ${n + m * 2}" role="img" aria-label="${esc(rotulo)}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
// Etapas do atendimento
const ETAPAS = { '': 'Não chegou', chegou: 'Chegou' };
const horaDe = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: 'America/Cuiaba', hour: '2-digit', minute: '2-digit' });

let memoria = null; // reserva para navegador que bloqueia o armazenamento
export function ler() {
  if (memoria) return memoria;
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (s && s.config && s.reservas) return s;
  } catch { /* segue com os dados novos */ }
  const novo = semente();
  gravar(novo);
  return novo;
}
function gravar(db) {
  try { localStorage.setItem(CHAVE, JSON.stringify(db)); } catch { memoria = db; }
}

const horasDoDia = (c) => Array.from({ length: c.fim - c.inicio }, (_, i) => c.inicio + i);

export function situacao(db, data, hora) {
  const c = db.config;
  const rs = db.reservas.filter((r) => r.data === data && r.hora === hora && r.status !== 'cancelada');
  const ag = agoraCuiaba();
  const [y, m, d] = data.split('-').map(Number);
  const falta = (Date.UTC(y, m - 1, d, hora) - ag.cbaMs) / 3600000;
  const bloqueado = db.bloqueios.some((b) => b.data === data && b.hora === hora);
  const exclusiva = rs.some((r) => r.tipo === 'solo');
  const livres = bloqueado || exclusiva || falta < c.antecedenciaMinHoras ? 0 : Math.max(0, c.vagas - rs.length);
  return { rs, bloqueado, exclusiva, livres, encerrado: falta < c.antecedenciaMinHoras };
}
const cabe = (db, data, hora, tipo) => { const s = situacao(db, data, hora); return tipo === 'solo' ? s.livres === db.config.vagas : s.livres > 0; };

function codigo(db) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = 'WK' + Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); } while (db.reservas.some((r) => r.codigo === c));
  return c;
}

const vazio = () => ({ tela: 'cpf', cpf: '', msg: '', f: { nome: '', cpf: '', nascimento: '', whatsapp: '', email: '', resp_nome: '', resp_cpf: '', resp_parentesco: '' }, erros: {}, tipo: '', data: '', cart: [], cupom: '', cupomOk: false, cupomMsg: '', li: false, imagem: false, forma: 'pix', codigo: '' });
const sessaoNova = { tipo: '', data: '', cart: [], cupom: '', cupomOk: false, cupomMsg: '', li: false, imagem: false };
const nomeTipo = (t) => (t === 'solo' ? 'Hora exclusiva' : 'Hora compartilhada');

class WakeSessaoTeste extends HTMLElement {
  connectedCallback() { if (!this.s) this.s = vazio(); this.pintar(false); }
  ir(tela, extra = {}) { Object.assign(this.s, { msg: '', erros: {} }, extra, { tela }); this.pintar(true); }
  get pessoa() { return ler().pessoas[soDigitos(this.s.cpf)] || null; }
  // Carrinho: cada item é uma hora para a pessoa do cadastro
  conta() {
    const c = ler().config, s = this.s, pct = s.cupomOk ? c.cupom.pct : 0;
    const itens = s.cart.map((i) => { const cheio = i.tipo === 'solo' ? c.precoSolo : c.preco; return { ...i, cheio, valor: Math.round(cheio * (1 - pct / 100)) }; })
      .sort((a, b) => a.data.localeCompare(b.data) || a.hora - b.hora);
    const sub = itens.reduce((t, i) => t + i.cheio, 0), total = itens.reduce((t, i) => t + i.valor, 0);
    return { itens, sub, total, desc: sub - total };
  }
  noCart(data, hora) { return this.s.cart.findIndex((i) => i.data === data && i.hora === hora); }
  ehMinha(db, data, hora) { return db.reservas.some((r) => r.cpf && r.cpf === soDigitos(this.s.cpf) && r.data === data && r.hora === hora && r.status !== 'cancelada'); }
  ehMenor(p) { const i = idadeEm(p.nascimento, agoraCuiaba().dataISO); return i !== null && i < 18; }

  pintar(foco) {
    if (this.s.tela === 'pronto' && !ler().reservas.some((r) => r.codigo === this.s.codigo && r.status !== 'cancelada')) Object.assign(this.s, sessaoNova, { tela: 'sessao', msg: 'Sua reserva foi cancelada pela equipe. Escolha outro horário.' });
    const T = { cpf: this.tCpf, cadastro: this.tCadastro, sessao: this.tSessao, termo: this.tTermo, pagamento: this.tPagamento, asaas: this.tAsaas, pronto: this.tPronto };
    const n = { cadastro: 1, sessao: 2, termo: 3, pagamento: 4, asaas: 4 }[this.s.tela];
    const nomes = ['Cadastro', 'Sessão', 'Termo', 'Pagamento'];
    const passos = n ? `<ol class="ws-passos" aria-label="Etapas da reserva">${nomes.map((x, i) => `<li class="${i + 1 === n ? 'on' : i + 1 < n ? 'ok' : ''}"${i + 1 === n ? ' aria-current="step"' : ''}><span>${i + 1}</span>${x}</li>`).join('')}</ol>` : '';
    this.innerHTML = `<div class="${{ cpf: 'wk-home', pronto: 'ws ws-fim', sessao: 'ws ws-largo' }[this.s.tela] || 'ws'}">${passos}${T[this.s.tela].call(this)}</div>`;
    this.ligar();
    if (foco) { const h = $(this, 'h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } this.scrollIntoView({ block: 'start' }); }
  }

  tCpf() {
    const c = ler().config, V = '/wake/visual/';
    return `
      <section class="wk-hero">
        <picture><source media="(max-width: 759px)" srcset="${V}hero-celular.jpg"><img src="${V}hero.jpg" alt="Wakeboarder deitado na curva, levantando uma parede de água"></picture>
        <div class="wk-w"><div><span class="wk-tag">Wake Park</span><h2 class="ws-t1">Bora andar de wake</h2></div>
        <p>Lago 2D. Sexta, sábado e domingo, das ${c.inicio}h às ${c.fim}h.</p></div>
      </section>
      <div class="wk-w wk-sobe"><form class="wk-cpf" data-form="cpf" novalidate>
        <h3>Garanta sua hora</h3>
        ${this.campo('cpf', 'Seu CPF', this.s.cpf, 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"')}
        <button class="ws-b">Escolher horário</button>
        <button type="button" class="ws-link" data-ir="cadastro">Primeira vez? Faça o cadastro</button>
      </form></div>
      <section class="wk-precos">
        <article><img src="${V}hero-celular.jpg" alt="Rider na curva, levantando água" style="object-position: center 88%"><p class="wk-val"><strong>${preco(c.preco)}</strong><span>por pessoa</span></p><h3>Divida a hora</h3><p>Sessão de 1 hora compartilhada (com até ${c.vagas} pessoas). Cada um na sua vez.</p></article>
        <article><img src="${V}solo.jpg" alt="Rider sozinho no lago" loading="lazy"><p class="wk-val b"><strong>${preco(c.precoSolo)}</strong><span>a confirmar</span></p><h3>O lago só seu</h3><p>Sessão de 1 hora só sua, sem revezar com ninguém.</p></article>
      </section>
      <p class="wk-w wk-obs"><strong>Obs.:</strong> ${OBS}</p>
      <section class="wk-novo"><div class="wk-w"><h3>Nunca subiu numa prancha? O cabo te puxa.</h3><p>Os equipamentos de iniciante já estão no valor. É só chegar com vontade.</p></div>
        <div class="wk-seq">${['Rider de cabeça para baixo, com a prancha no alto', 'Rider girando na horizontal', 'Rider voltando com a prancha para a água', 'Rider pronto para o pouso'].map((a, i) => `<div><img src="${V}manobra-${i + 1}.jpg" alt="${a}" loading="lazy"></div>`).join('')}</div>
        <p class="wk-w wk-prov">Imagens de ação provisórias, até a captação no Lago 2D.</p></section>
      <section class="wk-passos"><div class="wk-w"><h3>Do celular pra água</h3><ol>
        ${[['Cadastre-se', 'Uma vez só. Depois, basta o CPF.'], ['Escolha a hora', 'Dividida ou só sua.'], ['Pague', 'Pix ou cartão. O QR Code chega na hora.'], ['Mostre e entre', 'QR Code, termo assinado, colete, capacete, água.']].map(([t, d], i) => `<li><b>${i + 1}</b><strong>${t}</strong><span>${d}</span></li>`).join('')}</ol></div></section>
      <section class="wk-pico"><img src="${V}lago.jpg" alt="Lago do Wake Park do Parque Novo Mato Grosso no pôr do sol" loading="lazy"><div class="wk-w"><h3>Seu pico é aqui</h3><dl>
        <div><dt>Chegue 20 min antes</dt><dd>No Complexo Sunset, com documento com foto e o QR Code.</dd></div>
        <div><dt>Menor de 18?</dt><dd>O responsável vem junto e assina o termo na chegada.</dd></div>
        <div><dt>Onde fica</dt><dd>Avenida Parque Novo Mato Grosso, Cuiabá.</dd></div></dl></div></section>`;
  }

  campo(id, rotulo, valor, attrs = '') {
    const e = this.s.erros[id];
    return `<div class="ws-f"><label for="ws-${id}">${rotulo}</label><input id="ws-${id}" name="${id}" value="${esc(valor)}" ${attrs}${e ? ` aria-invalid="true" aria-describedby="ws-e-${id}"` : ''}>${e ? `<span class="ws-e" id="ws-e-${id}" role="alert">${esc(e)}</span>` : ''}</div>`;
  }

  tCadastro() {
    const f = this.s.f, menor = this.ehMenor(f), do_ = menor ? ' do responsável' : '', e = this.s.erros.resp_parentesco;
    return `
      <h2>Seu cadastro</h2>
      <p class="ws-p">Você preenche uma vez só. Nas próximas, basta o CPF.</p>
      ${this.s.msg ? `<p class="ws-aviso">${esc(this.s.msg)}</p>` : ''}
      <div class="ws-ex"><span>Só no teste, preencher com:</span><button type="button" data-ex="adulto">Adulto</button><button type="button" data-ex="menor">Menor de idade</button></div>
      <form class="ws-card" data-form="cadastro" novalidate>
        ${this.campo('nome', 'Nome completo de quem vai andar', f.nome, 'autocomplete="off"')}
        <div class="ws-2">
          ${this.campo('cpf', 'CPF', formatarCPF(f.cpf), 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"')}
          ${this.campo('nascimento', 'Nascimento', f.nascimento, `type="date" max="${agoraCuiaba().dataISO}"`)}
        </div>
        ${menor ? `<fieldset class="ws-resp"><legend>Menor de 18 anos</legend>
          <p class="ws-p">Precisamos dos dados do pai, da mãe ou do responsável legal. É ele quem assina o termo, na chegada.</p>
          ${this.campo('resp_nome', 'Nome completo do responsável', f.resp_nome, 'autocomplete="off"')}
          <div class="ws-2">
            ${this.campo('resp_cpf', 'CPF do responsável', formatarCPF(f.resp_cpf), 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"')}
            <div class="ws-f"><label for="ws-resp_parentesco">Parentesco</label><select id="ws-resp_parentesco" name="resp_parentesco"${e ? ' aria-invalid="true"' : ''}><option value="">Selecione</option>${['Mãe', 'Pai', 'Tutor legal'].map((o) => `<option${f.resp_parentesco === o ? ' selected' : ''}>${o}</option>`).join('')}</select>${e ? `<span class="ws-e" role="alert">${esc(e)}</span>` : ''}</div>
          </div></fieldset>` : ''}
        ${this.campo('whatsapp', `WhatsApp${do_}`, formatarWhats(f.whatsapp), 'type="tel" inputmode="tel" maxlength="15" placeholder="(65) 99999-9999" autocomplete="off"')}
        ${this.campo('email', `E-mail${do_}`, f.email, 'type="email" placeholder="nome@email.com" autocomplete="off"')}
        <details><summary>Como usamos seus dados</summary><div>${esc(AVISO_PRIVACIDADE)}</div></details>
        <button class="ws-b">Salvar e escolher a sessão</button>
        <button type="button" class="ws-link" data-ir="cpf">Voltar</button>
      </form>`;
  }

  tSessao() {
    const db = ler(), c = db.config, s = this.s, p = this.pessoa;
    const tipos = [
      ['comp', 'Dividir a hora', `${preco(c.preco)}`, `Sessão de 1 hora compartilhada (com até ${c.vagas} pessoas). Cada um anda na sua vez.`],
      ['solo', 'O lago só meu', `${preco(c.precoSolo)}`, 'A hora inteira na pista só para você, sem revezar. Valor a confirmar.'],
    ];
    const datas = proximasDatas(c, agoraCuiaba().dataISO).filter((d) => horasDoDia(c).some((h) => !situacao(db, d, h).encerrado)).slice(0, 9);
    const dia = s.data ? nomeDia(s.data) : null;
    return `
      <div class="ws-col">
      <p class="ws-ola">E aí, ${esc(p.nome.split(' ')[0])}. <button type="button" class="ws-link in" data-editar>Editar cadastro</button></p>
      ${this.minhas(db)}
      <p class="ws-ey">Lago 2D</p>
      <h2>Como você quer andar?</h2>
      ${s.msg ? `<p class="ws-aviso err" role="alert">${esc(s.msg)}</p>` : ''}
      <div class="ws-ops">${tipos.map(([id, n, v, t]) => `<button type="button" class="ws-op${s.tipo === id ? ' on' : ''}" data-tipo="${id}" aria-pressed="${s.tipo === id}"><span><strong>${n}</strong><b>${v}</b></span><small>${t}</small></button>`).join('')}</div>
      <p class="ws-p ws-obs"><strong>Obs.:</strong> ${OBS}</p>
      ${s.tipo ? `<h3>Escolha o dia</h3>
      <div class="ws-dias">${datas.map((d) => { const x = nomeDia(d), ok = horasDoDia(c).some((h) => cabe(db, d, h, s.tipo)); return `<button type="button" data-dia="${d}" class="${s.data === d ? 'on' : ''}" aria-pressed="${s.data === d}"${ok ? '' : ' disabled'}><span>${x.longo}</span><strong>${x.dia} ${x.mes}</strong></button>`; }).join('')}</div>` : '<p class="ws-p">Escolha uma das opções para ver os dias e horários.</p>'}
      ${s.tipo && s.data ? `<h3>Horários de ${dia.longo.toLowerCase()}, ${dia.dia} ${dia.mes}</h3>
      <p class="ws-p ws-cola">Toque para colocar no carrinho. Pode escolher mais de um, até em dias diferentes.</p>
      <div class="ws-horas">${horasDoDia(c).map((h) => {
        const x = situacao(db, s.data, h), ok = cabe(db, s.data, h, s.tipo), meu = this.ehMinha(db, s.data, h), sel = this.noCart(s.data, h) >= 0;
        const t = sel ? 'No carrinho' : meu ? 'Você já reservou' : ok ? (s.tipo === 'solo' ? 'Livre' : x.livres === 1 ? '1 vaga' : `${x.livres} vagas`) : x.livres > 0 ? 'Já tem gente' : 'Indisponível';
        return `<button type="button" data-hora="${h}" class="${sel ? 'on' : ''}" aria-pressed="${sel}"${sel || (ok && !meu) ? '' : ' disabled'}><strong>${faixa(h)}</strong><span>${t}</span></button>`;
      }).join('')}</div>` : ''}
      </div>
      ${this.carrinho(p)}`;
  }

  minhas(db) {
    const hoje = agoraCuiaba().dataISO, cods = [...new Set(db.reservas.filter((r) => r.cpf && r.cpf === soDigitos(this.s.cpf) && r.status !== 'cancelada' && r.data >= hoje).map((r) => r.codigo))];
    return cods.length ? `<div class="ws-res ws-minhas"><strong>Suas reservas</strong><div>${cods.map((c) => `<button type="button" class="ws-mini" data-ver="${esc(c)}">Ver QR Code ${esc(c)}</button>`).join('')}</div></div>` : '';
  }

  carrinho(p) {
    const s = this.s, k = this.conta(), n = k.itens.length;
    return `<section class="ws-cart" aria-label="Seu carrinho">
      <h3>Seu carrinho</h3>
      ${n ? `<ul>${k.itens.map((i) => `<li><div><strong>${quando(i)}</strong><small>${nomeTipo(i.tipo)}</small></div><b>${preco(i.cheio)}</b><button type="button" data-tira="${i.data}|${i.hora}" aria-label="Tirar ${quando(i)} do carrinho">Tirar</button></li>`).join('')}</ul>` : '<p>Nenhum horário escolhido ainda.</p>'}
      <form data-form="cupom" class="ws-cupom" novalidate>
        <label for="ws-cupom">Cupom</label>
        <div><input id="ws-cupom" name="cupom" value="${esc(s.cupom)}" placeholder="Tem um cupom?" autocomplete="off" autocapitalize="characters"${n ? '' : ' disabled'}><button${n ? '' : ' disabled'}>${s.cupomOk ? 'Tirar' : 'Aplicar'}</button></div>
        <p role="status">${!n ? 'Escolha o horário primeiro.' : esc(s.cupomMsg) || `No teste, use ${esc(ler().config.cupom.codigo)}.`}</p>
      </form>
      ${n ? `<dl>${k.desc ? `<div><dt>Subtotal</dt><dd>${formatarBRL(k.sub)}</dd></div><div><dt>Desconto</dt><dd>− ${formatarBRL(k.desc)}</dd></div>` : ''}<div class="tot"><dt>Total</dt><dd>${formatarBRL(k.total)}</dd></div></dl>
      <p>A confirmação vai para ${esc(p.email)} e ${esc(formatarWhats(p.whatsapp))}.</p>` : ''}
      <button type="button" class="ws-b" data-termo${n ? '' : ' disabled'}>Continuar para o termo</button>
      ${n ? '' : '<p class="c">Escolha um horário para continuar.</p>'}
    </section>`;
  }

  tTermo() {
    const p = this.pessoa, menor = this.ehMenor(p), s = this.s;
    return `
      <h2>${menor ? 'Termo do responsável' : 'Termo de responsabilidade'}</h2>
      <p class="ws-p">${menor ? `${esc(p.resp_nome.split(' ')[0])}, leia as regras antes de reservar para ${esc(p.nome.split(' ')[0])}.` : `${esc(p.nome.split(' ')[0])}, leia as regras antes de entrar na água.`}</p>
      <form class="ws-card" data-form="termo" novalidate>
        <h3>Regras na água</h3>
        <ul class="ws-regras">
          <li>Wakeboard é esporte radical e tem risco de queda, impacto e lesão.</li>
          <li>Colete e capacete fechados o tempo todo.</li>
          <li>Ninguém entra na água depois de beber ou usar algo que tire o reflexo.</li>
          <li>Obstáculo, só com liberação do instrutor.</li>
          <li>Menor de 18 anos anda com o responsável presente.</li>
          <li>Problema de saúde precisa ser avisado antes de entrar.</li>
          <li>Cansou, sentiu dor ou câimbra: pare e chame a equipe.</li>
          <li>O instrutor pode parar a sessão se houver risco.</li>
        </ul>
        <p class="ws-aviso">Texto provisório. A versão final vem do jurídico do parque.</p>
        <label class="ws-ck"><input type="checkbox" name="li"${s.li ? ' checked' : ''}><span>${menor ? 'Li o termo, conheço os riscos e autorizo a participação do menor.' : 'Li o termo e conheço os riscos.'}</span></label>
        ${s.erros.li ? `<span class="ws-e" role="alert">${esc(s.erros.li)}</span>` : ''}
        <label class="ws-ck"><input type="checkbox" name="imagem"${s.imagem ? ' checked' : ''}><span>Autorizo o uso de fotos e vídeos nas redes do parque. Opcional.</span></label>
        <div class="ws-assina"><strong>A assinatura é na chegada</strong><p>${menor ? `${esc(p.resp_nome)} assina o termo no parque, antes de ${esc(p.nome.split(' ')[0])} entrar na água.` : 'Você assina o termo no parque, antes de entrar na água.'}</p></div>
        <button class="ws-b">Ir para o pagamento</button>
        <button type="button" class="ws-link" data-ir="sessao">Voltar e mudar o horário</button>
      </form>`;
  }

  formas() {
    return [
      ['pix', 'Pix', 'Confirma na hora.', true],
      ['cartao', 'Cartão de crédito', 'Confirma assim que o cartão aprovar.', true],
    ];
  }

  tPagamento() {
    const s = this.s, p = this.pessoa, k = this.conta();
    return `
      <h2>Pagamento</h2>
      <div class="ws-card">
        <p class="ws-p">Lago 2D, para ${esc(p.nome)}</p>
        <dl class="ws-dl sem">${k.itens.map((i) => `<div><dt><strong>${quando(i)}</strong><br>${nomeTipo(i.tipo)}</dt><dd>${formatarBRL(i.cheio)}</dd></div>`).join('')}${k.desc ? `<div><dt>Cupom ${esc(s.cupom)}</dt><dd>− ${formatarBRL(k.desc)}</dd></div>` : ''}</dl>
        <div class="ws-total"><span>Total</span><strong>${formatarBRL(k.total)}</strong></div>
      </div>
      <h3>Como você quer pagar?</h3>
      <div class="ws-ops">${this.formas().map(([id, n, t, ok]) => `<button type="button" class="ws-op${s.forma === id ? ' on' : ''}" data-forma="${id}" aria-pressed="${s.forma === id}"${ok ? '' : ' disabled'}><span><strong>${n}</strong></span><small>${t}</small></button>`).join('')}</div>
      <button type="button" class="ws-b" data-pagar>${{ pix: 'Pagar com Pix', cartao: 'Pagar com cartão' }[s.forma]}</button>
      <button type="button" class="ws-link" data-ir="termo">Voltar</button>`;
  }

  tAsaas() {
        return `
      <h2>Aqui abre a página do Asaas</h2>
      <div class="ws-card">
        <p class="ws-aviso">Simulação. Nada é cobrado e nenhum dado de pagamento é pedido.</p>
        <p class="ws-p">No site de verdade, a pessoa paga ${formatarBRL(this.conta().total)} na página segura do Asaas e volta para cá com a reserva confirmada.</p>
        <button type="button" class="ws-b" data-aprovar>Simular pagamento aprovado</button>
        <button type="button" class="ws-link" data-ir="pagamento">Cancelar e voltar</button>
      </div>`;
  }

  tPronto() {
    const rs = ler().reservas.filter((x) => x.codigo === this.s.codigo && x.status !== 'cancelada'), r = rs[0], p = this.pessoa, menor = this.ehMenor(p);
    const txt = `Wake Park, Lago 2D\nParque Novo Mato Grosso\nReserva ${r.codigo} (TESTE)\n${rs.map(quando).join('\n')}\n${r.nome}\nChegue 20 minutos antes, no Complexo Sunset, com documento com foto. Informe o número da reserva na chegada.`;
    return `
      <div class="ws-f1"><p class="ws-ey">Pagamento confirmado</p>
      <h2 class="ws-t1">Tá marcado, ${esc(r.nome.split(' ')[0])}</h2></div>
      <div class="ws-card">
        <span class="ws-selo">Teste</span>
        <div class="ws-qr">${qrSVG(linkCheckin(rs), `QR Code da reserva ${r.codigo}`)}<div><small>Número da reserva</small><strong class="ws-cod">${esc(r.codigo)}</strong><p class="ws-p">Mostre o QR Code ou diga o número na chegada.</p></div></div>
        <dl class="ws-dl">
          ${rs.map((x) => `<div><dt>${nomeTipo(x.tipo)}</dt><dd>${quando(x)}</dd></div>`).join('')}
          <div><dt>Pista</dt><dd>Lago 2D</dd></div>
          <div><dt>Quem anda</dt><dd>${esc(r.nome)}</dd></div>
          ${menor ? `<div><dt>Responsável</dt><dd>${esc(p.resp_nome)}</dd></div>` : ''}
          <div><dt>Valor pago</dt><dd>${formatarBRL(rs.reduce((t, x) => t + x.valor, 0))} (${esc(r.forma)})</dd></div>
        </dl>
      </div>
      <div class="ws-f2"><h3>No dia</h3>
      <p class="ws-p">Chegue 20 minutos antes, no Complexo Sunset, com documento com foto e este QR Code.${menor ? '' : ' O termo é assinado na chegada.'}${menor ? ' O responsável precisa ir junto para assinar o termo.' : ''}</p>
      <a class="ws-b" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Mandar pro meu WhatsApp</a>
      <button type="button" class="ws-b sec" data-nova>Reservar outra hora</button></div>`;
  }

  validarCadastro() {
    const f = this.s.f, e = {}, doisNomes = (n) => normalizaNome(n).split(' ').filter((x) => x.length > 1).length > 1;
    if (!doisNomes(f.nome)) e.nome = 'Informe nome e sobrenome.';
    if (!cpfValido(f.cpf)) e.cpf = 'CPF inválido. Confira os números.';
    const idade = idadeEm(f.nascimento, agoraCuiaba().dataISO);
    if (idade === null || idade < 0 || idade > 110) e.nascimento = 'Informe a data de nascimento.';
    if (soDigitos(f.whatsapp).length !== 11) e.whatsapp = 'Informe o celular com DDD.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'E-mail inválido.';
    if (this.ehMenor(f)) {
      if (!doisNomes(f.resp_nome)) e.resp_nome = 'Informe nome e sobrenome do responsável.';
      if (!cpfValido(f.resp_cpf)) e.resp_cpf = 'CPF inválido. Confira os números.';
      else if (soDigitos(f.resp_cpf) === soDigitos(f.cpf)) e.resp_cpf = 'Use o CPF do responsável, não o do menor.';
      if (!f.resp_parentesco) e.resp_parentesco = 'Selecione o parentesco.';
    }
    return e;
  }

  erro(erros) { this.s.erros = erros; this.pintar(false); const i = $(this, '[aria-invalid="true"]') || $(this, '.ws-e'); if (i) { i.focus?.(); i.scrollIntoView({ block: 'center' }); } }

  aprovar() {
    const db = ler(), s = this.s, p = this.pessoa, cpf = soDigitos(s.cpf);
    const k = this.conta(), ruins = k.itens.filter((i) => !cabe(db, i.data, i.hora, i.tipo));
    if (ruins.length) return this.ir('sessao', { cart: s.cart.filter((i) => !ruins.some((x) => x.data === i.data && x.hora === i.hora)), msg: `Alguém ocupou antes: ${ruins.map(quando).join('; ')}. Tiramos do carrinho.` });
    const c = codigo(db);
    k.itens.forEach((i, n) => db.reservas.push({ id: `${c}-${n + 1}`, codigo: c, cpf, nome: p.nome, resp_nome: this.ehMenor(p) ? p.resp_nome : '', whatsapp: p.whatsapp, data: i.data, hora: i.hora, tipo: i.tipo, valor: i.valor, cupom: s.cupomOk ? s.cupom : '', status: 'paga', forma: { pix: 'Pix', cartao: 'Cartão' }[s.forma], termo_em: s.termo_em, termo_versao: TERMO_VERSAO, imagem: s.imagem }));
    gravar(db);
    this.ir('pronto', { codigo: c });
  }

  ligar() {
    const s = this.s, on = (q, ev, fn) => this.querySelectorAll(q).forEach((el) => el.addEventListener(ev, (e) => fn(el, e)));
    on('[data-ir]', 'click', (b) => { if (b.dataset.ir === 'cadastro') { s.f = { ...vazio().f, cpf: soDigitos(s.cpf) }; } this.ir(b.dataset.ir); });
    on('[data-form="cpf"]', 'submit', (_, e) => {
      e.preventDefault();
      if (!cpfValido(s.cpf)) return this.erro({ cpf: 'CPF inválido. Confira os números.' });
      if (this.pessoa) return this.ir('sessao', { ...sessaoNova });
      s.f = { ...vazio().f, cpf: soDigitos(s.cpf) };
      this.ir('cadastro', { msg: 'Não achamos cadastro com esse CPF. Preencha abaixo, é rápido.' });
    });
    const alvo = s.tela === 'cadastro' ? s.f : s;
    on('input:not([type=checkbox])', 'input', (i) => {
      if (/cpf$/.test(i.name)) i.value = formatarCPF(i.value);
      if (i.name === 'whatsapp') i.value = formatarWhats(i.value);
      const antes = s.tela === 'cadastro' && this.ehMenor(s.f);
      alvo[i.name] = i.value;
      if (i.name === 'nascimento' && antes !== this.ehMenor(s.f) && Number(i.value.slice(0, 4)) > 1900) { this.pintar(false); $(this, '#ws-nascimento').focus(); }
    });
    on('select', 'change', (i) => { s.f[i.name] = i.value; });
    on('input[type=checkbox]', 'change', (i) => { s[i.name] = i.checked; if (s.li && s.erros.li) { s.erros = {}; $(this, '.ws-e')?.remove(); } });
    on('[data-ex]', 'click', (b) => { s.f = { ...vazio().f, ...EXEMPLO[b.dataset.ex] }; s.erros = {}; this.pintar(false); });
    on('[data-form="cadastro"]', 'submit', (_, e) => {
      e.preventDefault();
      const er = this.validarCadastro();
      if (Object.keys(er).length) return this.erro(er);
      const db = ler(), cpf = soDigitos(s.f.cpf), f = { ...s.f, cpf, nome: s.f.nome.trim(), email: s.f.email.trim(), resp_nome: s.f.resp_nome.trim() };
      if (!this.ehMenor(f)) Object.assign(f, { resp_nome: '', resp_cpf: '', resp_parentesco: '' });
      db.pessoas[cpf] = f; gravar(db);
      this.ir('sessao', soDigitos(s.cpf) === cpf ? { cpf, li: false } : { ...sessaoNova, cpf });
    });
    on('[data-editar]', 'click', () => { s.f = { ...this.pessoa }; this.ir('cadastro'); });
    on('[data-tipo]', 'click', (b) => { s.tipo = b.dataset.tipo; s.msg = ''; this.manter(`[data-tipo="${s.tipo}"]`); });
    on('[data-dia]', 'click', (b) => { s.data = b.dataset.dia; this.manter(`[data-dia="${s.data}"]`); });
    on('[data-hora]', 'click', (b) => {
      const h = Number(b.dataset.hora), i = this.noCart(s.data, h);
      if (i >= 0) s.cart.splice(i, 1); else s.cart.push({ data: s.data, hora: h, tipo: s.tipo });
      s.msg = ''; this.manter(`[data-hora="${h}"]`);
    });
    on('[data-tira]', 'click', (b) => { const [d, h] = b.dataset.tira.split('|'); s.cart.splice(this.noCart(d, Number(h)), 1); this.manter('.ws-cart [data-tira]'); });
    on('[data-form="cupom"]', 'submit', (_, e) => {
      e.preventDefault();
      const c = ler().config.cupom;
      if (s.cupomOk) Object.assign(s, { cupom: '', cupomOk: false, cupomMsg: '' });
      else {
        s.cupom = s.cupom.trim().toUpperCase();
        s.cupomOk = !!s.cupom && s.cupom === c.codigo;
        s.cupomMsg = s.cupomOk ? `Cupom aplicado: ${c.pct}% de desconto.` : s.cupom ? 'Cupom não encontrado. Confira o código.' : 'Digite o código do cupom.';
      }
      this.manter('#ws-cupom');
    });
    on('#ws-cupom', 'input', (i) => { if (s.cupomOk) { Object.assign(s, { cupomOk: false, cupomMsg: '' }); this.manter('#ws-cupom'); } });
    on('[data-ver]', 'click', (b) => this.ir('pronto', { codigo: b.dataset.ver }));
    on('[data-termo]', 'click', () => this.ir('termo'));
    on('[data-form="termo"]', 'submit', (_, e) => {
      e.preventDefault();
      const er = {};
      if (!s.li) er.li = 'Marque que você leu o termo.';
      if (Object.keys(er).length) return this.erro(er);
      this.ir('pagamento', { termo_em: new Date().toISOString(), forma: 'pix' });
    });
    on('[data-forma]', 'click', (b) => { s.forma = b.dataset.forma; this.manter(`[data-forma="${s.forma}"]`); });
    on('[data-pagar]', 'click', () => this.ir('asaas'));
    on('[data-aprovar]', 'click', () => this.aprovar());
    on('[data-nova]', 'click', () => this.ir('sessao', { ...sessaoNova }));
  }
  manter(sel) { this.pintar(false); $(this, sel)?.focus({ preventScroll: true }); }
}
if (!customElements.get('wake-sessao-teste')) customElements.define('wake-sessao-teste', WakeSessaoTeste);

// ===== Lado da equipe =====
class WakeEquipeTeste extends HTMLElement {
  connectedCallback() { this.pintar(); }
  pintar(msg = '') {
    const db = ler(), c = db.config, datas = proximasDatas(c, agoraCuiaba().dataISO).slice(0, 9);
    if (!datas.includes(this.dia)) this.dia = datas.find((d) => db.reservas.some((r) => r.data === d && r.cpf)) || datas[1] || datas[0];
    const doDia = db.reservas.filter((r) => r.data === this.dia), at = doDia.filter((r) => r.status !== 'cancelada');
    this.innerHTML = `<div class="ws ws-eq">
      <h2>Agenda da equipe</h2>
      <p class="ws-p">Quem está em cada hora, se pagou e se já chegou.</p>
      <div class="ws-dias">${datas.map((d) => { const x = nomeDia(d), n = db.reservas.filter((r) => r.data === d && r.status !== 'cancelada').length; return `<button type="button" data-dia="${d}" class="${d === this.dia ? 'on' : ''}" aria-pressed="${d === this.dia}"><span>${x.longo}</span><strong>${x.dia} ${x.mes}</strong><span>${n} ${n === 1 ? 'reserva' : 'reservas'}</span></button>`; }).join('')}</div>
      <p class="ws-res"><span>Pagas: <strong>${at.filter((r) => r.status === 'paga').length}</strong></span><span>Já chegaram: <strong>${at.filter((r) => r.ck === 'chegou').length}</strong></span><span>Recebido no dia: <strong>${formatarBRL(at.filter((r) => r.status === 'paga').reduce((t, r) => t + r.valor, 0))}</strong></span></p>
      ${msg ? `<p class="ws-aviso" role="status">${esc(msg)}</p>` : ''}
      <div class="ws-ag">${horasDoDia(c).map((h) => {
        const x = situacao(db, this.dia, h);
        const est = x.bloqueado ? 'Bloqueado' : x.exclusiva ? 'Hora exclusiva' : x.encerrado ? 'Encerrado' : x.livres === 0 ? 'Lotado' : `${x.livres} de ${c.vagas} vagas livres`;
        return `<section><header><strong>${faixa(h)}</strong><span>${est}</span>${x.rs.length ? '' : `<button type="button" class="ws-mini" data-bloq="${h}">${x.bloqueado ? 'Desbloquear' : 'Bloquear'}</button>`}</header>
          ${x.rs.map((r) => `<article><div><strong>${esc(r.nome)}</strong> <span class="ws-st">Pago</span> <span class="ws-st ck-${r.ck || 'nao'}">${ETAPAS[r.ck || '']}</span><br><small>${esc(r.codigo)} · ${formatarBRL(r.valor)} · ${esc(r.forma)}${r.cupom ? ` · Cupom ${esc(r.cupom)}` : ''}${r.cpf ? ` · CPF ${esc(mascararCPF(r.cpf))}` : ''}</small><br><small>${r.ck === 'chegou' ? `Termo assinado na chegada${r.resp_nome ? ` por ${esc(r.resp_nome)}` : ''}` : 'Termo: assina na chegada'} · Imagem: ${r.imagem ? 'autorizada' : 'não autorizada'}</small></div>
            <div><button type="button" class="ws-mini" data-canc="${esc(r.id)}">Cancelar</button></div></article>`).join('')}</section>`;
      }).join('')}</div>
      <form class="ws-card" novalidate><h3>Valores e cupom</h3>
        <div class="ws-2"><div class="ws-f"><label for="wq-c">Hora compartilhada, por pessoa (R$)</label><input id="wq-c" inputmode="decimal" value="${(c.preco / 100).toFixed(2).replace('.', ',')}"></div>
        <div class="ws-f"><label for="wq-s">Hora exclusiva (R$)</label><input id="wq-s" inputmode="decimal" value="${(c.precoSolo / 100).toFixed(2).replace('.', ',')}"></div></div>
        <div class="ws-2"><div class="ws-f"><label for="wq-k">Código do cupom</label><input id="wq-k" value="${esc(c.cupom.codigo)}" autocapitalize="characters"></div>
        <div class="ws-f"><label for="wq-p">Desconto do cupom (%)</label><input id="wq-p" inputmode="numeric" value="${c.cupom.pct}"></div></div>
        <button class="ws-b">Salvar</button></form></div>`;
    const on = (q, fn) => this.querySelectorAll(q).forEach((b) => b.addEventListener('click', () => fn(b)));
    on('[data-dia]', (b) => { this.dia = b.dataset.dia; this.pintar(); });
    on('[data-bloq]', (b) => { const d = ler(), h = Number(b.dataset.bloq), i = d.bloqueios.findIndex((x) => x.data === this.dia && x.hora === h); if (i >= 0) d.bloqueios.splice(i, 1); else d.bloqueios.push({ data: this.dia, hora: h }); gravar(d); this.pintar(i >= 0 ? 'Horário liberado.' : 'Horário bloqueado.'); });
    const muda = (cod, st, m) => { const d = ler(), r = d.reservas.find((x) => x.id === cod); if (r) { r.status = st; gravar(d); } this.pintar(m); };
    on('[data-canc]', (b) => { if (confirm('Cancelar esta reserva de teste?')) muda(b.dataset.canc, 'cancelada', 'Reserva cancelada. A vaga voltou para a agenda.'); });
    $(this, 'form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = (id) => Math.round(Number($(this, id).value.replace(/\./g, '').replace(',', '.')) * 100), a = v('#wq-c'), s = v('#wq-s');
      if (!(a > 0) || !(s > 0)) return this.pintar('Confira os valores. Use um número maior que zero.');
      const k = $(this, '#wq-k').value.trim().toUpperCase(), pc = Number($(this, '#wq-p').value);
      if (!k || !(pc >= 1 && pc <= 90)) return this.pintar('Confira o cupom. O desconto vai de 1 a 90%.');
      const d = ler(); Object.assign(d.config, { preco: a, precoSolo: s, cupom: { codigo: k, pct: pc } }); gravar(d); this.pintar('Salvo. Já vale na aba Público.');
    });
  }
}
if (!customElements.get('wake-equipe-teste')) customElements.define('wake-equipe-teste', WakeEquipeTeste);

// ===== Painel do instrutor: check-in e atendimento. Sem CPF, telefone nem valores =====
class WakeInstrutorTeste extends HTMLElement {
  connectedCallback() { this.lerLink(); this.pintar('', !!this.id_ || !!this.erroBusca); }

  // QR lido pela câmera do celular abre /wake-teste#checkin=...
  lerLink() {
    const m = /^#checkin=(WK[A-Z0-9]{4})((?:\.\d{8}-\d{1,2}-[cs]){1,20})$/.exec(location.hash);
    if (!m) return;
    const db = ler();
    if (!db.reservas.some((r) => r.codigo === m[1])) {
      // No teste cada aparelho tem os próprios dados. Entra só o que veio no QR.
      m[2].slice(1).split('.').forEach((x, n) => {
        const [d, h, tp] = x.split('-'), data = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, hora = Number(h);
        if (Number.isNaN(Date.parse(data)) || hora < db.config.inicio || hora >= db.config.fim) return;
        db.reservas.push({ id: `${m[1]}-${n + 1}`, codigo: m[1], cpf: '', nome: `Reserva ${m[1]}`, data, hora, tipo: tp === 's' ? 'solo' : 'comp', valor: tp === 's' ? db.config.precoSolo : db.config.preco, status: 'paga', forma: 'Pix', imagem: false, outro: true });
      });
      gravar(db);
    }
    this.abrirCodigo(m[1]);
    history.replaceState(null, '', '#instrutor');
  }

  abrirCodigo(cod) {
    const rs = ler().reservas.filter((r) => r.codigo === cod).sort((a, b) => a.data.localeCompare(b.data) || a.hora - b.hora);
    if (!rs.length) { this.id_ = ''; this.erroBusca = 'Reserva não encontrada. Confira o número.'; return false; }
    const hoje = agoraCuiaba().dataISO, vale = rs.filter((r) => r.status !== 'cancelada'), r = vale.find((x) => x.data === hoje && !x.ck) || vale.find((x) => !x.ck) || vale[0] || rs[0];
    this.erroBusca = ''; this.abrirFicha(r);
    return true;
  }
  abrirFicha(r) { this.id_ = r.id; this.dia = r.data; this.erroFicha = ''; this.lista = {}; }

  mudar(id, ck, msg) {
    const db = ler(), r = db.reservas.find((x) => x.id === id);
    if (!r) return;
    r.hist = [...(r.hist || []), { ck: r.ck || '', em: r.ck_em || '' }];
    r.ck = ck; r.ck_em = new Date().toISOString();
    gravar(db); this.pintar(msg);
  }

  ficha(r, rs) {
    const hoje = agoraCuiaba().dataISO, itens = [['doc', 'Documento com foto conferido'], ...(r.resp_nome ? [['resp', `Responsável presente: ${r.resp_nome}`]] : []), ['termo', r.resp_nome ? `Termo assinado aqui por ${r.resp_nome.split(' ')[0]}` : 'Termo assinado aqui, na chegada'], ['equip', 'Colete e capacete entregues e fechados']];
    const cancelada = r.status === 'cancelada', ck = r.ck || '';
    return `<section class="ws-card ws-ficha" aria-label="Reserva ${esc(r.codigo)}">
      <div class="ws-ftop"><small>Reserva ${esc(r.codigo)}</small><button type="button" class="ws-link in" data-fechar>Fechar</button></div>
      <h3 tabindex="-1">${esc(r.nome)}</h3>
      ${rs.length > 1 ? `<div class="ws-chips">${rs.map((x) => `<button type="button" class="ws-mini${x.id === r.id ? ' ok' : ''}" data-ficha="${esc(x.id)}" aria-pressed="${x.id === r.id}">${nomeDia(x.data).dia} ${nomeDia(x.data).mes}, ${x.hora}h</button>`).join('')}</div>` : ''}
      <p class="ws-quando">${quando(r)}</p>
      <div class="ws-chips"><span class="ws-st${cancelada ? ' ck-faltou' : ''}">${cancelada ? 'Cancelada' : 'Pago'}</span>${r.resp_nome ? '<span class="ws-st ck-chegou">Menor de idade</span>' : ''}</div>
      ${r.outro ? '<p class="ws-aviso">Esta reserva foi feita em outro aparelho. No teste, o nome fica só lá. No sistema de verdade aparece aqui.</p>' : ''}
      ${cancelada ? '<p class="ws-aviso err">Reserva cancelada. Não libere a entrada.</p>' : ck === '' ? `
        ${r.data !== hoje ? `<p class="ws-aviso">Esta sessão é de ${nomeDia(r.data).longo.toLowerCase()}, ${nomeDia(r.data).dia} ${nomeDia(r.data).mes}, não de hoje. No teste dá para seguir.</p>` : ''}
        ${itens.map(([k, n]) => `<label class="ws-ck"><input type="checkbox" data-item="${k}"${this.lista[k] ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}
        ${this.erroFicha ? `<span class="ws-e" role="alert">${esc(this.erroFicha)}</span>` : ''}
        <button type="button" class="ws-b" data-chegou="${itens.map((i) => i[0]).join(',')}">Confirmar check-in</button>`
      : `<p class="ws-feito">Check-in feito às ${horaDe(r.ck_em)}</p>
        <button type="button" class="ws-link" data-desfaz>Desfazer check-in</button>`}
    </section>`;
  }

  pintar(msg = '', foco = false) {
    const db = ler(), c = db.config, hoje = agoraCuiaba().dataISO, datas = proximasDatas(c, hoje).slice(0, 9);
    if (!this.dia) this.dia = datas.includes(hoje) ? hoje : datas.find((d) => db.reservas.some((r) => r.data === d && r.cpf && r.status !== 'cancelada')) || datas.find((d) => db.reservas.some((r) => r.data === d && r.status !== 'cancelada')) || datas[0];
    if (!datas.includes(this.dia)) datas.push(this.dia);
    const at = db.reservas.filter((r) => r.data === this.dia && r.status !== 'cancelada'), r = db.reservas.find((x) => x.id === this.id_);
    const n = (...e) => at.filter((x) => e.includes(x.ck || '')).length;
    this.innerHTML = `<div class="ws ws-eq">
      <h2>Check-in</h2>
      <form class="ws-card" data-form="busca" novalidate>
        <p class="ws-p">Aponte a câmera do celular para o QR Code do cliente. Ou digite o número da reserva.</p>
        <div class="ws-f"><label for="wi-cod">Número da reserva</label><div class="ws-busca"><input id="wi-cod" value="" placeholder="Ex.: WK2A7C" maxlength="6" autocomplete="off" autocapitalize="characters"${this.erroBusca ? ' aria-invalid="true"' : ''}><button class="ws-mini ok">Abrir</button></div>
        ${this.erroBusca ? `<span class="ws-e" role="alert">${esc(this.erroBusca)}</span>` : ''}</div>
      </form>
      ${msg ? `<p class="ws-aviso ok" role="status">${esc(msg)}</p>` : ''}
      ${r ? this.ficha(r, db.reservas.filter((x) => x.codigo === r.codigo)) : ''}
      <div class="ws-f"><label for="wi-dia">Dia</label><select id="wi-dia">${datas.map((d) => { const x = nomeDia(d); return `<option value="${d}"${d === this.dia ? ' selected' : ''}>${x.longo}, ${x.dia} ${x.mes}${d === hoje ? ' (hoje)' : ''}</option>`; }).join('')}</select></div>
      <p class="ws-res"><span>Faltam chegar: <strong>${n('')}</strong></span><span>Chegaram: <strong>${n('chegou')}</strong></span></p>
      ${at.length ? `<div class="ws-ag">${horasDoDia(c).filter((h) => at.some((x) => x.hora === h)).map((h) => { const g = at.filter((x) => x.hora === h); return `<section><header><strong>${faixa(h)}</strong><span>${g[0].tipo === 'solo' ? 'Hora exclusiva' : `${g.length} de ${c.vagas} pessoas`}</span></header>${g.map((x) => { const k = x.ck || ''; return `<article><div><strong>${esc(x.nome)}</strong> <span class="ws-st ck-${k || 'nao'}">${ETAPAS[k]}</span><br><small>${esc(x.codigo)}${x.resp_nome ? ' · Menor de idade' : ''}</small></div><div><button type="button" class="ws-mini${k === '' ? ' ok' : ''}" data-ficha="${esc(x.id)}">${k === '' ? 'Fazer check-in' : 'Abrir'}</button></div></article>`; }).join('')}</section>`; }).join('')}</div>` : '<p class="ws-p">Nenhuma reserva neste dia.</p>'}
    </div>`;
    const on = (q, ev, fn) => this.querySelectorAll(q).forEach((b) => b.addEventListener(ev, (e) => fn(b, e)));
    const rever = () => { this.pintar(); const f = $(this, '.ws-ficha'); if (f) { $(f, 'h3').focus({ preventScroll: true }); f.scrollIntoView({ block: 'start' }); } else $(this, '#wi-cod').focus(); };
    on('[data-form="busca"]', 'submit', (_, e) => { e.preventDefault(); this.abrirCodigo($(this, '#wi-cod').value.trim().toUpperCase()); rever(); });
    on('#wi-dia', 'change', (s) => { this.dia = s.value; this.id_ = ''; this.pintar(); $(this, '#wi-dia').focus(); });
    on('[data-ficha]', 'click', (b) => { this.abrirFicha(ler().reservas.find((x) => x.id === b.dataset.ficha)); this.erroBusca = ''; rever(); });
    on('[data-fechar]', 'click', () => { this.id_ = ''; this.pintar(); });
    on('[data-item]', 'change', (i) => { this.lista[i.dataset.item] = i.checked; if (this.erroFicha && ![...this.querySelectorAll('[data-item]')].some((x) => !x.checked)) { this.erroFicha = ''; $(this, '.ws-ficha .ws-e')?.remove(); } });
    on('[data-chegou]', 'click', (b) => {
      if (!b.dataset.chegou.split(',').every((k) => this.lista[k])) { this.erroFicha = 'Confira e marque todos os itens antes de confirmar.'; this.pintar(); $(this, '[data-item]:not(:checked)').focus(); return; }
      this.mudar(r.id, 'chegou', `Check-in feito: ${r.nome}.`);
    });
    on('[data-desfaz]', 'click', () => {
      const d = ler(), x = d.reservas.find((y) => y.id === r.id), h = (x.hist || []).pop();
      if (h) { x.ck = h.ck; x.ck_em = h.em; gravar(d); }
      this.lista = {}; this.pintar('Check-in desfeito.');
    });
    if (foco) rever();
  }
}
if (!customElements.get('wake-instrutor-teste')) customElements.define('wake-instrutor-teste', WakeInstrutorTeste);
