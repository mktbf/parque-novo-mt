// Central de Mensagens do painel.
// Cada formulário enviado pelo site, além de ir por e-mail, fica guardado no banco (tabela site_mensagens)
// para aparecer organizado no painel. A gravação passa pela função registrar_mensagem do banco.
// Se a gravação falhar, o e-mail não é afetado: esta função nunca lança erro.
const SUPA = () => (process.env.SUPABASE_URL || 'https://ogsgkwskdrunpnjzcsqz.supabase.co').replace(/\/+$/, '');
// A chave pública é a mesma que o site já usa no navegador (dist/supabase.js). Com a chave de serviço
// configurada no servidor, ela passa a ser usada no lugar.
const CHAVE = () => process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_pmpX2WdRzAVOIgVUnSZ7gA_dT1R1NRP';

const ORIGENS = { contato: 'contato', evento: 'evento', imprensa: 'imprensa', visita: 'visita', newsletter: 'novidades', 'trabalhe-conosco': 'trabalhe-conosco' };

// Domínios de e-mail digitados errado com mais frequência, e o que a pessoa provavelmente quis escrever.
const TROCAS = {
  'vmail.com': 'gmail.com', 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmil.com': 'gmail.com',
  'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmaill.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com', 'gmail.com.br': 'gmail.com', 'gemail.com': 'gmail.com', 'g-mail.com': 'gmail.com',
  'hotmal.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'hormail.com': 'hotmail.com',
  'hotmail.co': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmil.com': 'hotmail.com', 'hotnail.com': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outloo.com': 'outlook.com', 'outlook.co': 'outlook.com', 'outlook.con': 'outlook.com', 'outllok.com': 'outlook.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.co': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'yhoo.com': 'yahoo.com',
  'yahoo.com.b': 'yahoo.com.br', 'iclod.com': 'icloud.com', 'icloud.co': 'icloud.com', 'icoud.com': 'icloud.com',
  'uol.com': 'uol.com.br', 'bol.com': 'bol.com.br', 'terra.com': 'terra.com.br',
};

export function sugestaoDeEmail(email) {
  const m = /^[^@\s]+@([^@\s]+)$/.exec(String(email || '').trim().toLowerCase());
  return (m && TROCAS[m[1]]) || '';
}

const txt = (v, n) => String(v ?? '').trim().slice(0, n);

export function montarRegistro(kind, fields, emailEnviado) {
  const origem = ORIGENS[kind];
  if (!origem) return null;
  const f = fields && typeof fields === 'object' ? fields : {};
  const dados = {};
  Object.entries(f).slice(0, 40).forEach(([k, v]) => {
    if (k === '_gotcha_honey' || k === 'consentimento' || k === 'privacy' || (v !== null && typeof v === 'object')) return;
    const valor = txt(v, 2000);
    if (valor) dados[String(k).slice(0, 40)] = valor;
  });
  const nome = txt(f.nome || f.name, 160);
  const email = txt(f.email, 200).toLowerCase();
  return {
    origem,
    nome,
    email,
    telefone: txt(f.telefone, 40),
    empresa: txt(f.empresa || f.veiculo || f.instituicao, 200),
    assunto: txt(f.assunto || f.tipo || f.vaga_interesse || f.interesse, 200),
    mensagem: txt(f.mensagem || f.observacoes, 4000),
    pagina: origem === 'novidades' ? txt(f.origem, 80) : '',
    dados,
    consentimento: !!(f.consentimento || f.privacy),
    email_sugestao: sugestaoDeEmail(email),
    email_enviado: !!emailEnviado,
    teste: /\bteste\b/i.test(nome),
  };
}

// Devolve true quando gravou. Nunca lança erro.
export async function registrarMensagem(kind, fields, emailEnviado) {
  try {
    const registro = montarRegistro(kind, fields, emailEnviado);
    if (!registro) return false;
    const chave = CHAVE();
    const ctrl = new AbortController();
    const fim = setTimeout(() => ctrl.abort(), 6000);
    const r = await fetch(`${SUPA()}/rest/v1/rpc/registrar_mensagem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: chave, Authorization: `Bearer ${chave}` },
      body: JSON.stringify({ p: registro }),
      signal: ctrl.signal,
    });
    clearTimeout(fim);
    if (!r.ok) { console.error('[mensagens] banco respondeu', r.status); return false; }
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) { console.error('[mensagens] nao gravou', j && j.erro); return false; }
    return true;
  } catch (err) {
    console.error('[mensagens]', err && err.message);
    return false;
  }
}
