// Conversa com o banco do parque. Só chama as funções wake_*; as tabelas são fechadas.
// A chave abaixo é a pública do projeto (a mesma de /supabase.js). Quem protege os dados é o banco.
const URL_BANCO = 'https://ogsgkwskdrunpnjzcsqz.supabase.co';
const CHAVE_PUBLICA = 'sb_publishable_pmpX2WdRzAVOIgVUnSZ7gA_dT1R1NRP';

export class ErroWake extends Error {
  constructor(codigo) { super(codigo); this.codigo = codigo; }
}

// Quem está logado no /admin neste navegador também abre o painel do instrutor
function loginDaEquipe() {
  try {
    const s = JSON.parse(localStorage.getItem('sb-ogsgkwskdrunpnjzcsqz-auth-token') || 'null');
    return s && s.access_token && s.expires_at * 1000 > Date.now() + 30000 ? s.access_token : '';
  } catch { return ''; }
}

export async function rpc(nome, args = {}, { equipe = false } = {}) {
  const tk = equipe ? loginDaEquipe() : '';
  const corta = new AbortController();
  const relogio = setTimeout(() => corta.abort(), 15000);
  let r, corpo;
  try {
    r = await fetch(`${window.PNMT_WAKE_URL || URL_BANCO}/rest/v1/rpc/${nome}`, {
      method: 'POST',
      headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json', ...(tk ? { Authorization: `Bearer ${tk}` } : {}) },
      body: JSON.stringify(args),
      signal: corta.signal,
    });
    corpo = await r.json().catch(() => null);
  } catch { throw new ErroWake('REDE'); } finally { clearTimeout(relogio); }
  if (r.ok) return corpo;
  if (corpo && corpo.code === 'PGRST202') throw new ErroWake('SEM_BANCO'); // função ainda não existe no banco
  const m = /WAKE_[A-Z_]+(?:: \w+)?/.exec((corpo && corpo.message) || '');
  throw new ErroWake(m ? m[0] : 'FALHA');
}

const FRASES = {
  REDE: 'Sem conexão com o sistema. Confira a internet e tente de novo.',
  WAKE_ESPERE: 'Muitas tentativas seguidas. Espere 15 minutos e tente de novo.',
  WAKE_CUPOM: 'Cupom não encontrado ou vencido. Confira o código.',
  WAKE_IDADE: 'O Wake Park recebe a partir de 8 anos.',
  WAKE_NAO_CONFERE: 'Os dados não conferem com o cadastro. Confira a data de nascimento e o celular.',
  WAKE_ESGOTADO: 'Alguém reservou esse horário antes. Escolha outro.',
  WAKE_DADOS: 'Algum dado não foi aceito. Confira o que você preencheu.',
  WAKE_PEDIDO: 'Não achamos esse pedido. Comece a reserva de novo.',
  WAKE_SO_TESTE: 'O pagamento de teste só vale em reserva de teste.',
  WAKE_PAGAMENTO_SIMULADO: 'O pagamento de verdade ainda não está ligado.',
  SEM_BANCO: 'O sistema do parque ainda não está pronto para reservas.',
  WAKE_FECHADO: 'As reservas estão fechadas no momento.',
  WAKE_SESSAO: 'Por segurança, entre de novo com o seu CPF.',
  WAKE_TERMO: 'O termo mudou. Leia a versão nova para continuar.',
  WAKE_PRECO_MUDOU: 'O valor mudou agora há pouco. Confira o total e continue.',
  WAKE_EXPIRADO: 'O prazo de 15 minutos passou e os horários foram liberados. Escolha de novo.',
  WAKE_RESPONSAVEL: 'Falta o responsável no cadastro. Complete os dados para continuar.',
  WAKE_CPF_CADASTRADO: 'Este CPF já tem cadastro com outra data de nascimento ou outro celular. Confira os dados.',
  WAKE_ACESSO: 'Entre com seu CPF e sua senha para usar o check-in.',
  WAKE_LOGIN: 'CPF ou senha não conferem.',
  WAKE_CODIGO: 'CPF ou código não conferem, ou o código venceu. Peça um código novo ao parque.',
  WAKE_SENHA_FRACA: 'A senha precisa ter pelo menos 6 caracteres.',
  WAKE_CONVITE: 'Este convite já foi usado ou venceu. Peça um novo para a equipe do parque.',
  WAKE_NAO_ACHEI: 'Reserva não encontrada. Confira o número.',
  WAKE_NAO_CONFIRMADA: 'Esta reserva não está paga. Não libere a entrada.',
  WAKE_JA_CHEGOU: 'O check-in desta reserva já foi feito.',
  WAKE_OUTRO_DIA: 'Esta reserva é de outro dia. O check-in só abre no dia dela.',
  WAKE_NAO_DESFAZ: 'Este check-in não pode mais ser desfeito aqui. Fale com a equipe do parque.',
};
export const frase = (e) => FRASES[String((e && e.codigo) || e).split(':')[0]] || 'Algo não funcionou aqui. Tente de novo em instantes.';

// Guarda no aparelho; se o navegador bloquear, vale só até fechar a página
const memoria = {};
export const guarda = {
  ler(k) { try { return localStorage.getItem(k) || memoria[k] || ''; } catch { return memoria[k] || ''; } },
  por(k, v) { memoria[k] = v; try { localStorage.setItem(k, v); } catch { /* fica na memória */ } },
  tirar(k) { delete memoria[k]; try { localStorage.removeItem(k); } catch { /* nada a tirar */ } },
};
