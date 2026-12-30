// Reserva do Wake Park (/wake-park), ligada ao banco do parque.
// Preço, vaga, cupom e idade são conferidos no banco. Aqui é só a tela.
import {
  soDigitos, cpfValido, formatarCPF, formatarWhats, formatarBRL,
  normalizaNome, agoraCuiaba, idadeEm, proximasDatas, AVISO_PRIVACIDADE,
} from './store.js?v=20261228-3';
import { qrcode } from './qrcode.js?v=1';
import { rpc, frase, guarda, ErroWake } from './api.js';
import { esc, $, nomeDia, faixa, quando, preco, nomeTipo, primeiro } from './comum.js';

const K_CONTA = 'pnmt_wake_conta', K_TESTE = 'pnmt_wake_teste';
const OBS = 'O valor é individual. Os equipamentos de iniciante estão inclusos.';
const PADRAO = { dias: [5, 6, 0], inicio: '09:00', fim: '17:00', duracaoMin: 60, vagas: 3, preco: 6000, precoSolo: 18000, soloAConfirmar: true, diasAFrente: 45 };
const FICHA = { nome: '', cpf: '', nascimento: '', whatsapp: '', email: '', resp_nome: '', resp_cpf: '', resp_parentesco: '' };
const EXEMPLO = {
  adulto: { nome: 'Carla Souza Lima', cpf: '52998224725', nascimento: '1995-04-18', whatsapp: '65900000000', email: 'carla@exemplo.com' },
  menor: { nome: 'Lucas Almeida Prado', cpf: '11144477735', nascimento: '2013-03-14', whatsapp: '65900000000', email: 'marina@exemplo.com', resp_nome: 'Marina Almeida Prado', resp_cpf: '39053344705', resp_parentesco: 'Mãe' },
};
const compraNova = () => ({ tipo: '', data: '', cart: [], cupom: '', pct: 0, cupomMsg: '', li: false, imagem: false, forma: 'pix' });

function qrSVG(texto, rotulo) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  const n = q.getModuleCount(), m = 4; let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + m * 2} ${n + m * 2}" role="img" aria-label="${esc(rotulo)}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

class WakeReservar extends HTMLElement {
  async connectedCallback() {
    if (this.s) return;
    this.s = { tela: 'cpf', msg: '', erros: {}, cpf: '', f: { ...FICHA }, ...compraNova() };
    this.pub = null; this.conta_ = null; this.agenda = []; this.pedido = null;
    this.lerLink();
    addEventListener('hashchange', () => { if (this.lerLink()) location.reload(); });
    await this.iniciar();
  }

  // Link de teste: /wake-park#teste=... O código sai do endereço e fica só neste aparelho.
  lerLink() {
    const m = /^#teste=([0-9a-f]{64})$/.exec(location.hash);
    if (!m) return false;
    guarda.por(K_TESTE, m[1]);
    history.replaceState(null, '', location.pathname);
    return true;
  }
  get acesso() { return guarda.ler(K_TESTE) || null; }
  get token() { return guarda.ler(K_CONTA) || null; }
  get c() { return { ...PADRAO, ...(this.pub ? this.pub.config : {}) }; }
  get pode() { return !!(this.pub && this.pub.pode); }
  get teste() { return !!(this.pub && this.pub.teste); }

  async iniciar() {
    try { this.pub = await rpc('wake_entrada', { p_acesso: this.acesso }); }
    catch (e) { this.pub = null; this.falhou = e.codigo !== 'SEM_BANCO'; }
    if (this.pode && this.token) {
      try { this.conta_ = await rpc('wake_conta', { p_token: this.token }); }
      catch (e) { if (/WAKE_SESSAO/.test(e.codigo)) guarda.tirar(K_CONTA); }
    }
    this.pintar(false);
  }

  ir(tela, extra = {}) { Object.assign(this.s, { msg: '', erros: {} }, extra, { tela }); this.pintar(true); }

  // Toda ação que fala com o banco passa por aqui: trava o botão, trata erro e nunca deixa a tela presa
  async fazer(fn) {
    if (this.ocupado) return;
    this.ocupado = true;
    this.querySelectorAll('button').forEach((b) => { b.setAttribute('aria-busy', 'true'); b.disabled = true; });
    try { await fn(); } catch (e) {
      if (!(e instanceof ErroWake)) console.error('[Wake]', e);
      this.ocupado = false;
      const cod = String(e.codigo || '');
      if (cod.startsWith('WAKE_SESSAO')) { this.esquecer(); return this.ir('cpf', { msg: frase(e) }); }
      if (cod.startsWith('WAKE_FECHADO')) { await this.iniciar(); return this.ir('cpf', { msg: frase(e) }); }
      if (cod.startsWith('WAKE_TERMO')) { await this.iniciar(); return this.ir('termo', { li: false, msg: frase(e) }); }
      if (cod.startsWith('WAKE_RESPONSAVEL')) return this.editar(frase(e));
      const campo = /^WAKE_DADOS: (\w+)$/.exec(cod);
      if (campo && this.s.tela === 'cadastro' && campo[1] in FICHA) return this.erro({ [campo[1]]: 'Confira este campo.' });
      this.s.msg = frase(e); this.pintar(false);
      $(this, '.ws-aviso.err')?.scrollIntoView({ block: 'center' });
    } finally {
      if (this.ocupado) { this.ocupado = false; this.querySelectorAll('[aria-busy]').forEach((b) => { b.removeAttribute('aria-busy'); b.disabled = b.hasAttribute('data-off'); }); }
    }
  }
  esquecer() { guarda.tirar(K_CONTA); this.conta_ = null; this.pedido = null; Object.assign(this.s, compraNova(), { cpf: '', f: { ...FICHA } }); }

  async carregarConta() { this.conta_ = await rpc('wake_conta', { p_token: this.token }); }
  async carregarAgenda() {
    const datas = proximasDatas(this.c, agoraCuiaba().dataISO);
    this.agenda = datas.length ? await rpc('wake_agenda', { p_de: datas[0], p_ate: datas[datas.length - 1] }) : [];
  }
  async entrarNaSessao(extra = {}) { await Promise.all([this.carregarConta(), this.carregarAgenda()]); this.ir('sessao', extra); }

  slot(data, h) { return this.agenda.find((x) => x.data === data && x.hora === h); }
  cabe(x, tipo) { return !!x && (tipo === 'solo' ? x.solo : x.livres > 0); }
  noCart(data, h) { return this.s.cart.findIndex((i) => i.data === data && i.hora === h); }
  ehMinha(data, h) { return this.conta_.pedidos.some((p) => p.itens.some((i) => i.data === data && i.hora === h && i.status === 'confirmada')); }
  ehMenor(p) { const i = idadeEm(p.nascimento, agoraCuiaba().dataISO); return i !== null && i < 18; }
  // Mesma conta do banco. Se der diferente lá, o banco recusa e a tela avisa.
  conta() {
    const c = this.c, s = this.s;
    const itens = s.cart.map((i) => { const cheio = i.tipo === 'solo' ? c.precoSolo : c.preco; return { ...i, cheio, valor: Math.round(cheio * (100 - s.pct) / 100) }; })
      .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    const sub = itens.reduce((t, i) => t + i.cheio, 0), total = itens.reduce((t, i) => t + i.valor, 0);
    return { itens, sub, total, desc: sub - total };
  }
  q(r) { return quando(r, this.c.duracaoMin); }

  pintar(foco) {
    const faixaT = document.getElementById('faixa-teste');
    if (faixaT) {
      faixaT.hidden = !this.teste;
      document.getElementById('sair-teste').onclick = () => { guarda.tirar(K_TESTE); this.esquecer(); location.reload(); };
    }
    const T = { cpf: this.tCpf, entrar: this.tEntrar, cadastro: this.tCadastro, sessao: this.tSessao, termo: this.tTermo, pagamento: this.tPagamento, pagar: this.tPagar, pronto: this.tPronto };
    const n = { cadastro: 1, sessao: 2, termo: 3, pagamento: 4, pagar: 4 }[this.s.tela];
    const passos = n ? `<ol class="ws-passos" aria-label="Etapas da reserva">${['Cadastro', 'Sessão', 'Termo', 'Pagamento'].map((x, i) => `<li class="${i + 1 === n ? 'on' : i + 1 < n ? 'ok' : ''}"${i + 1 === n ? ' aria-current="step"' : ''}><span>${i + 1}</span>${x}</li>`).join('')}</ol>` : '';
    this.innerHTML = `<div class="${{ cpf: 'wk-home', pronto: 'ws ws-fim', sessao: 'ws ws-largo' }[this.s.tela] || 'ws'}">${passos}${T[this.s.tela].call(this)}</div>`;
    this.querySelectorAll('button:disabled').forEach((b) => b.setAttribute('data-off', ''));
    this.ligar();
    clearInterval(this.relogio);
    if (this.s.tela === 'pagar') this.contar();
    if (foco) { const h = $(this, 'h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } this.scrollIntoView({ block: 'start' }); }
  }
  aviso() { return this.s.msg ? `<p class="ws-aviso err" role="alert">${esc(this.s.msg)}</p>` : ''; }

  entrada() {
    if (!this.pode) {
      return `<div class="wk-breve"><h3>${this.falhou ? 'Voltamos já' : 'Reservas em breve'}</h3><p>${this.falhou ? 'Não deu para carregar os horários agora. Atualize a página em alguns instantes.' : 'O agendamento do Lago 2D abre assim que a operação for liberada.'}</p></div>`;
    }
    if (this.conta_) {
      return `<div class="wk-breve"><h3>E aí, ${esc(primeiro(this.conta_.nome))}</h3>${this.aviso()}<div class="wk-volta">
        <button type="button" class="ws-b" data-continuar>Escolher horário</button>
        <button type="button" class="ws-link in" data-sair>Não é você? Usar outro CPF</button></div></div>`;
    }
    return `<form class="wk-cpf" data-form="cpf" novalidate>
        <h3>Garanta sua hora</h3>
        ${this.campo('cpf', 'Seu CPF', this.s.cpf, 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"')}
        <button class="ws-b">Escolher horário</button>
        <button type="button" class="ws-link" data-primeira>Primeira vez? Faça o cadastro</button>
      </form>${this.aviso()}`;
  }

  tCpf() {
    const c = this.c, V = '/wake/visual/', h = (x) => `${Number(String(x).slice(0, 2))}h`;
    return `
      <section class="wk-hero">
        <picture><source media="(max-width: 759px)" srcset="${V}hero-celular.jpg"><img src="${V}hero.jpg" alt="Wakeboarder deitado na curva, levantando uma parede de água"></picture>
        <div class="wk-w"><div><span class="wk-tag">Wake Park</span><h2 class="ws-t1">Bora andar de wake</h2></div>
        <p>Lago 2D. Sexta, sábado e domingo, das ${h(c.inicio)} às ${h(c.fim)}.</p></div>
      </section>
      <div class="wk-w wk-sobe">${this.entrada()}</div>
      <section class="wk-precos">
        <article><img src="${V}hero-celular.jpg" alt="Rider na curva, levantando água" style="object-position: center 88%"><p class="wk-val"><strong>${preco(c.preco)}</strong><span>por pessoa</span></p><h3>Divida a hora</h3><p>Sessão de 1 hora compartilhada (com até ${c.vagas} pessoas). Cada um na sua vez.</p></article>
        <article><img src="${V}solo.jpg" alt="Rider sozinho no lago" loading="lazy"><p class="wk-val b"><strong>${preco(c.precoSolo)}</strong><span>${c.soloAConfirmar ? 'a confirmar' : 'a hora inteira'}</span></p><h3>O lago só seu</h3><p>Sessão de 1 hora só sua, sem revezar com ninguém.</p></article>
      </section>
      <p class="wk-w wk-obs"><strong>Obs.:</strong> ${OBS}</p>
      <section class="wk-novo"><div class="wk-w"><h3>Nunca subiu numa prancha? O cabo te puxa.</h3><p>Os equipamentos de iniciante já estão no valor. É só chegar com vontade.</p></div>
        <div class="wk-seq">${['Rider de cabeça para baixo, com a prancha no alto', 'Rider girando na horizontal', 'Rider voltando com a prancha para a água', 'Rider pronto para o pouso'].map((a, i) => `<div><img src="${V}manobra-${i + 1}.jpg" alt="${a}" loading="lazy"></div>`).join('')}</div>
        <p class="wk-w wk-prov">Imagens de ação provisórias, até a captação no Lago 2D.</p></section>
      <section class="wk-passos"><div class="wk-w"><h3>Do celular pra água</h3><ol>
        ${[['Cadastre-se', 'Uma vez só. Depois, este aparelho lembra de você.'], ['Escolha a hora', 'Dividida ou só sua.'], ['Pague', 'Pix ou cartão. O QR Code chega na hora.'], ['Mostre e entre', 'QR Code, termo assinado, colete, capacete, água.']].map(([t, d], i) => `<li><b>${i + 1}</b><strong>${t}</strong><span>${d}</span></li>`).join('')}</ol></div></section>
      <section class="wk-pico"><img src="${V}lago.jpg" alt="Lago do Wake Park do Parque Novo Mato Grosso no pôr do sol" loading="lazy"><div class="wk-w"><h3>Seu pico é aqui</h3><dl>
        <div><dt>Chegue 20 min antes</dt><dd>No Complexo Sunset, com documento com foto e o QR Code.</dd></div>
        <div><dt>Menor de 18?</dt><dd>O responsável vem junto e assina o termo na chegada.</dd></div>
        <div><dt>Onde fica</dt><dd>Avenida Parque Novo Mato Grosso, Cuiabá.</dd></div></dl></div></section>`;
  }

  campo(id, rotulo, valor, attrs = '') {
    const e = this.s.erros[id];
    return `<div class="ws-f"><label for="ws-${id}">${rotulo}</label><input id="ws-${id}" name="${id}" value="${esc(valor)}" ${attrs}${e ? ` aria-invalid="true" aria-describedby="ws-e-${id}"` : ''}>${e ? `<span class="ws-e" id="ws-e-${id}" role="alert">${esc(e)}</span>` : ''}</div>`;
  }
  exemplos() { return this.teste ? '<div class="ws-ex"><span>Só no teste, preencher com:</span><button type="button" data-ex="adulto">Adulto</button><button type="button" data-ex="menor">Menor de idade</button></div>' : ''; }

  // CPF sozinho não abre cadastro de ninguém: em aparelho novo, pede mais dois dados
  tEntrar() {
    const f = this.s.f;
    return `
      <h2>Confirme que é você</h2>
      <p class="ws-p">Neste aparelho ainda não. Informe os dados do seu cadastro.</p>
      ${this.aviso()}
      <form class="ws-card" data-form="entrar" novalidate>
        <div class="ws-2">
          ${this.campo('nascimento', 'Nascimento', f.nascimento, `type="date" max="${agoraCuiaba().dataISO}"`)}
          ${this.campo('whatsapp', 'WhatsApp', formatarWhats(f.whatsapp), 'type="tel" inputmode="tel" maxlength="15" placeholder="(65) 99999-9999" autocomplete="off"')}
        </div>
        <button class="ws-b">Entrar</button>
        <button type="button" class="ws-b sec" data-primeira>Ainda não tenho cadastro</button>
        <button type="button" class="ws-link" data-ir="cpf">Voltar</button>
      </form>`;
  }

  tCadastro() {
    const f = this.s.f, ed = this.s.editando, menor = this.ehMenor(f), do_ = menor ? ' do responsável' : '', e = this.s.erros.resp_parentesco;
    return `
      <h2>Seu cadastro</h2>
      <p class="ws-p">${ed ? 'Mude o que precisar e salve.' : 'Você preenche uma vez só.'}</p>
      ${this.aviso()}
      ${ed ? '' : this.exemplos()}
      <form class="ws-card" data-form="cadastro" novalidate>
        ${this.campo('nome', 'Nome completo de quem vai andar', f.nome, 'maxlength="120" autocomplete="off"')}
        <div class="ws-2">
          ${ed ? `<div class="ws-f"><label for="ws-cpf">CPF</label><input id="ws-cpf" value="${esc(this.conta_.cpf)}" disabled></div>` : this.campo('cpf', 'CPF', formatarCPF(f.cpf), 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"')}
          ${this.campo('nascimento', 'Nascimento', f.nascimento, `type="date" max="${agoraCuiaba().dataISO}"`)}
        </div>
        ${menor ? `<fieldset class="ws-resp"><legend>Menor de 18 anos</legend>
          <p class="ws-p">Precisamos dos dados do pai, da mãe ou do responsável legal. É ele quem assina o termo, na chegada.</p>
          ${this.campo('resp_nome', 'Nome completo do responsável', f.resp_nome, 'maxlength="120" autocomplete="off"')}
          <div class="ws-2">
            ${this.campo('resp_cpf', 'CPF do responsável', formatarCPF(f.resp_cpf), `inputmode="numeric" maxlength="14" placeholder="${ed && this.conta_.resp_nome ? 'Já informado' : '000.000.000-00'}" autocomplete="off"`)}
            <div class="ws-f"><label for="ws-resp_parentesco">Parentesco</label><select id="ws-resp_parentesco" name="resp_parentesco"${e ? ' aria-invalid="true"' : ''}><option value="">Selecione</option>${['Mãe', 'Pai', 'Tutor legal'].map((o) => `<option${f.resp_parentesco === o ? ' selected' : ''}>${o}</option>`).join('')}</select>${e ? `<span class="ws-e" role="alert">${esc(e)}</span>` : ''}</div>
          </div></fieldset>` : ''}
        ${this.campo('whatsapp', `WhatsApp${do_}`, formatarWhats(f.whatsapp), 'type="tel" inputmode="tel" maxlength="15" placeholder="(65) 99999-9999" autocomplete="off"')}
        ${this.campo('email', `E-mail${do_}`, f.email, 'type="email" maxlength="160" placeholder="nome@email.com" autocomplete="off"')}
        <details><summary>Como usamos seus dados</summary><div>${esc(this.c.privacidade || AVISO_PRIVACIDADE)}</div></details>
        <button class="ws-b">${ed ? 'Salvar' : 'Salvar e escolher a sessão'}</button>
        <button type="button" class="ws-link" data-ir="${ed ? 'sessao' : 'cpf'}">Voltar</button>
      </form>`;
  }

  tSessao() {
    const c = this.c, s = this.s;
    const tipos = [
      ['comp', 'Dividir a hora', preco(c.preco), `Sessão de 1 hora compartilhada (com até ${c.vagas} pessoas). Cada um anda na sua vez.`],
      ['solo', 'O lago só meu', preco(c.precoSolo), `A hora inteira na pista só para você, sem revezar.${c.soloAConfirmar ? ' Valor a confirmar.' : ''}`],
    ];
    const datas = [...new Set(this.agenda.filter((x) => x.motivo !== 'encerrado').map((x) => x.data))].slice(0, 9);
    const dia = s.data ? nomeDia(s.data) : null, horas = this.agenda.filter((x) => x.data === s.data);
    const aberto = this.conta_.aberto;
    return `
      <div class="ws-col">
      <div class="ws-conta"><p class="ws-ola" style="margin:0!important">E aí, ${esc(primeiro(this.conta_.nome))}.</p><button type="button" class="ws-link in" data-editar>Editar cadastro</button><button type="button" class="ws-link in" data-sair>Sair</button></div>
      ${aberto ? `<div class="ws-res"><span>Você tem um pedido esperando pagamento (${formatarBRL(aberto.total)}).</span><span class="ws-chips"><button type="button" class="ws-mini ok" data-retomar>Pagar</button><button type="button" class="ws-mini" data-desistir>Desistir</button></span></div>` : ''}
      ${this.minhas()}
      <p class="ws-ey">Lago 2D</p>
      <h2>Como você quer andar?</h2>
      ${this.aviso()}
      <div class="ws-ops">${tipos.map(([id, n, v, t]) => `<button type="button" class="ws-op${s.tipo === id ? ' on' : ''}" data-tipo="${id}" aria-pressed="${s.tipo === id}"><span><strong>${n}</strong><b>${v}</b></span><small>${t}</small></button>`).join('')}</div>
      <p class="ws-p ws-obs"><strong>Obs.:</strong> ${OBS}</p>
      ${!datas.length ? '<p class="ws-aviso">Nenhum horário aberto nos próximos dias.</p>' : s.tipo ? `<h3>Escolha o dia</h3>
      <div class="ws-dias">${datas.map((d) => { const x = nomeDia(d), ok = this.agenda.some((h) => h.data === d && this.cabe(h, s.tipo)); return `<button type="button" data-dia="${d}" class="${s.data === d ? 'on' : ''}" aria-pressed="${s.data === d}"${ok ? '' : ' disabled'}><span>${x.longo}</span><strong>${x.dia} ${x.mes}</strong></button>`; }).join('')}</div>` : '<p class="ws-p">Escolha uma das opções para ver os dias e horários.</p>'}
      ${s.tipo && s.data ? `<h3>Horários de ${dia.longo.toLowerCase()}, ${dia.dia} ${dia.mes}</h3>
      <p class="ws-p ws-cola">Toque para colocar no carrinho. Pode escolher mais de um, até em dias diferentes.</p>
      <div class="ws-horas">${horas.map((x) => {
        const ok = this.cabe(x, s.tipo), meu = this.ehMinha(x.data, x.hora), sel = this.noCart(x.data, x.hora) >= 0;
        const t = sel ? 'No carrinho' : meu ? 'Você já reservou' : ok ? (s.tipo === 'solo' ? 'Livre' : x.livres === 1 ? '1 vaga' : `${x.livres} vagas`) : x.livres > 0 ? 'Já tem gente' : 'Indisponível';
        return `<button type="button" data-hora="${x.hora}" class="${sel ? 'on' : ''}" aria-pressed="${sel}"${sel || (ok && !meu) ? '' : ' disabled'}><strong>${faixa(x.hora, c.duracaoMin)}</strong><span>${t}</span></button>`;
      }).join('')}</div>` : ''}
      </div>
      ${this.carrinho()}`;
  }

  minhas() {
    const ps = this.conta_.pedidos;
    return ps.length ? `<div class="ws-res ws-minhas"><strong>Suas reservas</strong><div>${ps.map((p) => `<button type="button" class="ws-mini" data-ver="${esc(p.codigo)}">Ver QR Code ${esc(p.codigo)}</button>`).join('')}</div></div>` : '';
  }

  carrinho() {
    const s = this.s, k = this.conta(), n = k.itens.length;
    return `<section class="ws-cart" aria-label="Seu carrinho">
      <h3>Seu carrinho</h3>
      ${n ? `<ul>${k.itens.map((i) => `<li><div><strong>${this.q(i)}</strong><small>${nomeTipo(i.tipo)}</small></div><b>${preco(i.cheio)}</b><button type="button" data-tira="${i.data}|${i.hora}" aria-label="Tirar ${this.q(i)} do carrinho">Tirar</button></li>`).join('')}</ul>` : '<p>Nenhum horário escolhido ainda.</p>'}
      <form data-form="cupom" class="ws-cupom" novalidate>
        <label for="ws-cupom">Cupom</label>
        <div><input id="ws-cupom" name="cupom" value="${esc(s.cupom)}" placeholder="Tem um cupom?" maxlength="20" autocomplete="off" autocapitalize="characters"${n ? '' : ' disabled'}><button${n ? '' : ' disabled'}>${s.pct ? 'Tirar' : 'Aplicar'}</button></div>
        <p role="status">${!n ? 'Escolha o horário primeiro.' : esc(s.cupomMsg) || (this.teste ? 'No teste, use TESTE10.' : '')}</p>
      </form>
      ${n ? `<dl>${k.desc ? `<div><dt>Subtotal</dt><dd>${formatarBRL(k.sub)}</dd></div><div><dt>Desconto</dt><dd>− ${formatarBRL(k.desc)}</dd></div>` : ''}<div class="tot"><dt>Total</dt><dd>${formatarBRL(k.total)}</dd></div></dl>
      <p>O QR Code aparece aqui assim que o pagamento confirmar.</p>` : ''}
      <button type="button" class="ws-b" data-termo${n ? '' : ' disabled'}>Continuar para o termo</button>
      ${n ? '' : '<p class="c">Escolha um horário para continuar.</p>'}
    </section>`;
  }

  tTermo() {
    const p = this.conta_, menor = p.menor, s = this.s, t = this.pub.termo || {};
    return `
      <h2>${menor ? 'Termo do responsável' : 'Termo de responsabilidade'}</h2>
      <p class="ws-p">${menor ? `${esc(primeiro(p.resp_nome))}, leia as regras antes de reservar para ${esc(primeiro(p.nome))}.` : `${esc(primeiro(p.nome))}, leia as regras antes de entrar na água.`}</p>
      ${this.aviso()}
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
        <details><summary>Ler o termo completo</summary><div>${esc(t.texto || '')}</div></details>
        ${t.provisorio ? '<p class="ws-aviso">Texto provisório. A versão final vem do jurídico do parque.</p>' : ''}
        <label class="ws-ck"><input type="checkbox" name="li"${s.li ? ' checked' : ''}><span>${menor ? 'Li o termo, conheço os riscos e autorizo a participação do menor.' : 'Li o termo e conheço os riscos.'}</span></label>
        ${s.erros.li ? `<span class="ws-e" role="alert">${esc(s.erros.li)}</span>` : ''}
        <label class="ws-ck"><input type="checkbox" name="imagem"${s.imagem ? ' checked' : ''}><span>Autorizo o uso de fotos e vídeos nas redes do parque. Opcional.</span></label>
        <div class="ws-assina"><strong>A assinatura é na chegada</strong><p>${menor ? `${esc(p.resp_nome)} assina o termo no parque, antes de ${esc(primeiro(p.nome))} entrar na água.` : 'Você assina o termo no parque, antes de entrar na água.'}</p></div>
        <button class="ws-b">Ir para o pagamento</button>
        <button type="button" class="ws-link" data-ir="sessao">Voltar e mudar o horário</button>
      </form>`;
  }

  tPagamento() {
    const s = this.s, k = this.conta();
    return `
      <h2>Pagamento</h2>
      ${this.aviso()}
      <div class="ws-card">
        <p class="ws-p">Lago 2D, para ${esc(this.conta_.nome)}</p>
        <dl class="ws-dl sem">${k.itens.map((i) => `<div><dt><strong>${this.q(i)}</strong><br>${nomeTipo(i.tipo)}</dt><dd>${formatarBRL(i.cheio)}</dd></div>`).join('')}${k.desc ? `<div><dt>Cupom ${esc(s.cupom)}</dt><dd>− ${formatarBRL(k.desc)}</dd></div>` : ''}</dl>
        <div class="ws-total"><span>Total</span><strong>${formatarBRL(k.total)}</strong></div>
      </div>
      <h3>Como você quer pagar?</h3>
      <div class="ws-ops">${[['pix', 'Pix', 'Confirma na hora.'], ['cartao', 'Cartão de crédito', 'Confirma assim que o cartão aprovar.']].map(([id, n, t]) => `<button type="button" class="ws-op${s.forma === id ? ' on' : ''}" data-forma="${id}" aria-pressed="${s.forma === id}"><span><strong>${n}</strong></span><small>${t}</small></button>`).join('')}</div>
      <button type="button" class="ws-b" data-pagar>${s.forma === 'pix' ? 'Pagar com Pix' : 'Pagar com cartão'}</button>
      <button type="button" class="ws-link" data-ir="termo">Voltar</button>`;
  }

  tPagar() {
    const p = this.pedido, sim = p.pagamento === 'simulado' && p.teste;
    return `
      <h2>${sim ? 'Aqui abre a página do Asaas' : 'Pagamento'}</h2>
      ${this.aviso()}
      <div class="ws-card">
        ${sim ? '<p class="ws-aviso">Simulação. Nada é cobrado e nenhum dado de pagamento é pedido.</p>' : ''}
        <p class="ws-p">${sim ? `Na versão final, a pessoa paga ${formatarBRL(p.total)} na página segura do Asaas e volta para cá com a reserva confirmada.` : 'O pagamento on-line ainda não está disponível.'}</p>
        <p class="ws-prazo">Seus horários estão guardados por <span data-relogio></span>.</p>
        ${sim ? '<button type="button" class="ws-b" data-aprovar>Simular pagamento aprovado</button>' : ''}
        <button type="button" class="ws-link" data-desistir>Cancelar e soltar os horários</button>
      </div>`;
  }
  contar() {
    const passo = () => {
      const f = Math.max(0, Math.round((this.fimPrazo - Date.now()) / 1000)), el = $(this, '[data-relogio]');
      if (el) el.textContent = `${Math.floor(f / 60)}:${String(f % 60).padStart(2, '0')}`;
      if (!f) { clearInterval(this.relogio); this.fazer(async () => { this.pedido = null; await this.entrarNaSessao({ msg: frase('WAKE_EXPIRADO') }); }); }
    };
    this.relogio = setInterval(passo, 1000);
    passo();
  }
  abrirPedido(p) {
    this.pedido = p;
    if (p.status === 'pago') return this.ir('pronto');
    this.fimPrazo = Date.now() + p.segundos * 1000;
    return this.ir('pagar');
  }

  tPronto() {
    const d = this.pedido, p = this.conta_, rs = d.itens.filter((x) => x.status === 'confirmada'), menor = rs.some((x) => x.menor), resp = (rs.find((x) => x.menor) || {}).responsavel;
    const txt = `Wake Park, Lago 2D\nParque Novo Mato Grosso\nReserva ${d.codigo}${d.teste ? ' (TESTE)' : ''}\n${rs.map((r) => this.q(r)).join('\n')}\n${p.nome}\nChegue 20 minutos antes, no Complexo Sunset, com documento com foto. Informe o número da reserva na chegada.`;
    return `
      <div class="ws-f1"><p class="ws-ey">Pagamento confirmado</p>
      <h2 class="ws-t1">Tá marcado, ${esc(primeiro(p.nome))}</h2></div>
      <div class="ws-card">
        ${d.teste ? '<span class="ws-selo">Teste</span>' : ''}
        <div class="ws-qr">${qrSVG(`${location.origin}/instrutor#checkin=${d.codigo}`, `QR Code da reserva ${d.codigo}`)}<div><small>Número da reserva</small><strong class="ws-cod">${esc(d.codigo)}</strong><p class="ws-p">Mostre o QR Code ou diga o número na chegada.</p></div></div>
        <dl class="ws-dl">
          ${rs.map((x) => `<div><dt>${nomeTipo(x.tipo)}</dt><dd>${this.q(x)}${x.chegou ? '<br><span class="ws-st">Check-in feito</span>' : ''}</dd></div>`).join('')}
          <div><dt>Pista</dt><dd>Lago 2D</dd></div>
          <div><dt>Quem anda</dt><dd>${esc(p.nome)}</dd></div>
          ${menor ? `<div><dt>Responsável</dt><dd>${esc(resp)}</dd></div>` : ''}
          <div><dt>Valor pago</dt><dd>${formatarBRL(rs.reduce((t, x) => t + x.valor, 0))}${d.forma && d.forma !== 'manual' ? ` (${{ pix: 'Pix', cartao: 'Cartão' }[d.forma]})` : ''}</dd></div>
        </dl>
      </div>
      <div class="ws-f2"><h3>No dia</h3>
      <p class="ws-p">Chegue 20 minutos antes, no Complexo Sunset, com documento com foto e este QR Code. ${menor ? 'O responsável precisa ir junto para assinar o termo.' : 'O termo é assinado na chegada.'}</p>
      <a class="ws-b" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Mandar pro meu WhatsApp</a>
      <button type="button" class="ws-b sec" data-nova>Reservar outra hora</button></div>`;
  }

  validarCadastro() {
    const f = this.s.f, ed = this.s.editando, e = {}, doisNomes = (n) => normalizaNome(n).split(' ').filter((x) => x.length > 1).length > 1;
    if (!doisNomes(f.nome)) e.nome = 'Informe nome e sobrenome.';
    if (!ed && !cpfValido(f.cpf)) e.cpf = 'CPF inválido. Confira os números.';
    const idade = idadeEm(f.nascimento, agoraCuiaba().dataISO);
    if (idade === null || idade < 0 || idade > 109) e.nascimento = 'Informe a data de nascimento.';
    if (!/^[1-9]{2}9\d{8}$/.test(soDigitos(f.whatsapp))) e.whatsapp = 'Informe o celular com DDD.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'E-mail inválido.';
    if (this.ehMenor(f)) {
      if (!doisNomes(f.resp_nome)) e.resp_nome = 'Informe nome e sobrenome do responsável.';
      if (!(ed && this.conta_.resp_nome && !soDigitos(f.resp_cpf))) {
        if (!cpfValido(f.resp_cpf)) e.resp_cpf = 'CPF inválido. Confira os números.';
        else if (soDigitos(f.resp_cpf) === soDigitos(f.cpf)) e.resp_cpf = 'Use o CPF do responsável, não o do menor.';
      }
      if (!f.resp_parentesco) e.resp_parentesco = 'Selecione o parentesco.';
    }
    return e;
  }

  erro(erros) { this.s.erros = erros; this.pintar(false); const i = $(this, '[aria-invalid="true"]') || $(this, '.ws-e'); if (i) { i.focus?.(); i.scrollIntoView({ block: 'center' }); } }
  editar(msg = '') { const p = this.conta_; this.ir('cadastro', { editando: true, msg, f: { ...FICHA, nome: p.nome, nascimento: p.nascimento, whatsapp: p.whatsapp, email: p.email, resp_nome: p.resp_nome || '', resp_parentesco: p.resp_parentesco || '' } }); }

  async cadastrar() {
    const s = this.s, er = this.validarCadastro();
    if (Object.keys(er).length) return this.erro(er);
    return this.fazer(async () => {
      const p = { ...s.f, cpf: soDigitos(s.f.cpf), whatsapp: soDigitos(s.f.whatsapp), resp_cpf: soDigitos(s.f.resp_cpf) };
      if (s.editando) await rpc('wake_atualizar', { p_token: this.token, p });
      else {
        const r = await rpc('wake_cadastrar', { p_acesso: this.acesso, p });
        if (!r.ok) throw new ErroWake(r.erro);
        guarda.por(K_CONTA, r.token);
      }
      await this.entrarNaSessao({ editando: false, f: { ...FICHA } });
    });
  }

  async pedir() {
    const s = this.s, k = this.conta();
    // Se a internet cair no meio, a nova tentativa leva o mesmo código e não duplica o pedido
    this.idem = this.idem || `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    const r = await rpc('wake_pedir', { p_token: this.token, p_acesso: this.acesso, p: { itens: k.itens.map(({ data, hora, tipo }) => ({ data, hora, tipo })), total: k.total, cupom: s.pct ? s.cupom : '', termo_versao: (this.pub.termo || {}).versao, termo_lido: s.li, imagem: s.imagem, idem: this.idem } });
    this.idem = null;
    if (r.ok) { s.cart = []; return this.abrirPedido(r.pedido); }
    if (r.erro === 'WAKE_ESGOTADO') {
      s.cart = s.cart.filter((i) => !r.itens.some((x) => x.data === i.data && x.hora === i.hora));
      return this.entrarNaSessao({ msg: `Alguém ocupou antes: ${r.itens.map((x) => this.q(x)).join('; ')}. Tiramos do carrinho.` });
    }
    if (r.erro === 'WAKE_CUPOM') { Object.assign(s, { pct: 0, cupomMsg: frase(r.erro) }); return this.entrarNaSessao({ msg: 'O cupom não vale mais. Confira o total antes de continuar.' }); }
    if (r.erro === 'WAKE_PRECO_MUDOU') {
      this.pub = await rpc('wake_entrada', { p_acesso: this.acesso });
      if (s.pct) { const c = await rpc('wake_cupom', { p_token: this.token, p_acesso: this.acesso, p_codigo: s.cupom }); s.pct = c.ok ? c.pct : 0; }
      return this.ir('pagamento', { msg: frase(r.erro) });
    }
    throw new ErroWake(r.erro);
  }

  ligar() {
    const s = this.s, on = (q, ev, fn) => this.querySelectorAll(q).forEach((el) => el.addEventListener(ev, (e) => fn(el, e)));
    on('[data-ir]', 'click', (b) => this.ir(b.dataset.ir, { editando: false }));
    on('[data-primeira]', 'click', () => this.ir('cadastro', { editando: false, f: { ...FICHA, cpf: soDigitos(s.cpf), nascimento: s.f.nascimento, whatsapp: soDigitos(s.f.whatsapp) } }));
    on('[data-continuar]', 'click', () => this.fazer(() => this.entrarNaSessao(compraNova())));
    on('[data-sair]', 'click', () => this.fazer(async () => { const tk = this.token; this.esquecer(); await rpc('wake_sair', { p_token: tk }).catch(() => {}); this.ir('cpf'); }));
    on('[data-form="cpf"]', 'submit', (_, e) => {
      e.preventDefault();
      if (!cpfValido(s.cpf)) return this.erro({ cpf: 'CPF inválido. Confira os números.' });
      this.ir('entrar', { f: { ...FICHA } });
    });
    on('[data-form="entrar"]', 'submit', (_, e) => {
      e.preventDefault();
      const er = {};
      if (idadeEm(s.f.nascimento, agoraCuiaba().dataISO) === null) er.nascimento = 'Informe a data de nascimento.';
      if (soDigitos(s.f.whatsapp).length !== 11) er.whatsapp = 'Informe o celular com DDD.';
      if (Object.keys(er).length) return this.erro(er);
      this.fazer(async () => {
        const r = await rpc('wake_entrar', { p_acesso: this.acesso, p: { cpf: soDigitos(s.cpf), nascimento: s.f.nascimento, whatsapp: soDigitos(s.f.whatsapp) } });
        if (r.ok) { guarda.por(K_CONTA, r.token); return this.entrarNaSessao(compraNova()); }
        if (r.erro !== 'WAKE_NAO_CONFERE') throw new ErroWake(r.erro);
        s.msg = 'Esses dados não batem com nenhum cadastro. Confira ou faça o cadastro, é rápido.'; this.pintar(false);
      });
    });
    const alvo = s.tela === 'cadastro' || s.tela === 'entrar' ? s.f : s;
    on('input[name]:not([type=checkbox])', 'input', (i) => {
      if (/cpf$/.test(i.name)) i.value = formatarCPF(i.value);
      if (i.name === 'whatsapp') i.value = formatarWhats(i.value);
      const antes = s.tela === 'cadastro' && this.ehMenor(s.f);
      alvo[i.name] = i.value;
      if (s.tela === 'cadastro' && i.name === 'nascimento' && antes !== this.ehMenor(s.f) && Number(i.value.slice(0, 4)) > 1900) { this.pintar(false); $(this, '#ws-nascimento').focus(); }
    });
    on('select', 'change', (i) => { s.f[i.name] = i.value; });
    on('input[type=checkbox]', 'change', (i) => { s[i.name] = i.checked; if (s.li && s.erros.li) { s.erros = {}; $(this, '.ws-e')?.remove(); } });
    on('[data-ex]', 'click', (b) => { s.f = { ...FICHA, ...EXEMPLO[b.dataset.ex] }; s.erros = {}; this.pintar(false); });
    on('[data-form="cadastro"]', 'submit', (_, e) => { e.preventDefault(); this.cadastrar(); });
    on('[data-editar]', 'click', () => this.editar());
    on('[data-tipo]', 'click', (b) => { s.tipo = b.dataset.tipo; s.msg = ''; this.manter(`[data-tipo="${s.tipo}"]`); });
    on('[data-dia]', 'click', (b) => { s.data = b.dataset.dia; this.manter(`[data-dia="${s.data}"]`); });
    on('[data-hora]', 'click', (b) => {
      const h = b.dataset.hora, i = this.noCart(s.data, h);
      if (i >= 0) s.cart.splice(i, 1);
      else if (s.cart.length >= 10) { s.msg = 'O carrinho leva até 10 horários por vez.'; return this.pintar(false); }
      else s.cart.push({ data: s.data, hora: h, tipo: s.tipo });
      s.msg = ''; this.manter(`[data-hora="${h}"]`);
    });
    on('[data-tira]', 'click', (b) => { const [d, h] = b.dataset.tira.split('|'); s.cart.splice(this.noCart(d, h), 1); this.manter('.ws-cart [data-tira]'); });
    on('[data-form="cupom"]', 'submit', (_, e) => {
      e.preventDefault();
      if (s.pct) { Object.assign(s, { cupom: '', pct: 0, cupomMsg: '' }); return this.manter('#ws-cupom'); }
      s.cupom = s.cupom.trim().toUpperCase();
      if (!s.cupom) { s.cupomMsg = 'Digite o código do cupom.'; return this.manter('#ws-cupom'); }
      return this.fazer(async () => {
        const r = await rpc('wake_cupom', { p_token: this.token, p_acesso: this.acesso, p_codigo: s.cupom });
        Object.assign(s, { pct: r.ok ? r.pct : 0, cupomMsg: r.ok ? `Cupom aplicado: ${r.pct}% de desconto.` : frase(r.erro) });
        this.manter('#ws-cupom');
      });
    });
    on('#ws-cupom', 'input', (i) => { if (s.pct) { Object.assign(s, { cupom: i.value, pct: 0, cupomMsg: '' }); this.manter('#ws-cupom'); } });
    on('[data-ver]', 'click', (b) => { this.pedido = this.conta_.pedidos.find((p) => p.codigo === b.dataset.ver); this.ir('pronto'); });
    on('[data-retomar]', 'click', () => this.fazer(async () => { await this.carregarConta(); if (this.conta_.aberto) this.abrirPedido(this.conta_.aberto); else await this.entrarNaSessao({ msg: frase('WAKE_EXPIRADO') }); }));
    on('[data-termo]', 'click', () => this.ir('termo'));
    on('[data-form="termo"]', 'submit', (_, e) => { e.preventDefault(); if (!s.li) return this.erro({ li: 'Marque que você leu o termo.' }); this.ir('pagamento'); });
    on('[data-forma]', 'click', (b) => { s.forma = b.dataset.forma; this.manter(`[data-forma="${s.forma}"]`); });
    on('[data-pagar]', 'click', () => this.fazer(() => this.pedir()));
    on('[data-aprovar]', 'click', () => this.fazer(async () => {
      const r = await rpc('wake_pagar_teste', { p_token: this.token, p_codigo: this.pedido.codigo, p_forma: s.forma });
      if (!r.ok) { this.pedido = null; return this.entrarNaSessao({ msg: frase(r.erro) }); }
      Object.assign(s, compraNova()); this.abrirPedido(r.pedido);
    }));
    on('[data-desistir]', 'click', () => this.fazer(async () => {
      const cod = (this.pedido && this.pedido.status === 'aguardando' ? this.pedido : this.conta_.aberto || {}).codigo;
      if (cod) await rpc('wake_desistir', { p_token: this.token, p_codigo: cod });
      this.pedido = null; await this.entrarNaSessao(compraNova());
    }));
    on('[data-nova]', 'click', () => this.fazer(() => this.entrarNaSessao(compraNova())));
  }
  manter(sel) { this.pintar(false); $(this, sel)?.focus({ preventScroll: true }); }
}
if (!customElements.get('wake-reservar')) customElements.define('wake-reservar', WakeReservar);
