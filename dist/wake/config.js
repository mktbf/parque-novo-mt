// Configuração do módulo de reservas do Wake Park.
// Abrir e fechar as reservas para o público NÃO é aqui: é no painel
// (/admin.html > Wake Park · Reservas). Quem garante a trava é o banco.
export const WAKE = {
  modo: 'supabase',      // 'supabase' (banco do parque) | 'demo' (dados fictícios no navegador)
  ambiente: 'homologacao', // usado só pelo modo demo
  agendaGoogle: false,
};
