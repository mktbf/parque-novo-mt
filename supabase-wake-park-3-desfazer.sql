-- Desfaz a etapa 3: volta a exigir link de acesso para reservar com o site fechado.
BEGIN;
UPDATE public.wake_config SET dados = dados - 'semLink' WHERE id = 1;
CREATE OR REPLACE FUNCTION wake_priv.ambiente(p_acesso TEXT) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v_aberto BOOLEAN;
BEGIN
  SELECT aberto INTO v_aberto FROM public.wake_config WHERE id = 1;
  IF coalesce(v_aberto, FALSE) THEN RETURN 'producao'; END IF;
  IF wake_priv.acesso(p_acesso, 'teste') IS NOT NULL THEN RETURN 'homologacao'; END IF;
  RETURN NULL;
END $$;
COMMIT;
NOTIFY pgrst, 'reload schema';
