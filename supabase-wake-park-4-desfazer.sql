-- Desfaz a etapa 4: tira o login do instrutor. O check-in volta a aceitar aparelho liberado por link
-- (os links antigos foram cortados; crie novos no painel) e a equipe logada no painel.
BEGIN;
CREATE OR REPLACE FUNCTION wake_priv.exige_instrutor(p_token TEXT) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v TEXT := wake_priv.acesso(p_token, 'instrutor');
BEGIN
  IF v IS NULL AND public.is_site_admin() THEN v := 'equipe'; END IF;
  IF v IS NULL THEN RAISE EXCEPTION 'WAKE_ACESSO'; END IF;
  RETURN v;
END $$;
DROP FUNCTION IF EXISTS public.wake_inst_entrar(TEXT, TEXT), public.wake_inst_primeiro(TEXT, TEXT, TEXT), public.wake_inst_sair(TEXT),
  public.wake_admin_inst_listar(), public.wake_admin_inst_criar(TEXT, TEXT), public.wake_admin_inst_codigo(UUID), public.wake_admin_inst_ativo(UUID, BOOLEAN),
  wake_priv.inst_sessao(UUID), wake_priv.inst_codigo(UUID, TEXT);
DROP TABLE IF EXISTS public.wake_inst_sessoes, public.wake_instrutores;
DROP FUNCTION IF EXISTS public.wake_marketing(TEXT, BOOLEAN), public.wake_admin_pessoas();
-- As colunas marketing e marketing_em de wake_pessoas ficam, para não perder os aceites já dados.
COMMIT;
NOTIFY pgrst, 'reload schema';
