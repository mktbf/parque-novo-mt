-- Volta o Wake Park para antes da etapa 2, sem apagar dados.
-- Religa a reserva antiga da equipe e desliga as funções novas. As tabelas novas ficam guardadas.
BEGIN;
DO $$
DECLARE f REGPROCEDURE;
BEGIN
  FOR f IN SELECT p.oid::REGPROCEDURE FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.proname IN ('wake_entrada', 'wake_agenda', 'wake_entrar', 'wake_cadastrar', 'wake_conta', 'wake_atualizar',
              'wake_sair', 'wake_cupom', 'wake_pedir', 'wake_pagar_teste', 'wake_desistir', 'wake_acesso_ativar', 'wake_inst_dia', 'wake_inst_abrir',
              'wake_inst_checkin', 'wake_inst_desfazer', 'wake_admin_acesso_criar', 'wake_admin_acesso_revogar')
  LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f); END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.wake_reservar(JSONB) TO anon, authenticated;
COMMIT;
NOTIFY pgrst, 'reload schema';
-- Depois, rodar de novo supabase-wake-park.sql: ele recoloca as funções antigas da agenda e do painel.
