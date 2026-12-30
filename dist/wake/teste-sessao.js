// Reserva do Wake Park. Página própria, em /reservawake.
// Sessão de 1 hora, sexta a domingo, compartilhada ou exclusiva.
// Com link de teste (ou com as reservas abertas), grava no banco do parque (banco.js).
// Sem link, é demonstração: tudo fica salvo só neste navegador. O pagamento ainda é simulado nos dois casos.
import {
  soDigitos, cpfValido, formatarCPF, mascararCPF, formatarWhats, formatarBRL,
  normalizaNome, agoraCuiaba, idadeEm, proximasDatas, formatarDataCurta,
} from './store.js?v=20261228-3';
import { LAGO2D_CSS, lago2D } from './lago2d.js?v=3';
import { qrcode } from './qrcode.js?v=1';
import { B } from './banco.js?v=20261230-5';

// Com ?exemplo no endereço entram reservas e botões de exemplo, guardados à parte (conferência interna).
const DEMO = new URLSearchParams(location.search).has('exemplo');
export const CHAVE = DEMO ? 'pnmt_wake_exemplo_v6' : 'pnmt_wake_v6';
const TERMO_VERSAO = '2.0 (29/12/2026)';
const PRIV_VERSAO = '1.0 (30/12/2026)';
const PRIV = [
  ['O que pedimos', 'Nome completo, CPF, data de nascimento, WhatsApp e e-mail. Para menor de 18 anos, também o nome, o CPF e o parentesco do responsável legal.'],
  ['Para que servem', 'Fazer a sua reserva, identificar você no check-in, avisar sobre a sua sessão e preencher o termo de conhecimento de risco.'],
  ['Quem recebe', 'O Parque Novo Mato Grosso e a equipe que opera o Wake Park. Não vendemos seus dados nem repassamos para propaganda de terceiros.'],
  ['Por quanto tempo', 'Pelo tempo necessário para a reserva, a segurança da atividade e as obrigações legais.'],
  ['Seus direitos', 'Você pode pedir acesso, correção ou exclusão dos seus dados pelo e-mail comunicacao@parquenovomt.com (Lei 13.709/2018).'],
];
// Termo de conhecimento de risco do Cable Park (texto da operação do Wake Park, versão 2.0 de 29/12/2026).
// O mesmo texto vale para o aceite no site e para o termo impresso. Cada item: [título, texto, lista].
const TERMO = [
  ['1. A ATIVIDADE E SEUS RISCOS', 'No cable park, o praticante é puxado sobre a água por um cabo aéreo movido a motor. É um esporte de aventura e envolve riscos. Mesmo com a estrita observância de todas as normas de segurança, o praticante pode sofrer acidentes ou danos. Os principais riscos são: <b>queda em velocidade e impacto com a água; choque com obstáculos, deck, margem, fundo, equipamentos ou outros praticantes; tranco ou enrosco no cabo e no manete; cortes, contusões, entorses, luxações e fraturas; lesões na cabeça e na coluna; cansaço, cãibra e insolação; afogamento; e, em casos extremos, lesão permanente ou morte.</b>'],
  ['2. EQUIPAMENTO DE SEGURANÇA', 'O uso de colete e capacete, fechados e ajustados, é <b>OBRIGATÓRIO</b> durante toda a atividade, para sua segurança e a dos demais participantes. Confira o equipamento com a equipe antes de entrar na água e avise se algo estiver solto, danificado ou do tamanho errado. Equipamento próprio só pode ser usado depois de liberado pela equipe.'],
  ['3. QUEM NÃO PODE PARTICIPAR', '', [
    'Gestantes.',
    'Quem tiver consumido bebida alcoólica, drogas ou remédio que altere os reflexos ou o raciocínio.',
    'Quem tiver problema cardíaco, respiratório, neurológico, de coluna ou articulação, prótese ou cirurgia recente, sem liberação médica.',
    'Quem não atender aos limites de idade, altura e peso informados na recepção.',
    'Menor de 18 anos sem este termo assinado pelo responsável legal e sem adulto responsável presente no local.']],
  ['4. REGRAS NA ÁGUA', 'Antes do início, a equipe passa as instruções técnicas e de segurança. É obrigação do participante prestar atenção, esclarecer suas dúvidas e seguir rigorosamente as instruções.', [
    'Saia somente ao sinal do operador e mantenha distância dos demais praticantes.',
    '<b>Caiu? Solte o manete na hora</b>, afaste-se do cabo, levante o braço para mostrar que está bem e saia pela rota indicada, atento a quem vem atrás.',
    'Nunca enrole o cabo ou o manete no corpo, nas mãos ou no colete, nem toque no cabo em movimento.',
    'Não mergulhe de cabeça, não nade na pista e não passe por baixo dos obstáculos. Há trechos rasos.',
    'Retire anéis, colares, relógio e objetos soltos. Câmera, só com liberação da equipe.',
    'Cansaço, cãibra, dor, tontura ou pancada na cabeça: pare e avise a equipe imediatamente.']],
  ['5. OBSTÁCULOS E MANOBRAS', 'Os obstáculos só podem ser usados com liberação da equipe, capacete, colete e prancha apropriada. É proibido usá-los com prancha de chinelo ou com quilhas. Evolua aos poucos e não tente manobras acima do seu nível.'],
  ['6. CLIMA, ANIMAIS E SUSPENSÃO', 'O operador ou instrutor tem total autonomia para alterar, interromper ou cancelar a atividade quando, em sua análise, houver risco à integridade física de alguém, inclusive por vento, raios, chuva forte, condição da água ou falha do sistema. Ao aviso da equipe, saia da água imediatamente. Os horários estão sujeitos a variações. O parque fica em meio à natureza e pode haver animais como capivaras, jacarés, cobras, aranhas, abelhas, formigas e peixes como piranhas. Ao avistar algum deles, não se aproxime, saia da área e avise a equipe.'],
  ['7. RECOMENDAMOS USAR OU LEVAR', 'Roupa de banho, bermuda ou shorts, camiseta (pode ser de manga longa, para proteger do sol), boné para usar fora da água, toalha, protetor solar e remédios de uso prescrito.'],
  ['8. CANCELAMENTO OU NO SHOW', 'A sessão poderá ser remarcada com até 24h de antecedência, para crédito em outras atividades da empresa ou nova data em até 6 meses. Reembolso solicitado com até 3 dias de antecedência: 100% do valor pago. Após esse prazo não haverá devolução, como garantia de "no show", salvo em casos fortuitos ou de força maior. Nas compras pela internet ou telefone, vale também o prazo de arrependimento do art. 49 do Código de Defesa do Consumidor. Sessão suspensa pela equipe por clima, segurança ou falha do sistema será remarcada ou convertida em crédito pelo tempo não utilizado; não sendo possível, esse valor será devolvido. Quem for retirado da água por descumprir as regras não tem direito a remarcação ou devolução.'],
  ['9. EMERGÊNCIA', 'Autorizo a equipe a prestar os primeiros socorros, acionar o SAMU (192) ou os Bombeiros (193) e avisar meu contato de emergência. O atendimento em hospital particular escolhido por mim ou por minha família é pago por mim, por minha família ou pelo plano de saúde, salvo quando a lei atribuir essa despesa à empresa.'],
  ['10. RESPONSABILIDADES DO PARTICIPANTE', 'Jamais exceda seus limites em atitudes impulsivas, pois elas são as maiores causas de acidentes. A responsabilidade por não seguir as instruções da equipe, ou por tomar atitudes irresponsáveis e não autorizadas, é sua, assim como os riscos que assumir pela conduta não apropriada. Você responde pelas perdas e danos causados por sua culpa a si, a outras pessoas, às instalações e aos equipamentos, inclusive perda ou dano por mau uso do material emprestado ou alugado. Guarde seus pertences: a empresa não recebe objetos em depósito. Lembre-se de que sua integridade física também depende das ações que você praticar. Este termo informa os riscos próprios do esporte e não retira direitos garantidos por lei.'],
  ['11. DADOS PESSOAIS E VALIDADE', 'Autorizo o uso dos meus dados, inclusive os de saúde, somente para cadastro, segurança, atendimento de emergência, seguro e cumprimento de obrigações legais (Lei 13.709/2018). Este termo vale para a data acima e para novas sessões em até 12 meses. Devo avisar a equipe e preencher novo termo se minha saúde ou qualquer informação mudar.'],
];
const TERMO_IMG_T = '12. USO DE IMAGEM (opcional, não impede a participação)';
const TERMO_IMG = 'o uso gratuito de fotos e vídeos meus, ou do menor que represento, feitos durante a atividade, na divulgação do Wake Park, do Parque Novo Mato Grosso e da Companhia da Aventura. Posso cancelar a autorização a qualquer momento, por escrito.';
const termoTexto = (de, ate) => TERMO.slice(de, ate).map(([tt, tx, li]) => `<p><b>${tt}:</b> ${tx}</p>${li ? `<ul>${li.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`).join('');
const dataBR = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || '') ? iso.slice(0, 10).split('-').reverse().join('/') : '');
const OBS = 'O valor é individual. Os equipamentos de iniciante estão inclusos.';
const IDADE_MIN = 8;
const PARENTESCOS = ['Mãe', 'Pai', 'Tutor ou guardião'];
const novaPessoa = () => ({ nome: '', cpf: '', nascimento: '', resp: 'eu', resp_nome: '', resp_cpf: '', resp_parentesco: '' });
const doisNomes = (n) => normalizaNome(n).split(' ').filter((x) => x.length > 1).length > 1;
// Nome com iniciais maiúsculas (quem digita tudo minúsculo ou tudo maiúsculo)
const nomeBonito = (n) => String(n || '').trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/ (Da|De|Do|Das|Dos|E) /g, (m) => m.toLowerCase());
const um = (n) => nomeBonito(n).split(' ')[0];
const lista = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} e ${a[a.length - 1]}` : a[0] || '');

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
  const config = { dias: [5, 6, 0], inicio: 9, fim: 17, vagas: 3, preco: 9000, precoSolo: 27000, antecedenciaMinHoras: 2, diasAFrente: 45, cupom: { codigo: 'TESTE10', pct: 10 } };
  const d = proximasDatas(config);
  const r = (id, nome, data, hora, tipo, status, forma) => ({ id, codigo: id, cpf: '', nome, data, hora, tipo, valor: tipo === 'solo' ? config.precoSolo : config.preco, status, forma, whatsapp: '', termo_em: new Date().toISOString(), imagem: false });
  return {
    config, pessoas: {}, bloqueios: DEMO ? [{ data: d[1], hora: 13 }] : [],
    reservas: !DEMO ? [] : [
      r('WK2A7C', 'Pessoa de exemplo 1', d[1], 10, 'comp', 'paga', 'Pix'),
      r('WK5D9E', 'Pessoa de exemplo 2', d[1], 10, 'comp', 'paga', 'Cartão'),
      r('WK8F3H', 'Pessoa de exemplo 3', d[1], 11, 'comp', 'paga', 'Pix'),
      r('WK4J6K', 'Pessoa de exemplo 4', d[1], 15, 'solo', 'paga', 'Pix'),
      r('WK9L2M', 'Pessoa de exemplo 5', d[2], 9, 'comp', 'paga', 'Cartão'),
    ],
  };
}

// QR Code: leva o número da reserva e os horários. Nenhum dado pessoal vai no código.
const ORIGEM = 'https://parque-novo-mt.vercel.app/reservawake';
const linkCheckin = (rs) => B.real ? `${location.origin}/instrutor#checkin=${rs[0].codigo}` : `${/^https?:$/.test(location.protocol) ? location.origin + location.pathname : ORIGEM}#checkin=${rs[0].codigo}${rs.slice(0, 20).map((r) => `.${r.data.replace(/-/g, '')}-${r.hora}-${r.tipo === 'solo' ? 's' : 'c'}`).join('')}`;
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
  if (B.real) return B.espelho;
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
  if (B.real) return;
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
const cabe = (db, data, hora, tipo, n = 1) => { const s = situacao(db, data, hora); return tipo === 'solo' ? s.livres === db.config.vagas : s.livres >= n; };

function codigo(db) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = 'WK' + Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); } while (db.reservas.some((r) => r.codigo === c));
  return c;
}

const vazio = () => ({ tela: 'cpf', cpf: '', msg: '', f: { nome: '', cpf: '', nascimento: '', whatsapp: '', email: '', resp_nome: '', resp_cpf: '', resp_parentesco: '', lgpd: false, promo: false }, erros: {}, tipo: '', data: '', cart: [], cupom: '', cupomOk: false, cupomMsg: '', li: false, dados: false, imagem: false, forma: 'pix', codigo: '', n: 1, eu: true, grupo: [] });
// Função (e não objeto) para o carrinho e o grupo nascerem vazios a cada nova reserva
const sessaoNova = () => ({ tipo: '', data: '', cart: [], cupom: '', cupomOk: false, cupomMsg: '', li: false, dados: false, imagem: false, n: 1, eu: true, grupo: [] });
const nomeTipo = (t) => (t === 'solo' ? 'Hora exclusiva' : 'Hora compartilhada');
const pessoas = (n) => (n === 1 ? '1 pessoa' : `${n} pessoas`);
const horasDe = (rs) => rs.filter((x, i) => rs.findIndex((y) => y.data === x.data && y.hora === x.hora) === i);
const genteDe = (rs) => rs.filter((x, i) => rs.findIndex((y) => y.nome === x.nome) === i);

// Reserva feita sem cobrança (pagamento ainda não ligado) ou paga de verdade pelo Asaas
const semCobranca = (cod) => B.real && ((B.modos && B.modos[cod]) || (B.simulado ? 'simulado' : 'asaas')) === 'simulado';

class WakeSessaoTeste extends HTMLElement {
  connectedCallback() {
    if (!this.s) this.s = vazio();
    this.pintar(false);
    // Confere com o banco se este aparelho reserva de verdade. Se sim, pinta de novo já ligado.
    // Volta da página de pagamento do Asaas: /reservawake#pago=WKXXXX
    const volta = () => {
      const mp = /^#pago=(WK[A-Z0-9]{4})$/.exec(location.hash);
      if (!mp) return false;
      this.voltou = mp[1]; history.replaceState(null, '', location.pathname + location.search); return true;
    };
    const segue = () => { if (!this.isConnected) return; if (this.voltou && B.real && B.conta) return this.voltaDoPagamento(); this.pintar(false); };
    if (!this.ouveVolta) { this.ouveVolta = true; addEventListener('hashchange', () => { if (volta()) B.iniciar(TERMO_VERSAO).then(segue); }); }
    if (volta() || !B.pronto) B.iniciar(TERMO_VERSAO).then(segue);
  }
  async voltaDoPagamento() {
    const cod = this.voltou; this.voltou = '';
    this.s.cpf = B.conta.cpf; this.espera(true);
    let pago = false, semVaga = false;
    for (let i = 0; i < 6 && !pago && !semVaga; i++) { // até uns 20 segundos: a confirmação do Pix pode levar um instante
      const c = await B.conferir(cod); pago = !!c.pago; semVaga = !!c.sem_vaga;
      if (c.erro === 'WAKE_SESSAO' || c.erro === 'WAKE_PEDIDO') break;
      if (!pago && !semVaga && i < 5) await new Promise((r) => setTimeout(r, window.PNMT_WAKE_ESPERA || 3500));
    }
    try { await B.carregarConta(); await B.carregarAgenda(); } catch { /* segue: a mensagem abaixo orienta */ }
    this.espera(false);
    if (pago) return this.ir('pronto', { codigo: cod, pedido: '' });
    this.ir('cpf', { msg: semVaga ? 'Recebemos seu pagamento, mas o horário já tinha sido ocupado. O valor será devolvido. Fale com a equipe do parque.' : 'Ainda não recebemos a confirmação do pagamento. Se você já pagou, entre com seu CPF daqui a pouco para ver a reserva.' });
  }
  espera(sim) { this.classList.toggle('ws-ocupado', sim); this.setAttribute('aria-busy', String(sim)); }
  faixaModo() {
    return B.aviso ? `<p class="ws-modo av"><span>${esc(B.aviso)}</span></p>` : '';
  }
  // Entra com o CPF: se este aparelho já entrou, segue; senão, confirma nascimento e celular
  async entrarReal() {
    const s = this.s, cpf = soDigitos(s.cpf);
    this.espera(true); const ok = await B.retomar(cpf); this.espera(false);
    if (ok === 'erro') return this.erro({ cpf: B.msg });
    if (!ok) return this.ir('entrar', { nasc: '', whatsapp: '' });
    return this.aposEntrar();
  }
  async aposEntrar() {
    const s = this.s, p = this.pessoa;
    if (p.aceite_dados?.versao !== PRIV_VERSAO) { s.f = { ...vazio().f, ...p, lgpd: false }; return this.ir('cadastro', { msg: 'Confira seus dados e aceite o uso dos dados para continuar.' }); }
    return this.abrirSessao(sessaoNova());
  }
  async abrirSessao(extra) { this.espera(true); await B.carregarAgenda(); this.espera(false); this.ir('sessao', extra); }
  async salvarReal(f, extra) {
    this.espera(true); const e = await B.cadastrar(f, PRIV_VERSAO); this.espera(false);
    if (!e) return this.abrirSessao({ ...extra, cpf: f.cpf });
    if (e === 'WAKE_CPF_CADASTRADO') return this.erro({ cpf: 'Este CPF já tem cadastro com outra data de nascimento ou outro celular. Volte e entre com o CPF.' });
    if (e === 'WAKE_IDADE') return this.erro({ nascimento: `O Wake Park recebe a partir de ${IDADE_MIN} anos.` });
    this.s.msg = B.msg || 'Não deu para salvar agora. Tente de novo.'; this.pintar(false);
  }
  async pedirReal() {
    const s = this.s, k = this.conta();
    this.espera(true);
    const r = await B.pedir({ n: s.n, eu: s.eu, imagem: s.eu && s.imagem, cupom: s.cupomOk ? s.cupom : '', outros: this.outros.map((g) => ({ ...g, nome: nomeBonito(g.nome), resp_nome: nomeBonito(g.resp_nome) })), itens: k.itens, total: k.total, termo: TERMO_VERSAO });
    if (r.ok) {
      // Com o Asaas ligado, a pessoa vai para a página de pagamento do Asaas e volta para cá com a reserva confirmada
      const g = await B.cobrar(r.pedido.codigo, s.forma);
      if (g.ok && g.url) { location.href = g.url; return; }
      this.espera(false);
      if (g.ok && g.pago) return this.ir('pronto', { codigo: r.pedido.codigo, pedido: '' });
      if (g.erro === 'PAGAMENTO_NAO_CONFIGURADO' && B.simulado) return this.ir('asaas', { pedido: r.pedido.codigo });
      await B.desistir(r.pedido.codigo);
      return this.ir('pagamento', { msg: g.erro === 'PAGAMENTO_VALOR' ? 'Este valor é baixo demais para pagar online. Fale com a equipe do parque.' : 'Não deu para abrir o pagamento agora. Tente de novo em instantes.' });
    }
    if (r.erro === 'WAKE_ESGOTADO') {
      await B.carregarAgenda(); this.espera(false);
      const fora = (i) => r.itens.some((x) => x.data === i.data && x.hora === i.hora);
      return this.ir('sessao', { cart: s.cart.filter((i) => !fora(i)), msg: `Alguém ocupou antes: ${k.itens.filter(fora).map(quando).join('; ')}. Tiramos do carrinho.` });
    }
    this.espera(false);
    if (String(r.erro).startsWith('WAKE_SESSAO')) { B.esquecer(); return this.ir('cpf', { msg: r.msg }); }
    this.ir(String(r.erro).startsWith('WAKE_DADOS') && this.pedeQuem ? 'quem' : 'pagamento', { msg: r.msg });
  }
  async pagarReal() {
    const s = this.s;
    this.espera(true); const r = await B.pagar(s.pedido, s.forma, this.andam()); this.espera(false);
    if (r.ok) return this.ir('pronto', { codigo: s.pedido, pedido: '' });
    this.ir('sessao', { pedido: '', msg: r.msg });
  }
  ir(tela, extra = {}) { Object.assign(this.s, { msg: '', erros: {} }, extra, { tela }); this.pintar(true); }
  get pessoa() { return ler().pessoas[soDigitos(this.s.cpf)] || null; }
  // Carrinho: cada item é uma hora. Vale para todas as pessoas da reserva (s.n).
  conta() {
    const c = ler().config, s = this.s, pct = s.cupomOk ? c.cupom.pct : 0;
    const itens = s.cart.map((i) => { const cheio = i.tipo === 'solo' ? c.precoSolo : c.preco * s.n; return { ...i, cheio, valor: Math.round(cheio * (1 - pct / 100)) }; })
      .sort((a, b) => a.data.localeCompare(b.data) || a.hora - b.hora);
    const sub = itens.reduce((t, i) => t + i.cheio, 0), total = itens.reduce((t, i) => t + i.valor, 0);
    return { itens, sub, total, desc: sub - total };
  }
  noCart(data, hora) { return this.s.cart.findIndex((i) => i.data === data && i.hora === hora); }
  ehMinha(db, data, hora) { return db.reservas.some((r) => r.cpf && r.cpf === soDigitos(this.s.cpf) && r.data === data && r.hora === hora && r.status !== 'cancelada'); }
  ehMenor(p) { const i = idadeEm(p.nascimento, agoraCuiaba().dataISO); return i !== null && i < 18; }
  // Quem anda: a pessoa do cadastro (se marcou) e as outras da reserva
  get euAndo() { return this.s.eu; }
  get pedeQuem() { return this.s.n > 1 || !this.s.eu; }
  get outros() { const s = this.s, k = s.n - (this.euAndo ? 1 : 0); if (s.grupo.length < k) s.grupo = [...s.grupo, ...Array.from({ length: k - s.grupo.length }, novaPessoa)]; return s.grupo.slice(0, k); }
  respPadrao(p) { return this.ehMenor(p) ? p.resp_nome : p.nome; }
  andam(p = this.pessoa) {
    const pm = this.ehMenor(p), meu = { resp_nome: this.respPadrao(p), resp_cpf: pm ? p.resp_cpf : p.cpf };
    // tel/email: do cadastro. No cadastro de menor, são os do responsável.
    return [...(this.euAndo ? [{ nome: nomeBonito(p.nome), doc: p.cpf, nascimento: p.nascimento, resp_nome: pm ? p.resp_nome : '', resp_cpf: pm ? p.resp_cpf : '', resp_par: pm ? p.resp_parentesco : '', resp_tel: pm ? p.whatsapp : '', tel: pm ? '' : p.whatsapp, email: p.email, eu: true }] : []),
      ...this.outros.map((g) => { const m = this.ehMenor(g), eu = g.resp === 'eu'; return { nome: nomeBonito(g.nome), doc: soDigitos(g.cpf), nascimento: g.nascimento, resp_nome: m ? (eu ? meu.resp_nome : nomeBonito(g.resp_nome)) : '', resp_cpf: m ? soDigitos(eu ? meu.resp_cpf : g.resp_cpf) : '', resp_par: m ? g.resp_parentesco : '', resp_tel: m && eu ? p.whatsapp : '', tel: '', email: '' }; })];
  }

  pintar(foco) {
    // Fora do modo de exemplo (?exemplo), a reserva só anda com o sistema do parque respondendo
    if (!DEMO && B.pronto && !B.real && this.s.tela !== 'cpf') { this.s.tela = 'cpf'; this.s.msg = ''; }
    if (this.s.tela === 'pronto' && !ler().reservas.some((r) => r.codigo === this.s.codigo && r.status !== 'cancelada')) Object.assign(this.s, sessaoNova(), { tela: 'sessao', msg: 'Sua reserva foi cancelada pela equipe. Escolha outro horário.' });
    const T = { cpf: this.tCpf, entrar: this.tEntrar, cadastro: this.tCadastro, sessao: this.tSessao, quem: this.tQuem, termo: this.tTermo, pagamento: this.tPagamento, asaas: this.tAsaas, pronto: this.tPronto };
    const ordem = ['cadastro', 'sessao', ...(this.pedeQuem ? ['quem'] : []), 'termo', 'pagamento'];
    const n = ordem.indexOf(this.s.tela === 'asaas' ? 'pagamento' : this.s.tela) + 1;
    const nomes = ordem.map((x) => ({ cadastro: 'Cadastro', sessao: 'Sessão', quem: this.s.n > 1 ? 'Grupo' : 'Quem anda', termo: 'Termo', pagamento: 'Pagamento' }[x]));
    const passos = n ? `<ol class="ws-passos" aria-label="Etapas da reserva">${nomes.map((x, i) => `<li class="${i + 1 === n ? 'on' : i + 1 < n ? 'ok' : ''}"${i + 1 === n ? ' aria-current="step"' : ''}><span>${i + 1}</span>${x}</li>`).join('')}</ol>` : '';
    this.innerHTML = `${this.faixaModo()}<div class="${{ cpf: 'wk-home', pronto: 'ws ws-fim', sessao: 'ws ws-largo' }[this.s.tela] || 'ws'}">${passos}${T[this.s.tela].call(this)}</div>`;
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
        ${this.s.msg ? `<p class="ws-aviso" role="status" style="flex-basis:100%;width:100%;grid-column:1/-1;margin:0 0 4px">${esc(this.s.msg)}</p>` : ''}
        ${this.campo('cpf', 'Seu CPF', this.s.cpf, 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"')}
        <button class="ws-b">Escolher horário</button>
        <button type="button" class="ws-link" data-ir="cadastro">Primeira vez? Faça o cadastro</button>
      </form></div>
      <div class="wk-w wk-et"><ol class="wk-etapas" aria-label="Como reservar">
        ${[['<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>', 'Cadastre-se', 'Uma vez só. Depois, basta o CPF.'], ['<rect x="3" y="5" width="18" height="16" rx="1.5"/><path d="M3 10h18M8 3v4M16 3v4M12 13.5v3l2 1.2"/>', 'Escolha a hora', 'Dividida ou só do seu grupo.'], ['<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="M2.5 10h19M6.5 15h4"/>', 'Pague', 'Pix ou cartão. O QR Code chega na hora.'], ['<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20v1"/>', 'Mostre e entre', 'QR Code, termo assinado, colete e capacete.']].map(([ic, t, d], i) => `<li><span><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg></span><div><strong>${i + 1}. ${t}</strong><small>${d}</small></div></li>`).join('')}</ol></div>
      <div class="wk-w wk-lago"><style>${LAGO2D_CSS}</style>${lago2D()}</div>
      <section class="wk-precos">
        <article><img src="${V}hero-celular.jpg" alt="Rider na curva, levantando água" style="object-position: center 88%"><p class="wk-val"><strong>${preco(c.preco)}</strong><span>por pessoa</span></p><h3>Divida a hora</h3><p>Sessão de 1 hora compartilhada (com até ${c.vagas} pessoas). Cada um anda 20 min, na sua vez.</p></article>
        <article><img src="${V}solo.jpg" alt="Rider sozinho no lago" loading="lazy"><p class="wk-val b"><strong>${preco(c.precoSolo)}</strong><span>pela hora inteira</span></p><h3>O lago só seu</h3><p>A hora inteira para você ou para o seu grupo de até ${c.vagas} pessoas.</p></article>
      </section>
      <p class="wk-w wk-obs"><strong>Obs.:</strong> ${OBS}</p>
      <section class="wk-novo"><div class="wk-w"><h3>Nunca subiu numa prancha? O cabo te puxa.</h3><p>Os equipamentos de iniciante já estão no valor. É só chegar com vontade.</p></div>
        <div class="wk-seq">${['Rider de cabeça para baixo, com a prancha no alto', 'Rider girando na horizontal', 'Rider voltando com a prancha para a água', 'Rider pronto para o pouso'].map((a, i) => `<div><img src="${V}manobra-${i + 1}.jpg" alt="${a}" loading="lazy"></div>`).join('')}</div>
        <p class="wk-w wk-prov">Imagens de ação provisórias, até a captação no Lago 2D.</p></section>
      <section class="wk-pico"><img src="${V}lago.jpg" alt="Lago do Wake Park do Parque Novo Mato Grosso no pôr do sol" loading="lazy"><div class="wk-w"><h3>Seu pico é aqui</h3><dl>
        <div><dt>Chegue 20 min antes</dt><dd>No Complexo Sunset, com documento com foto e o QR Code.</dd></div>
        <div><dt>Menor de 18?</dt><dd>A partir de ${IDADE_MIN} anos. O responsável vem junto e assina o termo na chegada.</dd></div>
        <div><dt>Onde fica</dt><dd>Avenida Parque Novo Mato Grosso, Cuiabá.</dd></div></dl></div></section>
      <section class="wk-onde"><div class="wk-w">
        <div class="wk-onde-h"><div><p>Onde fica</p><h3>O Wake Park dentro do parque</h3><span>No Complexo Sunset, à beira do lago. É a área em verde. A seta mostra o caminho a partir da entrada.</span></div>
          <a href="https://www.google.com/maps/dir/?api=1&amp;destination=-15.4578,-56.0767" target="_blank" rel="noopener" class="wk-onde-ir">Como chegar<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5"/></svg></a></div>
        <div class="wk-onde-f"><div class="wk-onde-i"><img src="/wake/visual/onde-ilustracao.jpg" alt="Ilustração do Parque Novo Mato Grosso visto de cima. O Wake Park aparece em verde, à direita, ao lado do Complexo Sunset." loading="lazy"><svg class="wk-onde-rota" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true"><path class="b" d="M608 9 C624 21 667 57 704 81 C741 105 793 132 832 153 C871 174 909 198 936 209 C963 220 975 220 992 218 C1009 216 1013 201 1040 196 C1067 191 1117 188 1152 189 C1187 190 1227 193 1248 202 C1269 211 1269 232 1280 243 C1291 254 1300 264 1312 266 C1324 268 1347 258 1354 257"/><path class="l" d="M608 9 C624 21 667 57 704 81 C741 105 793 132 832 153 C871 174 909 198 936 209 C963 220 975 220 992 218 C1009 216 1013 201 1040 196 C1067 191 1117 188 1152 189 C1187 190 1227 193 1248 202 C1269 211 1269 232 1280 243 C1291 254 1300 264 1312 266 C1324 268 1347 258 1354 257"/><path class="p" transform="translate(1354 257) rotate(-12)" d="M-6 -15 L22 0 L-6 15 Z"/></svg><span class="wk-onde-ini">Entrada</span><span class="wk-onde-pin"><i></i><b>Wake Park</b></span></div>
          <span class="wk-onde-selo">Ilustração</span>
          <button type="button" data-3d="/pnmt-mapa/index.html?espaco=wake-park&amp;periodo=tarde&amp;vista=simples">Ver no mapa 3D</button></div>
      </div></section>`;
  }

  tEntrar() {
    const s = this.s;
    return `
      <h2>Confirme que é você</h2>
      <p class="ws-p">Neste aparelho é a primeira vez com o CPF ${esc(mascararCPF(s.cpf))}. Informe a data de nascimento e o celular do cadastro.</p>
      ${s.msg ? `<p class="ws-aviso err" role="alert">${esc(s.msg)}</p>` : ''}
      <form class="ws-card" data-form="entrar" novalidate>
        ${this.campo('nasc', 'Data de nascimento', s.nasc || '', 'type="date" autocomplete="bday" required')}
        ${this.campo('whatsapp', 'Celular com DDD', s.whatsapp || '', 'inputmode="numeric" autocomplete="tel-national" placeholder="(65) 90000-0000" maxlength="16" required')}
        <button class="ws-b">Entrar</button>
        <button type="button" class="ws-link" data-ir="cadastro">Ainda não tenho cadastro</button>
        <button type="button" class="ws-link" data-ir="cpf">Voltar</button>
      </form>`;
  }

  campo(id, rotulo, valor, attrs = '') {
    const e = this.s.erros[id];
    return `<div class="ws-f"><label for="ws-${id}">${rotulo}</label><input id="ws-${id}" name="${id}" value="${esc(valor)}" ${attrs}${e ? ` aria-invalid="true" aria-describedby="ws-e-${id}"` : ''}>${e ? `<span class="ws-e" id="ws-e-${id}" role="alert">${esc(e)}</span>` : ''}</div>`;
  }

  tCadastro() {
    const f = this.s.f, menor = this.ehMenor(f), do_ = menor ? ' do responsável' : '', e = this.s.erros.resp_parentesco;
    return `
      <h2>Seu cadastro</h2>
      <p class="ws-p">É o cadastro de quem faz a reserva. Você preenche uma vez só e, nas próximas, basta o CPF. Quem vai andar você informa na hora de reservar.</p>
      ${this.s.msg ? `<p class="ws-aviso">${esc(this.s.msg)}</p>` : ''}
      ${DEMO ? '<div class="ws-ex"><span>Preencher com exemplo:</span><button type="button" data-ex="adulto">Adulto</button><button type="button" data-ex="menor">Menor de idade</button></div>' : ''}
      <form class="ws-card" data-form="cadastro" novalidate>
        ${this.campo('nome', 'Seu nome completo', f.nome, 'autocomplete="off"')}
        <div class="ws-2">
          ${this.campo('cpf', 'CPF', formatarCPF(f.cpf), 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"')}
          ${this.campo('nascimento', 'Nascimento', f.nascimento, `type="date" max="${agoraCuiaba().dataISO}"`)}
        </div>
        ${menor ? `<fieldset class="ws-resp"><legend>Menor de 18 anos</legend>
          <p class="ws-p">Precisamos dos dados do pai, da mãe ou do responsável legal. É ele quem assina o termo, na chegada.</p>
          ${this.campo('resp_nome', 'Nome completo do responsável', f.resp_nome, 'autocomplete="off"')}
          <div class="ws-2">
            ${this.campo('resp_cpf', 'CPF do responsável', formatarCPF(f.resp_cpf), 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"')}
            <div class="ws-f"><label for="ws-resp_parentesco">Parentesco</label><select id="ws-resp_parentesco" name="resp_parentesco"${e ? ' aria-invalid="true"' : ''}><option value="">Selecione</option>${PARENTESCOS.map((o) => `<option${f.resp_parentesco === o ? ' selected' : ''}>${o}</option>`).join('')}</select>${e ? `<span class="ws-e" role="alert">${esc(e)}</span>` : ''}</div>
          </div></fieldset>` : ''}
        ${this.campo('whatsapp', `WhatsApp${do_}`, formatarWhats(f.whatsapp), 'type="tel" inputmode="tel" maxlength="15" placeholder="(65) 99999-9999" autocomplete="off"')}
        ${this.campo('email', `E-mail${do_}`, f.email, 'type="email" placeholder="nome@email.com" autocomplete="off"')}
        <fieldset class="ws-aceites"><legend>Uso dos seus dados</legend>
        <div class="ws-termo ws-priv" tabindex="0" role="region" aria-label="Como usamos seus dados">${PRIV.map(([t, x]) => `<p><b>${t}:</b> ${x}</p>`).join('')}</div>
        <label class="ws-ck"><input type="checkbox" name="lgpd"${f.lgpd ? ' checked' : ''}${this.s.erros.lgpd ? ' aria-invalid="true"' : ''}><span><strong>Li e aceito o uso dos meus dados.</strong>${menor ? ' Sou o responsável legal e aceito também pelo menor.' : ''}</span></label>
        ${this.s.erros.lgpd ? `<span class="ws-e" role="alert">${esc(this.s.erros.lgpd)}</span>` : ''}
        <label class="ws-ck"><input type="checkbox" name="promo"${f.promo ? ' checked' : ''}><span>Quero receber novidades e promoções do Parque Novo Mato Grosso por e-mail e WhatsApp. <small>Opcional. Dá para cancelar quando quiser.</small></span></label>
        </fieldset>
        <button class="ws-b">Salvar e escolher a sessão</button>
        <button type="button" class="ws-link" data-ir="cpf">Voltar</button>
      </form>`;
  }

  tSessao() {
    const db = ler(), c = db.config, s = this.s, p = this.pessoa;
    const tipos = [
      ['comp', 'Dividir a hora', `${preco(c.preco)}`, `Por pessoa. Sessão de 1 hora compartilhada (com até ${c.vagas} pessoas). Cada um anda 20 min.`],
      ['solo', 'O lago só meu', `${preco(c.precoSolo)}`, `A hora inteira para você ou seu grupo de até ${c.vagas} pessoas.`],
    ];
    const datas = proximasDatas(c, agoraCuiaba().dataISO).filter((d) => horasDoDia(c).some((h) => !situacao(db, d, h).encerrado)).slice(0, 9);
    const dia = s.data ? nomeDia(s.data) : null;
    return `
      <div class="ws-col">
      <div class="ws-conta">
        <div class="ws-conta-eu"><span aria-hidden="true">${esc(um(p.nome)[0] || '')}</span><div><strong>Olá, ${esc(um(p.nome))}</strong><small>${esc(nomeBonito(p.nome))}</small></div>
          <button type="button" class="ws-mini" data-editar>Editar cadastro</button></div>
        ${this.minhas(db)}
      </div>
      <p class="ws-ey">Lago 2D</p>
      <h2>Como você quer andar?</h2>
      ${s.msg ? `<p class="ws-aviso err" role="alert">${esc(s.msg)}</p>` : ''}
      <div class="ws-ops">${tipos.map(([id, n, v, t]) => `<button type="button" class="ws-op${s.tipo === id ? ' on' : ''}" data-tipo="${id}" aria-pressed="${s.tipo === id}"><span><strong>${n}</strong><b>${v}</b></span><small>${t}</small></button>`).join('')}</div>
      <p class="ws-p ws-obs"><strong>Obs.:</strong> ${OBS}</p>
      ${s.tipo ? `<div class="ws-qtd"><div><strong id="ws-qtd-t">Quantas pessoas vão andar?</strong><small>${s.tipo === 'solo' ? `Até ${c.vagas}. Vocês dividem a hora como quiserem.` : 'Cada pessoa ocupa uma vaga e anda 20 min.'}</small></div>
        <div class="ws-step" role="group" aria-labelledby="ws-qtd-t"><button type="button" data-n="-1" aria-label="Menos uma pessoa"${s.n > 1 ? '' : ' disabled'}>−</button><output aria-live="polite">${s.n}</output><button type="button" data-n="1" aria-label="Mais uma pessoa"${s.n < c.vagas ? '' : ' disabled'}>+</button></div></div>
        ${s.n === 1 ? `<label class="ws-ck ws-eu"><input type="checkbox" name="eu"${s.eu ? ' checked' : ''}><span><strong>Sou eu quem vai andar</strong><small>${s.eu ? 'Desmarque se a reserva é para outra pessoa, como um filho.' : 'A reserva é para outra pessoa. Você informa os dados dela no próximo passo.'}</small></span></label>` : ''}
      <h3>Escolha o dia</h3>
      <div class="ws-dias">${datas.map((d) => { const x = nomeDia(d), ok = horasDoDia(c).some((h) => cabe(db, d, h, s.tipo, s.n)); return `<button type="button" data-dia="${d}" class="${s.data === d ? 'on' : ''}" aria-pressed="${s.data === d}"${ok ? '' : ' disabled'}><span>${x.longo}</span><strong>${x.dia} ${x.mes}</strong></button>`; }).join('')}</div>` : '<p class="ws-p">Escolha uma das opções para ver os dias e horários.</p>'}
      ${s.tipo && s.data ? `<h3>Horários de ${dia.longo.toLowerCase()}, ${dia.dia} ${dia.mes}</h3>
      <p class="ws-p ws-cola">Toque para colocar no carrinho. Pode escolher mais de um, até em dias diferentes.</p>
      <div class="ws-horas">${horasDoDia(c).map((h) => {
        const x = situacao(db, s.data, h), ok = cabe(db, s.data, h, s.tipo, s.n), meu = this.ehMinha(db, s.data, h), sel = this.noCart(s.data, h) >= 0;
        const t = sel ? 'No carrinho' : meu ? 'Você já reservou' : ok ? (s.tipo === 'solo' ? 'Livre' : x.livres === 1 ? '1 vaga' : `${x.livres} vagas`) : x.livres > 0 ? (s.tipo === 'solo' ? 'Já tem gente' : x.livres === 1 ? 'Só 1 vaga' : `Só ${x.livres} vagas`) : 'Indisponível';
        return `<button type="button" data-hora="${h}" class="${sel ? 'on' : ''}" aria-pressed="${sel}"${sel || (ok && !meu) ? '' : ' disabled'}><strong>${faixa(h)}</strong><span>${t}</span></button>`;
      }).join('')}</div>` : ''}
      </div>
      ${this.carrinho(p)}`;
  }

  minhas(db) {
    const hoje = agoraCuiaba().dataISO, cods = [...new Set(db.reservas.filter((r) => r.cpf && r.cpf === soDigitos(this.s.cpf) && r.status !== 'cancelada' && r.data >= hoje).map((r) => r.codigo))];
    return cods.length ? `<div class="ws-minhas"><strong>Suas reservas</strong><div>${cods.map((c) => `<button type="button" class="ws-mini" data-ver="${esc(c)}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20v1"/></svg>${esc(c)} · Ver QR Code</button>`).join('')}</div></div>` : '';
  }

  carrinho(p) {
    const s = this.s, k = this.conta(), n = k.itens.length;
    return `<section class="ws-cart" aria-label="Seu carrinho">
      <h3>Seu carrinho</h3>
      ${n ? `<ul>${k.itens.map((i) => `<li><div><strong>${quando(i)}</strong><small>${nomeTipo(i.tipo)} · ${pessoas(s.n)}</small></div><b>${preco(i.cheio)}</b><button type="button" data-tira="${i.data}|${i.hora}" aria-label="Tirar ${quando(i)} do carrinho">Tirar</button></li>`).join('')}</ul>` : '<p>Nenhum horário escolhido ainda.</p>'}
      <form data-form="cupom" class="ws-cupom" novalidate>
        <label for="ws-cupom">Cupom</label>
        <div><input id="ws-cupom" name="cupom" value="${esc(s.cupom)}" placeholder="Tem um cupom?" autocomplete="off" autocapitalize="characters"${n ? '' : ' disabled'}><button${n ? '' : ' disabled'}>${s.cupomOk ? 'Tirar' : 'Aplicar'}</button></div>
        <p role="status">${!n ? 'Escolha o horário primeiro.' : esc(s.cupomMsg) || (DEMO ? `Exemplo: ${esc(ler().config.cupom.codigo)}.` : '')}</p>
      </form>
      ${n ? `<dl>${k.desc ? `<div><dt>Subtotal</dt><dd>${formatarBRL(k.sub)}</dd></div><div><dt>Desconto</dt><dd>− ${formatarBRL(k.desc)}</dd></div>` : ''}<div class="tot"><dt>Total</dt><dd>${formatarBRL(k.total)}</dd></div></dl>
      <p>A confirmação vai para ${esc(p.email)} e ${esc(formatarWhats(p.whatsapp))}.</p>` : ''}
      <button type="button" class="ws-b" data-termo${n ? '' : ' disabled'}>${this.pedeQuem ? 'Continuar: quem vai andar' : 'Continuar para o termo'}</button>
      ${n ? '' : '<p class="c">Escolha um horário para continuar.</p>'}
    </section>`;
  }

  tQuem() {
    const s = this.s, p = this.pessoa, R = this.respPadrao(p), outros = this.outros, e = s.erros;
    const sel = (i, k, rot, val, ops) => `<div class="ws-f"><label for="ws-g${i}_${k}">${rot}</label><select id="ws-g${i}_${k}" data-g="${i}" data-k="${k}"${e[`g${i}_${k}`] ? ' aria-invalid="true"' : ''}>${ops.map(([v, t]) => `<option value="${esc(v)}"${val === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${e[`g${i}_${k}`] ? `<span class="ws-e" role="alert">${esc(e[`g${i}_${k}`])}</span>` : ''}</div>`;
    return `
      <p class="ws-ey">Lago 2D</p>
      <h2>Quem vai andar?</h2>
      <p class="ws-p">A reserva é para ${pessoas(s.n)}. Preencha os dados de cada uma como estão no documento. Assim o termo já sai pronto e, na chegada, é só assinar.</p>
      ${DEMO ? '<div class="ws-ex"><span>Preencher com exemplo:</span><button type="button" data-exg>Família de exemplo</button></div>' : ''}
      <form class="ws-card" data-form="quem" novalidate>
        <label class="ws-ck ws-eu"><input type="checkbox" name="eu"${s.eu ? ' checked' : ''}><span><strong>${esc(p.nome)}</strong><small>${s.eu ? 'Vai andar. Desmarque se a reserva é só para outras pessoas.' : 'Não vai andar. Só está fazendo a reserva.'}</small></span></label>
        ${outros.map((g, i) => { const menor = this.ehMenor(g); return `<fieldset class="ws-gente"><legend>${s.n === 1 ? 'Quem vai andar' : `Pessoa ${i + (s.eu ? 2 : 1)}`}</legend>
          ${this.campo(`g${i}_nome`, 'Nome completo', g.nome, `data-g="${i}" data-k="nome" autocomplete="off"`)}
          <div class="ws-2">
            ${this.campo(`g${i}_nascimento`, 'Nascimento', g.nascimento, `data-g="${i}" data-k="nascimento" type="date" max="${agoraCuiaba().dataISO}"`)}
            ${this.campo(`g${i}_cpf`, menor ? 'CPF do menor (se tiver)' : 'CPF', formatarCPF(g.cpf), `data-g="${i}" data-k="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"`)}
          </div>
          ${menor ? `<fieldset class="ws-resp"><legend>Menor de 18 anos</legend>
            <p class="ws-p">O pai, a mãe ou o responsável legal vem junto e assina o termo na chegada.</p>
            ${sel(i, 'resp', 'Quem é o responsável', g.resp, [['eu', R], ['outro', 'Outra pessoa']])}
            ${g.resp === 'outro' ? `${this.campo(`g${i}_resp_nome`, 'Nome completo do responsável', g.resp_nome, `data-g="${i}" data-k="resp_nome" autocomplete="off"`)}
            ${this.campo(`g${i}_resp_cpf`, 'CPF do responsável', formatarCPF(g.resp_cpf), `data-g="${i}" data-k="resp_cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off"`)}` : ''}
            ${sel(i, 'resp_parentesco', 'Parentesco', g.resp_parentesco, [['', 'Selecione'], ...PARENTESCOS.map((o) => [o, o])])}
          </fieldset>` : ''}
        </fieldset>`; }).join('')}
        <div class="ws-assina"><strong>O termo é assinado no parque</strong><p>No check-in, o instrutor entrega o termo impresso. Cada adulto assina o seu. Pelos menores, assina o responsável.</p></div>
        <button class="ws-b">Continuar para o termo</button>
        <button type="button" class="ws-link" data-ir="sessao">Voltar e mudar o horário</button>
      </form>`;
  }

  validarQuem() {
    const e = {}, hoje = agoraCuiaba().dataISO, usados = this.euAndo ? [soDigitos(this.s.cpf)] : [];
    this.outros.forEach((g, i) => {
      if (!doisNomes(g.nome)) e[`g${i}_nome`] = 'Informe nome e sobrenome.';
      const idade = idadeEm(g.nascimento, hoje);
      if (idade === null || idade < 0 || idade > 110) e[`g${i}_nascimento`] = 'Informe a data de nascimento.';
      else if (idade < IDADE_MIN) e[`g${i}_nascimento`] = `O Wake Park recebe a partir de ${IDADE_MIN} anos.`;
      else if (idade < 18) {
        if (g.resp === 'outro') {
          if (!doisNomes(g.resp_nome)) e[`g${i}_resp_nome`] = 'Informe nome e sobrenome do responsável.';
          if (!cpfValido(g.resp_cpf)) e[`g${i}_resp_cpf`] = 'CPF inválido. Confira os números.';
        }
        if (!g.resp_parentesco) e[`g${i}_resp_parentesco`] = 'Selecione o parentesco.';
      }
      // CPF: obrigatório para adulto, opcional para menor. Não pode repetir na mesma reserva.
      const c = soDigitos(g.cpf);
      if (c ? !cpfValido(c) : idade !== null && idade >= 18) e[`g${i}_cpf`] = 'CPF inválido. Confira os números.';
      else if (c && usados.includes(c)) e[`g${i}_cpf`] = 'Esse CPF já está nesta reserva.';
      if (c) usados.push(c);
    });
    return e;
  }

  tTermo() {
    const p = this.pessoa, s = this.s, gente = this.andam(p), grupo = gente.length > 1, menor = !grupo && !!gente[0].resp_nome, temMenor = gente.some((g) => g.resp_nome), outro = !grupo && !menor && !gente[0].eu, euVou = gente.some((g) => g.eu);
    return `
      <h2>Termo de conhecimento de risco</h2>
      <p class="ws-p">${menor ? `${esc(um(gente[0].resp_nome))}, leia o termo antes de reservar para ${esc(um(gente[0].nome))}.` : grupo ? `${esc(um(p.nome))}, leia o termo e passe as regras para quem vai com você: ${lista(gente.filter((g) => !g.eu).map((g) => esc(um(g.nome))))}.` : outro ? `${esc(um(p.nome))}, leia o termo e passe as regras para ${esc(um(gente[0].nome))}.` : `${esc(um(p.nome))}, leia o termo antes de entrar na água.`}</p>
      <form class="ws-card" data-form="termo" novalidate>
        <h3>Cable Park, Lago 2D</h3>
        <div class="ws-termo" tabindex="0" role="region" aria-label="Texto do termo de conhecimento de risco">
          ${termoTexto(0, TERMO.length)}
          <p><b>${TERMO_IMG_T}:</b> Autorizo ou não autorizo ${TERMO_IMG} A escolha é feita logo abaixo.</p>
        </div>
        <p class="ws-nota">Role o quadro para ler o termo inteiro. Versão ${TERMO_VERSAO}.</p>
        <fieldset class="ws-aceites"><legend>Seus aceites</legend>
        <label class="ws-ck"><input type="checkbox" name="li"${s.li ? ' checked' : ''}${s.erros.li ? ' aria-invalid="true"' : ''}><span><strong>Li e aceito o termo de conhecimento de risco.</strong>${menor ? ' Autorizo a participação do menor e expliquei a ele os riscos e as regras.' : grupo ? ' Vou passar as regras para o grupo.' : outro ? ' Vou passar as regras para quem vai andar.' : ''}</span></label>
        ${s.erros.li ? `<span class="ws-e" role="alert">${esc(s.erros.li)}</span>` : ''}
        <label class="ws-ck"><input type="checkbox" name="dados"${s.dados ? ' checked' : ''}${s.erros.dados ? ' aria-invalid="true"' : ''}><span><strong>Autorizo o uso dos dados (item 11).</strong> Somente para cadastro, segurança, atendimento de emergência, seguro e obrigações legais.${grupo ? ' Informei os dados das outras pessoas com a autorização delas.' : outro ? ' Informei os dados de quem vai andar com a autorização dele.' : ''}</span></label>
        ${s.erros.dados ? `<span class="ws-e" role="alert">${esc(s.erros.dados)}</span>` : ''}
        ${euVou ? `<label class="ws-ck"><input type="checkbox" name="imagem"${s.imagem ? ' checked' : ''}><span><strong>Autorizo o uso de imagem (item 12).</strong> Opcional, não impede a participação.${grupo ? ' Vale para você. As outras pessoas marcam no termo impresso.' : ''}</span></label>` : '<p class="ws-nota">O uso de imagem (item 12) é opcional. Cada pessoa marca no termo impresso, na chegada.</p>'}
        </fieldset>
        <div class="ws-assina"><strong>A assinatura é na chegada</strong><p>O aceite aqui vale como "li e aceito". ${menor ? `${esc(gente[0].resp_nome)} assina o termo impresso no check-in, antes de ${esc(um(gente[0].nome))} entrar na água. O termo já vem com os dados dos dois.` : grupo ? `No check-in, cada pessoa recebe o termo impresso com o nome e os dados dela. Cada adulto assina o seu.${temMenor ? ' Pelos menores, assina o responsável.' : ''}` : outro ? `No check-in, ${esc(um(gente[0].nome))} recebe o termo impresso com o nome e os dados e assina antes de entrar na água.` : 'No check-in, você recebe o termo impresso com seu nome e seus dados e assina antes de entrar na água.'} A ficha de saúde e o contato de emergência são preenchidos na hora.</p></div>
        <button class="ws-b">Ir para o pagamento</button>
        <button type="button" class="ws-link" data-ir="${this.pedeQuem ? 'quem' : 'sessao'}">${this.pedeQuem ? 'Voltar' : 'Voltar e mudar o horário'}</button>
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
        <p class="ws-p">Lago 2D, para ${lista(this.andam(p).map((g) => esc(g.nome)))}</p>
        <dl class="ws-dl sem">${k.itens.map((i) => `<div><dt><strong>${quando(i)}</strong><br>${nomeTipo(i.tipo)} · ${pessoas(s.n)}</dt><dd>${formatarBRL(i.cheio)}</dd></div>`).join('')}${k.desc ? `<div><dt>Cupom ${esc(s.cupom)}</dt><dd>− ${formatarBRL(k.desc)}</dd></div>` : ''}</dl>
        <div class="ws-total"><span>Total</span><strong>${formatarBRL(k.total)}</strong></div>
      </div>
      <h3>Como você quer pagar?</h3>
      <div class="ws-ops">${this.formas().map(([id, n, t, ok]) => `<button type="button" class="ws-op${s.forma === id ? ' on' : ''}" data-forma="${id}" aria-pressed="${s.forma === id}"${ok ? '' : ' disabled'}><span><strong>${n}</strong></span><small>${t}</small></button>`).join('')}</div>
      <button type="button" class="ws-b" data-pagar>${{ pix: 'Pagar com Pix', cartao: 'Pagar com cartão' }[s.forma]}</button>
      <button type="button" class="ws-link" data-ir="termo">Voltar</button>`;
  }

  tAsaas() {
        return `
      <h2>Pagamento</h2>
      <div class="ws-card">
        ${B.real ? `<p class="ws-aviso">Reserva <strong>${esc(this.s.pedido || '')}</strong> guardada por 15 minutos, esperando o pagamento. Depois disso, os horários voltam para a agenda.</p>` : ''}
        <p class="ws-aviso">Pagamento ainda em simulação. Nada é cobrado e nenhum dado de pagamento é pedido.</p>
        <p class="ws-p">Quando a conta do parque no Asaas estiver ligada, aqui abre a página segura do Asaas para pagar ${formatarBRL(this.conta().total)}. Depois de pagar, a pessoa volta para cá com a reserva confirmada.</p>
        <button type="button" class="ws-b" data-aprovar>Simular pagamento aprovado</button>
        <button type="button" class="ws-link" data-ir="pagamento">Cancelar e voltar</button>
      </div>`;
  }

  tPronto() {
    const rs = ler().reservas.filter((x) => x.codigo === this.s.codigo && x.status !== 'cancelada'), r = rs[0], p = this.pessoa, horas = horasDe(rs), gente = genteDe(rs), menor = gente.some((g) => g.resp_nome), grupo = gente.length > 1;
    const zap = soDigitos((p || r).whatsapp || '').length === 11 ? `55${soDigitos((p || r).whatsapp)}` : '';
    const txt = `Wake Park, Lago 2D\nParque Novo Mato Grosso\nReserva ${r.codigo}\n${horas.map(quando).join('\n')}\n${gente.map((g) => g.nome).join(', ')}\nChegue 20 minutos antes, no Complexo Sunset, com documento com foto. Informe o número da reserva na chegada.`;
    return `
      <div class="ws-f1"><p class="ws-ey">${semCobranca(this.s.codigo) ? 'Reserva confirmada' : 'Pagamento confirmado'}</p>
      <h2 class="ws-t1">Tá marcado, ${esc(um((p || r).nome))}</h2></div>
      <div class="ws-card">
        <div class="ws-qr">${qrSVG(linkCheckin(rs), `QR Code da reserva ${r.codigo}`)}<div><small>Número da reserva</small><strong class="ws-cod">${esc(r.codigo)}</strong><p class="ws-p">Mostre o QR Code ou diga o número na chegada.</p></div></div>
        <dl class="ws-dl">
          ${horas.map((x) => `<div><dt>${nomeTipo(x.tipo)}</dt><dd>${quando(x)}</dd></div>`).join('')}
          <div><dt>Pista</dt><dd>Lago 2D</dd></div>
          <div><dt>Quem anda</dt><dd>${gente.map((g) => `${esc(g.nome)}${g.resp_nome ? `<br><small>Responsável: ${esc(g.resp_nome)}</small>` : ''}`).join('<br>')}</dd></div>
          <div><dt>${semCobranca(this.s.codigo) ? 'Valor' : 'Valor pago'}</dt><dd>${formatarBRL(rs.reduce((t, x) => t + x.valor, 0))} (${semCobranca(this.s.codigo) ? 'sem cobrança por enquanto' : esc(r.forma)})</dd></div>
        </dl>
      </div>
      <div class="ws-f2"><h3>No dia</h3>
      <p class="ws-p">Chegue 20 minutos antes, no Complexo Sunset, com documento com foto e este QR Code. O instrutor faz o check-in e entrega o termo impresso para assinar.${grupo ? ' Cada adulto assina o seu.' : ''}${menor ? ' O responsável precisa ir junto para assinar pelo menor.' : ''}</p>
      <a class="ws-b" target="_blank" rel="noopener" href="https://wa.me/${zap}?text=${encodeURIComponent(txt)}">Mandar pro meu WhatsApp</a>
      <button type="button" class="ws-b sec" data-pdf>Salvar em PDF ou imprimir</button>
      <button type="button" class="ws-link ws-fim-l" data-nova>Reservar outra hora</button></div>`;
  }

  validarCadastro() {
    const f = this.s.f, e = {};
    if (!doisNomes(f.nome)) e.nome = 'Informe nome e sobrenome.';
    if (!cpfValido(f.cpf)) e.cpf = 'CPF inválido. Confira os números.';
    const idade = idadeEm(f.nascimento, agoraCuiaba().dataISO);
    if (idade === null || idade < 0 || idade > 110) e.nascimento = 'Informe a data de nascimento.';
    else if (idade < IDADE_MIN) e.nascimento = `O Wake Park recebe a partir de ${IDADE_MIN} anos.`;
    if (soDigitos(f.whatsapp).length !== 11) e.whatsapp = 'Informe o celular com DDD.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'E-mail inválido.';
    if (this.ehMenor(f)) {
      if (!doisNomes(f.resp_nome)) e.resp_nome = 'Informe nome e sobrenome do responsável.';
      if (B.real && !soDigitos(f.resp_cpf) && this.pessoa?.tem_resp && soDigitos(f.cpf) === soDigitos(this.s.cpf)) { /* o banco mantém o CPF do responsável já cadastrado */ }
      else if (!cpfValido(f.resp_cpf)) e.resp_cpf = 'CPF inválido. Confira os números.';
      else if (soDigitos(f.resp_cpf) === soDigitos(f.cpf)) e.resp_cpf = 'Use o CPF do responsável, não o do menor.';
      if (!f.resp_parentesco) e.resp_parentesco = 'Selecione o parentesco.';
    }
    if (!f.lgpd) e.lgpd = 'Marque que você leu e aceita o uso dos seus dados.';
    return e;
  }

  erro(erros) { this.s.erros = erros; this.pintar(false); const i = $(this, '[aria-invalid="true"]') || $(this, '.ws-e'); if (i) { i.focus?.(); i.scrollIntoView({ block: 'center' }); } }

  aprovar() {
    const db = ler(), s = this.s, p = this.pessoa, cpf = soDigitos(s.cpf);
    const k = this.conta(), gente = this.andam(p), ruins = k.itens.filter((i) => !cabe(db, i.data, i.hora, i.tipo, s.n));
    if (ruins.length) return this.ir('sessao', { cart: s.cart.filter((i) => !ruins.some((x) => x.data === i.data && x.hora === i.hora)), msg: `Alguém ocupou antes: ${ruins.map(quando).join('; ')}. Tiramos do carrinho.` });
    const c = codigo(db);
    let q = 0;
    // Uma linha por pessoa em cada hora. Na hora exclusiva o valor fica na primeira pessoa.
    k.itens.forEach((i) => gente.forEach((g, j) => db.reservas.push({ id: `${c}-${++q}`, codigo: c, cpf, nome: g.nome, por: g.eu ? '' : p.nome, doc: g.doc, nascimento: g.nascimento, resp_nome: g.resp_nome, resp_cpf: g.resp_cpf, resp_par: g.resp_par, resp_tel: g.resp_tel, tel: g.tel, email: g.email, aceite_por: p.nome, whatsapp: p.whatsapp, data: i.data, hora: i.hora, tipo: i.tipo, valor: i.tipo === 'solo' ? (j ? 0 : i.valor) : Math.round(i.valor / gente.length), cupom: s.cupomOk ? s.cupom : '', status: 'paga', forma: { pix: 'Pix', cartao: 'Cartão' }[s.forma], termo_em: s.termo_em, termo_versao: TERMO_VERSAO, dados: s.dados, imagem: g.eu ? s.imagem : null })));
    gravar(db);
    this.ir('pronto', { codigo: c });
  }

  ligar() {
    const s = this.s, on = (q, ev, fn) => this.querySelectorAll(q).forEach((el) => el.addEventListener(ev, (e) => fn(el, e)));
    on('[data-ir]', 'click', (b) => {
      if (b.dataset.ir === 'cadastro') { s.f = { ...vazio().f, cpf: soDigitos(s.cpf) }; }
      // Desistiu na tela do pagamento: solta as vagas que estavam guardadas
      if (B.real && s.tela === 'asaas' && s.pedido) { B.desistir(s.pedido); s.pedido = ''; }
      this.ir(b.dataset.ir);
    });
    on('[data-sair-teste]', 'click', () => B.sairDoTeste());
    on('[data-form="entrar"]', 'submit', async (_, e) => {
      e.preventDefault();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s.nasc || '') || soDigitos(s.whatsapp).length !== 11) { s.msg = 'Informe a data de nascimento e o celular com DDD.'; return this.pintar(false); }
      this.espera(true); const er = await B.entrar(soDigitos(s.cpf), s.nasc, s.whatsapp); this.espera(false);
      if (!er) return this.aposEntrar();
      s.msg = er === 'WAKE_NAO_CONFERE' ? 'Os dados não conferem com o cadastro deste CPF. Confira ou faça o cadastro.' : er === 'WAKE_ESPERE' ? 'Muitas tentativas seguidas. Espere 15 minutos e tente de novo.' : (B.msg || 'Não deu para entrar agora. Tente de novo.');
      this.pintar(false);
    });
    on('[data-3d]', 'click', (b) => { const f = b.parentElement; f.classList.add('m3'); f.innerHTML = `<iframe src="${b.dataset["3d"]}" title="Mapa 3D do parque, com o Wake Park em destaque" allow="fullscreen" loading="lazy"></iframe>`; });
    on('[data-form="cpf"]', 'submit', async (_, e) => {
      e.preventDefault();
      if (!cpfValido(s.cpf)) return this.erro({ cpf: 'CPF inválido. Confira os números.' });
      if (!B.pronto) { this.espera(true); await B.iniciar(TERMO_VERSAO); this.espera(false); }
      if (B.real) return this.entrarReal();
      if (!DEMO) return this.erro({ cpf: B.aviso || 'As reservas online ainda não estão abertas.' });
      if (this.pessoa && this.pessoa.aceite_dados?.versao !== PRIV_VERSAO) { s.f = { ...vazio().f, ...this.pessoa, lgpd: false }; return this.ir('cadastro', { msg: 'Confira seus dados e aceite o uso dos dados para continuar.' }); }
      if (this.pessoa) return this.ir('sessao', sessaoNova());
      s.f = { ...vazio().f, cpf: soDigitos(s.cpf) };
      this.ir('cadastro', { msg: 'Não achamos cadastro com esse CPF. Preencha abaixo, é rápido.' });
    });
    const alvo = s.tela === 'cadastro' ? s.f : s;
    on('input:not([type=checkbox]):not([data-g])', 'input', (i) => {
      if (/cpf$/.test(i.name)) i.value = formatarCPF(i.value);
      if (i.name === 'whatsapp') i.value = formatarWhats(i.value);
      const antes = s.tela === 'cadastro' && this.ehMenor(s.f);
      alvo[i.name] = i.value;
      if (i.name === 'nascimento' && antes !== this.ehMenor(s.f) && Number(i.value.slice(0, 4)) > 1900) { this.pintar(false); $(this, '#ws-nascimento').focus(); }
    });
    on('select:not([data-g])', 'change', (i) => { s.f[i.name] = i.value; });
    // Outras pessoas da reserva
    on('input[data-g]', 'input', (i) => {
      const g = s.grupo[Number(i.dataset.g)], k = i.dataset.k;
      if (/cpf$/.test(k)) i.value = formatarCPF(i.value);
      const antes = this.ehMenor(g);
      g[k] = i.value;
      if (k === 'nascimento' && antes !== this.ehMenor(g) && Number(i.value.slice(0, 4)) > 1900) this.manter(`#${i.id}`);
    });
    on('select[data-g]', 'change', (i) => { const id = `g${i.dataset.g}_${i.dataset.k}`, tinha = !!s.erros[id]; s.grupo[Number(i.dataset.g)][i.dataset.k] = i.value; delete s.erros[id]; if (i.dataset.k === 'resp' || tinha) this.manter(`#${i.id}`); });
    on('[data-exg]', 'click', () => {
      const par = this.ehMenor(this.pessoa) ? this.pessoa.resp_parentesco : 'Mãe';
      const ex = [{ nome: 'Rafael Souza Lima', cpf: '28491736573', nascimento: '1992-09-02' }, { nome: 'Bia Souza Lima', cpf: '73164025807', nascimento: '2016-05-21', resp_parentesco: par }, { nome: 'Theo Souza Lima', cpf: '64027591399', nascimento: '2013-11-08', resp_parentesco: par }];
      const k = this.outros.length;
      (k === 1 ? [ex[1]] : ex).slice(0, k).forEach((x, i) => { s.grupo[i] = { ...novaPessoa(), ...x }; });
      s.erros = {}; this.pintar(false);
    });
    on('[data-form="quem"]', 'submit', (_, e) => {
      e.preventDefault();
      const er = this.validarQuem();
      if (Object.keys(er).length) return this.erro(er);
      this.ir('termo');
    });
    on('[data-n]', 'click', (b) => {
      const db = ler(), n = Math.min(db.config.vagas, Math.max(1, s.n + Number(b.dataset.n)));
      const fora = s.cart.filter((i) => !cabe(db, i.data, i.hora, i.tipo, n));
      Object.assign(s, { n, li: false, dados: false, cart: s.cart.filter((i) => !fora.includes(i)), msg: fora.length ? `Não cabem ${n} pessoas em: ${fora.map(quando).join('; ')}. Tiramos do carrinho.` : '' });
      if (n === 1) s.eu = true;
      this.pintar(false); ($(this, `[data-n="${b.dataset.n}"]:not(:disabled)`) || $(this, '[data-n]:not(:disabled)'))?.focus({ preventScroll: true });
    });
    on('input[type=checkbox]', 'change', (i) => { alvo[i.name] = i.checked; if (i.name === 'eu') { s.erros = {}; return this.manter('[name=eu]'); } if (s.erros[i.name]) { delete s.erros[i.name]; this.manter(`[name=${i.name}]`); } });
    on('[data-ex]', 'click', (b) => { s.f = { ...vazio().f, ...EXEMPLO[b.dataset.ex] }; s.erros = {}; this.pintar(false); });
    on('[data-form="cadastro"]', 'submit', (_, e) => {
      e.preventDefault();
      const er = this.validarCadastro();
      if (Object.keys(er).length) return this.erro(er);
      const db = ler(), cpf = soDigitos(s.f.cpf), f = { ...s.f, cpf, nome: nomeBonito(s.f.nome), email: s.f.email.trim(), resp_nome: nomeBonito(s.f.resp_nome) };
      if (!this.ehMenor(f)) Object.assign(f, { resp_nome: '', resp_cpf: '', resp_parentesco: '' });
      if (B.real) return this.salvarReal(f, soDigitos(s.cpf) === cpf ? { li: false, dados: false } : sessaoNova());
      const ja = db.pessoas[cpf]?.aceite_dados;
      f.aceite_dados = ja && ja.versao === PRIV_VERSAO ? ja : { versao: PRIV_VERSAO, em: new Date().toISOString() };
      delete f.lgpd;
      db.pessoas[cpf] = f; gravar(db);
      this.ir('sessao', soDigitos(s.cpf) === cpf ? { cpf, li: false, dados: false } : { ...sessaoNova(), cpf });
    });
    on('[data-editar]', 'click', () => { s.f = { ...this.pessoa, lgpd: this.pessoa.aceite_dados?.versao === PRIV_VERSAO }; this.ir('cadastro'); });
    on('[data-tipo]', 'click', (b) => { s.tipo = b.dataset.tipo; s.msg = ''; this.manter(`[data-tipo="${s.tipo}"]`); });
    on('[data-dia]', 'click', (b) => { s.data = b.dataset.dia; this.manter(`[data-dia="${s.data}"]`); });
    on('[data-hora]', 'click', (b) => {
      const h = Number(b.dataset.hora), i = this.noCart(s.data, h);
      if (i >= 0) s.cart.splice(i, 1); else s.cart.push({ data: s.data, hora: h, tipo: s.tipo });
      s.msg = ''; this.manter(`[data-hora="${h}"]`);
    });
    on('[data-tira]', 'click', (b) => { const [d, h] = b.dataset.tira.split('|'); s.cart.splice(this.noCart(d, Number(h)), 1); this.manter('.ws-cart [data-tira]'); });
    on('[data-form="cupom"]', 'submit', async (_, e) => {
      e.preventDefault();
      const c = ler().config.cupom;
      if (s.cupomOk) Object.assign(s, { cupom: '', cupomOk: false, cupomMsg: '' });
      else if (B.real) {
        s.cupom = s.cupom.trim().toUpperCase();
        if (!s.cupom) s.cupomMsg = 'Digite o código do cupom.';
        else { this.espera(true); const r = await B.cupom(s.cupom); this.espera(false); s.cupomOk = r.ok; s.cupomMsg = r.ok ? `Cupom aplicado: ${r.pct}% de desconto.` : r.msg; }
      } else {
        s.cupom = s.cupom.trim().toUpperCase();
        s.cupomOk = !!s.cupom && s.cupom === c.codigo;
        s.cupomMsg = s.cupomOk ? `Cupom aplicado: ${c.pct}% de desconto.` : s.cupom ? 'Cupom não encontrado. Confira o código.' : 'Digite o código do cupom.';
      }
      this.manter('#ws-cupom');
    });
    on('#ws-cupom', 'input', (i) => { if (s.cupomOk) { Object.assign(s, { cupomOk: false, cupomMsg: '' }); this.manter('#ws-cupom'); } });
    on('[data-ver]', 'click', (b) => this.ir('pronto', { codigo: b.dataset.ver }));
    on('[data-termo]', 'click', () => this.ir(this.pedeQuem ? 'quem' : 'termo'));
    on('[data-form="termo"]', 'submit', (_, e) => {
      e.preventDefault();
      const er = {};
      if (!s.li) er.li = 'Marque que você leu e aceita o termo.';
      if (!s.dados) er.dados = 'Marque a autorização do uso dos dados.';
      if (Object.keys(er).length) return this.erro(er);
      this.ir('pagamento', { termo_em: new Date().toISOString(), forma: 'pix' });
    });
    on('[data-forma]', 'click', (b) => { s.forma = b.dataset.forma; this.manter(`[data-forma="${s.forma}"]`); });
    on('[data-pagar]', 'click', () => (B.real ? this.pedirReal() : this.ir('asaas')));
    on('[data-aprovar]', 'click', () => (B.real ? this.pagarReal() : this.aprovar()));
    on('[data-nova]', 'click', () => (B.real ? this.abrirSessao(sessaoNova()) : this.ir('sessao', sessaoNova())));
    on('[data-pdf]', 'click', () => imprimirVoucher(ler().reservas.filter((x) => x.codigo === s.codigo && x.status !== 'cancelada')));
  }
  manter(sel) { this.pintar(false); $(this, sel)?.focus({ preventScroll: true }); }
}
if (!customElements.get('wake-sessao-teste')) customElements.define('wake-sessao-teste', WakeSessaoTeste);

// ===== Termo impresso: um por pessoa, com os dados da reserva. Assinado à mão no check-in =====
export function termosHTML(rs, dia = '') {
  const chaves = [...new Set(rs.map((r) => `${r.codigo}|${r.nome}`))];
  const cx = (on) => (on ? '(X)' : '(&nbsp;&nbsp;)');
  const v = (x) => (x ? `<b>${esc(x)}</b>` : '');
  const topo = (r, logo) => `<header>${logo ? '<img src="/wake/visual/logo-pb.png" alt="Parque Novo Mato Grosso">' : ''}<div class="tp-tit"><strong>Termo de conhecimento de risco – Cable Park</strong><span>Wake Park · Parque Novo Mato Grosso</span><small>Operação: Aventura Agência de Turismo Ltda</small></div><div class="tp-res"><small>Reserva</small><strong>${esc(r.codigo)}</strong></div></header>`;
  const pe = (r, n) => `<div class="tp-pe"><span>Wake Park · Parque Novo Mato Grosso · Termo versão ${TERMO_VERSAO}</span><span>${esc(r.nome)} · Página ${n} de 2</span></div>`;
  return chaves.map((k) => {
    const meus = rs.filter((r) => `${r.codigo}|${r.nome}` === k).sort((a, b) => a.data.localeCompare(b.data) || a.hora - b.hora), r = meus[0];
    const idade = idadeEm(r.nascimento, r.data), menor = !!r.resp_nome, quem = menor ? r.resp_nome : r.nome, cpf = r.por ? r.doc : r.cpf;
    const tel = r.tel ? formatarWhats(r.tel) : '', par = r.resp_par || '';
    return `<article class="tp">
      <section class="tp-pg">
        ${topo(r, true)}
        <table class="tp-t">
          <tr><td>Data da atividade: ${v(dataBR(dia || r.data))}</td><td>Horário da sessão: ${v(`${meus.map((x) => faixa(x.hora)).join(' e ')} (${nomeTipo(r.tipo).toLowerCase()})`)}</td></tr>
          <tr><td colspan="2">Nome: ${v(r.nome)}</td></tr>
          <tr><td>CPF: ${v(cpf ? formatarCPF(cpf) : '')}</td><td>Data de nascimento: ${v(r.nascimento ? `${dataBR(r.nascimento)}${idade !== null ? ` (${idade} anos)` : ''}` : '')}</td></tr>
          <tr><td>Telefone / WhatsApp: ${v(tel)}</td><td>CEP:</td></tr>
          <tr><td colspan="2">Endereço:</td></tr>
          <tr><td colspan="2">E-mail: ${v(r.email)}</td></tr>
          <tr><td colspan="2">Contato de emergência (nome e telefone):</td></tr>
          <tr><td>Altura: <i></i> Peso:</td><td>Sabe nadar? ${cx()} Sim ${cx()} Não</td></tr>
          <tr><td colspan="2">Experiência no wakeboard: ${cx()} Primeira vez ${cx()} Iniciante ${cx()} Intermediário ${cx()} Avançado</td></tr>
          <tr><td colspan="2">Alguma alergia ou problema cardíaco ou respiratório? ${cx()} Não ${cx()} Sim. Qual?</td></tr>
          <tr><td colspan="2">Problema de coluna, articulação, epilepsia, cirurgia recente ou outro? ${cx()} Não ${cx()} Sim. Qual?</td></tr>
          <tr><td colspan="2">Gestante? ${cx()} Não ${cx()} Sim</td></tr>
        </table>
        <p class="tp-mod">CABLE 2D ${cx(true)} <i></i> CABLE FULL SIZE ${cx()} <i></i> OBSTÁCULOS, só com liberação da equipe ${cx()}</p>
        <div class="tp-tx">${termoTexto(0, 6)}</div>
        ${pe(r, 1)}
      </section>
      <section class="tp-pg">
        ${topo(r, false)}
        <div class="tp-tx">${termoTexto(6, TERMO.length)}
          <p><b>${TERMO_IMG_T}:</b> ${cx(r.imagem === true)} Autorizo ${cx(r.imagem === false)} Não autorizo ${TERMO_IMG}</p></div>
        ${menor ? `<table class="tp-t tp-menor">
          <tr><th colspan="2">Participante menor de 18 anos – preenchido pelo responsável legal</th></tr>
          <tr><td>Responsável legal: ${v(r.resp_nome)}</td><td>CPF: ${v(r.resp_cpf ? formatarCPF(r.resp_cpf) : '')}</td></tr>
          <tr><td>Vínculo: ${cx(par === 'Mãe')} Mãe ${cx(par === 'Pai')} Pai ${cx(/^Tutor/.test(par))} Tutor ou guardião</td><td>Telefone: ${v(r.resp_tel ? formatarWhats(r.resp_tel) : '')}</td></tr>
          <tr><td>Adulto presente no local, se for outra pessoa:</td><td>CPF:</td></tr>
          <tr><td colspan="2">Autorizo a participação do menor identificado neste termo, expliquei a ele os riscos e as regras e confirmo as informações de saúde.</td></tr>
        </table>` : ''}
        <p class="tp-dec">Declaro que li atentamente este termo, recebi as instruções de segurança, tirei minhas dúvidas, que as informações acima são verdadeiras e que aceito todas as condições.</p>
        <p class="tp-loc">Wake Park – Parque Novo Mato Grosso, Cuiabá/MT – Data ${v(dataBR(dia || r.data))}</p>
        <div class="tp-ass">
          <div><span></span><b>Assinatura ${menor ? 'do responsável legal' : 'do participante'}</b><small>${esc(quem)}${menor ? ` (responsável por ${esc(r.nome)})` : ''}</small></div>
          <div><span></span><b>Conferido pela equipe (nome e assinatura)</b><small>${cx()} Documento conferido ${cx()} Instruções dadas</small></div>
        </div>
        ${r.termo_em ? `<p class="tp-on">Aceite no site: ${esc(r.aceite_por || r.nome)}, em ${new Date(r.termo_em).toLocaleDateString('pt-BR', { timeZone: 'America/Cuiaba' })} às ${horaDe(r.termo_em)}.</p>` : ''}
        ${pe(r, 2)}
      </section>
    </article>`;
  }).join('');
}
function imprimirVoucher(rs) {
  if (!rs.length) return;
  const r = rs[0], horas = horasDe(rs), gente = genteDe(rs), menor = gente.some((g) => g.resp_nome);
  let el = document.getElementById('ws-print');
  if (!el) { el = document.createElement('div'); el.id = 'ws-print'; document.body.append(el); }
  el.innerHTML = `<article class="tp vp">
    <header><img src="/wake/visual/logo-pb.png" alt="Parque Novo Mato Grosso"><div class="tp-tit"><strong>Comprovante de reserva</strong><span>Wake Park · Parque Novo Mato Grosso</span></div><div class="tp-res"><small>Reserva</small><strong>${esc(r.codigo)}</strong></div></header>
    <div class="vp-c"><div class="vp-qr">${qrSVG(linkCheckin(rs), `QR Code da reserva ${r.codigo}`)}<small>Mostre este QR Code ou diga o número da reserva na chegada.</small></div>
      <table class="tp-t vp-t">
        ${horas.map((x) => `<tr><td>${nomeTipo(x.tipo)}</td><td><b>${quando(x)}</b></td></tr>`).join('')}
        <tr><td>Pista</td><td><b>Lago 2D</b></td></tr>
        <tr><td>Quem anda</td><td><b>${gente.map((g) => `${esc(g.nome)}${g.resp_nome ? ` (responsável: ${esc(g.resp_nome)})` : ''}`).join('<br>')}</b></td></tr>
        <tr><td>${semCobranca(r.codigo) ? 'Valor' : 'Valor pago'}</td><td><b>${formatarBRL(rs.reduce((t, x) => t + x.valor, 0))} (${semCobranca(r.codigo) ? 'sem cobrança por enquanto' : esc(r.forma)})</b></td></tr>
      </table></div>
    <h4>No dia</h4>
    <ul><li>Chegue 20 minutos antes, no Complexo Sunset.</li><li>Leve documento com foto e este comprovante.</li><li>O instrutor faz o check-in e entrega o termo impresso para assinar.${menor ? ' O responsável precisa ir junto para assinar pelo menor.' : ''}</li><li>A instrução é antes e não conta no seu tempo. São 20 minutos na água para cada pessoa.</li></ul>
    <p class="vp-end">Avenida Parque Novo Mato Grosso, s/n, Cuiabá-MT</p>
  </article>`;
  Promise.all([...el.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : null))).then(() => window.print());
}
function imprimirTermos(rs, dia) {
  let el = document.getElementById('ws-print');
  if (!el) { el = document.createElement('div'); el.id = 'ws-print'; document.body.append(el); }
  el.innerHTML = termosHTML(rs, dia);
  // Espera a logo carregar antes de abrir a impressão
  Promise.all([...el.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : null))).then(() => window.print());
}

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
      ${at.some((r) => r.cpf) ? `<div class="ws-res ws-imp"><span><strong>Termos do dia</strong><br><small>Um por pessoa, já com nome, CPF, sessão, responsável e data. Na chegada, é só assinar.</small></span><button type="button" class="ws-mini ok" data-imp-dia>Imprimir termos do dia</button></div>` : ''}
      <div class="ws-ag">${horasDoDia(c).map((h) => {
        const x = situacao(db, this.dia, h);
        const est = x.bloqueado ? 'Bloqueado' : x.exclusiva ? 'Hora exclusiva' : x.encerrado ? 'Encerrado' : x.livres === 0 ? 'Lotado' : `${x.livres} de ${c.vagas} vagas livres`;
        return `<section><header><strong>${faixa(h)}</strong><span>${est}</span>${x.rs.length ? '' : `<button type="button" class="ws-mini" data-bloq="${h}">${x.bloqueado ? 'Desbloquear' : 'Bloquear'}</button>`}</header>
          ${x.rs.map((r) => `<article><div><strong>${esc(r.nome)}</strong> <span class="ws-st">Pago</span> <span class="ws-st ck-${r.ck || 'nao'}">${ETAPAS[r.ck || '']}</span><br><small>${esc(r.codigo)} · ${r.valor || r.tipo !== 'solo' ? formatarBRL(r.valor) : 'Mesma hora exclusiva'} · ${esc(r.forma)}${r.cupom ? ` · Cupom ${esc(r.cupom)}` : ''}${r.por ? ` · Reserva de ${esc(r.por)}` : r.cpf ? ` · CPF ${esc(mascararCPF(r.cpf))}` : ''}</small><br><small>${r.ck === 'chegou' ? `Termo assinado na chegada${r.resp_nome ? ` por ${esc(r.resp_nome)}` : ''}` : 'Termo impresso: assina na chegada'}</small></div>
            <div class="ws-acoes">${r.cpf ? `<button type="button" class="ws-mini" data-imp="${esc(r.id)}">Imprimir termo</button>` : ''}<button type="button" class="ws-mini" data-canc="${esc(r.id)}">Cancelar</button></div></article>`).join('')}</section>`;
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
    on('[data-imp-dia]', () => imprimirTermos(at.filter((r) => r.cpf), this.dia));
    on('[data-imp]', (b) => { const r = at.find((x) => x.id === b.dataset.imp); if (r) imprimirTermos(at.filter((x) => x.codigo === r.codigo && x.nome === r.nome), this.dia); });
    on('[data-canc]', (b) => { if (confirm('Cancelar esta reserva?')) muda(b.dataset.canc, 'cancelada', 'Reserva cancelada. A vaga voltou para a agenda.'); });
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

  // QR lido pela câmera do celular abre /reservawake#checkin=...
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
    const hoje = agoraCuiaba().dataISO, itens = [['doc', 'Documento com foto conferido'], ...(r.resp_nome ? [['resp', `Responsável presente: ${r.resp_nome}`]] : []), ['termo', r.resp_nome ? `Termo impresso assinado por ${r.resp_nome.split(' ')[0]}` : 'Termo impresso assinado'], ['equip', 'Colete e capacete entregues e fechados']];
    const cancelada = r.status === 'cancelada', ck = r.ck || '', varios = genteDe(rs).length > 1, nDia = genteDe(rs.filter((x) => x.data === r.data && x.status !== 'cancelada')).length;
    return `<section class="ws-card ws-ficha" aria-label="Reserva ${esc(r.codigo)}">
      <div class="ws-ftop"><small>Reserva ${esc(r.codigo)}</small><button type="button" class="ws-link in" data-fechar>Fechar</button></div>
      <h3 tabindex="-1">${esc(r.nome)}</h3>
      ${rs.length > 1 ? `<div class="ws-chips">${rs.map((x) => `<button type="button" class="ws-mini${x.id === r.id ? ' ok' : ''}" data-ficha="${esc(x.id)}" aria-pressed="${x.id === r.id}">${varios ? `${esc(um(x.nome))} · ` : ''}${nomeDia(x.data).dia} ${nomeDia(x.data).mes}, ${x.hora}h${x.ck ? ' ✓' : ''}</button>`).join('')}</div>` : ''}
      <p class="ws-quando">${quando(r)}</p>
      <div class="ws-chips"><span class="ws-st${cancelada ? ' ck-faltou' : ''}">${cancelada ? 'Cancelada' : 'Pago'}</span>${r.resp_nome ? '<span class="ws-st ck-chegou">Menor de idade</span>' : ''}</div>
      ${r.cpf && !cancelada ? `<div class="ws-chips"><button type="button" class="ws-mini" data-imp-um>Imprimir o termo de ${esc(um(r.nome))}</button>${nDia > 1 ? `<button type="button" class="ws-mini" data-imp-res>Imprimir os ${nDia} termos</button>` : ''}</div>` : ''}
      ${r.outro ? '<p class="ws-aviso">Reserva feita em outro aparelho. Enquanto o banco de dados do parque não estiver ligado, os nomes ficam só no aparelho de quem reservou.</p>' : ''}
      ${cancelada ? '<p class="ws-aviso err">Reserva cancelada. Não libere a entrada.</p>' : ck === '' ? `
        ${r.data !== hoje ? `<p class="ws-aviso">Esta sessão é de ${nomeDia(r.data).longo.toLowerCase()}, ${nomeDia(r.data).dia} ${nomeDia(r.data).mes}, não de hoje.</p>` : ''}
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
      <p class="ws-res"><span>Faltam chegar: <strong>${n('')}</strong></span><span>Chegaram: <strong>${n('chegou')}</strong></span>${at.some((x) => x.cpf) ? '<button type="button" class="ws-mini" data-imp-dia>Imprimir termos do dia</button>' : ''}</p>
      ${at.length ? `<div class="ws-ag">${horasDoDia(c).filter((h) => at.some((x) => x.hora === h)).map((h) => { const g = at.filter((x) => x.hora === h); return `<section><header><strong>${faixa(h)}</strong><span>${g[0].tipo === 'solo' ? 'Hora exclusiva' : `${g.length} de ${c.vagas} pessoas`}</span></header>${g.map((x) => { const k = x.ck || ''; return `<article><div><strong>${esc(x.nome)}</strong> <span class="ws-st ck-${k || 'nao'}">${ETAPAS[k]}</span><br><small>${esc(x.codigo)}${x.resp_nome ? ' · Menor de idade' : ''}</small></div><div><button type="button" class="ws-mini${k === '' ? ' ok' : ''}" data-ficha="${esc(x.id)}">${k === '' ? 'Fazer check-in' : 'Abrir'}</button></div></article>`; }).join('')}</section>`; }).join('')}</div>` : '<p class="ws-p">Nenhuma reserva neste dia.</p>'}
    </div>`;
    const on = (q, ev, fn) => this.querySelectorAll(q).forEach((b) => b.addEventListener(ev, (e) => fn(b, e)));
    const rever = () => { this.pintar(); const f = $(this, '.ws-ficha'); if (f) { $(f, 'h3').focus({ preventScroll: true }); f.scrollIntoView({ block: 'start' }); } else $(this, '#wi-cod').focus(); };
    on('[data-form="busca"]', 'submit', (_, e) => { e.preventDefault(); this.abrirCodigo($(this, '#wi-cod').value.trim().toUpperCase()); rever(); });
    on('#wi-dia', 'change', (s) => { this.dia = s.value; this.id_ = ''; this.pintar(); $(this, '#wi-dia').focus(); });
    on('[data-ficha]', 'click', (b) => { this.abrirFicha(ler().reservas.find((x) => x.id === b.dataset.ficha)); this.erroBusca = ''; rever(); });
    on('[data-fechar]', 'click', () => { this.id_ = ''; this.pintar(); });
    // Termo impresso: sai com os dados prontos. O CPF vai só no papel, não aparece nesta tela.
    on('[data-imp-dia]', 'click', () => imprimirTermos(at.filter((x) => x.cpf), this.dia));
    on('[data-imp-um]', 'click', () => imprimirTermos(at.filter((x) => x.codigo === r.codigo && x.nome === r.nome), r.data));
    on('[data-imp-res]', 'click', () => imprimirTermos(at.filter((x) => x.codigo === r.codigo), r.data));
    on('[data-item]', 'change', (i) => { this.lista[i.dataset.item] = i.checked; if (this.erroFicha && ![...this.querySelectorAll('[data-item]')].some((x) => !x.checked)) { this.erroFicha = ''; $(this, '.ws-ficha .ws-e')?.remove(); } });
    on('[data-chegou]', 'click', (b) => {
      if (!b.dataset.chegou.split(',').every((k) => this.lista[k])) { this.erroFicha = 'Confira e marque todos os itens antes de confirmar.'; this.pintar(); $(this, '[data-item]:not(:checked)').focus(); return; }
      const prox = ler().reservas.find((x) => x.codigo === r.codigo && x.data === r.data && x.hora === r.hora && x.id !== r.id && !x.ck && x.status !== 'cancelada');
      if (prox) this.abrirFicha(prox);
      this.mudar(r.id, 'chegou', `Check-in feito: ${r.nome}.${prox ? ` Agora, ${prox.nome}.` : ''}`);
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
