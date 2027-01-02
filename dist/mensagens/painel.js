/* Aba Mensagens do painel: mostra o que chega pelos formulários do site, separado pela origem.
   Só leitura e acompanhamento (situação, responsável e anotação). O envio de respostas não é feito daqui. */
(function () {
  'use strict';
  const raiz = document.getElementById('mensagens-painel');
  const aba = document.querySelector('[data-tab="tab-mensagens"]');
  if (!raiz || !aba) return;

  const db = () => window.PNMT_SUPABASE_CLIENT;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

  const ORIGENS = [
    ['todas', 'Todas'],
    ['contato', 'Contato'],
    ['evento', 'Eventos'],
    ['imprensa', 'Imprensa'],
    ['visita', 'Visitas'],
    ['trabalhe-conosco', 'Trabalhe Conosco'],
    ['novidades', 'Novidades'],
  ];
  const NOME_ORIGEM = { contato: 'Contato', evento: 'Evento', imprensa: 'Imprensa', visita: 'Visita', 'trabalhe-conosco': 'Trabalhe Conosco', novidades: 'Novidades' };
  const FORMULARIO = { contato: 'Formulário de Contato', evento: 'Pedido de evento', imprensa: 'Pedido da imprensa', visita: 'Pedido de visita', 'trabalhe-conosco': 'Candidatura', novidades: 'Cadastro para receber novidades' };
  const SITUACOES = [['nova', 'Nova'], ['andamento', 'Em andamento'], ['respondida', 'Respondida'], ['arquivada', 'Arquivada']];
  const NOME_SITUACAO = Object.fromEntries(SITUACOES);
  const ROTULOS = {
    veiculo: 'Veículo', tipo: 'Tipo', editoria: 'Editoria', prazo: 'Prazo', espaco: 'Espaço', publico: 'Público estimado',
    data_evento_inicio: 'Evento começa', data_evento_fim: 'Evento termina', data_mob_inicio: 'Montagem começa', data_mob_fim: 'Montagem termina',
    data_desmob_inicio: 'Desmontagem começa', data_desmob_fim: 'Desmontagem termina', interesse: 'Interesse', origem: 'Página do site',
    instituicao: 'Instituição', grupo: 'Grupo', quantidade: 'Quantidade', faixaEtaria: 'Faixa etária', data: 'Data', observacoes: 'Observações',
    vaga_interesse: 'Vaga', cidade: 'Cidade', area: 'Área', linkedin: 'LinkedIn',
  };
  const JA_MOSTRADOS = ['nome', 'name', 'email', 'telefone', 'empresa', 'assunto', 'mensagem'];

  const estado = { linhas: [], origem: 'todas', situacao: '', periodo: 0, busca: '', aberta: null, carregou: false, erro: '' };

  // ---------- utilidades
  const dataCurta = (iso) => {
    const d = new Date(iso), hoje = new Date();
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
    const dia = (x) => x.toLocaleDateString('pt-BR');
    const ontem = new Date(hoje); ontem.setDate(hoje.getDate() - 1);
    if (dia(d) === dia(hoje)) return 'hoje, ' + hora;
    if (dia(d) === dia(ontem)) return 'ontem, ' + hora;
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + hora;
  };
  const dataLonga = (iso) => { const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h'); };
  const soNumeros = (t) => String(t || '').replace(/\D/g, '');
  const whatsapp = (tel) => {
    let n = soNumeros(tel);
    if (n.length === 10 || n.length === 11) n = '55' + n;
    return n.length >= 12 && n.length <= 13 ? 'https://wa.me/' + n : '';
  };
  const emailValido = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || ''));
  const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const ehMensagem = (l) => l.origem !== 'novidades';

  function filtradas() {
    const busca = semAcento(estado.busca.trim());
    const desde = estado.periodo ? Date.now() - estado.periodo * 86400000 : 0;
    return estado.linhas.filter((l) => {
      if (estado.origem === 'todas' ? !ehMensagem(l) : l.origem !== estado.origem) return false;
      if (estado.situacao && l.status !== estado.situacao) return false;
      if (desde && new Date(l.criado_em).getTime() < desde) return false;
      if (busca && !semAcento([l.nome, l.email, l.telefone, l.empresa, l.assunto, l.mensagem, l.pagina].join(' ')).includes(busca)) return false;
      return true;
    });
  }

  function baixarPlanilha(nome, cabecalho, linhas) {
    const celula = (v) => { let s = String(v == null ? '' : v).replace(/\r?\n/g, ' '); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const texto = [cabecalho, ...linhas].map((l) => l.map(celula).join(';')).join('\r\n');
    const a = el('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + texto], { type: 'text/csv;charset=utf-8' }));
    a.download = nome + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ---------- banco
  async function carregar(silencioso) {
    if (!db()) return;
    const { data, error } = await db().from('site_mensagens').select('*').order('criado_em', { ascending: false }).limit(3000);
    if (error) {
      estado.erro = /relation|does not exist|schema cache|404/i.test(error.message || '') ? 'desligada' : 'falha';
      if (!silencioso) desenhar();
      return;
    }
    estado.erro = '';
    estado.linhas = data || [];
    estado.carregou = true;
    atualizarSelo();
    // Na atualização automática, não redesenha enquanto a pessoa digita uma anotação ou busca.
    const digitando = raiz.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (!silencioso || (aba.classList.contains('active') && !digitando)) desenhar();
  }

  async function salvar(id, campos, aviso) {
    const { error } = await db().from('site_mensagens').update(campos).eq('id', id);
    if (error) { if (aviso) aviso.textContent = 'Não salvou. Recarregue a página e tente de novo.'; return false; }
    const l = estado.linhas.find((x) => x.id === id);
    if (l) Object.assign(l, campos);
    atualizarSelo();
    if (aviso) aviso.textContent = 'Salvo.';
    return true;
  }

  function atualizarSelo() {
    const selo = document.getElementById('badge-mensagens-count');
    if (!selo) return;
    const novas = estado.linhas.filter((l) => ehMensagem(l) && l.status === 'nova').length;
    selo.textContent = novas;
    selo.classList.toggle('cm-selo-novas', novas > 0);
  }

  // ---------- telas
  function desenhar() {
    raiz.replaceChildren();
    const topo = el('div', 'pane-header');
    const tit = el('div');
    tit.append(el('h2', '', 'Mensagens'), el('p', '', 'Tudo que chega pelos formulários do site. O e-mail continua chegando normalmente; aqui fica o registro organizado.'));
    const atualizar = el('button', 'btn btn-secondary btn-sm cm-atualizar', 'Atualizar');
    atualizar.type = 'button';
    atualizar.onclick = async () => { atualizar.disabled = true; await carregar(); };
    topo.append(tit, atualizar);
    raiz.append(topo);

    if (estado.erro === 'desligada') { raiz.append(el('p', 'cm-vazio', 'A Central de Mensagens ainda não foi ligada no banco do site.')); return; }
    if (estado.erro) { raiz.append(el('p', 'cm-vazio', 'Não consegui carregar as mensagens. Recarregue a página.')); return; }
    if (!estado.carregou) { raiz.append(el('p', 'cm-vazio', 'Carregando…')); return; }

    // abas
    const abas = el('div', 'cm-abas');
    abas.setAttribute('role', 'tablist');
    ORIGENS.forEach(([id, nome]) => {
      const doGrupo = estado.linhas.filter((l) => (id === 'todas' ? ehMensagem(l) : l.origem === id));
      if (id === 'visita' && !doGrupo.length) return;
      const b = el('button', 'cm-aba' + (estado.origem === id ? ' ativa' : ''), nome);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      const novas = id === 'novidades' ? 0 : doGrupo.filter((l) => l.status === 'nova').length;
      b.append(el('span', 'cm-conta' + (novas ? ' novas' : ''), String(novas || doGrupo.length)));
      if (novas) b.title = novas + (novas === 1 ? ' nova' : ' novas') + ' de ' + doGrupo.length;
      b.onclick = () => { estado.origem = id; estado.aberta = null; desenhar(); };
      abas.append(b);
    });
    raiz.append(abas);

    if (estado.origem === 'novidades') desenharNovidades(); else desenharMensagens();
  }

  function campoBusca(texto) {
    const busca = el('input', 'cm-busca');
    busca.type = 'search';
    busca.placeholder = texto;
    busca.value = estado.busca;
    busca.setAttribute('aria-label', texto);
    busca.oninput = () => { estado.busca = busca.value; clearTimeout(busca._t); busca._t = setTimeout(() => { const pos = busca.selectionStart; desenhar(); const novo = raiz.querySelector('.cm-busca'); if (novo) { novo.focus(); novo.setSelectionRange(pos, pos); } }, 250); };
    return busca;
  }

  function seletor(opcoes, valor, aoMudar, rotulo) {
    const s = el('select', 'cm-sel');
    s.setAttribute('aria-label', rotulo);
    opcoes.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; s.append(o); });
    s.value = String(valor);
    s.onchange = () => aoMudar(s.value);
    return s;
  }

  function desenharMensagens() {
    const lista = filtradas();
    const filtros = el('div', 'cm-filtros');
    const baixar = el('button', 'btn btn-secondary btn-sm', 'Baixar planilha');
    baixar.type = 'button';
    baixar.onclick = () => baixarPlanilha('mensagens-parque', ['Data', 'Origem', 'Situação', 'Nome', 'E-mail', 'Telefone', 'Empresa', 'Assunto', 'Mensagem', 'Responsável', 'Anotação'],
      lista.map((l) => [dataLonga(l.criado_em), NOME_ORIGEM[l.origem] || l.origem, NOME_SITUACAO[l.status] || l.status, l.nome, l.email, l.telefone, l.empresa, l.assunto, l.mensagem, l.responsavel, l.anotacao]));
    filtros.append(
      campoBusca('Buscar por nome, e-mail, telefone ou assunto'),
      seletor([['', 'Situação: todas'], ...SITUACOES], estado.situacao, (v) => { estado.situacao = v; desenhar(); }, 'Situação'),
      seletor([['0', 'Todo o período'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias']], estado.periodo, (v) => { estado.periodo = Number(v); desenhar(); }, 'Período'),
      baixar,
    );
    raiz.append(filtros);

    if (!lista.length) {
      raiz.append(el('p', 'cm-vazio', estado.linhas.some(ehMensagem) ? 'Nenhuma mensagem com esses filtros.' : 'Nenhuma mensagem por aqui ainda. As próximas que chegarem pelo site aparecem nesta tela.'));
      return;
    }
    if (!lista.some((l) => l.id === estado.aberta)) estado.aberta = lista[0].id;

    const duas = el('div', 'cm-duas');
    const col = el('div', 'cm-lista');
    lista.forEach((l) => {
      const b = el('button', 'cm-msg' + (l.id === estado.aberta ? ' aberta' : ''));
      b.type = 'button';
      const bola = el('i', 'cm-bola' + (l.status === 'nova' ? '' : ' vista'));
      const meio = el('span', 'cm-meio');
      const l1 = el('span', 'cm-l1');
      l1.append(el('span', 'cm-nome', l.nome || 'Sem nome'), el('span', 'cm-quando', dataCurta(l.criado_em)));
      const trecho = [l.assunto, l.mensagem].filter(Boolean).join(' · ') || l.empresa || '';
      const l3 = el('span', 'cm-l3');
      l3.append(el('span', 'cm-tag o-' + l.origem, (NOME_ORIGEM[l.origem] || l.origem).toUpperCase()), el('span', 'cm-tag s-' + l.status, (NOME_SITUACAO[l.status] || l.status).toUpperCase()));
      if (l.teste) l3.append(el('span', 'cm-tag s-teste', 'TESTE'));
      if (!l.email_enviado) l3.append(el('span', 'cm-tag s-alerta', 'E-MAIL NÃO SAIU'));
      meio.append(l1, el('span', 'cm-trecho', trecho), l3);
      b.append(bola, meio);
      b.onclick = () => { estado.aberta = l.id; desenhar(); };
      col.append(b);
    });
    duas.append(col, detalhe(lista.find((l) => l.id === estado.aberta)));
    raiz.append(duas);
  }

  function detalhe(l) {
    const d = el('div', 'cm-det');
    d.append(el('h3', '', l.nome || 'Sem nome'));
    d.append(el('p', 'cm-meta', [FORMULARIO[l.origem] || 'Formulário do site', dataLonga(l.criado_em), l.consentimento ? 'aceitou o uso dos dados' : ''].filter(Boolean).join(' · ')));

    const campos = el('dl', 'cm-campos');
    const linha = (rotulo, valor, extra) => { if (!valor) return; const dd = el('dd', '', valor); if (extra) dd.append(extra); campos.append(el('dt', '', rotulo), dd); };
    linha('Assunto', l.assunto);
    linha('Telefone', l.telefone);
    linha('E-mail', l.email, l.email_sugestao ? el('span', 'cm-aviso', 'Pode estar errado. Seria ' + l.email_sugestao + '?') : null);
    linha('Empresa', l.empresa);
    Object.entries(l.dados || {}).forEach(([k, v]) => {
      if (JA_MOSTRADOS.includes(k) || k === 'veiculo' || k === 'instituicao') return;
      if ((k === 'tipo' || k === 'vaga_interesse' || k === 'interesse') && v === l.assunto) return;
      if (k === 'observacoes' && v === l.mensagem) return;
      linha(ROTULOS[k] || k, String(v));
    });
    d.append(campos);
    if (l.mensagem) d.append(el('div', 'cm-texto', l.mensagem));
    if (!l.email_enviado) d.append(el('p', 'cm-alerta', 'O aviso por e-mail desta mensagem falhou. Ela só está registrada aqui.'));

    const acoes = el('div', 'cm-acoes');
    const zap = whatsapp(l.telefone);
    if (zap) { const a = el('a', 'btn btn-sm cm-zap', 'Abrir WhatsApp'); a.href = zap; a.target = '_blank'; a.rel = 'noopener'; acoes.append(a); }
    if (emailValido(l.email)) { const a = el('a', 'btn btn-sm cm-mail', 'Responder por e-mail'); a.href = 'mailto:' + l.email + '?subject=' + encodeURIComponent('Parque Novo Mato Grosso'); acoes.append(a); }
    const copiar = el('button', 'btn btn-secondary btn-sm', 'Copiar dados');
    copiar.type = 'button';
    copiar.onclick = async () => {
      const texto = [l.nome, l.telefone, l.email, l.empresa, l.assunto, l.mensagem].filter(Boolean).join('\n');
      try { await navigator.clipboard.writeText(texto); copiar.textContent = 'Copiado'; } catch { copiar.textContent = 'Não copiou'; }
      setTimeout(() => { copiar.textContent = 'Copiar dados'; }, 1800);
    };
    acoes.append(copiar);
    d.append(acoes);

    const aviso = el('p', 'cm-salvo');
    aviso.setAttribute('role', 'status');
    const par = el('div', 'cm-par');
    const cxSit = el('label', 'cm-cx');
    cxSit.append(el('span', '', 'Situação'), seletor(SITUACOES, l.status, async (v) => { if (await salvar(l.id, { status: v }, aviso)) desenhar(); }, 'Situação'));
    const cxResp = el('label', 'cm-cx');
    const resp = el('input', 'cm-ent');
    resp.type = 'text'; resp.maxLength = 80; resp.placeholder = 'Ninguém ainda'; resp.value = l.responsavel || '';
    resp.onchange = () => salvar(l.id, { responsavel: resp.value.trim() || null }, aviso);
    cxResp.append(el('span', '', 'Quem está cuidando'), resp);
    par.append(cxSit, cxResp);
    const cxNota = el('label', 'cm-cx');
    const nota = el('textarea', 'cm-ent');
    nota.rows = 3; nota.maxLength = 2000; nota.placeholder = 'Ex.: respondi pelo WhatsApp às 13h10.'; nota.value = l.anotacao || '';
    nota.onchange = () => salvar(l.id, { anotacao: nota.value.trim() || null }, aviso);
    cxNota.append(el('span', '', 'Anotação interna (só a equipe vê)'), nota);
    d.append(par, cxNota, aviso);

    const pe = el('div', 'cm-pe');
    pe.append(el('span', '', 'Os botões abrem o WhatsApp e o seu e-mail. Nada é enviado daqui.'));
    const apagar = el('button', 'cm-apagar', 'Apagar este registro');
    apagar.type = 'button';
    apagar.onclick = async () => {
      if (!window.confirm('Apagar este registro do painel? Não dá para desfazer. O e-mail recebido continua na caixa de entrada.')) return;
      const { error } = await db().from('site_mensagens').delete().eq('id', l.id);
      if (error) { aviso.textContent = 'Não apagou. Recarregue a página e tente de novo.'; return; }
      estado.linhas = estado.linhas.filter((x) => x.id !== l.id);
      estado.aberta = null; atualizarSelo(); desenhar();
    };
    pe.append(apagar);
    d.append(pe);
    return d;
  }

  function desenharNovidades() {
    const todas = estado.linhas.filter((l) => l.origem === 'novidades');
    const lista = filtradas();
    const cadastros = todas.reduce((s, l) => s + (l.vezes || 1), 0);
    const paginas = {};
    todas.forEach((l) => { const p = l.pagina || 'sem página'; paginas[p] = (paginas[p] || 0) + 1; });
    const maior = Object.entries(paginas).sort((a, b) => b[1] - a[1])[0];

    const resumo = el('div', 'cm-resumo');
    const cartao = (n, t) => { const c = el('div', 'cm-cartao'); c.append(el('b', '', String(n)), el('span', '', t)); return c; };
    resumo.append(
      cartao(todas.length, 'pessoas cadastradas (sem contar repetidos)'),
      cartao(cadastros, 'cadastros recebidos'),
      cartao(cadastros - todas.length, 'repetidos, juntados automaticamente'),
      cartao(maior ? maior[0].charAt(0).toUpperCase() + maior[0].slice(1) : 'Sem dados', 'página de onde veio a maioria'),
    );
    raiz.append(resumo);

    const filtros = el('div', 'cm-filtros');
    const baixar = el('button', 'btn btn-primary btn-sm', 'Baixar lista em planilha');
    baixar.type = 'button';
    baixar.onclick = () => baixarPlanilha('novidades-parque', ['Nome', 'E-mail', 'Interesse', 'Página', 'Data', 'Aceite', 'Vezes'],
      lista.map((l) => [l.nome, l.email, (l.dados || {}).interesse || l.assunto, l.pagina, dataLonga(l.criado_em), l.consentimento ? 'Sim' : 'Não', l.vezes || 1]));
    filtros.append(campoBusca('Buscar por nome ou e-mail'), baixar);
    raiz.append(filtros);

    if (!lista.length) { raiz.append(el('p', 'cm-vazio', todas.length ? 'Nenhum cadastro com essa busca.' : 'Nenhum cadastro por aqui ainda. Os próximos que chegarem pelo site aparecem nesta tela.')); return; }

    const cartaoTab = el('div', 'table-card');
    const tab = el('table', 'admin-table');
    const cab = el('tr');
    ['Nome', 'E-mail', 'Interesse', 'Página', 'Data', 'Aceite', 'Observação'].forEach((t) => cab.append(el('th', '', t)));
    const thead = el('thead'); thead.append(cab);
    const corpo = el('tbody');
    lista.forEach((l) => {
      const tr = el('tr');
      const nome = el('td'); nome.append(el('strong', '', l.nome || 'Sem nome'));
      const mail = el('td', '', l.email || '');
      if (l.email_sugestao) mail.append(el('span', 'cm-aviso', 'Seria ' + l.email_sugestao + '?'));
      tr.append(nome, mail, el('td', '', (l.dados || {}).interesse || l.assunto || ''), el('td', '', l.pagina || ''), el('td', '', new Date(l.criado_em).toLocaleDateString('pt-BR')),
        el('td', l.consentimento ? 'cm-sim' : '', l.consentimento ? 'Sim' : 'Não'), el('td', '', (l.vezes || 1) > 1 ? 'Cadastrou ' + l.vezes + ' vezes. Ficou 1.' : ''));
      corpo.append(tr);
    });
    tab.append(thead, corpo);
    cartaoTab.append(tab);
    raiz.append(cartaoTab);
  }

  // ---------- início
  aba.addEventListener('click', () => { if (!estado.carregou) desenhar(); carregar(); });
  // Mantém o número de mensagens novas no menu, sem precisar abrir a aba.
  const silencioso = async () => {
    try {
      if (!db()) return;
      const { data } = await db().auth.getSession();
      if (data && data.session) await carregar(true);
    } catch { /* sem sessão */ }
  };
  setTimeout(silencioso, 2500);
  setInterval(silencioso, 120000);
})();
