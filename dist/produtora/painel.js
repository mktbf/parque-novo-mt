/* Aba Produtora do painel: cria os logins do banco de imagens e guarda a chave que lê o Google Drive. */
(function () {
  'use strict';
  const raiz = document.getElementById('produtora-painel');
  const aba = document.querySelector('[data-tab="tab-produtora"]');
  if (!raiz || !aba) return;
  let pasta = '';
  const FIM = '@produtora.parquenovomt.com';
  const db = () => window.PNMT_SUPABASE_CLIENT;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const $ = (s) => raiz.querySelector(s);

  raiz.innerHTML = `
    <div class="pane-header"><div>
      <h2>Produtora</h2>
      <p>Banco de fotos e vídeos do parque. Aqui você cria os logins da equipe e liga a leitura do Google Drive.</p>
    </div><a class="btn btn-primary" href="/produtora" target="_blank" rel="noopener">Abrir a Produtora</a></div>
    <div class="form-cards-grid">
      <div class="admin-card"><div class="card-header"><h3>Criar login ou trocar a senha</h3></div><div class="card-body">
        <form id="pr-form" autocomplete="off">
          <div class="form-group"><label for="pr-login">Login</label><input type="text" id="pr-login" required minlength="3" maxlength="30" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Ex.: produtora" autocomplete="off"></div>
          <div class="form-group"><label for="pr-senha">Senha (mínimo 8 caracteres)</label><input type="text" id="pr-senha" required minlength="8" maxlength="72" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"></div>
          <div class="form-group"><label for="pr-perfil">O que pode fazer</label><select id="pr-perfil"><option value="baixa">Ver, baixar e atualizar</option><option value="organiza">Tudo isso, e também corrigir e esconder</option></select></div>
          <button type="submit" class="btn btn-secondary">Salvar login</button>
          <p id="pr-msg" role="status" style="margin-top:12px"></p>
        </form>
        <p style="margin-top:12px">Anote a senha antes de salvar: depois ela não aparece mais. Para trocar, salve o mesmo login com outra senha, e quem estava dentro precisa entrar de novo.</p>
      </div></div>
      <div class="admin-card"><div class="card-header"><h3>Leitura do Google Drive</h3></div><div class="card-body">
        <p id="pr-drive"></p>
        <form id="pr-chave-form" autocomplete="off" style="margin-top:14px">
          <div class="form-group"><label for="pr-chave">Chave do Google</label><input type="password" id="pr-chave" required maxlength="200" autocomplete="new-password" placeholder="Cole a chave aqui"></div>
          <button type="submit" class="btn btn-secondary">Testar e salvar</button>
          <p id="pr-chave-msg" role="status" style="margin-top:12px"></p>
        </form>
      </div></div>
    </div>
    <div class="table-card" style="margin-top:20px;overflow-x:auto"><table class="admin-table"><thead><tr><th>Login</th><th>O que pode fazer</th><th>Situação</th><th></th></tr></thead><tbody id="pr-lista"></tbody></table></div>`;

  const aviso = (s, t) => { $(s).textContent = t || ''; };
  const chamar = async (f, p) => {
    const { data, error } = await db().rpc(f, p);
    if (error) return 'Não salvou. Recarregue a página e tente de novo.';
    return data && data.ok ? '' : (data && data.erro) || 'Não salvou.';
  };

  async function carregar() {
    const [u, d] = await Promise.all([
      db().from('produtora_usuarios').select('email,perfil,ativo').order('email'),
      db().from('produtora_drive').select('chave,pasta,lido_em,lido_por').maybeSingle(),
    ]);
    const corpo = $('#pr-lista');
    corpo.replaceChildren();
    if (u.error || d.error) { aviso('#pr-msg', 'Não consegui carregar os logins. Recarregue a página.'); return; }
    if (!u.data.length) { const tr = el('tr'), td = el('td', '', 'Nenhum login criado ainda.'); td.colSpan = 4; tr.append(td); corpo.append(tr); }
    u.data.forEach((x) => {
      const login = x.email.replace(FIM, ''), tr = el('tr'), ac = el('td');
      const bt = (t, f) => { const b = el('button', 'btn btn-ghost btn-sm', t); b.type = 'button'; b.onclick = async () => { b.disabled = true; await f(); b.disabled = false; }; b.style.marginRight = '8px'; ac.append(b); };
      const mudar = (p) => async () => { const e = await chamar('produtora_login_mudar', { p_login: login, p_perfil: null, p_ativo: null, ...p }); aviso('#pr-msg', e); await carregar(); };
      bt('Trocar senha', async () => { $('#pr-login').value = login; $('#pr-perfil').value = x.perfil; $('#pr-senha').value = ''; $('#pr-senha').focus(); });
      bt(x.perfil === 'organiza' ? 'Tirar correção' : 'Deixar corrigir', mudar({ p_perfil: x.perfil === 'organiza' ? 'baixa' : 'organiza' }));
      bt(x.ativo ? 'Bloquear' : 'Liberar', mudar({ p_ativo: !x.ativo }));
      tr.append(el('td', '', login), el('td', '', x.perfil === 'organiza' ? 'Vê, baixa, atualiza e corrige' : 'Vê, baixa e atualiza'), el('td', '', x.ativo ? 'Liberado' : 'Bloqueado'), ac);
      corpo.append(tr);
    });
    const c = d.data || {};
    pasta = c.pasta || '';
    aviso('#pr-drive', c.chave
      ? 'Ligada. ' + (c.lido_em ? 'Última leitura em ' + new Date(c.lido_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + (c.lido_por ? ', por ' + c.lido_por : '') + '.' : 'Ainda não leu. Abra a Produtora e clique em Atualizar do Drive.')
      : 'Desligada. Com a chave, o botão Atualizar do Drive aparece na Produtora e o material novo entra sozinho.');
  }

  $('#pr-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = e.submitter; if (b) b.disabled = true;
    const login = $('#pr-login').value.trim().toLowerCase();
    const erro = await chamar('produtora_login_salvar', { p_login: login, p_senha: $('#pr-senha').value, p_perfil: $('#pr-perfil').value });
    aviso('#pr-msg', erro || 'Login "' + login + '" salvo. Já pode entrar em parquenovomt.com/produtora.');
    if (!erro) { e.target.reset(); await carregar(); }
    if (b) b.disabled = false;
  });

  $('#pr-chave-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = e.submitter; if (b) b.disabled = true;
    const chave = $('#pr-chave').value.trim();
    aviso('#pr-chave-msg', 'Testando…');
    let n = -1;
    try {
      const r = await fetch('https://www.googleapis.com/drive/v3/files?' + new URLSearchParams({ q: `'${pasta}' in parents and trashed=false`, key: chave, fields: 'files(id)' }));
      if (r.ok) n = (await r.json()).files.length;
    } catch { n = -1; }
    if (n < 1) aviso('#pr-chave-msg', n ? 'O Google não aceitou essa chave. Confira se a Google Drive API está ativada e se você copiou a chave inteira.' : 'A chave funciona, mas a pasta Produtora não está aberta por link.');
    else {
      const { error } = await db().from('produtora_drive').update({ chave }).eq('id', 1);
      aviso('#pr-chave-msg', error ? 'A chave funciona, mas não salvou. Tente de novo.' : 'Chave testada e salva. A leitura do Drive está ligada.');
      if (!error) { $('#pr-chave').value = ''; await carregar(); }
    }
    if (b) b.disabled = false;
  });

  aba.addEventListener('click', () => { if (db()) carregar(); });
})();
