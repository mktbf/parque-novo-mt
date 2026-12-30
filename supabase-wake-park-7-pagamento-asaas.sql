-- Wake Park, etapa 7: pagamento de verdade pelo Asaas (Pix e cartão).
-- Roda depois das etapas 2 a 6. Pode rodar mais de uma vez. Não mexe em reserva nem em cadastro.
--   * O pedido passa a guardar o número e o link da cobrança no Asaas.
--   * Três funções novas, que só o servidor do site consegue chamar (chave de serviço). O navegador
--     do cliente não chama nenhuma delas: é o Asaas que avisa o servidor, e o servidor confirma aqui.
--   * A reserva só vira "confirmada" quando o Asaas diz que recebeu o valor cheio do pedido.
--   * Se o pagamento chegar depois de a vaga ter sido liberada e ocupada por outra pessoa, o pedido
--     fica marcado como "paga_sem_vaga" para a equipe devolver o dinheiro. A reserva não é confirmada.
-- Não liga a cobrança sozinha: enquanto as chaves não estiverem na Vercel, o site segue sem cobrar.
BEGIN;

ALTER TABLE public.wake_pedidos ADD COLUMN IF NOT EXISTS asaas_id TEXT;
ALTER TABLE public.wake_pedidos ADD COLUMN IF NOT EXISTS asaas_url TEXT;
ALTER TABLE public.wake_pedidos ADD COLUMN IF NOT EXISTS asaas_situacao TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS wake_pedidos_asaas_idx ON public.wake_pedidos (asaas_id) WHERE asaas_id IS NOT NULL;

-- Dados do pedido para o servidor criar a cobrança. Só vale com a sessão de quem fez o pedido.
CREATE OR REPLACE FUNCTION public.wake_pg_dados(p_token TEXT, p_codigo TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v public.wake_pessoas := wake_priv.pessoa(p_token); d public.wake_pedidos;
BEGIN
  SELECT * INTO d FROM public.wake_pedidos WHERE pessoa_id = v.id AND codigo = p_codigo;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_PEDIDO'); END IF;
  RETURN jsonb_build_object('ok', TRUE, 'id', d.id, 'codigo', d.codigo, 'status', d.status, 'total_centavos', d.total_centavos,
    'expirado', d.expira_em <= clock_timestamp(), 'asaas_id', d.asaas_id, 'asaas_url', d.asaas_url, 'asaas_situacao', d.asaas_situacao,
    'nome', v.nome, 'cpf', v.cpf, 'email', v.email, 'whatsapp', v.whatsapp);
END $$;

-- Guarda a cobrança criada e segura a vaga por 30 minutos, tempo de a pessoa pagar
CREATE OR REPLACE FUNCTION public.wake_pg_registrar(p_id UUID, p_asaas_id TEXT, p_url TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_cod TEXT;
BEGIN
  UPDATE public.wake_pedidos SET asaas_id = p_asaas_id, asaas_url = p_url, asaas_situacao = 'criada',
         expira_em = greatest(expira_em, now() + interval '30 minutes')
   WHERE id = p_id AND status = 'aguardando' RETURNING codigo INTO v_cod;
  IF v_cod IS NULL THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_EXPIRADO'); END IF;
  PERFORM wake_priv.evento('asaas', 'cobrança criada', v_cod);
  RETURN jsonb_build_object('ok', TRUE);
END $$;

-- O Asaas confirmou o pagamento: confirma a reserva. Pode ser chamada mais de uma vez sem repetir nada.
CREATE OR REPLACE FUNCTION public.wake_pg_confirmar(p_id UUID, p_asaas_id TEXT, p_centavos INT, p_forma TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE d public.wake_pedidos; v_datas DATE[]; v_vagas INT; g RECORD; v_cabe BOOLEAN := TRUE; v_forma TEXT := CASE WHEN p_forma IN ('pix', 'cartao') THEN p_forma ELSE 'manual' END;
BEGIN
  SELECT * INTO d FROM public.wake_pedidos WHERE id = p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_PEDIDO'); END IF;
  IF d.asaas_id IS DISTINCT FROM p_asaas_id THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_COBRANCA_OUTRA'); END IF;
  IF coalesce(p_centavos, 0) < d.total_centavos THEN
    PERFORM wake_priv.evento('asaas', 'pagamento com valor menor, não confirmado', d.codigo, coalesce(p_centavos, 0)::TEXT);
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_VALOR');
  END IF;
  SELECT array_agg(DISTINCT data) INTO v_datas FROM public.wake_reservas WHERE pedido_id = d.id;
  PERFORM wake_priv.trava(v_datas);
  SELECT * INTO d FROM public.wake_pedidos WHERE id = p_id FOR UPDATE;
  IF d.status = 'pago' THEN RETURN jsonb_build_object('ok', TRUE, 'ja', TRUE, 'codigo', d.codigo); END IF;
  IF d.asaas_situacao = 'paga_sem_vaga' THEN RETURN jsonb_build_object('ok', TRUE, 'sem_vaga', TRUE, 'codigo', d.codigo); END IF;
  -- Fora do prazo ou depois de desistir: só confirma se o horário ainda estiver livre
  IF NOT (d.status = 'aguardando' AND d.expira_em > clock_timestamp()) THEN
    SELECT coalesce((dados->>'vagasPorHorario')::INT, 1) INTO v_vagas FROM public.wake_config WHERE id = 1;
    FOR g IN SELECT r.data, r.hora, r.tipo, count(*)::INT AS n FROM public.wake_reservas r WHERE r.pedido_id = d.id GROUP BY 1, 2, 3 LOOP
      IF NOT wake_priv.cabe(g.data, g.hora, g.tipo, v_vagas, g.n) THEN v_cabe := FALSE; END IF;
    END LOOP;
    IF NOT v_cabe THEN
      UPDATE public.wake_pedidos SET asaas_situacao = 'paga_sem_vaga', pago_em = now() WHERE id = d.id;
      PERFORM wake_priv.evento('asaas', 'PAGO SEM VAGA: devolver o dinheiro', d.codigo);
      RETURN jsonb_build_object('ok', TRUE, 'sem_vaga', TRUE, 'codigo', d.codigo);
    END IF;
  END IF;
  UPDATE public.wake_reservas SET status = 'confirmada', atualizado_em = now(), atualizado_por = 'pagamento asaas'
   WHERE pedido_id = d.id AND (status = 'pendente' OR (d.status = 'cancelado' AND status = 'cancelada'));
  UPDATE public.wake_pedidos SET status = 'pago', forma = v_forma, pago_em = now(), asaas_situacao = 'paga', pagamento_modo = 'asaas' WHERE id = d.id;
  PERFORM wake_priv.evento('asaas', 'pagamento confirmado', d.codigo, v_forma);
  RETURN jsonb_build_object('ok', TRUE, 'codigo', d.codigo);
END $$;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY['wake_pg_dados(TEXT, TEXT)', 'wake_pg_registrar(UUID, TEXT, TEXT)', 'wake_pg_confirmar(UUID, TEXT, INT, TEXT)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
