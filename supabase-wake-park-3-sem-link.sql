-- Wake Park, etapa 3: reserva sem link enquanto a cobrança online não está ligada.
-- Roda depois de supabase-wake-park-2.sql. Pode rodar mais de uma vez.
--
-- O que muda: uma função só (wake_priv.ambiente). Nenhuma tabela, nenhum dado.
--   * Se a configuração tiver "semLink": true e o pagamento estiver em 'simulado',
--     qualquer pessoa cadastra e reserva pelo site, sem link de acesso.
--   * Essas reservas nascem marcadas ('homologacao'), como as dos links, para dar
--     para separar e apagar antes de abrir com cobrança.
--   * Com cobrança ligada e reservas abertas (aberto = true), nada muda.
-- Quem liga e desliga é o painel (botão "Abrir sem cobrança" / "Fechar reservas").
BEGIN;

CREATE OR REPLACE FUNCTION wake_priv.ambiente(p_acesso TEXT) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v_aberto BOOLEAN; v_modo TEXT; v_livre BOOLEAN;
BEGIN
  SELECT aberto, pagamento_modo, coalesce(dados->'semLink' = 'true'::JSONB, FALSE)
    INTO v_aberto, v_modo, v_livre FROM public.wake_config WHERE id = 1;
  -- Aberto ao público, link de teste não vale mais: senão daria reserva de graça
  IF coalesce(v_aberto, FALSE) THEN RETURN 'producao'; END IF;
  -- Sem link e sem cobrança: só enquanto o pagamento é simulado
  IF v_livre AND v_modo = 'simulado' THEN RETURN 'homologacao'; END IF;
  IF wake_priv.acesso(p_acesso, 'teste') IS NOT NULL THEN RETURN 'homologacao'; END IF;
  RETURN NULL;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
