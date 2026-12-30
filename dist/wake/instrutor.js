// Check-in do Wake Park (/instrutor), para a equipe na beira do lago.
// O banco só manda nome, horário e se é menor. Sem CPF, telefone, e-mail nem valores.
import { agoraCuiaba, proximasDatas, formatarCPF, soDigitos, cpfValido } from './store.js?v=20261228-3';
import { rpc, frase, guarda, ErroWake } from './api.js';
import { esc, $, nomeDia, faixa, hora, quando, primeiro } from './comum.js';

const K = 'pnmt_wake_instrutor';
const horaDe = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: 'America/Cuiaba', hour: '2-digit', minute: '2-digit' });

class WakeInstrutor extends HTMLElement {
  async connectedCallback() {
    if (this.pronto) return;
    this.pronto = true;
    this.d = null; this.grupo = []; this.id_ = ''; this.lista = {}; this.dia = null; this.codigo = ''; this.login = { modo: 'entrar', cpf: '' };
    this.lerLink();
    addEventListener('hashchange', () => { if (this.lerLink()) this.comecar(); });
    // Atualiza a lista sozinha, sem mexer se a pessoa está no meio de um check-in
    setInterval(() => { if (this.d && !this.id_ && !this.ocupado && !document.hidden && !this.contains(document.activeElement)) this.carregar().then(() => this.pintar()).catch(() => {}); }, 30000);
    await this.comecar();
  }
  // #checkin=... é o QR Code do cliente. O antigo #acesso=... (convite) não vale mais: agora é login.
  lerLink() {
    const a = /^#acesso=([0-9a-f]{64})$/.exec(location.hash), c = /^#checkin=(WK[A-Z0-9]{4})$/.exec(location.hash);
    if (c) this.codigo = c[1];
    if (a || c) history.replaceState(null, '', location.pathname);
    return !!(a || c);
  }
  get token() { return guarda.ler(K) || null; }
  chama(nome, args) { return rpc(nome, { p_acesso: this.token, ...args }, { equipe: !this.token }); }

  async comecar() {
    try {
      await this.carregar();
      if (this.codigo) { const c = this.codigo; this.codigo = ''; await this.buscar(c); this.pintar('', true); } else this.pintar();
    } catch (e) { this.semAcesso(e); }
  }
  async carregar() { this.d = await this.chama('wake_inst_dia', { p_data: this.dia }); this.dia = this.d.data; }

  casca(html) { this.innerHTML = `<div class="ws ws-eq">${html}</div>`; }
  semAcesso(e) {
    const cod = e && e.codigo;
    this.d = null;
    const tinha = !!this.token;
    if (cod === 'WAKE_ACESSO' && tinha) guarda.tirar(K);
    if (cod !== 'WAKE_ACESSO' && cod !== 'SEM_BANCO') {
      this.casca(`<h2>Check-in</h2><p class="ws-aviso err" role="alert">${esc(frase(e))}</p><button type="button" class="ws-b" data-de-novo>Tentar de novo</button>`);
      $(this, '[data-de-novo]').onclick = () => this.comecar();
      return;
    }
    if (this.codigo && !this.querLogin) {
      this.casca(`<h2>Reserva ${esc(this.codigo)}</h2><p class="ws-p">Este QR Code é lido pela equipe do Wake Park na sua chegada. Deixe ele aberto no celular e chegue 20 minutos antes, com documento com foto.</p><button type="button" class="ws-link" data-equipe>Sou da equipe, quero entrar</button>`);
      $(this, '[data-equipe]').onclick = () => { this.querLogin = true; this.tLogin(); };
      return;
    }
    this.tLogin(cod === 'WAKE_ACESSO' && tinha ? 'Seu login venceu. Entre de novo.' : '');
  }
  // Login do instrutor: CPF e senha. No primeiro acesso, o código de 6 números que o parque passou.
  tLogin(msg = '', erro = false) {
    const L = this.login, novo = L.modo === 'primeiro';
    this.casca(`<h2>${novo ? 'Criar senha' : 'Entrar'}</h2>
      <p class="ws-p">${novo ? 'Use o código de 6 números que o parque te passou e escolha sua senha.' : 'Check-in do Wake Park. Entre com seu CPF e sua senha.'}</p>
      <form class="ws-card" data-form="login" novalidate>
        ${msg ? `<p class="ws-aviso${erro ? ' err' : ''}" role="${erro ? 'alert' : 'status'}">${esc(msg)}</p>` : ''}
        <div class="ws-f"><label for="wi-cpf">CPF</label><input id="wi-cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="username" value="${esc(formatarCPF(L.cpf))}"></div>
        ${novo ? '<div class="ws-f"><label for="wi-codigo">Código do parque</label><input id="wi-codigo" inputmode="numeric" maxlength="6" placeholder="6 números" autocomplete="one-time-code"></div>' : ''}
        <div class="ws-f"><label for="wi-senha">${novo ? 'Nova senha' : 'Senha'}</label><input id="wi-senha" type="password" maxlength="72" autocomplete="${novo ? 'new-password' : 'current-password'}"${novo ? ' placeholder="Pelo menos 6 caracteres"' : ''}></div>
        ${novo ? '<div class="ws-f"><label for="wi-senha2">Repita a senha</label><input id="wi-senha2" type="password" maxlength="72" autocomplete="new-password"></div>' : ''}
        <button class="ws-b">${novo ? 'Criar senha e entrar' : 'Entrar'}</button>
        <button type="button" class="ws-link" data-troca>${novo ? 'Já tenho senha' : 'Primeiro acesso ou esqueci a senha'}</button>
      </form>`);
    const cpfEl = $(this, '#wi-cpf');
    cpfEl.addEventListener('input', () => { L.cpf = soDigitos(cpfEl.value).slice(0, 11); cpfEl.value = formatarCPF(L.cpf); });
    $(this, '[data-troca]').onclick = () => { L.modo = novo ? 'entrar' : 'primeiro'; this.tLogin(); };
    $(this, '[data-form="login"]').addEventListener('submit', async (e) => {
      e.preventDefault();
      const senha = $(this, '#wi-senha').value, cod = novo ? $(this, '#wi-codigo').value.trim() : '';
      if (!cpfValido(L.cpf)) return this.tLogin('Confira o CPF.', true);
      if (novo && !/^\d{6}$/.test(cod)) return this.tLogin('O código do parque tem 6 números.', true);
      if (novo && senha.length < 6) return this.tLogin('A senha precisa ter pelo menos 6 caracteres.', true);
      if (novo && senha !== $(this, '#wi-senha2').value) return this.tLogin('As duas senhas não estão iguais.', true);
      if (!senha) return this.tLogin('Digite a senha.', true);
      e.target.querySelector('.ws-b').disabled = true;
      try {
        const r = novo ? await rpc('wake_inst_primeiro', { p_cpf: L.cpf, p_codigo: cod, p_senha: senha }) : await rpc('wake_inst_entrar', { p_cpf: L.cpf, p_senha: senha });
        if (!r.ok) return this.tLogin(frase(r.erro), true);
        guarda.por(K, r.token); L.modo = 'entrar'; this.querLogin = false; await this.comecar();
      } catch (x) { this.tLogin(frase(x), true); }
    });
  }
  async sair() {
    const t = this.token;
    guarda.tirar(K); this.d = null; this.id_ = ''; this.grupo = [];
    try { if (t) await rpc('wake_inst_sair', { p_acesso: t }); } catch { /* sem rede: o login deste aparelho já foi apagado */ }
    this.tLogin('Você saiu.');
  }

  async buscar(cod) {
    const r = await this.chama('wake_inst_abrir', { p_codigo: cod });
    if (!r.ok) { this.id_ = ''; this.erroBusca = frase(r.erro); return; }
    this.erroBusca = '';
    const vale = r.reservas.filter((x) => x.situacao !== 'cancelada'), x = vale.find((y) => y.data === r.hoje && !y.chegou_em) || vale.find((y) => !y.chegou_em) || vale[0] || r.reservas[0];
    this.grupo = r.reservas;
    if (x.data !== this.dia) { this.dia = x.data; await this.carregar(); }
    this.abrir(x);
  }
  abrir(r) { this.id_ = r.id; this.lista = {}; this.erroFicha = ''; }

  async fazer(fn) {
    if (this.ocupado) return;
    this.ocupado = true;
    this.querySelectorAll('button').forEach((b) => { b.disabled = true; b.setAttribute('aria-busy', 'true'); });
    try { await fn(); } catch (e) {
      if (!(e instanceof ErroWake)) console.error('[Wake]', e);
      if (e.codigo === 'WAKE_ACESSO') this.semAcesso(e);
      else { this.pintar(`${frase(e)}${e.codigo === 'REDE' ? ' Confira a reserva antes de liberar.' : ''}`, false, true); $(this, '.ws-aviso.err')?.scrollIntoView({ block: 'center' }); }
    } finally { this.ocupado = false; }
  }
  // O banco devolve a reserva como ficou; a tela mostra isso, não o que achou que ia acontecer
  troca(r) { const f = (x) => (x.id === r.id ? r : x); this.grupo = this.grupo.map(f); this.d.reservas = this.d.reservas.map(f); }

  ficha(r) {
    const d = this.d, itens = [['doc', 'Documento com foto conferido'], ...(r.menor ? [['resp', `Responsável presente: ${r.responsavel}`]] : []), ['termo', r.menor ? `Termo assinado aqui por ${primeiro(r.responsavel)}` : 'Termo assinado aqui, na chegada'], ['equip', 'Colete e capacete entregues e fechados']];
    const x = nomeDia(r.data), outroDia = r.data !== d.hoje;
    const st = { confirmada: ['Pago', ''], cancelada: ['Cancelada', ' ck-faltou'], nao_pago: ['Não pago', ' ck-faltou'] }[r.situacao];
    return `<section class="ws-card ws-ficha" aria-label="Reserva ${esc(r.codigo)}">
      <div class="ws-ftop"><small>Reserva ${esc(r.codigo)}</small><button type="button" class="ws-link in" data-fechar>Fechar</button></div>
      <h3 tabindex="-1">${esc(r.nome)}</h3>
      ${this.grupo.length > 1 ? `<div class="ws-chips">${this.grupo.map((y) => `<button type="button" class="ws-mini${y.id === r.id ? ' ok' : ''}" data-ficha="${esc(y.id)}" aria-pressed="${y.id === r.id}">${nomeDia(y.data).dia} ${nomeDia(y.data).mes}, ${hora(y.hora)}</button>`).join('')}</div>` : ''}
      <p class="ws-quando">${quando(r, d.duracaoMin)}</p>
      <div class="ws-chips"><span class="ws-st${st[1]}">${st[0]}</span>${r.menor ? '<span class="ws-st ck-chegou">Menor de idade</span>' : ''}</div>
      ${r.situacao === 'confirmada' ? '<p class="ws-p"><button type="button" class="ws-mini" data-termo>Imprimir o termo</button></p>' : ''}
      ${r.situacao !== 'confirmada' ? `<p class="ws-aviso err">${r.situacao === 'cancelada' ? 'Reserva cancelada.' : 'Reserva sem pagamento.'} Não libere a entrada.</p>`
      : r.chegou_em ? `<p class="ws-feito">Check-in feito às ${horaDe(r.chegou_em)}</p><button type="button" class="ws-link" data-desfaz>Desfazer check-in</button>`
      : outroDia && !r.teste ? `<p class="ws-aviso err">Esta sessão é de ${x.longo.toLowerCase()}, ${x.dia} ${x.mes}. O check-in só abre no dia.</p>`
      : `${outroDia ? `<p class="ws-aviso">Esta sessão é de ${x.longo.toLowerCase()}, ${x.dia} ${x.mes}, não de hoje. Confira antes de confirmar.</p>` : ''}
        ${itens.map(([k, n]) => `<label class="ws-ck"><input type="checkbox" data-item="${k}"${this.lista[k] ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}
        ${this.erroFicha ? `<span class="ws-e" role="alert">${esc(this.erroFicha)}</span>` : ''}
        <button type="button" class="ws-b" data-chegou="${itens.map((i) => i[0]).join(',')}">Confirmar check-in</button>`}
    </section>`;
  }

  pintar(msg = '', foco = false, ruim = false) {
    const d = this.d, datas = proximasDatas({ dias: d.dias, diasAFrente: d.diasAFrente }, agoraCuiaba().dataISO).slice(0, 9);
    if (!datas.includes(this.dia)) datas.unshift(this.dia);
    const at = d.reservas, r = [...this.grupo, ...at].find((x) => x.id === this.id_), chegaram = at.filter((x) => x.chegou_em).length;
    this.casca(`
      <h2>Check-in</h2>
      <form class="ws-card" data-form="busca" novalidate>
        <p class="ws-p">Aponte a câmera do celular para o QR Code do cliente. Ou digite o número da reserva.</p>
        <div class="ws-f"><label for="wi-cod">Número da reserva</label><div class="ws-busca"><input id="wi-cod" placeholder="Ex.: WK2A7C" maxlength="6" autocomplete="off" autocapitalize="characters"${this.erroBusca ? ' aria-invalid="true"' : ''}><button class="ws-mini ok">Abrir</button></div>
        ${this.erroBusca ? `<span class="ws-e" role="alert">${esc(this.erroBusca)}</span>` : ''}</div>
      </form>
      ${msg ? `<p class="ws-aviso ${ruim ? 'err' : 'ok'}" role="${ruim ? 'alert' : 'status'}">${esc(msg)}</p>` : ''}
      ${r ? this.ficha(r) : ''}
      <div class="ws-f"><label for="wi-dia">Dia</label><select id="wi-dia">${datas.map((x) => { const n = nomeDia(x); return `<option value="${x}"${x === this.dia ? ' selected' : ''}>${n.longo}, ${n.dia} ${n.mes}${x === d.hoje ? ' (hoje)' : ''}</option>`; }).join('')}</select></div>
      <p class="ws-res"><span>Faltam chegar: <strong>${at.length - chegaram}</strong></span><span>Chegaram: <strong>${chegaram}</strong></span><button type="button" class="ws-link in" data-atualiza>Atualizar</button></p>
      ${at.length ? `<div class="ws-ag">${[...new Set(at.map((x) => x.hora))].map((h) => { const g = at.filter((x) => x.hora === h); return `<section><header><strong>${faixa(h, d.duracaoMin)}</strong><span>${g[0].tipo === 'solo' ? 'Hora exclusiva' : `${g.length} de ${d.vagas} pessoas`}</span></header>${g.map((x) => `<article><div><strong>${esc(x.nome)}</strong> <span class="ws-st ck-${x.chegou_em ? 'chegou' : 'nao'}">${x.chegou_em ? 'Chegou' : 'Não chegou'}</span>${''}<br><small>${esc(x.codigo)}${x.menor ? ' · Menor de idade' : ''}</small></div><div><button type="button" class="ws-mini${x.chegou_em ? '' : ' ok'}" data-ficha="${esc(x.id)}">${x.chegou_em ? 'Abrir' : 'Fazer check-in'}</button></div></article>`).join('')}</section>`; }).join('')}</div>` : '<p class="ws-p">Nenhuma reserva neste dia.</p>'}
      <p class="ws-p"><small>Você está como ${esc(d.quem === 'equipe' ? 'equipe (login do painel)' : d.quem)}.</small>${this.token ? ' <button type="button" class="ws-link in" data-sair>Sair</button>' : ''}</p>`);
    const on = (q, ev, fn) => this.querySelectorAll(q).forEach((b) => b.addEventListener(ev, (e) => fn(b, e)));
    const rever = (m) => { this.pintar(m); const f = $(this, '.ws-ficha'); if (f) { $(f, 'h3').focus({ preventScroll: true }); f.scrollIntoView({ block: 'start' }); } else $(this, '#wi-cod').focus(); };
    on('[data-sair]', 'click', () => this.sair());
    on('[data-form="busca"]', 'submit', (_, e) => { e.preventDefault(); const c = $(this, '#wi-cod').value.trim().toUpperCase(); if (c) this.fazer(async () => { await this.buscar(c); rever(); }); });
    on('#wi-dia', 'change', (s) => this.fazer(async () => { this.dia = s.value; this.id_ = ''; this.erroBusca = ''; await this.carregar(); this.pintar(); $(this, '#wi-dia').focus(); }));
    on('[data-atualiza]', 'click', () => this.fazer(async () => { await this.carregar(); this.pintar(); }));
    on('[data-ficha]', 'click', (b) => {
      const g = this.grupo.find((x) => x.id === b.dataset.ficha);
      if (!g) this.grupo = [];
      this.erroBusca = ''; this.abrir(g || at.find((x) => x.id === b.dataset.ficha)); rever();
    });
    on('[data-fechar]', 'click', () => { this.id_ = ''; this.grupo = []; this.pintar(); });
    on('[data-item]', 'change', (i) => { this.lista[i.dataset.item] = i.checked; if (this.erroFicha && ![...this.querySelectorAll('[data-item]')].some((x) => !x.checked)) { this.erroFicha = ''; $(this, '.ws-ficha .ws-e')?.remove(); } });
    on('[data-chegou]', 'click', (b) => {
      const itens = b.dataset.chegou.split(',');
      if (!itens.every((k) => this.lista[k])) { this.erroFicha = 'Confira e marque todos os itens antes de confirmar.'; this.pintar(); $(this, '[data-item]:not(:checked)').focus(); return; }
      this.fazer(async () => {
        const x = await this.chama('wake_inst_checkin', { p_id: r.id, p_itens: itens });
        if (x.reserva) this.troca(x.reserva);
        if (!x.ok) return this.pintar(frase(x.erro), false, true);
        rever(`Check-in feito: ${r.nome}.`);
      });
    });
    // Termo impresso para assinar na chegada, já com os dados de quem vai andar
    on('[data-termo]', 'click', () => this.fazer(async () => {
      const x = await this.chama('wake_inst_termo', { p_id: r.id });
      if (!x.ok) return this.pintar(frase(x.erro), false, true);
      const { termosHTML } = await import('./teste-sessao.js?v=20261230-19');
      let el = document.getElementById('ws-print');
      if (!el) { el = document.createElement('div'); el.id = 'ws-print'; document.body.append(el); }
      el.innerHTML = termosHTML(x.fichas, r.data);
      await Promise.all([...el.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : null)));
      window.print();
    }));
    on('[data-desfaz]', 'click', () => this.fazer(async () => {
      const x = await this.chama('wake_inst_desfazer', { p_id: r.id });
      if (!x.ok) return this.pintar(frase(x.erro), false, true);
      this.troca(x.reserva); this.lista = {}; rever('Check-in desfeito.');
    }));
    if (foco) rever();
  }
}
if (!customElements.get('wake-instrutor')) customElements.define('wake-instrutor', WakeInstrutor);
