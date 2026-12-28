// Configuração de ambiente do módulo de reservas do Wake Park 2D.
// Enquanto estiver em homologação, usa dados fictícios locais e nunca exibe
// o formulário nos hosts de produção.
export const WAKE = {
  modo: 'demo',               // 'demo' (localStorage, dados fictícios) | 'supabase'
  ambiente: 'homologacao',
  liberadoProducao: false,
  hostsProducao: ['parque-novo-mt.vercel.app', 'parquenovomt.com', 'www.parquenovomt.com'],
  agendaGoogle: false,
};
