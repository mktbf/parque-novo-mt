-- Wake Park, etapa 6: o instrutor logado imprime o termo da reserva, com os dados de quem vai andar.
-- Roda depois das etapas 2 a 5. Pode rodar mais de uma vez. Só cria uma função; não mexe em dado nenhum.
-- Atenção: para preencher o termo, esta função entrega ao instrutor logado o CPF, a data de nascimento
-- e o contato das pessoas daquela reserva. Cada abertura fica registrada no histórico com o nome dele.
BEGIN;

CREATE OR REPLACE FUNCTION public.wake_inst_termo(p_acesso TEXT, p_id UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_quem TEXT := wake_priv.exige_instrutor(p_acesso); r public.wake_reservas; v_cod TEXT;
BEGIN
  SELECT * INTO r FROM public.wake_reservas WHERE id = p_id AND status = 'confirmada';
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_NAO_ACHEI'); END IF;
  v_cod := coalesce((SELECT p.codigo FROM public.wake_pedidos p WHERE p.id = r.pedido_id), r.codigo);
  PERFORM wake_priv.evento(v_quem, 'termo aberto para imprimir', v_cod);
  RETURN jsonb_build_object('ok', TRUE,
    'versao', (SELECT versao FROM public.wake_termos WHERE vigente LIMIT 1),
    'fichas', (SELECT jsonb_agg(jsonb_build_object(
        'codigo', v_cod, 'nome', x.nome, 'data', x.data, 'hora', extract(hour FROM x.hora)::INT, 'tipo', x.tipo,
        'nascimento', x.nascimento, 'cpf', x.cpf, 'tel', x.whatsapp, 'email', x.email,
        'resp_nome', CASE WHEN x.menor THEN x.resp_nome END, 'resp_cpf', CASE WHEN x.menor THEN x.resp_cpf END,
        'resp_par', CASE WHEN x.menor THEN x.resp_parentesco END, 'resp_tel', CASE WHEN x.menor THEN x.whatsapp END,
        'imagem', (SELECT p.imagem_autorizada FROM public.wake_pedidos p WHERE p.id = x.pedido_id)) ORDER BY x.ordem, x.nome)
      FROM public.wake_reservas x
     WHERE x.status = 'confirmada' AND x.data = r.data AND x.hora = r.hora
       AND (x.id = r.id OR (r.pedido_id IS NOT NULL AND x.pedido_id = r.pedido_id))));
END $$;

REVOKE ALL ON FUNCTION public.wake_inst_termo(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.wake_inst_termo(TEXT, UUID) TO anon, authenticated;

COMMIT;
NOTIFY pgrst, 'reload schema';
