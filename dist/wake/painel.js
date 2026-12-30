import { WAKE } from './config.js?v=20261228-3';
import { agoraCuiaba, criarStore, formatarBRL, formatarCPF, formatarWhats, gerarHorarios, mascararCPF } from './store.js?v=20261230-3';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DIAS_SEMANA = [
  [0, 'Dom'],
  [1, 'Seg'],
  [2, 'Ter'],
  [3, 'Qua'],
  [4, 'Qui'],
  [5, 'Sex'],
  [6, 'Sáb'],
];

function fmtData(iso) {
  const [y, m, d] = String(iso || '').split('-');
  return d ? `${d}/${m}/${y}` : '';
}

function fmtAceite(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Cuiaba', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

// Link do WhatsApp com a mensagem pronta; quem envia é a equipe
function linkWhats(r) {
  const num = String(r.whatsapp || '').replace(/\D/g, '');
  const primeiro = String((r.menor ? r.resp_nome : r.nome) || '').split(' ')[0];
  const quando = `${fmtData(r.data)} às ${r.hora.slice(0, 5)}`;
  const txt = r.status === 'cancelada'
    ? `Olá, ${primeiro}! Aqui é da equipe do Parque Novo Mato Grosso. Sua reserva ${r.codigo} no Wake Park, em ${quando}, foi cancelada. Se quiser escolher outro horário, é só responder aqui.`
    : r.status === 'confirmada'
      ? `Olá, ${primeiro}! Aqui é da equipe do Parque Novo Mato Grosso. Sua reserva ${r.codigo} no Wake Park está confirmada para ${quando}. Chegue 20 minutos antes, com documento com foto.`
      : `Olá, ${primeiro}! Aqui é da equipe do Parque Novo Mato Grosso. Recebemos sua reserva ${r.codigo} no Wake Park para ${quando}. Podemos confirmar?`;
  return `https://wa.me/55${num}?text=${encodeURIComponent(txt)}`;
}

function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n, 12, 0, 0));
  const p = (x) => String(x).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`;
}

function initPainel() {
  const root = document.getElementById('wake-painel');
  if (!root) return;
  const store = criarStore(root.dataset.modo === 'demo' ? 'demo' : WAKE.modo);
  const hoje = agoraCuiaba().dataISO;
  let filtro = { de: hoje, ate: addDays(hoje, 30), status: 'todos' };
  let revelados = new Set();
  let selecionada = null;
  let loaded = false;
  let cadastros = [];
  let linkNovo = null; // link de acesso recém-criado: aparece uma vez só
  let codNovo = null; // código de primeiro acesso do instrutor: aparece uma vez só
  let soPromo = false; // cadastros: mostrar só quem aceitou receber promoções

  async function render(msg = '', isErr = false) {
    try {
      await desenhar(msg, isErr);
    } catch (e) {
      console.error('[Wake] painel:', e);
      root.innerHTML = '<div class="pane-header"><div><h2>Wake Park · Reservas</h2><p class="wk-adm-msg err" role="alert">Não foi possível carregar as reservas agora. Confira a internet, atualize a página e entre de novo no painel.</p></div></div>';
    }
  }

  async function desenhar(msg, isErr) {
    const pub = await store.publico();
    const cfg = pub.config;
    const termo = pub.termo;
    const reservas = await store.listarReservas(filtro);
    const bloqueios = await store.listarBloqueios();
    const todas = await store.listarReservas({});
    const [pedidos, cupons, acessos, instrutores, pessoas] = store.modo === 'demo' ? [null, null, null, null, null] : await Promise.all([store.listarPedidos(), store.listarCupons(), store.listarAcessos(), store.listarInstrutores(), store.listarPessoas()]);
    cadastros = pessoas || [];
    const pedidoDe = new Map((pedidos || []).map((p) => [p.id, p]));
    // Quem não pagou no prazo já soltou a vaga: mostra isso em vez de "pendente"
    const situacao = (r) => {
      const p = pedidoDe.get(r.pedido_id);
      return r.status === 'pendente' && p && new Date(p.expira_em) <= new Date() ? 'não pagou' : r.status;
    };
    const testes = store.modo === 'demo' ? 0 : todas.filter((r) => r.ambiente === 'homologacao').length;
    const cont = { pendente: 0, confirmada: 0, cancelada: 0 };
    todas.forEach((r) => { const st = situacao(r); if (cont[st] !== undefined) cont[st]++; });
    const deHoje = todas.filter((r) => r.data === hoje && r.status === 'confirmada');

    const horariosOpts = gerarHorarios(cfg);
    if (!selecionada && reservas.length) selecionada = reservas[0];
    if (selecionada) selecionada = todas.find((r) => r.id === selecionada.id) || reservas[0] || null;

    root.innerHTML = `
      <div class="pane-header">
        <div>
          <h2>Wake Park · Reservas</h2>
          <p>Gerencie reservas, situação do termo, bloqueios, horários, tarifário e versões do termo.</p>
        </div>
      </div>

      ${store.modo === 'demo' ? '<div class="wk-adm-banner"><strong>Homologação:</strong> dados fictícios salvos só neste navegador. Nenhuma reserva é real e nada é cobrado.</div>' : ''}
      ${msg ? `<p class="wk-adm-msg${isErr ? ' err' : ''}" role="status">${esc(msg)}</p>` : ''}

      <nav id="wk-nav" aria-label="Ir para" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 14px"></nav>
      <div class="wk-adm-estado ${pub.aberto || cfg.semLink ? 'on' : 'off'}">
        <div>
          <strong>${pub.aberto ? 'Reservas ABERTAS ao público' : cfg.semLink ? 'Reservas ABERTAS, ainda sem cobrança' : 'Reservas FECHADAS ao público'}</strong>
          <span>${pub.aberto ? 'Qualquer pessoa pode reservar pelo site.' : cfg.semLink ? 'Qualquer pessoa reserva pelo site, sem link. O pagamento online ainda não cobra.' : 'O site mostra "Reservas em breve". Só reserva quem abrir um link de teste, criado em Acessos, mais abaixo.'}</span>
        </div>
        <div>
          ${testes ? `<button type="button" class="wk-adm-btn danger" id="wk-limpar">Apagar ${testes} ${cfg.semLink ? 'sem cobrança' : 'de teste'}</button>` : ''}
          ${pub.aberto ? '' : `<button type="button" class="wk-adm-btn ${cfg.semLink ? 'danger' : 'ok'}" id="wk-livre">${cfg.semLink ? 'Fechar reservas' : 'Abrir sem cobrança'}</button>`}
          <button type="button" class="wk-adm-btn ${pub.aberto ? 'danger' : 'ok'}" id="wk-abrir">${pub.aberto ? 'Fechar reservas' : 'Abrir com cobrança'}</button>
        </div>
      </div>

      <div class="wk-adm-stats">
        <div class="wk-adm-stat"><span>Pendentes</span><strong>${cont.pendente}</strong></div>
        <div class="wk-adm-stat"><span>Confirmadas</span><strong>${cont.confirmada}</strong></div>
        <div class="wk-adm-stat"><span>Canceladas</span><strong>${cont.cancelada}</strong></div>
        ${pedidos ? `<div class="wk-adm-stat"><span>Check-in hoje</span><strong>${deHoje.filter((r) => r.checkin_em).length} de ${deHoje.length}</strong></div>` : ''}
        <div class="wk-adm-stat"><span>Bloqueios</span><strong>${bloqueios.length}</strong></div>
      </div>

      <div class="admin-card">
        <div class="card-header"><h3>Reservas</h3></div>
        <div class="card-body">
          <div class="wk-adm-filters">
            <label>De <input type="date" id="wk-f-de" value="${esc(filtro.de)}"></label>
            <label>Até <input type="date" id="wk-f-ate" value="${esc(filtro.ate)}"></label>
            <label>Status
              <select id="wk-f-st">
                <option value="todos"${filtro.status === 'todos' ? ' selected' : ''}>Todos</option>
                <option value="pendente"${filtro.status === 'pendente' ? ' selected' : ''}>Pendente</option>
                <option value="confirmada"${filtro.status === 'confirmada' ? ' selected' : ''}>Confirmada</option>
                <option value="cancelada"${filtro.status === 'cancelada' ? ' selected' : ''}>Cancelada</option>
              </select>
            </label>
            <button type="button" class="wk-adm-btn pri" id="wk-f-go">Filtrar</button>
            ${store.modo !== 'demo' ? '<button type="button" class="wk-adm-btn" id="wk-termos" title="Imprime o termo, já preenchido, de todas as reservas confirmadas da lista abaixo">Imprimir termos da lista</button>' : ''}
          </div>
          <div class="wk-adm-scroll">
            <table class="wk-adm-table">
              <thead>
                <tr>
                  <th>Data / Hora</th>
                  <th>Código</th>
                  <th>Participante</th>
                  <th>Termo</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                ${reservas.length ? reservas.map((r) => `
                  <tr data-sel="${esc(r.id)}">
                    <td><strong>${esc(fmtData(r.data))}</strong><br>${esc(r.hora.slice(0, 5))}${r.tipo === 'solo' ? '<br><small>Hora exclusiva</small>' : ''}</td>
                    <td><strong>${esc(r.codigo)}</strong><br><small>${esc(formatarBRL(r.valor_centavos))}${pedidoDe.get(r.pedido_id)?.cupom ? ` · cupom ${esc(pedidoDe.get(r.pedido_id).cupom)}` : ''}</small>${store.modo !== 'demo' && r.ambiente === 'homologacao' ? `<br><span class="wk-badge teste">${cfg.semLink ? 'sem cobrança' : 'teste'}</span>` : ''}</td>
                    <td>
                      <strong>${esc(r.nome)}</strong><br>
                      <small>CPF: ${revelados.has(r.id) ? esc(r.cpf) : esc(mascararCPF(r.cpf))}
                        <button type="button" class="wk-adm-btn" data-rev="${esc(r.id)}" style="padding:2px 6px;font-size:11px;margin-left:4px">${revelados.has(r.id) ? 'ocultar' : 'mostrar'}</button>
                      </small><br>
                      <small>${esc(r.whatsapp)} · ${esc(r.email)}</small>
                      ${r.menor ? `<br><small><strong>Menor</strong> · Resp.: ${esc(r.resp_nome)} (${esc(r.resp_parentesco)})</small>` : ''}
                    </td>
                    <td>
                      ${r.pedido_id
                        ? (r.checkin_em
                          ? `<strong>Assinado na chegada</strong><br><small>${esc(fmtAceite(r.checkin_em))}, com ${esc(r.checkin_por)}<br>${esc(r.termo_assinante)}</small>`
                          : `<strong>Assina na chegada</strong><br><small>Leu a versão ${esc(r.termo_versao)} em ${esc(fmtAceite(r.termo_aceito_em))}<br>Assina: ${esc(r.termo_assinante)}</small>`)
                        : r.termo_aceito_em
                        ? `<strong>Aceito</strong> · ${esc(r.termo_versao)}<br><small>${esc(fmtAceite(r.termo_aceito_em))}<br>Assinado por ${esc(r.termo_assinante)}</small>`
                        : '<span>Pendente</span>'}
                    </td>
                    <td><span class="wk-badge ${situacao(r) === 'não pagou' ? 'cancelada' : esc(r.status)}">${esc(situacao(r))}</span>${r.checkin_em ? '<br><span class="wk-badge chegou">chegou</span>' : ''}</td>
                    <td>
                      ${r.status !== 'confirmada' ? `<button type="button" class="wk-adm-btn ok" data-st="confirmada" data-id="${esc(r.id)}">Confirmar</button>` : ''}
                      ${r.status !== 'cancelada' && !r.checkin_em ? `<button type="button" class="wk-adm-btn danger" data-st="cancelada" data-id="${esc(r.id)}">Cancelar</button>` : ''}
                      <a class="wk-adm-btn" href="${esc(linkWhats(r))}" target="_blank" rel="noopener">WhatsApp</a>
                      ${store.modo !== 'demo' && r.ambiente === 'homologacao' ? `<button type="button" class="wk-adm-btn danger" data-apaga-res="${esc(r.id)}">Apagar</button>` : ''}
                    </td>
                  </tr>
                `).join('') : '<tr><td colspan="6" style="color:#64748b">Nenhuma reserva neste período.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      ${acessos ? `<div class="wk-adm-grid">
        <div class="admin-card">
          <div class="card-header"><h3>Instrutores</h3></div>
          <div class="card-body">
            <p style="font-size:13.5px;color:#475569">Cada instrutor entra no check-in com o CPF e a senha dele, e o sistema grava quem fez cada check-in. Ele vê nome, horário e check-in. Não vê CPF, telefone, e-mail nem valores.</p>
            ${instrutores === null ? '<p class="wk-adm-msg err">O login do instrutor ainda não foi ligado no banco.</p>' : `
            ${codNovo ? `<div class="wk-adm-banner"><strong>Código de ${esc(codNovo.nome)}: <span style="font-size:20px;letter-spacing:3px">${esc(codNovo.codigo)}</span></strong><br>Anote agora, ele não aparece de novo. Vale 7 dias. Passe para o instrutor: ele abre ${esc(location.origin)}/instrutor, toca em "Primeiro acesso ou esqueci a senha", digita o CPF, este código e cria a senha.</div>` : ''}
            <form id="wk-form-inst">
              <div class="form-group"><label for="wk-i-nome">Nome do instrutor</label><input type="text" id="wk-i-nome" maxlength="60" placeholder="Nome e sobrenome" required></div>
              <div class="form-group"><label for="wk-i-cpf">CPF</label><input type="text" id="wk-i-cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" required></div>
              <button type="submit" class="wk-adm-btn pri">Cadastrar instrutor</button>
            </form>
            <ul class="wk-adm-list">
              ${instrutores.map((a) => `
                <li><span><strong>${esc(a.nome)}</strong> · ${esc(a.cpf)}<br><small>${!a.ativo ? 'Desativado' : a.tem_senha ? (a.ultimo_login_em ? `Último login em ${new Date(a.ultimo_login_em).toLocaleString('pt-BR', { timeZone: 'America/Cuiaba', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : 'Senha criada') : (a.codigo_pendente ? 'Aguardando criar a senha' : 'Código vencido, gere outro')}</small></span>
                <span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${a.ativo ? `<button type="button" class="wk-adm-btn" data-inst-cod="${esc(a.id)}">${a.tem_senha ? 'Trocar senha' : 'Novo código'}</button>` : ''}<button type="button" class="wk-adm-btn ${a.ativo ? 'danger' : 'ok'}" data-inst-ativo="${esc(a.id)}" data-para="${a.ativo ? '0' : '1'}">${a.ativo ? 'Desativar' : 'Reativar'}</button></span></li>`).join('') || '<li style="color:#64748b">Nenhum instrutor cadastrado.</li>'}
            </ul>`}
          </div>
        </div>
        <div class="admin-card">
          <div class="card-header"><h3>Cupons</h3></div>
          <div class="card-body">
            <form id="wk-form-cup">
              <div class="form-group"><label for="wk-k-cod">Código</label><input type="text" id="wk-k-cod" maxlength="20" placeholder="Ex.: ABERTURA10" required></div>
              <div class="form-group"><label for="wk-k-pct">Desconto (%)</label><input type="number" id="wk-k-pct" min="1" max="90" required></div>
              <div class="form-group"><label for="wk-k-val">Vale até (opcional)</label><input type="date" id="wk-k-val"></div>
              <div class="form-group"><label for="wk-k-lim">Limite de usos (opcional)</label><input type="number" id="wk-k-lim" min="1"></div>
              <button type="submit" class="wk-adm-btn pri">Criar cupom</button>
            </form>
            <ul class="wk-adm-list">
              ${cupons.map((c) => `
                <li><span><strong>${esc(c.codigo)}</strong> · ${esc(c.pct)}%${c.so_teste ? ' · só em teste' : ''}${c.validade ? ` · até ${esc(fmtData(c.validade))}` : ''}${c.limite_usos ? ` · ${esc(c.limite_usos)} usos` : ''}</span>
                <button type="button" class="wk-adm-btn${c.ativo ? ' danger' : ''}" data-cup="${esc(c.codigo)}" data-liga="${c.ativo ? '' : '1'}">${c.ativo ? 'Desligar' : 'Ligar'}</button></li>`).join('') || '<li style="color:#64748b">Nenhum cupom.</li>'}
            </ul>
          </div>
        </div>
      </div>` : ''}

      ${pessoas ? `<div class="admin-card" style="margin-bottom:20px">
        <div class="card-header"><h3>Cadastros (${pessoas.length})</h3></div>
        <div class="card-body">
          <p style="font-size:13.5px;color:#475569">Todo mundo que se cadastrou para reservar. Para divulgação e promoções, use só quem marcou que aceita receber: ${pessoas.filter((p) => p.marketing).length} de ${pessoas.length}.</p>
          <p style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0">
            <label style="font-size:13.5px;display:flex;gap:6px;align-items:center"><input type="checkbox" id="wk-p-promo"${soPromo ? ' checked' : ''}> Mostrar só quem aceita promoções</label>
            <button type="button" class="wk-adm-btn" id="wk-p-csv">Baixar planilha</button>
          </p>
          <div style="overflow-x:auto"><table class="wk-adm-table">
            <thead><tr><th>Nome</th><th>WhatsApp</th><th>E-mail</th><th>Cadastro</th><th>Reservas</th><th>Promoções</th><th></th></tr></thead>
            <tbody>${pessoas.filter((p) => !soPromo || p.marketing).map((p) => `<tr><td><strong>${esc(p.nome)}</strong><br><small>CPF ${esc(mascararCPF(p.cpf))}</small></td><td>${esc(formatarWhats(p.whatsapp))}</td><td>${esc(p.email)}</td><td>${esc(new Date(p.criado_em).toLocaleDateString('pt-BR', { timeZone: 'America/Cuiaba' }))}</td><td>${esc(p.reservas)}</td><td>${p.marketing ? '<span class="wk-badge confirmada">aceita</span>' : '<span style="color:#64748b">não</span>'}</td><td><button type="button" class="wk-adm-btn danger" data-apaga-pes="${esc(p.id)}">Apagar</button></td></tr>`).join('') || '<tr><td colspan="7" style="color:#64748b">Nenhum cadastro.</td></tr>'}</tbody>
          </table></div>
        </div>
      </div>` : ''}

      <div class="wk-adm-grid">
        <div class="admin-card">
          <div class="card-header"><h3>Bloqueios de horários</h3></div>
          <div class="card-body">
            <form id="wk-form-bloq">
              <div class="form-group"><label for="wk-b-data">Data</label><input type="date" id="wk-b-data" required value="${esc(hoje)}"></div>
              <div class="form-group"><label for="wk-b-hora">Horário</label>
                <select id="wk-b-hora">
                  <option value="">Dia inteiro</option>
                  ${horariosOpts.map((h) => `<option value="${esc(h)}">${esc(h)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group"><label for="wk-b-motivo">Motivo</label><input type="text" id="wk-b-motivo" placeholder="Ex.: manutenção, chuva"></div>
              <button type="submit" class="wk-adm-btn pri">Bloquear</button>
            </form>
            <ul class="wk-adm-list">
              ${bloqueios.length ? bloqueios.map((b) => `
                <li><span><strong>${esc(fmtData(b.data))}</strong> · ${b.hora ? esc(b.hora.slice(0, 5)) : 'Dia inteiro'}${b.motivo ? ` — ${esc(b.motivo)}` : ''}</span>
                <button type="button" class="wk-adm-btn danger" data-del-bloq="${esc(b.id)}">Remover</button></li>
              `).join('') : '<li style="color:#64748b">Nenhum bloqueio cadastrado.</li>'}
            </ul>
          </div>
        </div>

        <div class="admin-card"${WAKE.agendaGoogle ? '' : ' style="display:none"'}>
          <div class="card-header"><h3>Google Agenda (operação)</h3></div>
          <div class="card-body">
            <p><strong>Status:</strong> ${WAKE.agendaGoogle ? 'Ativa' : 'Desativada'}</p>
            <p style="font-size:13.5px;color:#475569">Sincroniza <strong>somente horário e código da reserva</strong>. CPF, data de nascimento, nome, WhatsApp e e-mail nunca são enviados ao calendário.</p>
            ${selecionada ? `
              <div class="wk-adm-pre"><strong>Prévia do evento (${esc(selecionada.codigo)}):</strong>\nTítulo: Wake 2D · ${esc(selecionada.codigo)}\nDescrição: Reserva ${esc(selecionada.codigo)}\nHorário: ${esc(fmtData(selecionada.data))} às ${esc(selecionada.hora.slice(0, 5))} (${esc(cfg.duracaoMin)} min, Cuiabá)</div>
            ` : '<p style="font-size:13px;color:#64748b">Selecione uma reserva para ver a prévia.</p>'}
          </div>
        </div>
      </div>

      <div class="wk-adm-grid">
        <div class="admin-card">
          <div class="card-header"><h3>Configuração de dias, horários e tarifário</h3></div>
          <div class="card-body">
            <form id="wk-form-cfg">
              <div class="form-group">
                <label>Dias de operação</label>
                <div class="wk-adm-days">
                  ${DIAS_SEMANA.map(([n, label]) => `<label><input type="checkbox" name="dia" value="${n}"${(cfg.dias || []).includes(n) ? ' checked' : ''}> ${label}</label>`).join('')}
                </div>
              </div>
              <div class="form-group"><label for="wk-c-ini">Início</label><input type="time" id="wk-c-ini" value="${esc(cfg.inicio)}" required></div>
              <div class="form-group"><label for="wk-c-fim">Fim</label><input type="time" id="wk-c-fim" value="${esc(cfg.fim)}" required></div>
              <div class="form-group"><label for="wk-c-dur">Duração do horário (min)</label><input type="number" id="wk-c-dur" min="5" max="120" value="${esc(cfg.duracaoMin)}" required></div>
              <div class="form-group"><label for="wk-c-vagas">Vagas por horário</label><input type="number" id="wk-c-vagas" min="1" max="10" value="${esc(cfg.vagasPorHorario)}" required></div>
              <div class="form-group"><label for="wk-c-lim">Limite por hora cheia</label><input type="number" id="wk-c-lim" min="1" max="20" value="${esc(cfg.limitePorHora)}" required></div>
              <div class="form-group"><label for="wk-c-preco">Preço por pessoa (R$)</label><input type="number" id="wk-c-preco" min="0" step="0.01" value="${esc((Number(cfg.precoCentavos) / 100).toFixed(2))}" required></div>
              <div class="form-group"><label for="wk-c-solo">Preço da hora exclusiva (R$)</label><input type="number" id="wk-c-solo" min="0" step="0.01" value="${esc((Number(cfg.precoSoloCentavos ?? 18000) / 100).toFixed(2))}" required>
                <label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" id="wk-c-solo-ok" style="width:auto"${cfg.precoSoloConfirmado ? ' checked' : ''}> Valor confirmado (tira o "a confirmar" da página)</label></div>
              <div class="form-group"><label for="wk-c-ant">Antecedência mínima (h)</label><input type="number" id="wk-c-ant" min="0" max="72" value="${esc(cfg.antecedenciaMinHoras)}" required></div>
              <div class="form-group"><label for="wk-c-jan">Janela à frente (dias)</label><input type="number" id="wk-c-jan" min="1" max="90" value="${esc(cfg.diasAFrente)}" required></div>
              <div class="form-group"><label for="wk-c-fc">Texto da pista circular</label><textarea id="wk-c-fc" rows="2">${esc(cfg.fullCable?.texto || '')}</textarea></div>
              <div class="form-group"><label for="wk-c-inst">Instruções de chegada</label><textarea id="wk-c-inst" rows="3">${esc(cfg.instrucoes || '')}</textarea></div>
              <div class="form-group"><label for="wk-c-priv">Aviso de privacidade (LGPD)</label><textarea id="wk-c-priv" rows="6">${esc(cfg.privacidade || '')}</textarea></div>
              <button type="submit" class="wk-adm-btn pri" id="wk-save-cfg">Salvar configuração</button>
            </form>
          </div>
        </div>

        <div class="admin-card">
          <div class="card-header"><h3>Termo de Ciência de Risco</h3></div>
          <div class="card-body">
            <p><strong>Versão vigente:</strong> ${esc(termo.versao)}</p>
            <div class="wk-adm-pre">${esc(termo.texto)}</div>
            <form id="wk-form-termo" style="margin-top:14px">
              <div class="form-group"><label for="wk-t-ver">Nova versão</label><input type="text" id="wk-t-ver" placeholder="Ex.: TERMO-V2-2027" required></div>
              <div class="form-group"><label for="wk-t-txt">Texto completo da nova versão</label><textarea id="wk-t-txt" rows="5" required placeholder="Cole aqui o texto validado pelo jurídico..."></textarea></div>
              <button type="submit" class="wk-adm-btn pri">Publicar nova versão</button>
            </form>
          </div>
        </div>
      </div>
    `;

    // Termos para assinar na chegada: um por pessoa, das reservas confirmadas que estão na lista
    root.querySelector('#wk-termos')?.addEventListener('click', async (e) => {
      const fichas = reservas.filter((r) => r.status === 'confirmada').map((r) => ({
        codigo: pedidoDe.get(r.pedido_id)?.codigo || r.codigo, nome: r.nome, data: r.data, hora: parseInt(String(r.hora).slice(0, 2), 10), tipo: r.tipo,
        nascimento: r.nascimento, cpf: r.cpf, tel: r.whatsapp, email: r.email,
        resp_nome: r.menor ? r.resp_nome : null, resp_cpf: r.menor ? r.resp_cpf : null, resp_par: r.menor ? r.resp_parentesco : null, resp_tel: r.menor ? r.whatsapp : null,
        imagem: pedidoDe.get(r.pedido_id)?.imagem_autorizada,
      }));
      if (!fichas.length) return render('Não há reserva confirmada na lista. Ajuste as datas e clique em Filtrar.', true);
      e.target.disabled = true;
      try {
        const { termosHTML } = await import('./teste-sessao.js?v=20261230-18');
        let el = document.getElementById('ws-print');
        if (!el) { el = document.createElement('div'); el.id = 'ws-print'; document.body.append(el); }
        el.innerHTML = termosHTML(fichas, '');
        await Promise.all([...el.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : null)));
        window.print();
      } finally { e.target.disabled = false; }
    });
    // Atalhos no topo: um botão para cada quadro da página (Reservas, Instrutores, Cupons, Cadastros...)
    const nav = root.querySelector('#wk-nav'), quadros = [...root.querySelectorAll('.card-header h3')].filter((h) => h.closest('.admin-card')?.style.display !== 'none');
    if (nav) {
      nav.innerHTML = '<span style="font-size:12.5px;color:#64748b;margin-right:4px">Ir para:</span>' + quadros.map((h, i) => `<button type="button" class="wk-adm-btn" data-vai="${i}">${esc(h.textContent.replace(/\s*\(\d+\)$/, ''))}</button>`).join('');
      nav.querySelectorAll('[data-vai]').forEach((bt) => bt.addEventListener('click', () => {
        const alvo = quadros[Number(bt.dataset.vai)].closest('.admin-card') || quadros[Number(bt.dataset.vai)];
        alvo.style.scrollMarginTop = '130px'; alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
    }
    bind(cfg, pub.aberto);
  }

  function bind(cfg, aberto) {
    root.querySelector('#wk-abrir')?.addEventListener('click', async () => {
      if (!confirm(aberto ? 'Fechar as reservas? O site volta a mostrar "Reservas em breve". As reservas já feitas continuam valendo.' : 'Abrir as reservas para o público agora?')) return;
      const res = await store.abrir(!aberto);
      render(res.ok ? (aberto ? 'Reservas fechadas.' : 'Reservas abertas ao público.') : res.mensagem, !res.ok);
    });
    root.querySelector('#wk-livre')?.addEventListener('click', async () => {
      const liga = !cfg.semLink;
      if (!confirm(liga ? 'Abrir as reservas para qualquer pessoa, sem link e sem cobrança?' : 'Fechar as reservas? Só quem tiver um link de acesso consegue reservar. As reservas já feitas continuam valendo.')) return;
      const res = await store.salvarConfig({ ...cfg, semLink: liga });
      render(res.ok ? (liga ? 'Reservas abertas, sem cobrança.' : 'Reservas fechadas.') : res.mensagem, !res.ok);
    });
    root.querySelector('#wk-limpar')?.addEventListener('click', async () => {
      if (!confirm('Apagar as reservas de teste? As reservas do público não são afetadas.')) return;
      const res = await store.apagarTestes();
      render(res.ok ? 'Reservas de teste apagadas.' : res.mensagem, !res.ok);
    });

    root.querySelector('#wk-f-go')?.addEventListener('click', () => {
      filtro = {
        de: root.querySelector('#wk-f-de').value,
        ate: root.querySelector('#wk-f-ate').value,
        status: root.querySelector('#wk-f-st').value,
      };
      render();
    });

    root.querySelectorAll('[data-rev]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = b.dataset.rev;
        if (revelados.has(id)) revelados.delete(id); else revelados.add(id);
        render();
      });
    });

    root.querySelectorAll('[data-sel]').forEach((tr) => {
      tr.addEventListener('click', async () => {
        const list = await store.listarReservas({});
        selecionada = list.find((r) => r.id === tr.dataset.sel) || null;
        render();
      });
    });

    root.querySelectorAll('[data-st]').forEach((b) => {
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        const st = b.dataset.st;
        if (st === 'cancelada' && !confirm('Confirmar o cancelamento desta reserva?')) return;
        const res = await store.alterarStatus(b.dataset.id, st);
        render(res.ok ? `Reserva atualizada para ${st}.` : res.mensagem, !res.ok);
      });
    });

    root.querySelector('#wk-form-bloq')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = root.querySelector('#wk-b-data').value;
      const hora = root.querySelector('#wk-b-hora').value || null;
      const motivo = root.querySelector('#wk-b-motivo').value;
      const res = await store.criarBloqueio({ data, hora, motivo });
      render(res.ok ? 'Bloqueio adicionado.' : res.mensagem, !res.ok);
    });

    root.querySelectorAll('[data-del-bloq]').forEach((b) => {
      b.addEventListener('click', async () => {
        const res = await store.removerBloqueio(b.dataset.delBloq);
        render(res.ok ? 'Bloqueio removido.' : res.mensagem, !res.ok);
      });
    });

    root.querySelector('#wk-copia')?.addEventListener('click', async (e) => {
      const i = root.querySelector('#wk-link'); i.select();
      try { await navigator.clipboard.writeText(i.value); } catch { document.execCommand('copy'); }
      e.target.textContent = 'Copiado';
    });
    const iCpf = root.querySelector('#wk-i-cpf');
    iCpf?.addEventListener('input', () => { iCpf.value = formatarCPF(iCpf.value.replace(/\D/g, '').slice(0, 11)); });
    root.querySelector('#wk-form-inst')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await store.criarInstrutor(root.querySelector('#wk-i-nome').value.trim(), iCpf.value);
      codNovo = res.ok ? { nome: res.nome, codigo: res.codigo } : null;
      await render(res.ok ? 'Instrutor cadastrado. O código de primeiro acesso está em Instrutores.' : res.mensagem, !res.ok);
      root.querySelector('#wk-form-inst')?.scrollIntoView({ block: 'center' });
    });
    root.querySelectorAll('[data-inst-cod]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Gerar um código novo? A senha atual deste instrutor deixa de valer e ele cria outra com o código.')) return;
        const res = await store.codigoInstrutor(b.dataset.instCod);
        codNovo = res.ok ? { nome: res.nome, codigo: res.codigo } : null;
        await render(res.ok ? 'Código novo gerado. Está em Instrutores.' : res.mensagem, !res.ok);
        root.querySelector('#wk-form-inst')?.scrollIntoView({ block: 'center' });
      });
    });
    root.querySelectorAll('[data-inst-ativo]').forEach((b) => {
      b.addEventListener('click', async () => {
        const liga = b.dataset.para === '1';
        if (!liga && !confirm('Desativar este instrutor? Ele sai do check-in na hora e não entra mais.')) return;
        const res = await store.ativarInstrutor(b.dataset.instAtivo, liga);
        codNovo = null;
        render(res.ok ? (liga ? 'Instrutor reativado.' : 'Instrutor desativado.') : res.mensagem, !res.ok);
      });
    });
    root.querySelectorAll('[data-apaga-res]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Apagar esta reserva de vez? Apaga o pedido inteiro (todas as pessoas dele) e o horário volta para a agenda. Não dá para desfazer.')) return;
        const res = await store.apagarReserva(b.dataset.apagaRes);
        render(res.ok ? 'Reserva apagada.' : res.mensagem, !res.ok);
      });
    });
    root.querySelectorAll('[data-apaga-pes]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Apagar este cadastro de vez? As reservas sem cobrança desta pessoa também são apagadas. Não dá para desfazer.')) return;
        const res = await store.apagarPessoa(b.dataset.apagaPes);
        render(res.ok ? 'Cadastro apagado.' : res.mensagem, !res.ok);
      });
    });
    root.querySelector('#wk-p-promo')?.addEventListener('change', (e) => { soPromo = e.target.checked; render(); });
    root.querySelector('#wk-p-csv')?.addEventListener('click', () => {
      const cel = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const linhas = [['Nome', 'CPF', 'Nascimento', 'WhatsApp', 'E-mail', 'Cadastro', 'Reservas', 'Aceita promoções', 'Aceitou em']]
        .concat(cadastros.filter((p) => !soPromo || p.marketing).map((p) => [p.nome, formatarCPF(p.cpf), p.nascimento, p.whatsapp, p.email, String(p.criado_em).slice(0, 10), p.reservas, p.marketing ? 'sim' : 'não', p.marketing_em ? String(p.marketing_em).slice(0, 10) : '']));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + linhas.map((l) => l.map(cel).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      a.download = `wake-park-cadastros${soPromo ? '-aceitam-promocoes' : ''}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
    root.querySelector('#wk-form-cup')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = (id) => root.querySelector(id).value;
      const res = await store.criarCupom({ codigo: v('#wk-k-cod').trim().toUpperCase(), pct: Number(v('#wk-k-pct')), validade: v('#wk-k-val') || null, limite_usos: Number(v('#wk-k-lim')) || null });
      render(res.ok ? 'Cupom criado.' : res.mensagem, !res.ok);
    });
    root.querySelectorAll('[data-cup]').forEach((b) => {
      b.addEventListener('click', async () => {
        const res = await store.mudarCupom(b.dataset.cup, { ativo: b.dataset.liga === '1' });
        render(res.ok ? 'Cupom atualizado.' : res.mensagem, !res.ok);
      });
    });

    root.querySelector('#wk-form-cfg')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const dias = [...root.querySelectorAll('input[name="dia"]:checked')].map((c) => Number(c.value));
      const ini = root.querySelector('#wk-c-ini').value;
      const fim = root.querySelector('#wk-c-fim').value;
      const dur = Number(root.querySelector('#wk-c-dur').value);
      const precoReais = Number(root.querySelector('#wk-c-preco').value);
      const [hi, mi] = ini.split(':').map(Number);
      const [hf, mf] = fim.split(':').map(Number);
      const span = (hf * 60 + mf) - (hi * 60 + mi);
      if (!dias.length) return render('Selecione ao menos um dia de operação.', true);
      if (span <= 0) return render('O horário final deve ser maior que o inicial.', true);
      if (dur <= 0 || span % dur !== 0) return render('A duração deve dividir exatamente a janela de horários.', true);
      const soloReais = Number(root.querySelector('#wk-c-solo').value);
      if (!(precoReais > 0) || !(soloReais > 0)) return render('Confira os preços. Use um valor maior que zero.', true);

      const novo = {
        ...cfg,
        dias,
        inicio: ini,
        fim,
        duracaoMin: dur,
        vagasPorHorario: Math.max(1, Number(root.querySelector('#wk-c-vagas').value)),
        limitePorHora: Math.max(1, Number(root.querySelector('#wk-c-lim').value)),
        precoCentavos: Math.round(precoReais * 100),
        precoSoloCentavos: Math.round(soloReais * 100),
        precoSoloConfirmado: root.querySelector('#wk-c-solo-ok').checked,
        antecedenciaMinHoras: Math.max(0, Number(root.querySelector('#wk-c-ant').value)),
        diasAFrente: Math.max(1, Number(root.querySelector('#wk-c-jan').value)),
        fullCable: { status: 'proxima-fase', texto: root.querySelector('#wk-c-fc').value.trim() },
        instrucoes: root.querySelector('#wk-c-inst').value.trim(),
        privacidade: root.querySelector('#wk-c-priv').value.trim(),
      };
      const res = await store.salvarConfig(novo);
      render(res.ok ? 'Configuração salva.' : res.mensagem, !res.ok);
    });

    root.querySelector('#wk-form-termo')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = root.querySelector('#wk-t-ver').value.trim();
      const tx = root.querySelector('#wk-t-txt').value.trim();
      const res = await store.publicarTermo(v, tx);
      render(res.ok ? `Nova versão ${v} publicada.` : res.mensagem, !res.ok);
    });
  }

  document.addEventListener('click', (e) => {
    const tab = e.target.closest && e.target.closest('[data-tab="tab-wake"]');
    if (tab && !loaded) {
      loaded = true;
      render();
    } else if (tab) {
      render();
    }
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPainel);
else initPainel();
