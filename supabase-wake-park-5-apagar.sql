-- Wake Park, etapa 5: apagar uma reserva sem cobrança e apagar um cadastro, pelo painel.
-- Roda depois das etapas 2, 3 e 4. Pode rodar mais de uma vez. Só cria duas funções; não mexe em dado nenhum.
--   * Reserva: só apaga a que foi feita sem cobrança. Apaga o pedido inteiro (todas as pessoas daquele pedido).
--     Reserva paga de verdade não se apaga: se cancela, para ficar o registro.
--   * Cadastro: apaga a pessoa e as reservas sem cobrança dela. Se ela tiver reserva paga de verdade, recusa.
BEGIN;

CREATE OR REPLACE FUNCTION public.wake_admin_reserva_apagar(p_id UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.wake_reservas; n INT;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  SELECT * INTO r FROM public.wake_reservas WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'WAKE_DADOS: reserva'; END IF;
  IF r.ambiente <> 'homologacao' THEN RAISE EXCEPTION 'WAKE_RESERVA_PAGA'; END IF;
  IF r.pedido_id IS NOT NULL THEN
    DELETE FROM public.wake_reservas WHERE pedido_id = r.pedido_id AND ambiente = 'homologacao';
    GET DIAGNOSTICS n = ROW_COUNT;
    DELETE FROM public.wake_pedidos WHERE id = r.pedido_id AND ambiente = 'homologacao';
  ELSE
    DELETE FROM public.wake_reservas WHERE id = p_id;
    n := 1;
  END IF;
  PERFORM wake_priv.evento('equipe', 'reserva sem cobrança apagada', NULL, n || ' linha(s)');
  RETURN jsonb_build_object('ok', TRUE, 'apagadas', n);
END $$;

CREATE OR REPLACE FUNCTION public.wake_admin_pessoa_apagar(p_id UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id UUID;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  IF EXISTS (SELECT 1 FROM public.wake_pedidos WHERE pessoa_id = p_id AND ambiente = 'producao')
     OR EXISTS (SELECT 1 FROM public.wake_reservas WHERE pessoa_id = p_id AND ambiente = 'producao') THEN
    RAISE EXCEPTION 'WAKE_RESERVA_PAGA';
  END IF;
  DELETE FROM public.wake_reservas WHERE pessoa_id = p_id OR pedido_id IN (SELECT id FROM public.wake_pedidos WHERE pessoa_id = p_id);
  DELETE FROM public.wake_pedidos WHERE pessoa_id = p_id;
  DELETE FROM public.wake_pessoas WHERE id = p_id RETURNING id INTO v_id;
  IF v_id IS NULL THEN RAISE EXCEPTION 'WAKE_DADOS: cadastro'; END IF;
  PERFORM wake_priv.evento('equipe', 'cadastro apagado', NULL);
  RETURN jsonb_build_object('ok', TRUE);
END $$;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY['wake_admin_reserva_apagar(UUID)', 'wake_admin_pessoa_apagar(UUID)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
