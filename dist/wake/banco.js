// Liga a página de reserva (/reservawake) ao banco do parque.
// Com as reservas fechadas, só entra no banco quem abriu um link de teste (criado no painel, em Acessos).
// Sem link, a página continua como demonstração e grava só neste aparelho.
// A tela trabalha em cima de um espelho (B.espelho) com o mesmo formato dos dados da demonstração.
import { rpc, guarda, frase } from './api.js?v=20261230-1';

const K_TESTE = 'pnmt_wake_teste', K_CONTA = 'pnmt_wake_conta';
const DEMO = new URLSearchParams(location.search).has('exemplo');
const dig = (v) => String(v || '').replace(/\D/g, '');

// Link de teste: /reservawake#teste=... O código sai do endereço e fica só neste aparelho.
const mt = /^#teste=([0-9a-f]{64})$/.exec(location.hash);
if (mt) { guarda.por(K_TESTE, mt[1]); history.replaceState(null, '', location.pathname + location.search); }

const FORMAS = { pix: 'Pix', cartao: 'Cartão', manual: 'No parque' };
const hojeCuiaba = () => new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10);
const mais = (iso, dias) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10); };

export const B = {
  real: false, teste: false, pronto: false, aviso: '', msg: '',
  espelho: null, agenda: [], meus: [], pronta: null,

  get acesso() { return guarda.ler(K_TESTE) || null; },
  get conta() { try { return JSON.parse(guarda.ler(K_CONTA) || 'null'); } catch { return null; } },
  get token() { const c = this.conta; return c ? c.token : null; },
  sairDoTeste() { guarda.tirar(K_TESTE); guarda.tirar(K_CONTA); location.reload(); },
  esquecer() { guarda.tirar(K_CONTA); this.meus = []; if (this.espelho) this.espelho.pessoas = {}; },

  // Pergunta ao banco se este aparelho pode reservar de verdade
  iniciar(termoVersao) {
    if (!this.pronta) this.pronta = this.entrada(termoVersao).catch(() => {}).then(() => { this.pronto = true; });
    return this.pronta;
  },
  async entrada(termoVersao) {
    if (DEMO) return;
    let e;
    try { e = await rpc('wake_entrada', { p_acesso: this.acesso }); } catch (x) {
      this.aviso = 'Sem conexão com o sistema de reservas do parque. Recarregue a página antes de reservar.';
      return;
    }
    if (!e || !e.pode) {
      if (this.acesso) { guarda.tirar(K_TESTE); guarda.tirar(K_CONTA); }
      this.aviso = 'As reservas online do Wake Park ainda não estão abertas. Volte em breve.';
      return;
    }
    const c = e.config || {}, h = (t) => parseInt(String(t || '0').slice(0, 2), 10);
    if (Number(c.duracaoMin) !== 60 || !e.termo || e.termo.versao !== termoVersao) {
      this.aviso = 'O sistema de reservas foi atualizado. Recarregue a página para reservar.';
      return;
    }
    this.espelho = {
      config: { dias: c.dias, inicio: h(c.inicio), fim: h(c.fim), vagas: c.vagas, preco: c.preco, precoSolo: c.precoSolo,
        antecedenciaMinHoras: c.antecedenciaMinHoras, diasAFrente: c.diasAFrente, idadeMinima: c.idadeMinima || 8, cupom: { codigo: '', pct: 0 } },
      pessoas: {}, bloqueios: [], reservas: [],
    };
    this.real = true; this.teste = !!e.teste; this.simulado = e.pagamento === 'simulado';
  },

  falha(x) { this.msg = frase(x); return String((x && x.codigo) || 'FALHA'); },

  // O aparelho já entrou com este CPF? Devolve true, false ou 'erro'
  async retomar(cpf) {
    const c = this.conta;
    if (!c || c.cpf !== cpf) return false;
    try { await this.carregarConta(); return true; } catch (x) {
      if (String(x.codigo).startsWith('WAKE_SESSAO')) { this.esquecer(); return false; }
      this.falha(x); return 'erro';
    }
  },
  async entrar(cpf, nascimento, whatsapp) {
    try {
      const r = await rpc('wake_entrar', { p_acesso: this.acesso, p: { cpf, nascimento, whatsapp: dig(whatsapp) } });
      if (!r.ok) return r.erro;
      guarda.por(K_CONTA, JSON.stringify({ cpf, token: r.token }));
      await this.carregarConta();
      return '';
    } catch (x) { return this.falha(x); }
  },
  async cadastrar(f, privVersao) {
    const cpf = dig(f.cpf), c = this.conta, edita = !!(c && c.cpf === cpf && this.espelho.pessoas[cpf]);
    const p = { cpf, nome: f.nome, nascimento: f.nascimento, whatsapp: dig(f.whatsapp), email: f.email,
      resp_nome: f.resp_nome || '', resp_cpf: dig(f.resp_cpf), resp_parentesco: f.resp_parentesco || '', lgpd: true, privacidade_versao: privVersao };
    try {
      if (edita) await rpc('wake_atualizar', { p_token: c.token, p });
      else {
        const r = await rpc('wake_cadastrar', { p_acesso: this.acesso, p });
        if (!r.ok) return r.erro;
        guarda.por(K_CONTA, JSON.stringify({ cpf, token: r.token }));
      }
      // Aceite de receber promoções (opcional). Se o banco ainda não tiver isso, o cadastro segue igual.
      try { await rpc('wake_marketing', { p_token: this.conta.token, p_aceita: !!f.promo }); } catch { /* segue */ }
      await this.carregarConta();
      return '';
    } catch (x) { return this.falha(x); }
  },
  async carregarConta() {
    const k = this.conta, c = await rpc('wake_conta', { p_token: k.token });
    let m = null; try { m = await rpc('wake_marketing', { p_token: k.token }); } catch { /* segue */ }
    const p = { cpf: k.cpf, nome: c.nome, nascimento: c.nascimento, whatsapp: c.whatsapp, email: c.email,
      resp_nome: c.resp_nome || '', resp_cpf: '', resp_parentesco: c.resp_parentesco || '', tem_resp: !!c.resp_nome,
      aceite_dados: { versao: c.privacidade_versao || '' }, promo: !!(m && m.marketing) };
    this.espelho.pessoas = { [k.cpf]: p };
    // Como cada pedido foi pago: 'asaas' (cobrado de verdade) ou 'simulado' (sem cobrança)
    this.modos = Object.fromEntries((c.pedidos || []).map((d) => [d.codigo, d.pagamento]));
    const antes = this.meus;
    this.meus = (c.pedidos || []).flatMap((d) => this.linhas(d, p, antes));
    this.montar();
  },
  // Pedido do banco -> linhas no formato da tela (uma por pessoa em cada hora)
  linhas(d, p, antes = [], gente = null) {
    return (d.itens || []).map((it, i) => {
      const id = `${d.codigo}-${i + 1}`, velha = antes.find((r) => r.id === id) || {}, g = (gente && gente[(it.ordem || 1) - 1]) || {};
      return { id, codigo: d.codigo, cpf: p.cpf, nome: it.nome, por: it.eu ? '' : p.nome, doc: g.doc || velha.doc || (it.eu ? p.cpf : ''),
        nascimento: it.nascimento, resp_nome: it.responsavel || '', resp_cpf: g.resp_cpf || velha.resp_cpf || '', resp_par: it.parentesco || '',
        resp_tel: g.resp_tel || velha.resp_tel || '', tel: g.tel || velha.tel || '', email: g.email || velha.email || '', aceite_por: p.nome, whatsapp: p.whatsapp,
        data: it.data, hora: parseInt(it.hora, 10), tipo: it.tipo, valor: it.valor, cupom: d.cupom || '',
        status: it.status === 'cancelada' ? 'cancelada' : 'paga', forma: FORMAS[d.forma] || 'Teste', etapa: it.chegou ? 'chegou' : '',
        termo_em: d.criado, termo_versao: d.termo, dados: true, imagem: it.eu ? !!d.imagem : null };
    });
  },
  async carregarAgenda() {
    const hoje = hojeCuiaba();
    try { this.agenda = await rpc('wake_agenda', { p_de: hoje, p_ate: mais(hoje, this.espelho.config.diasAFrente || 45) }); } catch (x) { this.falha(x); return false; }
    this.montar(); return true;
  },
  // Junta a ocupação (sem nome de ninguém) com as minhas reservas
  montar() {
    const E = this.espelho, vagas = E.config.vagas, linhas = [], bloqueios = [];
    const meus = this.meus.filter((r) => r.status !== 'cancelada');
    this.agenda.forEach((a) => {
      const hora = parseInt(a.hora, 10), k = meus.filter((r) => r.data === a.data && r.hora === hora).length;
      if (a.motivo === 'bloqueado') { bloqueios.push({ data: a.data, hora }); return; }
      const ocupadas = a.motivo === 'exclusiva' ? (k ? k : 1) : a.motivo === 'encerrado' ? k : Math.max(0, vagas - a.livres);
      for (let i = k; i < ocupadas; i++) linhas.push({ id: '', codigo: '', cpf: '', nome: '', data: a.data, hora, tipo: a.motivo === 'exclusiva' ? 'solo' : 'comp', valor: 0, status: 'paga' });
    });
    E.reservas = [...linhas, ...this.meus]; E.bloqueios = bloqueios;
  },
  async cupom(codigo) {
    try {
      const r = await rpc('wake_cupom', { p_token: this.token, p_acesso: this.acesso, p_codigo: codigo });
      if (!r.ok) return { ok: false, msg: frase(r.erro) };
      this.espelho.config.cupom = { codigo: r.codigo, pct: r.pct };
      return { ok: true, pct: r.pct, codigo: r.codigo };
    } catch (x) { this.falha(x); return { ok: false, msg: this.msg }; }
  },
  // Fecha o carrinho: o banco confere tudo e segura as vagas por 15 minutos
  async pedir({ n, eu, imagem, cupom, outros, itens, total, termo }) {
    const idem = `ped-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    const p = { idem, n, eu, imagem: !!imagem, cupom: cupom || '', total, termo_versao: termo, termo_lido: true, dados: true,
      itens: itens.map((i) => ({ data: i.data, hora: `${String(i.hora).padStart(2, '0')}:00`, tipo: i.tipo })),
      outros: outros.map((g) => ({ nome: g.nome, nascimento: g.nascimento, cpf: dig(g.cpf), resp: g.resp || 'eu',
        resp_nome: g.resp_nome || '', resp_cpf: dig(g.resp_cpf), resp_parentesco: g.resp_parentesco || '' })) };
    try {
      const r = await rpc('wake_pedir', { p_token: this.token, p_acesso: this.acesso, p });
      if (r.ok) return { ok: true, pedido: r.pedido };
      return { ok: false, erro: r.erro, itens: (r.itens || []).map((x) => ({ data: x.data, hora: parseInt(x.hora, 10) })), msg: frase(r.erro) };
    } catch (x) { const erro = this.falha(x); return { ok: false, erro, itens: [], msg: this.msg }; }
  },
  // Cobrança de verdade, pelo Asaas. Sem as chaves no servidor, volta PAGAMENTO_NAO_CONFIGURADO e o site segue sem cobrar.
  cobrar(codigo, forma) { return this.api({ token: this.token, codigo, forma }); },
  conferir(codigo) { return this.api({ token: this.token, codigo, conferir: true }); },
  async api(corpo) {
    try {
      const r = await fetch(`${window.PNMT_WAKE_API || ''}/api/wake-pagar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => null);
      return j || { ok: false, erro: r.status === 404 ? 'PAGAMENTO_NAO_CONFIGURADO' : 'PAGAMENTO_FALHOU' };
    } catch { return { ok: false, erro: 'PAGAMENTO_FALHOU' }; }
  },
  async pagar(codigo, forma, gente) {
    try {
      const r = await rpc('wake_pagar_teste', { p_token: this.token, p_codigo: codigo, p_forma: forma });
      if (!r.ok) return { ok: false, erro: r.erro, msg: frase(r.erro) };
      const p = this.espelho.pessoas[this.conta.cpf];
      this.meus = [...this.meus.filter((x) => x.codigo !== codigo), ...this.linhas(r.pedido, p, [], gente)];
      await this.carregarAgenda();
      return { ok: true };
    } catch (x) { const erro = this.falha(x); return { ok: false, erro, msg: this.msg }; }
  },
  async desistir(codigo) { try { await rpc('wake_desistir', { p_token: this.token, p_codigo: codigo }); } catch { /* o prazo de 15 minutos solta a vaga */ } },
};
