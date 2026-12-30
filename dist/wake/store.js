import { WAKE } from './config.js?v=20261228-3';

export const STORAGE_KEY = 'pnmt_wake_demo_v1';

export const PADROES = {
  config: {
    dias: [6, 0], // sábado e domingo
    inicio: '09:00',
    fim: '17:00',
    duracaoMin: 20,
    vagasPorHorario: 1,
    limitePorHora: 3,
    precoCentavos: 6000,
    antecedenciaMinHoras: 2,
    diasAFrente: 45,
    fullCable: {
      status: 'proxima-fase',
      texto: 'A pista circular, com rampas e obstáculos, entra na próxima fase de operação.',
    },
    instrucoes: 'Chegue 20 minutos antes ao Wake Park (Complexo Sunset) com documento oficial com foto e roupa de banho. Menores de 18 anos devem estar acompanhados do responsável legal que assinou o termo. Apresente o código da reserva na recepção. Pagamento: a definir (nenhuma cobrança é feita neste momento).',
  },
  termo: {
    versao: 'MINUTA-HOMOLOG-01',
    texto:
      '[TEXTO PROVISÓRIO PARA HOMOLOGAÇÃO — o texto definitivo será fornecido pela operação e validado pelo jurídico.]\n\n' +
      'TERMO DE CIÊNCIA DE RISCO — WAKE PARK 2D (VAI E VEM)\n\n' +
      '1. NATUREZA DA ATIVIDADE: Estou ciente de que a prática de wakeboard em sistema de cabo (vai e vem) é uma atividade esportiva aquática que envolve riscos inerentes à água, à velocidade e à movimentação sobre a prancha.\n\n' +
      '2. EQUIPAMENTOS OBRIGATÓRIOS: Comprometo-me a utilizar corretamente o colete salva-vidas, capacete e demais equipamentos fornecidos ou exigidos pela operação durante todo o período na água.\n\n' +
      '3. ORIENTAÇÕES DA EQUIPE: Comprometo-me a seguir todas as instruções de segurança, posicionamento, entrada e saída da água transmitidas pelos operadores do Wake Park.\n\n' +
      '4. CONDIÇÕES DE SAÚDE: Comprometo-me a informar previamente à equipe qualquer condição de saúde relevante que possa afetar minha participação (ou a do menor pelo qual sou responsável) na atividade.\n\n' +
      '5. PARTICIPAÇÃO DE MENORES: Quando o participante for menor de 18 anos, este termo deve ser lido e confirmado pelo responsável legal, que deverá acompanhar o menor no check-in presencial.',
  },
};

export const AVISO_PRIVACIDADE =
  '[TEXTO PROVISÓRIO PARA HOMOLOGAÇÃO — sujeito à validação jurídica.]\n\n' +
  '• Quais dados coletamos: nome completo, CPF, data de nascimento, WhatsApp, e-mail e registro do aceite do termo (versão, data, hora e nome de quem assina). Para menores de 18 anos, também coletamos nome, CPF e parentesco do responsável legal.\n' +
  '• Para que usamos: identificação no check-in, contato operacional sobre a reserva e comprovação do termo de ciência de risco.\n' +
  '• O que vai para a agenda operacional: apenas horário e código da reserva. CPF e data de nascimento nunca são enviados ao Google Agenda.\n' +
  '• Controlador e contato: Parque Novo Mato Grosso — comunicacao@parquenovomt.com.\n' +
  '• Prazo de guarda: a ser definido pelo jurídico antes da abertura ao público.\n' +
  '• Seus direitos (LGPD): você pode solicitar confirmação, acesso, correção ou eliminação dos seus dados pelo e-mail acima.';

// === FUNÇÕES PURAS ===
export function soDigitos(s) {
  return String(s || '').replace(/\D/g, '');
}

export function cpfValido(raw) {
  const v = soDigitos(raw);
  if (v.length !== 11 || /^(\d)\1{10}$/.test(v)) return false;
  let s = 0;
  for (let i = 0; i < 9; i++) s += Number(v[i]) * (10 - i);
  let d1 = (s * 10) % 11;
  if (d1 === 10) d1 = 0;
  if (d1 !== Number(v[9])) return false;
  s = 0;
  for (let i = 0; i < 10; i++) s += Number(v[i]) * (11 - i);
  let d2 = (s * 10) % 11;
  if (d2 === 10) d2 = 0;
  return d2 === Number(v[10]);
}

export function formatarCPF(raw) {
  const v = soDigitos(raw).slice(0, 11);
  if (v.length > 9) return `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6, 9)}-${v.slice(9)}`;
  if (v.length > 6) return `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6)}`;
  if (v.length > 3) return `${v.slice(0, 3)}.${v.slice(3)}`;
  return v;
}

export function mascararCPF(raw) {
  const v = soDigitos(raw);
  if (v.length !== 11) return '***.***.***-**';
  return `***.${v.slice(3, 6)}.${v.slice(6, 9)}-**`;
}

export function formatarWhats(raw) {
  const v = soDigitos(raw).slice(0, 11);
  if (v.length > 10) return `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
  if (v.length > 6) return `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`;
  if (v.length > 2) return `(${v.slice(0, 2)}) ${v.slice(2)}`;
  if (v.length > 0) return `(${v}`;
  return '';
}

export function formatarBRL(centavos) {
  return (Number(centavos || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function normalizaNome(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function agoraCuiaba(baseDate = new Date()) {
  // Cuiabá é sempre UTC-4 (sem horário de verão)
  const utcMs = baseDate.getTime();
  const cba = new Date(utcMs - 4 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const dataISO = `${cba.getUTCFullYear()}-${pad(cba.getUTCMonth() + 1)}-${pad(cba.getUTCDate())}`;
  const horaMin = `${pad(cba.getUTCHours())}:${pad(cba.getUTCMinutes())}`;
  const minutos = cba.getUTCHours() * 60 + cba.getUTCMinutes();
  return { dataISO, horaMin, minutos, utcMs, cbaMs: cba.getTime() };
}

export function idadeEm(nascISO, dataISO) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(nascISO || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(dataISO || ''))) {
    return null;
  }
  const [ny, nm, nd] = nascISO.split('-').map(Number);
  const [dy, dm, dd] = dataISO.split('-').map(Number);
  let idade = dy - ny;
  if (dm < nm || (dm === nm && dd < nd)) idade--;
  return idade;
}

function toMin(hhmm) {
  const [h, m] = String(hhmm || '00:00').slice(0, 5).split(':').map(Number);
  return h * 60 + m;
}

function fromMin(m) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export function gerarHorarios(config, dataISO) {
  const cfg = config || PADROES.config;
  if (dataISO && Array.isArray(cfg.dias)) {
    const [y, m, d] = dataISO.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
    if (!cfg.dias.includes(dow)) return [];
  }
  const ini = toMin(cfg.inicio);
  const fim = toMin(cfg.fim);
  const dur = Math.max(5, Number(cfg.duracaoMin || 20));
  const out = [];
  for (let t = ini; t + dur <= fim; t += dur) {
    out.push(fromMin(t));
  }
  return out;
}

export function proximasDatas(config, hojeISO) {
  const cfg = config || PADROES.config;
  const baseISO = hojeISO || agoraCuiaba().dataISO;
  const [y, m, d] = baseISO.split('-').map(Number);
  const dias = Array.isArray(cfg.dias) ? cfg.dias : [6, 0];
  const max = Math.max(1, Number(cfg.diasAFrente || 45));
  const pad = (n) => String(n).padStart(2, '0');
  const out = [];
  for (let i = 0; i <= max; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i, 12, 0, 0));
    if (dias.includes(dt.getUTCDay())) {
      out.push(`${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`);
    }
  }
  return out;
}

export function formatarDataCurta(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const dow = dt.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
  const mon = dt.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '');
  return {
    dow: dow.charAt(0).toUpperCase() + dow.slice(1),
    dia: String(d).padStart(2, '0'),
    mes: mon,
    label: `${dow.charAt(0).toUpperCase() + dow.slice(1)}, ${String(d).padStart(2, '0')} ${mon}`,
  };
}

export function traduzirErro(code) {
  const s = String(code || '');
  if (s.includes('WAKE_FECHADO')) return 'As reservas estão fechadas no momento.';
  if (s.includes('WAKE_LIMITE')) return 'Este WhatsApp já tem 6 reservas nesta data. Fale com a equipe para reservar mais.';
  if (s.includes('WAKE_PAGAMENTO_SIMULADO')) return 'Para abrir, falta ligar o pagamento de verdade. Hoje ele ainda é simulado.';
  if (s.includes('WAKE_APAGUE_TESTES')) return 'Para abrir, apague antes as reservas de teste. Elas estão ocupando vaga.';
  if (s.includes('WAKE_VALOR_SOLO')) return 'Para abrir, confirme antes o valor da hora exclusiva na configuração.';
  if (s.includes('WAKE_JA_CHEGOU')) return 'Essa pessoa já fez o check-in. Desfaça o check-in antes de cancelar.';
  if (s.includes('WAKE_TERMO_PROVISORIO')) return 'Para abrir, publique antes o termo definitivo, aprovado pelo jurídico.';
  if (s.includes('WAKE_PRIVACIDADE_PROVISORIA')) return 'Para abrir, troque antes o aviso de privacidade provisório pelo definitivo.';
  if (s.includes('WAKE_VERSAO_EXISTE')) return 'Essa versão já existe. Escolha um novo código.';
  if (s.includes('sem permissão') || s.includes('permission denied')) return 'Sua sessão não tem permissão. Entre de novo no painel.';
  if (s.includes('WAKE_ESGOTADO')) return 'Esse horário acabou de ser reservado. Escolha outro horário disponível.';
  if (s.includes('WAKE_BLOQUEADO')) return 'Este horário está bloqueado pela operação.';
  if (s.includes('WAKE_DIA_INDISPONIVEL')) return 'Esta data ou horário não está disponível para reserva.';
  if (s.includes('WAKE_CPF_DUPLICADO')) return 'Já existe uma reserva ativa para este CPF nesta data.';
  if (s.includes('WAKE_TERMO')) return 'Confirme a leitura da versão atual do termo e o nome completo de quem assina.';
  if (s.includes('WAKE_DADOS_INVALIDOS')) return 'Confira os dados preenchidos e tente novamente.';
  return 'Não foi possível concluir a operação agora. Tente novamente.';
}

// === SEED FICTÍCIO (apenas para modo demo em homologação) ===
function gerarCPFSeed(base9) {
  const nums = base9.split('').map(Number);
  let s = 0;
  for (let i = 0; i < 9; i++) s += nums[i] * (10 - i);
  let d1 = (s * 10) % 11;
  if (d1 === 10) d1 = 0;
  nums.push(d1);
  s = 0;
  for (let i = 0; i < 10; i++) s += nums[i] * (11 - i);
  let d2 = (s * 10) % 11;
  if (d2 === 10) d2 = 0;
  nums.push(d2);
  return nums.join('');
}

function criarSeedDemo() {
  const cfg = JSON.parse(JSON.stringify(PADROES.config));
  const termo = JSON.parse(JSON.stringify(PADROES.termo));
  const datas = proximasDatas(cfg);
  const d1 = datas[0] || agoraCuiaba().dataISO;
  const d2 = datas[1] || d1;
  const agora = new Date().toISOString();

  return {
    config: cfg,
    termos: [{ ...termo, vigente: true, criado_em: agora }],
    reservas: [
      {
        id: 'demo-1',
        codigo: 'WK-104A2B',
        data: d1,
        hora: '09:00',
        pista: '2d',
        status: 'confirmada',
        valor_centavos: cfg.precoCentavos,
        nome: 'Participante Fictício 1',
        cpf: gerarCPFSeed('111444777'),
        nascimento: '1994-05-12',
        whatsapp: '65990000001',
        email: 'demo1@exemplo.invalid',
        menor: false,
        resp_nome: null,
        resp_cpf: null,
        resp_parentesco: null,
        termo_versao: termo.versao,
        termo_aceito_em: agora,
        termo_assinante: 'Participante Fictício 1',
        privacidade_ciente_em: agora,
        gcal_event_id: null,
        ambiente: 'homologacao',
        criado_em: agora,
        atualizado_em: agora,
      },
      {
        id: 'demo-2',
        codigo: 'WK-208C4D',
        data: d1,
        hora: '10:00',
        pista: '2d',
        status: 'pendente',
        valor_centavos: cfg.precoCentavos,
        nome: 'Participante Fictício 2',
        cpf: gerarCPFSeed('222555888'),
        nascimento: '1998-09-20',
        whatsapp: '65990000002',
        email: 'demo2@exemplo.invalid',
        menor: false,
        resp_nome: null,
        resp_cpf: null,
        resp_parentesco: null,
        termo_versao: termo.versao,
        termo_aceito_em: agora,
        termo_assinante: 'Participante Fictício 2',
        privacidade_ciente_em: agora,
        gcal_event_id: null,
        ambiente: 'homologacao',
        criado_em: agora,
        atualizado_em: agora,
      },
      {
        id: 'demo-3',
        codigo: 'WK-312E6F',
        data: d2,
        hora: '14:20',
        pista: '2d',
        status: 'confirmada',
        valor_centavos: cfg.precoCentavos,
        nome: 'Jovem Fictício 3',
        cpf: gerarCPFSeed('333666999'),
        nascimento: '2012-03-14',
        whatsapp: '65990000003',
        email: 'resp.demo3@exemplo.invalid',
        menor: true,
        resp_nome: 'Responsável Fictício 3',
        resp_cpf: gerarCPFSeed('444777000'),
        resp_parentesco: 'Mãe',
        termo_versao: termo.versao,
        termo_aceito_em: agora,
        termo_assinante: 'Responsável Fictício 3',
        privacidade_ciente_em: agora,
        gcal_event_id: null,
        ambiente: 'homologacao',
        criado_em: agora,
        atualizado_em: agora,
      },
      {
        id: 'demo-4',
        codigo: 'WK-416G8H',
        data: d2,
        hora: '15:00',
        pista: '2d',
        status: 'pendente',
        valor_centavos: cfg.precoCentavos,
        nome: 'Participante Fictício 4',
        cpf: gerarCPFSeed('555888111'),
        nascimento: '1989-11-02',
        whatsapp: '65990000004',
        email: 'demo4@exemplo.invalid',
        menor: false,
        resp_nome: null,
        resp_cpf: null,
        resp_parentesco: null,
        termo_versao: termo.versao,
        termo_aceito_em: agora,
        termo_assinante: 'Participante Fictício 4',
        privacidade_ciente_em: agora,
        gcal_event_id: null,
        ambiente: 'homologacao',
        criado_em: agora,
        atualizado_em: agora,
      },
    ],
    bloqueios: [
      {
        id: 1,
        data: d1,
        hora: '11:20',
        motivo: 'Manutenção preventiva (exemplo)',
        criado_em: agora,
        criado_por: 'demo',
      },
    ],
  };
}

let memoryQueue = Promise.resolve();
async function withDemoLock(fn) {
  if (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request) {
    return navigator.locks.request('pnmt-wake', fn);
  }
  const run = memoryQueue.then(fn, fn);
  memoryQueue = run.catch(() => {});
  return run;
}

function readDemo() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.config && Array.isArray(parsed.reservas) && Array.isArray(parsed.termos)) {
        return parsed;
      }
    }
  } catch (e) {}
  const seed = criarSeedDemo();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seed)); } catch (e) {}
  return seed;
}

function writeDemo(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function novoCodigo(existentes) {
  const hex = '0123456789ABCDEF';
  for (let t = 0; t < 20; t++) {
    let s = 'WK-';
    for (let i = 0; i < 6; i++) s += hex[Math.floor(Math.random() * 16)];
    if (!existentes.has(s)) return s;
  }
  return 'WK-' + Date.now().toString(16).slice(-6).toUpperCase();
}

function slotPassado(dataISO, horaHHMM, antecedenciaMinHoras) {
  const ag = agoraCuiaba();
  const [y, m, d] = dataISO.split('-').map(Number);
  const [hh, mm] = horaHHMM.slice(0, 5).split(':').map(Number);
  const slotMs = Date.UTC(y, m - 1, d, hh, mm, 0);
  return slotMs < ag.cbaMs + Number(antecedenciaMinHoras || 0) * 3600 * 1000;
}

// === STORE: MODO DEMO ===
function criarStoreDemo() {
  const termoVigente = (db) => db.termos.find((t) => t.vigente) || PADROES.termo;

  return {
    modo: 'demo',
    async publico() {
      const db = readDemo();
      const t = termoVigente(db);
      return { config: JSON.parse(JSON.stringify(db.config)), termo: { versao: t.versao, texto: t.texto }, aberto: db.aberto !== false, equipe: true };
    },
    async disponibilidade(deISO, ateISO) {
      const db = readDemo();
      const cfg = db.config;
      const vagasCfg = Number(cfg.vagasPorHorario || 1);
      const limiteHora = Number(cfg.limitePorHora || 3);
      const [y0, m0, d0] = deISO.split('-').map(Number);
      const [y1, m1, d1] = ateISO.split('-').map(Number);
      const fimMs = Date.UTC(y1, m1 - 1, d1, 12, 0, 0);
      const pad = (n) => String(n).padStart(2, '0');
      const out = [];

      for (let t = Date.UTC(y0, m0 - 1, d0, 12, 0, 0); t <= fimMs; t += 86400000) {
        const dt = new Date(t);
        const dataISO = `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
        const horas = gerarHorarios(cfg, dataISO);
        for (const hora of horas) {
          const hCheia = hora.slice(0, 2);
          const ativasDia = db.reservas.filter((r) => r.data === dataISO && r.status !== 'cancelada');
          const ocupadas = ativasDia.filter((r) => r.hora.slice(0, 5) === hora).length;
          const ocHora = ativasDia.filter((r) => r.hora.slice(0, 2) === hCheia).length;
          const bloqueado = db.bloqueios.some((b) => b.data === dataISO && (!b.hora || b.hora.slice(0, 5) === hora));
          const vagas = ocHora >= limiteHora ? ocupadas : Math.min(vagasCfg, ocupadas + (limiteHora - ocHora));
          out.push({ data: dataISO, hora, ocupadas, vagas, bloqueado });
        }
      }
      return out;
    },
    async reservar(p) {
      return withDemoLock(async () => {
        const db = readDemo();
        const cfg = db.config;
        const ag = agoraCuiaba();
        const dataISO = String(p?.data || '');
        const hora = String(p?.hora || '').slice(0, 5);
        const fail = (erro, extra) => ({ ok: false, erro, mensagem: extra || traduzirErro(erro) });

        if (!/^\d{4}-\d{2}-\d{2}$/.test(dataISO) || !/^\d{2}:\d{2}$/.test(hora)) {
          return fail('WAKE_DADOS_INVALIDOS');
        }
        const permitidas = proximasDatas(cfg, ag.dataISO);
        if (!permitidas.includes(dataISO) || slotPassado(dataISO, hora, cfg.antecedenciaMinHoras)) {
          return fail('WAKE_DIA_INDISPONIVEL');
        }
        if (!gerarHorarios(cfg, dataISO).includes(hora)) {
          return fail('WAKE_DIA_INDISPONIVEL');
        }

        const nome = String(p.nome || '').replace(/\s+/g, ' ').trim();
        if (nome.split(' ').length < 2 || nome.length < 5) return fail('WAKE_DADOS_INVALIDOS', 'Informe o nome completo.');
        const cpf = soDigitos(p.cpf);
        if (!cpfValido(cpf)) return fail('WAKE_DADOS_INVALIDOS', 'CPF inválido.');
        const nasc = String(p.nascimento || '');
        const idade = idadeEm(nasc, dataISO);
        if (idade === null || nasc >= ag.dataISO || nasc < '1900-01-01') {
          return fail('WAKE_DADOS_INVALIDOS', 'Data de nascimento inválida.');
        }
        const whatsapp = soDigitos(p.whatsapp);
        if (whatsapp.length < 10 || whatsapp.length > 11) return fail('WAKE_DADOS_INVALIDOS', 'WhatsApp inválido.');
        const email = String(p.email || '').trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('WAKE_DADOS_INVALIDOS', 'E-mail inválido.');

        const menor = idade < 18;
        let respNome = null, respCpf = null, respParent = null;
        if (menor) {
          respNome = String(p.resp_nome || '').replace(/\s+/g, ' ').trim();
          if (respNome.split(' ').length < 2 || respNome.length < 5) {
            return fail('WAKE_DADOS_INVALIDOS', 'Informe o nome completo do responsável legal.');
          }
          respCpf = soDigitos(p.resp_cpf);
          if (!cpfValido(respCpf)) return fail('WAKE_DADOS_INVALIDOS', 'CPF do responsável inválido.');
          respParent = String(p.resp_parentesco || '').trim();
          if (!respParent) return fail('WAKE_DADOS_INVALIDOS', 'Selecione o parentesco do responsável.');
        }

        const tv = termoVigente(db);
        if (p.termo_versao !== tv.versao || p.termo_aceito !== true) return fail('WAKE_TERMO');
        const assinante = String(p.termo_assinante || '').replace(/\s+/g, ' ').trim();
        const esperado = menor ? respNome : nome;
        if (normalizaNome(assinante) !== normalizaNome(esperado)) return fail('WAKE_TERMO');
        if (p.privacidade_ciente !== true) return fail('WAKE_DADOS_INVALIDOS', 'Confirme a leitura do aviso de privacidade.');

        const bloqueado = db.bloqueios.some((b) => b.data === dataISO && (!b.hora || b.hora.slice(0, 5) === hora));
        if (bloqueado) return fail('WAKE_BLOQUEADO');

        const ativasDia = db.reservas.filter((r) => r.data === dataISO && r.status !== 'cancelada');
        const oc = ativasDia.filter((r) => r.hora.slice(0, 5) === hora).length;
        if (oc >= Number(cfg.vagasPorHorario || 1)) return fail('WAKE_ESGOTADO');
        const ocHora = ativasDia.filter((r) => r.hora.slice(0, 2) === hora.slice(0, 2)).length;
        if (ocHora >= Number(cfg.limitePorHora || 3)) return fail('WAKE_ESGOTADO');
        if (ativasDia.some((r) => r.cpf === cpf)) return fail('WAKE_CPF_DUPLICADO');

        const nowIso = new Date().toISOString();
        const codigo = novoCodigo(new Set(db.reservas.map((r) => r.codigo)));
        const id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `r-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
        const rec = {
          id,
          codigo,
          data: dataISO,
          hora,
          pista: '2d',
          status: 'pendente',
          valor_centavos: Number(cfg.precoCentavos || 6000),
          nome,
          cpf,
          nascimento: nasc,
          whatsapp,
          email,
          menor,
          resp_nome: respNome,
          resp_cpf: respCpf,
          resp_parentesco: respParent,
          termo_versao: tv.versao,
          termo_aceito_em: nowIso,
          termo_assinante: assinante,
          privacidade_ciente_em: nowIso,
          gcal_event_id: null,
          ambiente: WAKE.ambiente,
          criado_em: nowIso,
          atualizado_em: nowIso,
        };
        db.reservas.push(rec);
        writeDemo(db);
        return { ok: true, id, codigo, data: dataISO, hora, status: 'pendente', valor_centavos: rec.valor_centavos, termo_versao: tv.versao, termo_aceito_em: nowIso };
      });
    },
    async listarReservas({ de, ate, status } = {}) {
      const db = readDemo();
      return db.reservas
        .filter((r) => (!de || r.data >= de) && (!ate || r.data <= ate) && (!status || status === 'todos' || r.status === status))
        .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    },
    async alterarStatus(id, status) {
      return withDemoLock(async () => {
        const db = readDemo();
        const r = db.reservas.find((x) => x.id === id);
        if (!r) return { ok: false, mensagem: 'Reserva não encontrada.' };
        r.status = status;
        r.atualizado_em = new Date().toISOString();
        writeDemo(db);
        return { ok: true, id, status };
      });
    },
    async listarBloqueios() {
      const db = readDemo();
      return [...db.bloqueios].sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
    },
    async criarBloqueio({ data, hora, motivo }) {
      return withDemoLock(async () => {
        const db = readDemo();
        const nextId = db.bloqueios.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
        const item = { id: nextId, data, hora: hora || null, motivo: String(motivo || '').trim(), criado_em: new Date().toISOString(), criado_por: 'painel' };
        db.bloqueios.push(item);
        writeDemo(db);
        return { ok: true, item };
      });
    },
    async removerBloqueio(id) {
      return withDemoLock(async () => {
        const db = readDemo();
        db.bloqueios = db.bloqueios.filter((b) => String(b.id) !== String(id));
        writeDemo(db);
        return { ok: true };
      });
    },
    async abrir(aberto) {
      return withDemoLock(async () => {
        const db = readDemo();
        db.aberto = Boolean(aberto);
        writeDemo(db);
        return { ok: true, aberto: db.aberto };
      });
    },
    async salvarConfig(cfg) {
      return withDemoLock(async () => {
        const db = readDemo();
        db.config = { ...db.config, ...cfg };
        writeDemo(db);
        return { ok: true, config: db.config };
      });
    },
    async publicarTermo(versao, texto) {
      return withDemoLock(async () => {
        const db = readDemo();
        const v = String(versao || '').trim();
        const tx = String(texto || '').trim();
        if (!v || !tx) return { ok: false, mensagem: 'Informe a versão e o texto do termo.' };
        if (db.termos.some((t) => t.versao === v)) return { ok: false, mensagem: 'Essa versão já existe. Escolha um novo código.' };
        db.termos.forEach((t) => { t.vigente = false; });
        db.termos.push({ versao: v, texto: tx, vigente: true, criado_em: new Date().toISOString() });
        writeDemo(db);
        return { ok: true };
      });
    },
  };
}

// === STORE: MODO SUPABASE ===
async function lista(q) {
  const { data, error } = await q;
  if (error && ['PGRST205', 'PGRST204', '42P01'].includes(error.code)) return null;
  if (error) throw error;
  return data || [];
}
async function grava(q) {
  const { error } = await q;
  if (!error) return { ok: true };
  return { ok: false, mensagem: error.code === '23505' ? 'Já existe um cupom com esse código.' : error.code === '23514' ? 'Confira os dados. O código usa só letras e números, e o desconto vai de 1 a 90%.' : traduzirErro(error.message) };
}

function criarStoreSupabase() {
  const getClient = () => window.PNMT_SUPABASE_CLIENT || window.PNMT_SUPABASE?.client || null;

  async function syncAgenda(id, status) {
    if (!WAKE.agendaGoogle || !['confirmada', 'cancelada'].includes(status)) return;
    try {
      const client = getClient();
      const { data } = await client.auth.getSession();
      const token = data?.session?.access_token;
      if (!token) return;
      await fetch('/api/wake-agenda', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ acao: status === 'confirmada' ? 'criar' : 'remover', id }),
      });
    } catch (e) {
      console.warn('[Wake] Falha ao sincronizar agenda:', e);
    }
  }

  return {
    modo: 'supabase',
    async publico() {
      const client = getClient();
      const { data, error } = await client.rpc('wake_publico');
      if (error) throw error;
      return data;
    },
    async disponibilidade(deISO, ateISO) {
      const client = getClient();
      const { data, error } = await client.rpc('wake_disponibilidade', { p_de: deISO, p_ate: ateISO });
      if (error) throw error;
      return data || [];
    },
    async reservar(p) {
      const client = getClient();
      const { data, error } = await client.rpc('wake_reservar', { p });
      if (error) {
        const msg = error.message || '';
        const match = msg.match(/WAKE_[A-Z_]+/);
        const code = match ? match[0] : 'WAKE_ERRO';
        return { ok: false, erro: code, mensagem: traduzirErro(msg) };
      }
      return data;
    },
    async listarReservas({ de, ate, status } = {}) {
      const client = getClient();
      let q = client.from('wake_reservas').select('*').order('data', { ascending: true }).order('hora', { ascending: true });
      if (de) q = q.gte('data', de);
      if (ate) q = q.lte('data', ate);
      if (status && status !== 'todos') q = q.eq('status', status);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    async alterarStatus(id, status) {
      const client = getClient();
      const { data, error } = await client.rpc('wake_admin_status', { p_id: id, p_status: status });
      if (error) return { ok: false, mensagem: traduzirErro(error.message) };
      await syncAgenda(id, status);
      return data;
    },
    async listarBloqueios() {
      const client = getClient();
      const { data, error } = await client.from('wake_bloqueios').select('*').order('data', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    async criarBloqueio({ data, hora, motivo }) {
      const client = getClient();
      const { data: s } = await client.auth.getSession();
      const { data: row, error } = await client
        .from('wake_bloqueios')
        .insert({ data, hora: hora || null, motivo: String(motivo || '').trim(), criado_por: s?.session?.user?.email || null })
        .select()
        .single();
      if (error) return { ok: false, mensagem: error.message };
      return { ok: true, item: row };
    },
    async removerBloqueio(id) {
      const client = getClient();
      const { error } = await client.from('wake_bloqueios').delete().eq('id', id);
      if (error) return { ok: false, mensagem: error.message };
      return { ok: true };
    },
    async abrir(aberto) {
      const client = getClient();
      const { data, error } = await client.rpc('wake_admin_abrir', { p_aberto: Boolean(aberto) });
      if (error) return { ok: false, mensagem: traduzirErro(error.message) };
      return data;
    },
    async apagarTestes() {
      const client = getClient();
      const { data, error } = await client.rpc('wake_admin_apagar_testes');
      if (error) return { ok: false, mensagem: traduzirErro(error.message) };
      return data;
    },
    // Etapa 2: pedidos, cupons e acessos. Devolvem null enquanto o banco não tiver essas tabelas.
    async listarPedidos() { return lista(getClient().from('wake_pedidos').select('id,codigo,status,forma,total_centavos,cupom,expira_em,imagem_autorizada')); },
    async listarCupons() { return lista(getClient().from('wake_cupons').select('*').order('criado_em')); },
    async criarCupom(c) { return grava(getClient().from('wake_cupons').insert(c)); },
    async mudarCupom(codigo, c) { return grava(getClient().from('wake_cupons').update(c).eq('codigo', codigo)); },
    async listarAcessos() { return lista(getClient().from('wake_acessos').select('id,papel,nome,convite_expira_em,expira_em,revogado_em,ativado_em,ultimo_uso_em,criado_em').order('criado_em', { ascending: false })); },
    async criarAcesso(papel, nome, dias) {
      const { data, error } = await getClient().rpc('wake_admin_acesso_criar', { p_papel: papel, p_nome: nome, p_dias: dias });
      return error ? { ok: false, mensagem: traduzirErro(error.message) } : data;
    },
    async cortarAcesso(id) { return grava(getClient().rpc('wake_admin_acesso_revogar', { p_id: id })); },
    // Instrutores (login com CPF e senha) e cadastros dos clientes. null = o banco ainda não tem a etapa 4.
    async listarInstrutores() { const { data, error } = await getClient().rpc('wake_admin_inst_listar'); return error ? null : (data || []); },
    async criarInstrutor(nome, cpf) {
      const { data, error } = await getClient().rpc('wake_admin_inst_criar', { p_nome: nome, p_cpf: cpf });
      if (!error) return data;
      const m = error.message || '';
      return { ok: false, mensagem: /WAKE_INST_EXISTE/.test(m) ? 'Já existe instrutor com este CPF.' : /WAKE_DADOS: cpf/.test(m) ? 'Confira o CPF do instrutor.' : /WAKE_DADOS: nome/.test(m) ? 'Confira o nome do instrutor.' : traduzirErro(m) };
    },
    async codigoInstrutor(id) {
      const { data, error } = await getClient().rpc('wake_admin_inst_codigo', { p_id: id });
      return error ? { ok: false, mensagem: traduzirErro(error.message) } : data;
    },
    async ativarInstrutor(id, ativo) { return grava(getClient().rpc('wake_admin_inst_ativo', { p_id: id, p_ativo: ativo })); },
    async apagarReserva(id) {
      const { error } = await getClient().rpc('wake_admin_reserva_apagar', { p_id: id });
      return error ? { ok: false, mensagem: /WAKE_RESERVA_PAGA/.test(error.message) ? 'Esta reserva foi paga. Ela não se apaga: use Cancelar.' : traduzirErro(error.message) } : { ok: true };
    },
    async apagarPessoa(id) {
      const { error } = await getClient().rpc('wake_admin_pessoa_apagar', { p_id: id });
      return error ? { ok: false, mensagem: /WAKE_RESERVA_PAGA/.test(error.message) ? 'Esta pessoa tem reserva paga. O cadastro não pode ser apagado.' : traduzirErro(error.message) } : { ok: true };
    },
    async listarPessoas() { const { data, error } = await getClient().rpc('wake_admin_pessoas'); return error ? null : (data || []); },
    async salvarConfig(cfg) {
      const client = getClient();
      const { error } = await client.from('wake_config').upsert({ id: 1, dados: cfg, atualizado_em: new Date().toISOString() });
      if (error) return { ok: false, mensagem: error.message };
      return { ok: true, config: cfg };
    },
    async publicarTermo(versao, texto) {
      const client = getClient();
      const v = String(versao || '').trim();
      const tx = String(texto || '').trim();
      if (!v || !tx) return { ok: false, mensagem: 'Informe a versão e o texto do termo.' };
      const { error } = await client.rpc('wake_admin_publicar_termo', { p_versao: v, p_texto: tx });
      if (error) return { ok: false, mensagem: traduzirErro(error.message) };
      return { ok: true };
    },
  };
}

export function criarStore(modo = WAKE.modo) {
  return modo === 'supabase' ? criarStoreSupabase() : criarStoreDemo();
}
