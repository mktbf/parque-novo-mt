-- Wake Park, etapa 4: login do instrutor com CPF e senha, e cadastros (leads) no painel.
-- Roda depois das etapas 2 e 3. Pode rodar mais de uma vez.
--
-- O que muda:
--   * Tabela nova wake_instrutores: nome, CPF, senha (guardada embaralhada, nunca em texto) e
--     um código de primeiro acesso, de 6 números, que o parque passa para o instrutor.
--   * Tabela nova wake_inst_sessoes: quem está logado em qual aparelho. Cada login vale 12 horas.
--   * O check-in passa a exigir login. O nome de quem fez continua gravado na reserva.
--   * Os links de convite do instrutor deixam de valer (os que existem são cortados).
--   * O cadastro do cliente ganha o aceite opcional de receber promoções (começa desmarcado para todos).
--   * O painel passa a listar os cadastros. Nenhuma reserva ou configuração é alterada.
-- A senha usa o pgcrypto (bcrypt), que no Supabase fica no schema "extensions".
BEGIN;

CREATE TABLE IF NOT EXISTS public.wake_instrutores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL CHECK (length(nome) BETWEEN 2 AND 60),
  cpf TEXT NOT NULL UNIQUE CHECK (public.wake_cpf_valido(cpf)),
  senha_hash TEXT,
  codigo_hash TEXT,
  codigo_expira_em TIMESTAMPTZ,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  ultimo_login_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  criado_por TEXT
);
CREATE TABLE IF NOT EXISTS public.wake_inst_sessoes (
  hash TEXT PRIMARY KEY,
  instrutor_id UUID NOT NULL REFERENCES public.wake_instrutores(id) ON DELETE CASCADE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_em TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS wake_inst_sessoes_inst_idx ON public.wake_inst_sessoes (instrutor_id);
ALTER TABLE public.wake_instrutores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_inst_sessoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.wake_instrutores, public.wake_inst_sessoes FROM PUBLIC, anon, authenticated;

-- Quem está logado neste aparelho. Só login vale; link de convite não vale mais.
CREATE OR REPLACE FUNCTION wake_priv.exige_instrutor(p_token TEXT) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v TEXT;
BEGIN
  IF coalesce(p_token, '') ~ '^[0-9a-f]{64}$' THEN
    SELECT i.nome INTO v FROM public.wake_inst_sessoes s JOIN public.wake_instrutores i ON i.id = s.instrutor_id
     WHERE s.hash = wake_priv.hash(p_token) AND s.expira_em > now() AND i.ativo;
  END IF;
  IF v IS NULL AND public.is_site_admin() THEN v := 'equipe'; END IF;
  IF v IS NULL THEN RAISE EXCEPTION 'WAKE_ACESSO'; END IF;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION wake_priv.inst_sessao(p_id UUID) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v_t TEXT := wake_priv.segredo();
BEGIN
  DELETE FROM public.wake_inst_sessoes WHERE expira_em < now();
  INSERT INTO public.wake_inst_sessoes (hash, instrutor_id, expira_em) VALUES (wake_priv.hash(v_t), p_id, now() + interval '12 hours');
  UPDATE public.wake_instrutores SET ultimo_login_em = now() WHERE id = p_id;
  RETURN v_t;
END $$;

-- Login: CPF e senha. A resposta de erro é a mesma para CPF inexistente e senha errada.
CREATE OR REPLACE FUNCTION public.wake_inst_entrar(p_cpf TEXT, p_senha TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_cpf TEXT := wake_priv.dig(p_cpf); v RECORD;
BEGIN
  IF NOT public.wake_cpf_valido(v_cpf) OR coalesce(p_senha, '') = '' OR length(p_senha) > 72 THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_LOGIN'); END IF;
  IF wake_priv.passou('inst:' || wake_priv.hash(v_cpf), 5, interval '15 minutes')
     OR wake_priv.passou('inst-ip:' || wake_priv.origem(), 30, interval '15 minutes') THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_ESPERE');
  END IF;
  SELECT id, nome, senha_hash INTO v FROM public.wake_instrutores WHERE cpf = v_cpf AND ativo;
  IF NOT FOUND OR v.senha_hash IS NULL OR v.senha_hash <> extensions.crypt(p_senha, v.senha_hash) THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_LOGIN');
  END IF;
  DELETE FROM public.wake_tentativas WHERE chave = 'inst:' || wake_priv.hash(v_cpf);
  PERFORM wake_priv.evento(v.nome, 'instrutor entrou', NULL);
  RETURN jsonb_build_object('ok', TRUE, 'token', wake_priv.inst_sessao(v.id), 'nome', v.nome);
END $$;

-- Primeiro acesso (ou senha nova): CPF, código de 6 números que o parque passou e a senha escolhida
CREATE OR REPLACE FUNCTION public.wake_inst_primeiro(p_cpf TEXT, p_codigo TEXT, p_senha TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_cpf TEXT := wake_priv.dig(p_cpf); v RECORD;
BEGIN
  IF NOT public.wake_cpf_valido(v_cpf) OR coalesce(p_codigo, '') !~ '^[0-9]{6}$' THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_CODIGO'); END IF;
  IF length(coalesce(p_senha, '')) < 6 OR length(p_senha) > 72 THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_SENHA_FRACA'); END IF;
  IF wake_priv.passou('inst:' || wake_priv.hash(v_cpf), 5, interval '15 minutes')
     OR wake_priv.passou('inst-ip:' || wake_priv.origem(), 30, interval '15 minutes') THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_ESPERE');
  END IF;
  SELECT id, nome INTO v FROM public.wake_instrutores
   WHERE cpf = v_cpf AND ativo AND codigo_hash = wake_priv.hash(v_cpf || ':' || p_codigo) AND codigo_expira_em > now();
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_CODIGO'); END IF;
  UPDATE public.wake_instrutores SET senha_hash = extensions.crypt(p_senha, extensions.gen_salt('bf', 10)), codigo_hash = NULL, codigo_expira_em = NULL WHERE id = v.id;
  DELETE FROM public.wake_inst_sessoes WHERE instrutor_id = v.id;
  DELETE FROM public.wake_tentativas WHERE chave = 'inst:' || wake_priv.hash(v_cpf);
  PERFORM wake_priv.evento(v.nome, 'instrutor criou a senha', NULL);
  RETURN jsonb_build_object('ok', TRUE, 'token', wake_priv.inst_sessao(v.id), 'nome', v.nome);
END $$;

CREATE OR REPLACE FUNCTION public.wake_inst_sair(p_acesso TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM public.wake_inst_sessoes WHERE hash = wake_priv.hash(p_acesso);
  RETURN jsonb_build_object('ok', TRUE);
END $$;

-- Painel -----------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION wake_priv.inst_codigo(p_id UUID, p_cpf TEXT) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v_c TEXT := lpad((('x' || substr(wake_priv.segredo(), 1, 8))::BIT(32)::BIGINT % 1000000)::TEXT, 6, '0');
BEGIN
  UPDATE public.wake_instrutores SET codigo_hash = wake_priv.hash(p_cpf || ':' || v_c), codigo_expira_em = now() + interval '7 days' WHERE id = p_id;
  RETURN v_c;
END $$;

CREATE OR REPLACE FUNCTION public.wake_admin_inst_listar() RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'nome', i.nome, 'cpf', '***.' || substr(i.cpf, 4, 3) || '.' || substr(i.cpf, 7, 3) || '-**',
            'ativo', i.ativo, 'tem_senha', i.senha_hash IS NOT NULL, 'codigo_pendente', i.codigo_hash IS NOT NULL AND i.codigo_expira_em > now(),
            'ultimo_login_em', i.ultimo_login_em) ORDER BY i.ativo DESC, i.nome), '[]'::JSONB) FROM public.wake_instrutores i);
END $$;

CREATE OR REPLACE FUNCTION public.wake_admin_inst_criar(p_nome TEXT, p_cpf TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_nome TEXT := wake_priv.limpa(p_nome); v_cpf TEXT := wake_priv.dig(p_cpf); v_id UUID;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  IF length(v_nome) NOT BETWEEN 2 AND 60 THEN RAISE EXCEPTION 'WAKE_DADOS: nome'; END IF;
  IF NOT public.wake_cpf_valido(v_cpf) THEN RAISE EXCEPTION 'WAKE_DADOS: cpf'; END IF;
  IF EXISTS (SELECT 1 FROM public.wake_instrutores WHERE cpf = v_cpf) THEN RAISE EXCEPTION 'WAKE_INST_EXISTE'; END IF;
  INSERT INTO public.wake_instrutores (nome, cpf, criado_por) VALUES (v_nome, v_cpf, auth.jwt() ->> 'email') RETURNING id INTO v_id;
  PERFORM wake_priv.evento('equipe', 'instrutor cadastrado', NULL, v_nome);
  RETURN jsonb_build_object('ok', TRUE, 'id', v_id, 'nome', v_nome, 'codigo', wake_priv.inst_codigo(v_id, v_cpf));
END $$;

-- Código novo: serve para quem ainda não entrou e para quem esqueceu a senha (a antiga deixa de valer)
CREATE OR REPLACE FUNCTION public.wake_admin_inst_codigo(p_id UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v RECORD;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  SELECT id, nome, cpf INTO v FROM public.wake_instrutores WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'WAKE_DADOS: instrutor'; END IF;
  UPDATE public.wake_instrutores SET senha_hash = NULL WHERE id = p_id;
  DELETE FROM public.wake_inst_sessoes WHERE instrutor_id = p_id;
  PERFORM wake_priv.evento('equipe', 'código novo do instrutor', NULL, v.nome);
  RETURN jsonb_build_object('ok', TRUE, 'nome', v.nome, 'codigo', wake_priv.inst_codigo(v.id, v.cpf));
END $$;

CREATE OR REPLACE FUNCTION public.wake_admin_inst_ativo(p_id UUID, p_ativo BOOLEAN) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_nome TEXT;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  UPDATE public.wake_instrutores SET ativo = coalesce(p_ativo, FALSE) WHERE id = p_id RETURNING nome INTO v_nome;
  IF v_nome IS NULL THEN RAISE EXCEPTION 'WAKE_DADOS: instrutor'; END IF;
  IF NOT coalesce(p_ativo, FALSE) THEN DELETE FROM public.wake_inst_sessoes WHERE instrutor_id = p_id; END IF;
  PERFORM wake_priv.evento('equipe', CASE WHEN p_ativo THEN 'instrutor reativado' ELSE 'instrutor desativado' END, NULL, v_nome);
  RETURN jsonb_build_object('ok', TRUE);
END $$;

-- Cadastros (leads): aceite opcional de receber novidades e promoções, e a lista para o painel
ALTER TABLE public.wake_pessoas ADD COLUMN IF NOT EXISTS marketing BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.wake_pessoas ADD COLUMN IF NOT EXISTS marketing_em TIMESTAMPTZ;

-- A própria pessoa marca ou desmarca. Sem p_aceita, só devolve como está.
CREATE OR REPLACE FUNCTION public.wake_marketing(p_token TEXT, p_aceita BOOLEAN DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v public.wake_pessoas := wake_priv.pessoa(p_token);
BEGIN
  IF p_aceita IS NOT NULL AND p_aceita IS DISTINCT FROM v.marketing THEN
    UPDATE public.wake_pessoas SET marketing = p_aceita, marketing_em = now() WHERE id = v.id;
    PERFORM wake_priv.evento('cliente', CASE WHEN p_aceita THEN 'aceitou receber promoções' ELSE 'cancelou receber promoções' END, NULL);
  END IF;
  RETURN jsonb_build_object('ok', TRUE, 'marketing', coalesce(p_aceita, v.marketing));
END $$;

CREATE OR REPLACE FUNCTION public.wake_admin_pessoas() RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'cpf', p.cpf, 'nascimento', p.nascimento, 'whatsapp', p.whatsapp,
            'email', p.email, 'criado_em', p.criado_em, 'marketing', p.marketing, 'marketing_em', p.marketing_em,
            'reservas', (SELECT count(*) FROM public.wake_pedidos d WHERE d.pessoa_id = p.id AND d.status = 'pago'))
            ORDER BY p.criado_em DESC), '[]'::JSONB) FROM public.wake_pessoas p);
END $$;

-- Os links de convite do instrutor deixam de valer
UPDATE public.wake_acessos SET revogado_em = now(), hash = NULL, convite_hash = NULL WHERE papel = 'instrutor' AND revogado_em IS NULL;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY['wake_inst_entrar(TEXT, TEXT)', 'wake_inst_primeiro(TEXT, TEXT, TEXT)', 'wake_inst_sair(TEXT)', 'wake_marketing(TEXT, BOOLEAN)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO anon, authenticated', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY['wake_admin_inst_listar()', 'wake_admin_inst_criar(TEXT, TEXT)', 'wake_admin_inst_codigo(UUID)', 'wake_admin_inst_ativo(UUID, BOOLEAN)', 'wake_admin_pessoas()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
