import { WAKE } from './config.js';
import { agoraCuiaba, criarStore, formatarBRL, gerarHorarios, mascararCPF } from './store.js';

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

  async function render(msg = '', isErr = false) {
    const pub = await store.publico();
    const cfg = pub.config;
    const termo = pub.termo;
    const reservas = await store.listarReservas(filtro);
    const bloqueios = await store.listarBloqueios();
    const todas = await store.listarReservas({});
    const cont = { pendente: 0, confirmada: 0, cancelada: 0 };
    todas.forEach((r) => { if (cont[r.status] !== undefined) cont[r.status]++; });

    const horariosOpts = gerarHorarios(cfg);
    if (!selecionada && reservas.length) selecionada = reservas[0];
    if (selecionada) selecionada = todas.find((r) => r.id === selecionada.id) || reservas[0] || null;

    root.innerHTML = `
      <div class="pane-header">
        <div>
          <h2>Wake Park 2D · Reservas</h2>
          <p>Gerencie reservas, situação do termo, bloqueios, horários, tarifário e versões do termo.</p>
        </div>
      </div>

      ${store.modo === 'demo' ? '<div class="wk-adm-banner"><strong>Homologação:</strong> dados fictícios salvos só neste navegador. Nenhuma reserva é real e nada é cobrado.</div>' : ''}
      ${msg ? `<p class="wk-adm-msg${isErr ? ' err' : ''}" role="status">${esc(msg)}</p>` : ''}

      <div class="wk-adm-stats">
        <div class="wk-adm-stat"><span>Pendentes</span><strong>${cont.pendente}</strong></div>
        <div class="wk-adm-stat"><span>Confirmadas</span><strong>${cont.confirmada}</strong></div>
        <div class="wk-adm-stat"><span>Canceladas</span><strong>${cont.cancelada}</strong></div>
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
                    <td><strong>${esc(fmtData(r.data))}</strong><br>${esc(r.hora.slice(0, 5))}</td>
                    <td><strong>${esc(r.codigo)}</strong><br><small>${esc(formatarBRL(r.valor_centavos))}</small></td>
                    <td>
                      <strong>${esc(r.nome)}</strong><br>
                      <small>CPF: ${revelados.has(r.id) ? esc(r.cpf) : esc(mascararCPF(r.cpf))}
                        <button type="button" class="wk-adm-btn" data-rev="${esc(r.id)}" style="padding:2px 6px;font-size:11px;margin-left:4px">${revelados.has(r.id) ? 'ocultar' : 'mostrar'}</button>
                      </small><br>
                      <small>${esc(r.whatsapp)} · ${esc(r.email)}</small>
                      ${r.menor ? `<br><small><strong>Menor</strong> · Resp.: ${esc(r.resp_nome)} (${esc(r.resp_parentesco)})</small>` : ''}
                    </td>
                    <td>
                      ${r.termo_aceito_em
                        ? `<strong>Aceito</strong> · ${esc(r.termo_versao)}<br><small>${esc(fmtAceite(r.termo_aceito_em))}<br>Assinado por ${esc(r.termo_assinante)}</small>`
                        : '<span>Pendente</span>'}
                    </td>
                    <td><span class="wk-badge ${esc(r.status)}">${esc(r.status)}</span></td>
                    <td>
                      ${r.status !== 'confirmada' ? `<button type="button" class="wk-adm-btn ok" data-st="confirmada" data-id="${esc(r.id)}">Confirmar</button>` : ''}
                      ${r.status !== 'cancelada' ? `<button type="button" class="wk-adm-btn danger" data-st="cancelada" data-id="${esc(r.id)}">Cancelar</button>` : ''}
                    </td>
                  </tr>
                `).join('') : '<tr><td colspan="6" style="color:#64748b">Nenhuma reserva neste período.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>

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

        <div class="admin-card">
          <div class="card-header"><h3>Google Agenda (operação)</h3></div>
          <div class="card-body">
            <p><strong>Status:</strong> ${WAKE.agendaGoogle ? 'Ativa' : 'Desativada em homologação'}</p>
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
              <div class="form-group"><label for="wk-c-ant">Antecedência mínima (h)</label><input type="number" id="wk-c-ant" min="0" max="72" value="${esc(cfg.antecedenciaMinHoras)}" required></div>
              <div class="form-group"><label for="wk-c-jan">Janela à frente (dias)</label><input type="number" id="wk-c-jan" min="1" max="90" value="${esc(cfg.diasAFrente)}" required></div>
              <div class="form-group"><label for="wk-c-fc">Texto da pista Full Cable</label><textarea id="wk-c-fc" rows="2">${esc(cfg.fullCable?.texto || '')}</textarea></div>
              <div class="form-group"><label for="wk-c-inst">Instruções de chegada</label><textarea id="wk-c-inst" rows="3">${esc(cfg.instrucoes || '')}</textarea></div>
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

    bind(cfg);
  }

  function bind(cfg) {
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
      if (Number.isNaN(precoReais) || precoReais < 0) return render('Preço inválido.', true);

      const novo = {
        ...cfg,
        dias,
        inicio: ini,
        fim,
        duracaoMin: dur,
        vagasPorHorario: Math.max(1, Number(root.querySelector('#wk-c-vagas').value)),
        limitePorHora: Math.max(1, Number(root.querySelector('#wk-c-lim').value)),
        precoCentavos: Math.round(precoReais * 100),
        antecedenciaMinHoras: Math.max(0, Number(root.querySelector('#wk-c-ant').value)),
        diasAFrente: Math.max(1, Number(root.querySelector('#wk-c-jan').value)),
        fullCable: { status: 'proxima-fase', texto: root.querySelector('#wk-c-fc').value.trim() },
        instrucoes: root.querySelector('#wk-c-inst').value.trim(),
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
