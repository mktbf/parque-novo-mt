-- ==============================================================================
-- PARQUE NOVO MATO GROSSO: WAKE PARK, ETAPA 2
-- Cadastro, carrinho, cupom, pedido, QR Code, check-in e painel do instrutor.
--
-- Rodar no SQL Editor do Supabase (projeto parque-novo-mt), DEPOIS de
-- supabase-wake-park.sql. Pode rodar mais de uma vez: só acrescenta, não apaga dados.
--
-- Regras de acesso:
--   * Visitante nunca lê nem grava tabela. Só chama as funções wake_* daqui.
--   * CPF sozinho não abre cadastro: pede CPF + nascimento + celular, com limite
--     de tentativas. O aparelho guarda um código secreto; o banco guarda só o hash.
--   * Preço, desconto, vaga, idade e dia são sempre conferidos aqui, nunca na tela.
--   * Instrutor entra por convite de uso único criado no painel. Vê nome, horário,
--     se é menor e o nome do responsável. Não vê CPF, telefone, e-mail nem valores.
--   * Fechado ao público, só faz pedido quem tem link de teste, e o pedido nasce
--     marcado como teste ('homologacao').
--   * Pagamento simulado só vale em pedido de teste. Enquanto pagamento_modo for
--     'simulado', o banco recusa abrir as reservas ao público.
--
-- Regras de 30/12/2026 (valem para o site e para o banco):
--   * O cadastro é de quem faz a reserva. Essa pessoa pode andar ou reservar para outras.
--   * De 1 a 3 pessoas por reserva. Cada pessoa vira uma ficha, para o check-in e o termo impresso.
--   * Hora dividida: valor por pessoa. Hora exclusiva: valor fechado, para até 3 pessoas.
--   * Idade mínima na configuração (idadeMinima, hoje 8 anos). Menor só com responsável.
--   * CPF de quem vai andar: obrigatório para adulto, opcional para menor.
--   * O aceite do uso de dados fica gravado com a versão do aviso.
-- ==============================================================================
BEGIN;

-- 0. Cópia de segurança do que já existe (fora da API) ---------------------------
CREATE SCHEMA IF NOT EXISTS wake_copia;
REVOKE ALL ON SCHEMA wake_copia FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS wake_copia.antes_etapa2_config    AS TABLE public.wake_config;
CREATE TABLE IF NOT EXISTS wake_copia.antes_etapa2_termos    AS TABLE public.wake_termos;
CREATE TABLE IF NOT EXISTS wake_copia.antes_etapa2_bloqueios AS TABLE public.wake_bloqueios;
CREATE TABLE IF NOT EXISTS wake_copia.antes_etapa2_reservas  AS TABLE public.wake_reservas;
REVOKE ALL ON ALL TABLES IN SCHEMA wake_copia FROM PUBLIC, anon, authenticated;

-- Funções internas ficam num esquema que a API não publica
CREATE SCHEMA IF NOT EXISTS wake_priv;
REVOKE ALL ON SCHEMA wake_priv FROM PUBLIC, anon, authenticated;

-- 1. Tabelas novas ----------------------------------------------------------------
ALTER TABLE public.wake_config
  ADD COLUMN IF NOT EXISTS pagamento_modo TEXT NOT NULL DEFAULT 'simulado'
  CHECK (pagamento_modo IN ('simulado', 'asaas'));

-- Hora exclusiva: R$ 270 (3 x R$ 90). Só entra se não existir. O parque confirma o valor no
-- painel antes de abrir (precoSoloConfirmado).
UPDATE public.wake_config
   SET dados = dados || jsonb_build_object('precoSoloCentavos', 27000)
 WHERE id = 1 AND NOT (dados ? 'precoSoloCentavos');
UPDATE public.wake_config
   SET dados = dados || jsonb_build_object('idadeMinima', 8)
 WHERE id = 1 AND NOT (dados ? 'idadeMinima');

CREATE TABLE IF NOT EXISTS public.wake_pessoas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cpf TEXT NOT NULL UNIQUE CHECK (public.wake_cpf_valido(cpf)),
  nome TEXT NOT NULL CHECK (length(nome) <= 120),
  nascimento DATE NOT NULL,
  whatsapp TEXT NOT NULL CHECK (whatsapp ~ '^\d{11}$'),
  email TEXT NOT NULL CHECK (length(email) <= 160),
  resp_nome TEXT CHECK (length(resp_nome) <= 120),
  resp_cpf TEXT CHECK (resp_cpf IS NULL OR public.wake_cpf_valido(resp_cpf)),
  resp_parentesco TEXT CHECK (length(resp_parentesco) <= 40),
  privacidade_ciente_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  privacidade_versao TEXT CHECK (length(privacidade_versao) <= 40),
  ambiente TEXT NOT NULL CHECK (ambiente IN ('homologacao', 'producao')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.wake_pessoas
  ADD COLUMN IF NOT EXISTS privacidade_versao TEXT CHECK (length(privacidade_versao) <= 40);

CREATE TABLE IF NOT EXISTS public.wake_sessoes (
  hash TEXT PRIMARY KEY,
  pessoa_id UUID NOT NULL REFERENCES public.wake_pessoas (id) ON DELETE CASCADE,
  expira_em TIMESTAMPTZ NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wake_sessoes_pessoa_idx ON public.wake_sessoes (pessoa_id);

CREATE TABLE IF NOT EXISTS public.wake_tentativas (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chave TEXT NOT NULL,
  em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wake_tentativas_idx ON public.wake_tentativas (chave, em);

CREATE TABLE IF NOT EXISTS public.wake_cupons (
  codigo TEXT PRIMARY KEY CHECK (codigo ~ '^[A-Z0-9]{3,20}$'),
  pct INT NOT NULL CHECK (pct BETWEEN 1 AND 90),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  so_teste BOOLEAN NOT NULL DEFAULT FALSE,
  validade DATE,
  limite_usos INT CHECK (limite_usos IS NULL OR limite_usos > 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO public.wake_cupons (codigo, pct, so_teste) VALUES ('TESTE10', 10, TRUE)
ON CONFLICT (codigo) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.wake_pedidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo TEXT NOT NULL UNIQUE,
  pessoa_id UUID NOT NULL REFERENCES public.wake_pessoas (id),
  idem TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aguardando' CHECK (status IN ('aguardando', 'pago', 'cancelado')),
  forma TEXT CHECK (forma IN ('pix', 'cartao', 'manual')),
  pagamento_modo TEXT NOT NULL,
  subtotal_centavos INT NOT NULL CHECK (subtotal_centavos >= 0),
  desconto_centavos INT NOT NULL DEFAULT 0 CHECK (desconto_centavos >= 0),
  total_centavos INT NOT NULL CHECK (total_centavos >= 0),
  cupom TEXT REFERENCES public.wake_cupons (codigo),
  termo_versao TEXT NOT NULL REFERENCES public.wake_termos (versao),
  termo_lido_em TIMESTAMPTZ NOT NULL,
  imagem_autorizada BOOLEAN NOT NULL DEFAULT FALSE,
  ambiente TEXT NOT NULL CHECK (ambiente IN ('homologacao', 'producao')),
  expira_em TIMESTAMPTZ NOT NULL,
  pago_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (total_centavos = subtotal_centavos - desconto_centavos),
  UNIQUE (pessoa_id, idem)
);
CREATE INDEX IF NOT EXISTS wake_pedidos_pessoa_idx ON public.wake_pedidos (pessoa_id, status);
-- Quantas pessoas vão andar, se quem reservou anda, e o aceite do uso de dados (item 11 do termo)
ALTER TABLE public.wake_pedidos
  ADD COLUMN IF NOT EXISTS pessoas INT NOT NULL DEFAULT 1 CHECK (pessoas BETWEEN 1 AND 10),
  ADD COLUMN IF NOT EXISTS eu BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS dados_autorizados_em TIMESTAMPTZ;

ALTER TABLE public.wake_reservas
  ADD COLUMN IF NOT EXISTS pedido_id UUID REFERENCES public.wake_pedidos (id),
  ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'comp' CHECK (tipo IN ('comp', 'solo')),
  ADD COLUMN IF NOT EXISTS cheio_centavos INT,
  ADD COLUMN IF NOT EXISTS checkin_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS checkin_por TEXT,
  ADD COLUMN IF NOT EXISTS termo_assinado_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pessoa_id UUID REFERENCES public.wake_pessoas (id),
  ADD COLUMN IF NOT EXISTS por_outro BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS ordem INT NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS wake_reservas_pedido_idx ON public.wake_reservas (pedido_id);
-- Cada ficha é uma pessoa na água. Menor pode não ter CPF: o do responsável fica na ficha.
ALTER TABLE public.wake_reservas ALTER COLUMN cpf DROP NOT NULL;
ALTER TABLE public.wake_reservas DROP CONSTRAINT IF EXISTS wake_reservas_cpf_check;
ALTER TABLE public.wake_reservas ADD CONSTRAINT wake_reservas_cpf_check
  CHECK (cpf IS NULL OR public.wake_cpf_valido(cpf));

-- Convites e aparelhos: instrutor (check-in) e teste (reservar com o site fechado)
CREATE TABLE IF NOT EXISTS public.wake_acessos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  papel TEXT NOT NULL CHECK (papel IN ('instrutor', 'teste')),
  nome TEXT NOT NULL CHECK (length(nome) BETWEEN 2 AND 60),
  convite_hash TEXT UNIQUE,
  convite_expira_em TIMESTAMPTZ,
  hash TEXT UNIQUE,
  expira_em TIMESTAMPTZ NOT NULL,
  revogado_em TIMESTAMPTZ,
  ativado_em TIMESTAMPTZ,
  ultimo_uso_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  criado_por TEXT
);

-- Histórico: quem fez o quê
CREATE TABLE IF NOT EXISTS public.wake_eventos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  em TIMESTAMPTZ NOT NULL DEFAULT now(),
  quem TEXT NOT NULL,
  acao TEXT NOT NULL,
  codigo TEXT,
  detalhe TEXT
);
CREATE INDEX IF NOT EXISTS wake_eventos_em_idx ON public.wake_eventos (em DESC);

-- 2. Portas das tabelas -------------------------------------------------------------
ALTER TABLE public.wake_pessoas    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_sessoes    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_tentativas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_cupons     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_pedidos    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_acessos    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_eventos    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.wake_pessoas, public.wake_sessoes, public.wake_tentativas, public.wake_cupons,
  public.wake_pedidos, public.wake_acessos, public.wake_eventos FROM PUBLIC, anon, authenticated;

-- Pessoas, sessões e tentativas ninguém lê pela API, nem a equipe.
GRANT SELECT, INSERT ON public.wake_cupons TO authenticated;
GRANT UPDATE (pct, ativo, validade, limite_usos) ON public.wake_cupons TO authenticated;
GRANT SELECT ON public.wake_pedidos TO authenticated;
GRANT SELECT ON public.wake_eventos TO authenticated;
GRANT SELECT (id, papel, nome, convite_expira_em, expira_em, revogado_em, ativado_em, ultimo_uso_em, criado_em)
  ON public.wake_acessos TO authenticated;

DROP POLICY IF EXISTS "Equipe wake_cupons" ON public.wake_cupons;
CREATE POLICY "Equipe wake_cupons" ON public.wake_cupons FOR ALL TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
DROP POLICY IF EXISTS "Equipe wake_pedidos" ON public.wake_pedidos;
CREATE POLICY "Equipe wake_pedidos" ON public.wake_pedidos FOR SELECT TO authenticated
  USING (public.is_site_admin());
DROP POLICY IF EXISTS "Equipe wake_eventos" ON public.wake_eventos;
CREATE POLICY "Equipe wake_eventos" ON public.wake_eventos FOR SELECT TO authenticated
  USING (public.is_site_admin());
DROP POLICY IF EXISTS "Equipe wake_acessos" ON public.wake_acessos;
CREATE POLICY "Equipe wake_acessos" ON public.wake_acessos FOR SELECT TO authenticated
  USING (public.is_site_admin());

-- 3. Peças internas -------------------------------------------------------------------
-- Cuiabá é sempre UTC-4
CREATE OR REPLACE FUNCTION wake_priv.agora() RETURNS TIMESTAMP
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT (clock_timestamp() AT TIME ZONE 'UTC') - interval '4 hours'
$$;

CREATE OR REPLACE FUNCTION wake_priv.hash(p TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT encode(sha256(convert_to(coalesce(p, ''), 'UTF8')), 'hex')
$$;

CREATE OR REPLACE FUNCTION wake_priv.segredo() RETURNS TEXT
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
$$;

CREATE OR REPLACE FUNCTION wake_priv.dig(p TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT regexp_replace(coalesce(p, ''), '\D', '', 'g')
$$;

CREATE OR REPLACE FUNCTION wake_priv.limpa(p TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT trim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g'))
$$;

CREATE OR REPLACE FUNCTION wake_priv.data(p TEXT) RETURNS DATE
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
  IF coalesce(p, '') !~ '^\d{4}-\d{2}-\d{2}$' THEN RETURN NULL; END IF;
  RETURN p::DATE;
EXCEPTION WHEN OTHERS THEN RETURN NULL;
END $$;

-- Endereço de quem chama, só em hash, para o limite de tentativas
CREATE OR REPLACE FUNCTION wake_priv.origem() RETURNS TEXT
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE h JSONB;
BEGIN
  h := nullif(current_setting('request.headers', true), '')::JSONB;
  RETURN wake_priv.hash(coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', 1)), 'sem-origem'));
EXCEPTION WHEN OTHERS THEN RETURN wake_priv.hash('sem-origem');
END $$;

-- Conta uma tentativa e diz se passou do limite. Quem chama deve RETORNAR o erro,
-- não dar RAISE, senão a contagem é desfeita junto.
CREATE OR REPLACE FUNCTION wake_priv.passou(p_chave TEXT, p_max INT, p_janela INTERVAL) RETURNS BOOLEAN
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE n INT;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('wake-lim:' || p_chave));
  DELETE FROM public.wake_tentativas WHERE em < now() - interval '1 day';
  SELECT count(*) INTO n FROM public.wake_tentativas WHERE chave = p_chave AND em > now() - p_janela;
  IF n >= p_max THEN RETURN TRUE; END IF;
  INSERT INTO public.wake_tentativas (chave) VALUES (p_chave);
  RETURN FALSE;
END $$;

CREATE OR REPLACE FUNCTION wake_priv.evento(p_quem TEXT, p_acao TEXT, p_codigo TEXT, p_det TEXT DEFAULT NULL) RETURNS VOID
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  INSERT INTO public.wake_eventos (quem, acao, codigo, detalhe) VALUES (p_quem, p_acao, p_codigo, p_det)
$$;

-- Confere o código do aparelho (instrutor ou teste). Devolve o nome, ou NULL.
CREATE OR REPLACE FUNCTION wake_priv.acesso(p_token TEXT, p_papel TEXT) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v RECORD;
BEGIN
  IF coalesce(p_token, '') !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
  SELECT id, nome, ultimo_uso_em INTO v FROM public.wake_acessos
   WHERE hash = wake_priv.hash(p_token) AND papel = p_papel
     AND revogado_em IS NULL AND expira_em > now();
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v.ultimo_uso_em IS NULL OR v.ultimo_uso_em < now() - interval '5 minutes' THEN
    UPDATE public.wake_acessos SET ultimo_uso_em = now() WHERE id = v.id;
  END IF;
  RETURN v.nome;
END $$;

CREATE OR REPLACE FUNCTION wake_priv.exige_instrutor(p_token TEXT) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v TEXT := wake_priv.acesso(p_token, 'instrutor');
BEGIN
  IF v IS NULL AND public.is_site_admin() THEN v := 'equipe'; END IF;
  IF v IS NULL THEN RAISE EXCEPTION 'WAKE_ACESSO'; END IF;
  RETURN v;
END $$;

-- Quem pode reservar agora e como o pedido nasce
CREATE OR REPLACE FUNCTION wake_priv.ambiente(p_acesso TEXT) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v_aberto BOOLEAN;
BEGIN
  SELECT aberto INTO v_aberto FROM public.wake_config WHERE id = 1;
  -- Aberto ao público, link de teste não vale mais: senão daria reserva de graça
  IF coalesce(v_aberto, FALSE) THEN RETURN 'producao'; END IF;
  IF wake_priv.acesso(p_acesso, 'teste') IS NOT NULL THEN RETURN 'homologacao'; END IF;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION wake_priv.exige_ambiente(p_acesso TEXT) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v TEXT := wake_priv.ambiente(p_acesso);
BEGIN
  IF v IS NULL THEN RAISE EXCEPTION 'WAKE_FECHADO'; END IF;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION wake_priv.pessoa(p_token TEXT) RETURNS public.wake_pessoas
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE v public.wake_pessoas;
BEGIN
  IF coalesce(p_token, '') ~ '^[0-9a-f]{64}$' THEN
    SELECT p.* INTO v FROM public.wake_sessoes s JOIN public.wake_pessoas p ON p.id = s.pessoa_id
     WHERE s.hash = wake_priv.hash(p_token) AND s.expira_em > now();
  END IF;
  IF v.id IS NULL THEN RAISE EXCEPTION 'WAKE_SESSAO'; END IF;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION wake_priv.abrir_sessao(p_pessoa UUID) RETURNS TEXT
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE v TEXT := wake_priv.segredo();
BEGIN
  DELETE FROM public.wake_sessoes WHERE expira_em < now();
  INSERT INTO public.wake_sessoes (hash, pessoa_id, expira_em)
  VALUES (wake_priv.hash(v), p_pessoa, now() + interval '30 days');
  RETURN v;
END $$;

-- Reserva que ocupa vaga: confirmada, ou pendente com o prazo de pagamento valendo
CREATE OR REPLACE FUNCTION wake_priv.ocupa(r public.wake_reservas) RETURNS BOOLEAN
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT CASE r.status
    WHEN 'cancelada' THEN FALSE
    WHEN 'confirmada' THEN TRUE
    ELSE r.pedido_id IS NULL OR EXISTS (
      SELECT 1 FROM public.wake_pedidos p
       WHERE p.id = r.pedido_id AND p.status = 'aguardando' AND p.expira_em > clock_timestamp())
  END
$$;

CREATE OR REPLACE FUNCTION wake_priv.bloqueado(p_data DATE, p_hora TIME) RETURNS BOOLEAN
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.wake_bloqueios b
                  WHERE b.data = p_data AND (b.hora IS NULL OR b.hora = p_hora))
$$;

-- Cabe mais este tipo neste horário?
DROP FUNCTION IF EXISTS wake_priv.cabe(DATE, TIME, TEXT, INT);
CREATE OR REPLACE FUNCTION wake_priv.cabe(p_data DATE, p_hora TIME, p_tipo TEXT, p_vagas INT, p_n INT DEFAULT 1) RETURNS BOOLEAN
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT CASE WHEN p_tipo = 'solo' THEN count(*) = 0 AND p_n <= p_vagas
              ELSE count(*) + p_n <= p_vagas AND count(*) FILTER (WHERE r.tipo = 'solo') = 0 END
    FROM public.wake_reservas r
   WHERE r.data = p_data AND r.hora = p_hora AND wake_priv.ocupa(r)
$$;

-- O horário existe na agenda, está dentro da janela e respeita a antecedência?
CREATE OR REPLACE FUNCTION wake_priv.horario_ok(c JSONB, p_data DATE, p_hora TIME) RETURNS BOOLEAN
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT coalesce(
    (c->'dias') @> to_jsonb(extract(dow FROM p_data)::INT)
    AND p_data BETWEEN wake_priv.agora()::DATE AND wake_priv.agora()::DATE + coalesce((c->>'diasAFrente')::INT, 45)
    AND p_data + p_hora >= wake_priv.agora() + make_interval(hours => coalesce((c->>'antecedenciaMinHoras')::INT, 2))
    AND p_hora >= (c->>'inicio')::TIME
    AND extract(epoch FROM p_hora) + d.m * 60 <= extract(epoch FROM (c->>'fim')::TIME)
    AND (extract(epoch FROM p_hora) - extract(epoch FROM (c->>'inicio')::TIME))::INT % (d.m * 60) = 0
  , FALSE)
  FROM (SELECT greatest(5, coalesce((c->>'duracaoMin')::INT, 60)) AS m) d
$$;

CREATE OR REPLACE FUNCTION wake_priv.trava(p_datas DATE[]) RETURNS VOID
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE d DATE;
BEGIN
  -- Sempre na mesma ordem, para duas compras nunca ficarem uma esperando a outra
  FOR d IN SELECT DISTINCT x FROM unnest(p_datas) x ORDER BY x LOOP
    PERFORM pg_advisory_xact_lock(hashtext('wake:' || d::TEXT));
  END LOOP;
END $$;

-- Confere e padroniza os dados do cadastro
CREATE OR REPLACE FUNCTION wake_priv.confere(p JSONB, p_resp_cpf_atual TEXT DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE
  v_nome TEXT := left(wake_priv.limpa(p->>'nome'), 121);
  v_nasc DATE := wake_priv.data(p->>'nascimento');
  v_whats TEXT := wake_priv.dig(p->>'whatsapp');
  v_email TEXT := lower(wake_priv.limpa(p->>'email'));
  v_hoje DATE := wake_priv.agora()::DATE;
  v_rn TEXT := left(wake_priv.limpa(p->>'resp_nome'), 121);
  v_rc TEXT := wake_priv.dig(p->>'resp_cpf');
  v_rp TEXT := wake_priv.limpa(p->>'resp_parentesco');
  v_min INT := coalesce((SELECT (dados->>'idadeMinima')::INT FROM public.wake_config WHERE id = 1), 8);
BEGIN
  IF v_nome !~ '^\S{2,}.* \S{2,}' OR length(v_nome) > 120 THEN RAISE EXCEPTION 'WAKE_DADOS: nome'; END IF;
  IF v_nasc IS NULL OR v_nasc >= v_hoje OR v_nasc < v_hoje - interval '110 years' THEN RAISE EXCEPTION 'WAKE_DADOS: nascimento'; END IF;
  IF age(v_hoje, v_nasc) < make_interval(years => v_min) THEN RAISE EXCEPTION 'WAKE_IDADE'; END IF;
  IF v_whats !~ '^[1-9]{2}9\d{8}$' THEN RAISE EXCEPTION 'WAKE_DADOS: whatsapp'; END IF;
  IF v_email !~ '^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$' OR length(v_email) > 160 THEN RAISE EXCEPTION 'WAKE_DADOS: email'; END IF;
  IF age(v_hoje, v_nasc) < interval '18 years' THEN
    IF v_rc = '' THEN v_rc := coalesce(p_resp_cpf_atual, ''); END IF;
    IF v_rn !~ '^\S{2,}.* \S{2,}' OR length(v_rn) > 120 THEN RAISE EXCEPTION 'WAKE_DADOS: resp_nome'; END IF;
    IF NOT public.wake_cpf_valido(v_rc) OR v_rc = wake_priv.dig(p->>'cpf') THEN RAISE EXCEPTION 'WAKE_DADOS: resp_cpf'; END IF;
    IF v_rp NOT IN ('Mãe', 'Pai', 'Tutor legal', 'Tutor ou guardião') THEN RAISE EXCEPTION 'WAKE_DADOS: resp_parentesco'; END IF;
  ELSE
    v_rn := NULL; v_rc := NULL; v_rp := NULL;
  END IF;
  RETURN jsonb_build_object('nome', v_nome, 'nascimento', v_nasc, 'whatsapp', v_whats, 'email', v_email,
                            'resp_nome', v_rn, 'resp_cpf', v_rc, 'resp_parentesco', v_rp);
END $$;

-- Confere quem vai andar e não é o dono do cadastro. Devolve os dados padronizados.
CREATE OR REPLACE FUNCTION wake_priv.andante(p JSONB, v public.wake_pessoas, c JSONB) RETURNS JSONB
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE
  v_nome TEXT := left(wake_priv.limpa(p->>'nome'), 121);
  v_nasc DATE := wake_priv.data(p->>'nascimento');
  v_cpf TEXT := nullif(wake_priv.dig(p->>'cpf'), '');
  v_hoje DATE := wake_priv.agora()::DATE;
  v_min INT := coalesce((c->>'idadeMinima')::INT, 8);
  v_rn TEXT; v_rc TEXT; v_rp TEXT := wake_priv.limpa(p->>'resp_parentesco');
BEGIN
  IF v_nome !~ '^\S{2,}.* \S{2,}' OR length(v_nome) > 120 THEN RAISE EXCEPTION 'WAKE_DADOS: nome'; END IF;
  IF v_nasc IS NULL OR v_nasc >= v_hoje OR v_nasc < v_hoje - interval '110 years' THEN RAISE EXCEPTION 'WAKE_DADOS: nascimento'; END IF;
  IF age(v_hoje, v_nasc) < make_interval(years => v_min) THEN RAISE EXCEPTION 'WAKE_IDADE'; END IF;
  IF v_cpf IS NOT NULL AND NOT public.wake_cpf_valido(v_cpf) THEN RAISE EXCEPTION 'WAKE_DADOS: cpf'; END IF;
  IF v_cpf = v.cpf THEN RAISE EXCEPTION 'WAKE_DADOS: cpf_repetido'; END IF;
  IF age(v_hoje, v_nasc) < interval '18 years' THEN
    IF v_rp NOT IN ('Mãe', 'Pai', 'Tutor legal', 'Tutor ou guardião') THEN RAISE EXCEPTION 'WAKE_DADOS: resp_parentesco'; END IF;
    IF coalesce(p->>'resp', 'eu') = 'eu' THEN
      -- O responsável é quem está reservando: precisa ser adulto
      IF age(v_hoje, v.nascimento) < interval '18 years' THEN RAISE EXCEPTION 'WAKE_RESPONSAVEL'; END IF;
      v_rn := v.nome; v_rc := v.cpf;
    ELSE
      v_rn := left(wake_priv.limpa(p->>'resp_nome'), 121); v_rc := wake_priv.dig(p->>'resp_cpf');
      IF v_rn !~ '^\S{2,}.* \S{2,}' OR length(v_rn) > 120 THEN RAISE EXCEPTION 'WAKE_DADOS: resp_nome'; END IF;
      IF NOT public.wake_cpf_valido(v_rc) OR v_rc = coalesce(v_cpf, '') THEN RAISE EXCEPTION 'WAKE_DADOS: resp_cpf'; END IF;
    END IF;
  ELSE
    IF v_cpf IS NULL THEN RAISE EXCEPTION 'WAKE_DADOS: cpf'; END IF;
    v_rp := NULL;
  END IF;
  RETURN jsonb_build_object('nome', v_nome, 'nascimento', v_nasc, 'cpf', v_cpf, 'eu', FALSE,
                            'resp_nome', v_rn, 'resp_cpf', v_rc, 'resp_parentesco', v_rp);
END $$;

-- O que o próprio cliente vê do pedido dele
CREATE OR REPLACE FUNCTION wake_priv.pedido_json(p_id UUID) RETURNS JSONB
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'codigo', p.codigo,
    'status', CASE WHEN p.status = 'aguardando' AND p.expira_em <= clock_timestamp() THEN 'expirado' ELSE p.status END,
    'forma', p.forma, 'subtotal', p.subtotal_centavos, 'desconto', p.desconto_centavos, 'total', p.total_centavos,
    'cupom', p.cupom, 'pagamento', p.pagamento_modo, 'teste', p.ambiente = 'homologacao',
    'segundos', greatest(0, extract(epoch FROM p.expira_em - clock_timestamp()))::INT,
    'pessoas', p.pessoas, 'eu', p.eu, 'imagem', p.imagem_autorizada, 'termo', p.termo_versao,
    'criado', p.criado_em, 'pago_em', p.pago_em,
    'itens', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'data', r.data, 'hora', to_char(r.hora, 'HH24:MI'), 'tipo', r.tipo, 'cheio', r.cheio_centavos,
        'valor', r.valor_centavos, 'status', r.status, 'chegou', r.checkin_em IS NOT NULL,
        'ordem', r.ordem, 'eu', NOT r.por_outro, 'nome', r.nome, 'nascimento', r.nascimento,
        'menor', r.menor, 'responsavel', r.resp_nome, 'parentesco', r.resp_parentesco) ORDER BY r.data, r.hora, r.ordem), '[]'::JSONB)
      FROM public.wake_reservas r WHERE r.pedido_id = p.id))
  FROM public.wake_pedidos p WHERE p.id = p_id
$$;

-- O que o instrutor vê. Sem CPF, telefone, e-mail nem valores.
CREATE OR REPLACE FUNCTION wake_priv.ficha(r public.wake_reservas) RETURNS JSONB
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'id', r.id, 'codigo', coalesce((SELECT p.codigo FROM public.wake_pedidos p WHERE p.id = r.pedido_id), r.codigo),
    'nome', r.nome, 'data', r.data, 'hora', to_char(r.hora, 'HH24:MI'), 'tipo', r.tipo,
    'menor', r.menor, 'responsavel', r.resp_nome,
    'grupo', coalesce((SELECT p.pessoas FROM public.wake_pedidos p WHERE p.id = r.pedido_id), 1),
    'reservou', CASE WHEN r.por_outro THEN (SELECT x.nome FROM public.wake_pessoas x WHERE x.id = r.pessoa_id) END,
    'situacao', CASE WHEN r.status = 'pendente' THEN 'nao_pago' ELSE r.status END,
    'chegou_em', r.checkin_em, 'teste', r.ambiente = 'homologacao')
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA wake_priv FROM PUBLIC, anon, authenticated;

-- 4. Funções do público -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.wake_entrada(p_acesso TEXT DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_c RECORD; v_amb TEXT := wake_priv.ambiente(p_acesso);
BEGIN
  SELECT dados, aberto, pagamento_modo INTO v_c FROM public.wake_config WHERE id = 1;
  RETURN jsonb_build_object(
    'aberto', v_c.aberto, 'pode', v_amb IS NOT NULL, 'teste', coalesce(v_amb = 'homologacao', FALSE),
    'pagamento', v_c.pagamento_modo,
    'config', jsonb_build_object(
      'dias', v_c.dados->'dias', 'inicio', v_c.dados->'inicio', 'fim', v_c.dados->'fim',
      'duracaoMin', v_c.dados->'duracaoMin', 'vagas', v_c.dados->'vagasPorHorario',
      'preco', v_c.dados->'precoCentavos', 'precoSolo', v_c.dados->'precoSoloCentavos',
      'soloAConfirmar', v_c.dados->'precoSoloConfirmado' IS DISTINCT FROM 'true'::JSONB,
      'antecedenciaMinHoras', v_c.dados->'antecedenciaMinHoras', 'diasAFrente', v_c.dados->'diasAFrente',
      'idadeMinima', coalesce(v_c.dados->'idadeMinima', '8'::JSONB),
      'privacidade', v_c.dados->'privacidade'),
    'termo', (SELECT jsonb_build_object('versao', versao, 'texto', texto,
                'provisorio', versao ILIKE 'MINUTA%' OR texto ILIKE '%TEXTO PROVISÓRIO%')
                FROM public.wake_termos WHERE vigente LIMIT 1));
END $$;

-- Agenda: quantas vagas livres, sem nenhum dado de pessoa
CREATE OR REPLACE FUNCTION public.wake_agenda(p_de DATE, p_ate DATE) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE c JSONB; v_vagas INT; v_dur INT; v_out JSONB;
BEGIN
  IF p_de IS NULL OR p_ate IS NULL OR p_ate < p_de OR p_ate - p_de > 92 THEN RAISE EXCEPTION 'WAKE_DADOS: periodo'; END IF;
  SELECT dados INTO c FROM public.wake_config WHERE id = 1;
  v_vagas := coalesce((c->>'vagasPorHorario')::INT, 1);
  v_dur := greatest(5, coalesce((c->>'duracaoMin')::INT, 60));
  WITH slots AS (
    SELECT d::DATE AS data, (time '00:00' + make_interval(mins => m)) AS hora
      FROM generate_series(p_de::TIMESTAMP, p_ate::TIMESTAMP, interval '1 day') d,
           generate_series((extract(epoch FROM (c->>'inicio')::TIME) / 60)::INT,
                           (extract(epoch FROM (c->>'fim')::TIME) / 60)::INT - v_dur, v_dur) m
     WHERE (c->'dias') @> to_jsonb(extract(dow FROM d)::INT)
  ), oc AS (
    SELECT r.data, r.hora, count(*)::INT AS n, bool_or(r.tipo = 'solo') AS solo
      FROM public.wake_reservas r
     WHERE r.data BETWEEN p_de AND p_ate AND r.status <> 'cancelada' AND wake_priv.ocupa(r)
     GROUP BY 1, 2
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'data', s.data, 'hora', to_char(s.hora, 'HH24:MI'),
      'livres', CASE WHEN x.fora OR coalesce(oc.solo, FALSE) THEN 0 ELSE greatest(0, v_vagas - coalesce(oc.n, 0)) END,
      'solo', NOT x.fora AND coalesce(oc.n, 0) = 0,
      'motivo', CASE WHEN x.bloq THEN 'bloqueado' WHEN x.fora THEN 'encerrado' WHEN oc.solo THEN 'exclusiva' END
    ) ORDER BY s.data, s.hora), '[]'::JSONB) INTO v_out
    FROM slots s
    LEFT JOIN oc ON oc.data = s.data AND oc.hora = s.hora
    CROSS JOIN LATERAL (SELECT b.bloq, b.bloq OR NOT wake_priv.horario_ok(c, s.data, s.hora) AS fora
                          FROM (SELECT wake_priv.bloqueado(s.data, s.hora) AS bloq) b) x;
  RETURN v_out;
END $$;

CREATE OR REPLACE FUNCTION public.wake_entrar(p_acesso TEXT, p JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_cpf TEXT := wake_priv.dig(p->>'cpf'); v_id UUID;
BEGIN
  PERFORM wake_priv.exige_ambiente(p_acesso);
  IF NOT public.wake_cpf_valido(v_cpf) THEN RAISE EXCEPTION 'WAKE_DADOS: cpf'; END IF;
  IF wake_priv.passou('entrar:' || wake_priv.hash(v_cpf), 5, interval '15 minutes')
     OR wake_priv.passou('entrar-ip:' || wake_priv.origem(), 40, interval '15 minutes') THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_ESPERE');
  END IF;
  SELECT id INTO v_id FROM public.wake_pessoas
   WHERE cpf = v_cpf AND nascimento = wake_priv.data(p->>'nascimento') AND whatsapp = wake_priv.dig(p->>'whatsapp');
  IF v_id IS NULL THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_NAO_CONFERE'); END IF;
  DELETE FROM public.wake_tentativas WHERE chave = 'entrar:' || wake_priv.hash(v_cpf);
  RETURN jsonb_build_object('ok', TRUE, 'token', wake_priv.abrir_sessao(v_id));
END $$;

CREATE OR REPLACE FUNCTION public.wake_cadastrar(p_acesso TEXT, p JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_amb TEXT := wake_priv.exige_ambiente(p_acesso);
  v_cpf TEXT := wake_priv.dig(p->>'cpf');
  d JSONB; v_id UUID;
BEGIN
  IF NOT public.wake_cpf_valido(v_cpf) THEN RAISE EXCEPTION 'WAKE_DADOS: cpf'; END IF;
  IF p->'lgpd' IS DISTINCT FROM 'true'::JSONB THEN RAISE EXCEPTION 'WAKE_DADOS: lgpd'; END IF;
  d := wake_priv.confere(p);
  IF wake_priv.passou('cadastro-ip:' || wake_priv.origem(), 30, interval '1 hour')
     OR wake_priv.passou('cadastro:' || wake_priv.hash(v_cpf), 5, interval '15 minutes') THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_ESPERE');
  END IF;
  INSERT INTO public.wake_pessoas (cpf, nome, nascimento, whatsapp, email, resp_nome, resp_cpf, resp_parentesco, privacidade_versao, ambiente)
  VALUES (v_cpf, d->>'nome', (d->>'nascimento')::DATE, d->>'whatsapp', d->>'email',
          d->>'resp_nome', d->>'resp_cpf', d->>'resp_parentesco', nullif(left(wake_priv.limpa(p->>'privacidade_versao'), 40), ''), v_amb)
  ON CONFLICT (cpf) DO NOTHING RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    -- CPF já cadastrado: só entra se nascimento e celular forem os mesmos
    SELECT id INTO v_id FROM public.wake_pessoas
     WHERE cpf = v_cpf AND nascimento = (d->>'nascimento')::DATE AND whatsapp = d->>'whatsapp';
    IF v_id IS NULL THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_CPF_CADASTRADO'); END IF;
  END IF;
  RETURN jsonb_build_object('ok', TRUE, 'token', wake_priv.abrir_sessao(v_id));
END $$;

CREATE OR REPLACE FUNCTION public.wake_conta(p_token TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v public.wake_pessoas := wake_priv.pessoa(p_token);
BEGIN
  RETURN jsonb_build_object('ok', TRUE, 'nome', v.nome, 'nascimento', v.nascimento, 'whatsapp', v.whatsapp, 'email', v.email,
    'cpf', '***.' || substr(v.cpf, 4, 3) || '.' || substr(v.cpf, 7, 3) || '-**',
    'menor', age(wake_priv.agora()::DATE, v.nascimento) < interval '18 years',
    'resp_nome', v.resp_nome, 'resp_parentesco', v.resp_parentesco,
    'privacidade_versao', v.privacidade_versao,
    'aberto', (SELECT wake_priv.pedido_json(p.id) FROM public.wake_pedidos p
                WHERE p.pessoa_id = v.id AND p.status = 'aguardando' AND p.expira_em > clock_timestamp()
                ORDER BY p.criado_em DESC LIMIT 1),
    'pedidos', (SELECT coalesce(jsonb_agg(wake_priv.pedido_json(x.id) ORDER BY x.criado_em DESC), '[]'::JSONB)
      FROM (SELECT p.id, p.criado_em FROM public.wake_pedidos p
             WHERE p.pessoa_id = v.id AND p.status = 'pago'
               AND EXISTS (SELECT 1 FROM public.wake_reservas r WHERE r.pedido_id = p.id
                            AND r.status = 'confirmada' AND r.data >= wake_priv.agora()::DATE)
             ORDER BY p.criado_em DESC LIMIT 20) x));
END $$;

CREATE OR REPLACE FUNCTION public.wake_atualizar(p_token TEXT, p JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v public.wake_pessoas := wake_priv.pessoa(p_token); d JSONB;
BEGIN
  d := wake_priv.confere(p || jsonb_build_object('cpf', v.cpf), v.resp_cpf);
  UPDATE public.wake_pessoas SET nome = d->>'nome', nascimento = (d->>'nascimento')::DATE, whatsapp = d->>'whatsapp',
    email = d->>'email', resp_nome = d->>'resp_nome', resp_cpf = d->>'resp_cpf',
    resp_parentesco = d->>'resp_parentesco', atualizado_em = now() WHERE id = v.id;
  IF p->'lgpd' = 'true'::JSONB THEN
    UPDATE public.wake_pessoas SET privacidade_ciente_em = now(),
      privacidade_versao = nullif(left(wake_priv.limpa(p->>'privacidade_versao'), 40), '') WHERE id = v.id;
  END IF;
  RETURN jsonb_build_object('ok', TRUE);
END $$;

CREATE OR REPLACE FUNCTION public.wake_sair(p_token TEXT) RETURNS JSONB
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  WITH x AS (DELETE FROM public.wake_sessoes WHERE hash = wake_priv.hash(p_token) RETURNING 1)
  SELECT jsonb_build_object('ok', TRUE) FROM (SELECT count(*) FROM x) y
$$;

-- Cupom vale? Devolve o desconto ou NULL
CREATE OR REPLACE FUNCTION wake_priv.cupom_pct(p_codigo TEXT, p_amb TEXT) RETURNS INT
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT c.pct FROM public.wake_cupons c
   WHERE c.codigo = p_codigo AND c.ativo AND (NOT c.so_teste OR p_amb = 'homologacao')
     AND (c.validade IS NULL OR c.validade >= wake_priv.agora()::DATE)
     AND (c.limite_usos IS NULL OR c.limite_usos > (
       SELECT count(*) FROM public.wake_pedidos p WHERE p.cupom = c.codigo AND p.ambiente = p_amb
          AND (p.status = 'pago' OR (p.status = 'aguardando' AND p.expira_em > clock_timestamp()))))
$$;
REVOKE ALL ON FUNCTION wake_priv.cupom_pct(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.wake_cupom(p_token TEXT, p_acesso TEXT, p_codigo TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v public.wake_pessoas := wake_priv.pessoa(p_token);
  v_amb TEXT := wake_priv.exige_ambiente(p_acesso);
  v_cod TEXT := upper(wake_priv.limpa(p_codigo)); v_pct INT;
BEGIN
  IF wake_priv.passou('cupom:' || v.id, 15, interval '15 minutes') THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_ESPERE'); END IF;
  v_pct := wake_priv.cupom_pct(v_cod, v_amb);
  IF v_pct IS NULL THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_CUPOM'); END IF;
  RETURN jsonb_build_object('ok', TRUE, 'codigo', v_cod, 'pct', v_pct);
END $$;

-- Fecha o carrinho: confere tudo, segura as vagas por 15 minutos e devolve o pedido
CREATE OR REPLACE FUNCTION public.wake_pedir(p_token TEXT, p_acesso TEXT, p JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v public.wake_pessoas := wake_priv.pessoa(p_token);
  v_amb TEXT := wake_priv.exige_ambiente(p_acesso);
  c RECORD; v_idem TEXT := left(coalesce(p->>'idem', ''), 60);
  v_ped public.wake_pedidos; v_termo TEXT; v_cupom TEXT := nullif(upper(wake_priv.limpa(p->>'cupom')), '');
  v_pct INT := 0; v_datas DATE[]; i RECORD; g RECORD; x JSONB; n INT := 0; v_seq INT := 0; v_vagas INT;
  v_n INT; v_eu BOOLEAN := coalesce(p->'eu' = 'true'::JSONB, FALSE);
  v_outros JSONB := coalesce(p->'outros', '[]'::JSONB); v_gente JSONB := '[]'::JSONB;
  v_cheio INT; v_valor INT; v_sub INT := 0; v_tot INT := 0; v_menor BOOLEAN; v_cod TEXT; v_ruins JSONB := '[]'::JSONB;
  A CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
BEGIN
  IF length(v_idem) < 8 THEN RAISE EXCEPTION 'WAKE_DADOS: idem'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('wake-pessoa:' || v.id));
  -- Toque duplo no botão: devolve o mesmo pedido
  SELECT * INTO v_ped FROM public.wake_pedidos WHERE pessoa_id = v.id AND idem = v_idem;
  IF FOUND THEN RETURN jsonb_build_object('ok', TRUE, 'pedido', wake_priv.pedido_json(v_ped.id)); END IF;

  SELECT dados, pagamento_modo INTO c FROM public.wake_config WHERE id = 1;
  IF v_amb = 'producao' AND c.pagamento_modo = 'simulado' THEN RAISE EXCEPTION 'WAKE_PAGAMENTO_SIMULADO'; END IF;
  v_vagas := coalesce((c.dados->>'vagasPorHorario')::INT, 1);

  SELECT versao INTO v_termo FROM public.wake_termos WHERE vigente LIMIT 1;
  IF v_termo IS NULL OR v_termo IS DISTINCT FROM p->>'termo_versao' OR p->'termo_lido' IS DISTINCT FROM 'true'::JSONB
     OR p->'dados' IS DISTINCT FROM 'true'::JSONB THEN
    RAISE EXCEPTION 'WAKE_TERMO';
  END IF;

  -- Quem vai andar: o dono do cadastro (se for) e as outras pessoas, até o limite da hora
  v_n := CASE WHEN coalesce(p->>'n', '1') ~ '^\d{1,2}$' THEN coalesce(p->>'n', '1')::INT END;
  IF v_n IS NULL OR v_n NOT BETWEEN 1 AND least(v_vagas, 10) THEN RAISE EXCEPTION 'WAKE_DADOS: pessoas'; END IF;
  IF jsonb_typeof(v_outros) IS DISTINCT FROM 'array' OR jsonb_array_length(v_outros) <> v_n - v_eu::INT THEN
    RAISE EXCEPTION 'WAKE_DADOS: outros';
  END IF;
  IF v_eu THEN
    v_gente := jsonb_build_array(jsonb_build_object('nome', v.nome, 'nascimento', v.nascimento, 'cpf', v.cpf, 'eu', TRUE,
      'resp_nome', v.resp_nome, 'resp_cpf', v.resp_cpf, 'resp_parentesco', v.resp_parentesco));
  END IF;
  FOR x IN SELECT e FROM jsonb_array_elements(v_outros) e LOOP
    v_gente := v_gente || jsonb_build_array(wake_priv.andante(x, v, c.dados));
  END LOOP;
  IF (SELECT count(e->>'cpf') <> count(DISTINCT e->>'cpf') FROM jsonb_array_elements(v_gente) e) THEN
    RAISE EXCEPTION 'WAKE_DADOS: cpf_repetido';
  END IF;

  IF jsonb_typeof(p->'itens') IS DISTINCT FROM 'array' OR jsonb_array_length(p->'itens') NOT BETWEEN 1 AND 10 THEN
    RAISE EXCEPTION 'WAKE_DADOS: itens';
  END IF;
  CREATE TEMP TABLE IF NOT EXISTS wake_itens (data DATE, hora TIME, tipo TEXT) ON COMMIT DROP;
  DELETE FROM pg_temp.wake_itens WHERE TRUE;
  INSERT INTO pg_temp.wake_itens
    SELECT wake_priv.data(y->>'data'), CASE WHEN y->>'hora' ~ '^([01]\d|2[0-3]):[0-5]\d$' THEN (y->>'hora')::TIME END, y->>'tipo'
      FROM jsonb_array_elements(p->'itens') y;
  IF EXISTS (SELECT 1 FROM pg_temp.wake_itens t WHERE t.data IS NULL OR t.hora IS NULL OR t.tipo IS NULL OR t.tipo NOT IN ('comp', 'solo'))
     OR (SELECT count(*) <> count(DISTINCT (t.data, t.hora)) FROM pg_temp.wake_itens t) THEN
    RAISE EXCEPTION 'WAKE_DADOS: itens';
  END IF;

  -- Um pedido aberto por vez: o anterior que não foi pago solta as vagas
  UPDATE public.wake_reservas SET status = 'cancelada', atualizado_em = now(), atualizado_por = 'cliente'
   WHERE status = 'pendente' AND pedido_id IN (SELECT id FROM public.wake_pedidos WHERE pessoa_id = v.id AND status = 'aguardando');
  UPDATE public.wake_pedidos SET status = 'cancelado' WHERE pessoa_id = v.id AND status = 'aguardando';

  SELECT array_agg(t.data) INTO v_datas FROM pg_temp.wake_itens t;
  PERFORM wake_priv.trava(v_datas);

  -- Junta todos os horários que não dão mais, para a tela tirar de uma vez
  FOR i IN SELECT * FROM pg_temp.wake_itens t ORDER BY t.data, t.hora LOOP
    IF NOT wake_priv.horario_ok(c.dados, i.data, i.hora) OR wake_priv.bloqueado(i.data, i.hora)
       OR NOT wake_priv.cabe(i.data, i.hora, i.tipo, v_vagas, v_n)
       -- a mesma pessoa não entra duas vezes no mesmo horário
       OR EXISTS (SELECT 1 FROM public.wake_reservas r, jsonb_array_elements(v_gente) e
                   WHERE r.data = i.data AND r.hora = i.hora AND wake_priv.ocupa(r)
                     AND ((e->>'cpf' IS NOT NULL AND r.cpf = e->>'cpf')
                       OR (e->>'cpf' IS NULL AND r.cpf IS NULL AND r.pessoa_id = v.id
                           AND lower(r.nome) = lower(e->>'nome') AND r.nascimento = (e->>'nascimento')::DATE))) THEN
      v_ruins := v_ruins || jsonb_build_object('data', i.data, 'hora', to_char(i.hora, 'HH24:MI'));
    END IF;
  END LOOP;
  IF jsonb_array_length(v_ruins) > 0 THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_ESGOTADO', 'itens', v_ruins);
  END IF;

  IF v_cupom IS NOT NULL THEN
    PERFORM 1 FROM public.wake_cupons WHERE codigo = v_cupom FOR UPDATE;
    v_pct := wake_priv.cupom_pct(v_cupom, v_amb);
    IF v_pct IS NULL THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_CUPOM'); END IF;
  END IF;

  -- Hora dividida: valor por pessoa. Hora exclusiva: valor fechado, seja 1, 2 ou 3 pessoas.
  SELECT sum(q.cheio), sum(round(q.cheio * (100 - v_pct) / 100.0)) INTO v_sub, v_tot
    FROM (SELECT CASE WHEN t.tipo = 'solo' THEN (c.dados->>'precoSoloCentavos')::INT ELSE (c.dados->>'precoCentavos')::INT * v_n END AS cheio
            FROM pg_temp.wake_itens t) q;
  IF v_sub IS NULL OR v_sub <= 0 THEN RAISE EXCEPTION 'WAKE_DADOS: preco'; END IF;
  -- A pessoa só fecha pelo valor que viu na tela
  IF (p->>'total') IS DISTINCT FROM v_tot::TEXT THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_PRECO_MUDOU', 'total', v_tot);
  END IF;

  LOOP
    v_cod := 'WK' || (SELECT string_agg(substr(A, 1 + (get_byte(b.x, g2) % 32), 1), '')
                        FROM (SELECT decode(replace(gen_random_uuid()::TEXT, '-', ''), 'hex') AS x) b, generate_series(0, 3) g2);
    n := n + 1;
    BEGIN
      INSERT INTO public.wake_pedidos (codigo, pessoa_id, idem, pagamento_modo, subtotal_centavos, desconto_centavos, total_centavos,
        cupom, termo_versao, termo_lido_em, imagem_autorizada, ambiente, expira_em, pessoas, eu, dados_autorizados_em)
      VALUES (v_cod, v.id, v_idem, CASE WHEN v_amb = 'homologacao' THEN 'simulado' ELSE c.pagamento_modo END, v_sub, v_sub - v_tot, v_tot,
        v_cupom, v_termo, now(), v_eu AND coalesce(p->'imagem' = 'true'::JSONB, FALSE), v_amb, clock_timestamp() + interval '15 minutes',
        v_n, v_eu, now())
      RETURNING * INTO v_ped;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF n >= 20 THEN RAISE EXCEPTION 'WAKE_ERRO: codigo'; END IF;
    END;
  END LOOP;

  n := 0;
  FOR i IN SELECT * FROM pg_temp.wake_itens t ORDER BY t.data, t.hora LOOP
    n := n + 1;
    v_cheio := CASE WHEN i.tipo = 'solo' THEN (c.dados->>'precoSoloCentavos')::INT ELSE (c.dados->>'precoCentavos')::INT * v_n END;
    v_valor := round(v_cheio * (100 - v_pct) / 100.0);
    -- Uma ficha por pessoa. O valor do horário é repartido; o que sobra de centavo fica na primeira.
    FOR g IN SELECT e, ord::INT AS k FROM jsonb_array_elements(v_gente) WITH ORDINALITY AS t2(e, ord) ORDER BY ord LOOP
      v_seq := v_seq + 1;
      v_menor := age(i.data, (g.e->>'nascimento')::DATE) < interval '18 years';
      IF v_menor AND (g.e->>'resp_nome' IS NULL OR g.e->>'resp_cpf' IS NULL) THEN RAISE EXCEPTION 'WAKE_RESPONSAVEL'; END IF;
      INSERT INTO public.wake_reservas (codigo, pedido_id, data, hora, tipo, status, cheio_centavos, valor_centavos,
        nome, cpf, nascimento, whatsapp, email, menor, resp_nome, resp_cpf, resp_parentesco,
        termo_versao, termo_aceito_em, termo_assinante, privacidade_ciente_em, ambiente, pessoa_id, por_outro, ordem)
      VALUES (v_cod || '-' || v_seq, v_ped.id, i.data, i.hora, i.tipo, 'pendente',
        v_cheio / v_n + CASE WHEN g.k = 1 THEN v_cheio % v_n ELSE 0 END,
        v_valor / v_n + CASE WHEN g.k = 1 THEN v_valor % v_n ELSE 0 END,
        g.e->>'nome', g.e->>'cpf', (g.e->>'nascimento')::DATE, v.whatsapp, v.email, v_menor,
        CASE WHEN v_menor THEN g.e->>'resp_nome' END, CASE WHEN v_menor THEN g.e->>'resp_cpf' END, CASE WHEN v_menor THEN g.e->>'resp_parentesco' END,
        v_termo, now(), CASE WHEN v_menor THEN g.e->>'resp_nome' ELSE g.e->>'nome' END, v.privacidade_ciente_em, v_amb,
        v.id, NOT coalesce((g.e->>'eu')::BOOLEAN, FALSE), g.k);
    END LOOP;
  END LOOP;
  IF v_amb = 'producao' AND v.ambiente = 'homologacao' THEN
    UPDATE public.wake_pessoas SET ambiente = 'producao' WHERE id = v.id;
  END IF;
  PERFORM wake_priv.evento('cliente', 'pedido', v_cod, n || ' horário(s), ' || v_n || ' pessoa(s)');
  RETURN jsonb_build_object('ok', TRUE, 'pedido', wake_priv.pedido_json(v_ped.id));
END $$;

-- Pagamento simulado: só em pedido de teste, nunca em pedido do público
CREATE OR REPLACE FUNCTION public.wake_pagar_teste(p_token TEXT, p_codigo TEXT, p_forma TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v public.wake_pessoas := wake_priv.pessoa(p_token); d public.wake_pedidos; v_datas DATE[];
BEGIN
  IF p_forma IS NULL OR p_forma NOT IN ('pix', 'cartao') THEN RAISE EXCEPTION 'WAKE_DADOS: forma'; END IF;
  SELECT * INTO d FROM public.wake_pedidos WHERE pessoa_id = v.id AND codigo = p_codigo;
  IF NOT FOUND THEN RAISE EXCEPTION 'WAKE_PEDIDO'; END IF;
  IF d.ambiente <> 'homologacao' OR d.pagamento_modo <> 'simulado' OR (SELECT aberto FROM public.wake_config WHERE id = 1) THEN RAISE EXCEPTION 'WAKE_SO_TESTE'; END IF;
  SELECT array_agg(data) INTO v_datas FROM public.wake_reservas WHERE pedido_id = d.id;
  PERFORM wake_priv.trava(v_datas);
  SELECT * INTO d FROM public.wake_pedidos WHERE id = d.id FOR UPDATE;
  IF d.status = 'pago' THEN RETURN jsonb_build_object('ok', TRUE, 'pedido', wake_priv.pedido_json(d.id)); END IF;
  IF d.status <> 'aguardando' OR d.expira_em <= clock_timestamp() THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_EXPIRADO'); END IF;
  UPDATE public.wake_pedidos SET status = 'pago', forma = p_forma, pago_em = now() WHERE id = d.id;
  UPDATE public.wake_reservas SET status = 'confirmada', atualizado_em = now(), atualizado_por = 'pagamento simulado'
   WHERE pedido_id = d.id AND status = 'pendente';
  PERFORM wake_priv.evento('cliente', 'pagamento simulado', d.codigo);
  RETURN jsonb_build_object('ok', TRUE, 'pedido', wake_priv.pedido_json(d.id));
END $$;

-- A pessoa desistiu antes de pagar: solta as vagas na hora
CREATE OR REPLACE FUNCTION public.wake_desistir(p_token TEXT, p_codigo TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v public.wake_pessoas := wake_priv.pessoa(p_token); v_id UUID;
BEGIN
  UPDATE public.wake_pedidos SET status = 'cancelado'
   WHERE pessoa_id = v.id AND codigo = p_codigo AND status = 'aguardando' RETURNING id INTO v_id;
  IF v_id IS NOT NULL THEN
    UPDATE public.wake_reservas SET status = 'cancelada', atualizado_em = now(), atualizado_por = 'cliente'
     WHERE pedido_id = v_id AND status = 'pendente';
  END IF;
  RETURN jsonb_build_object('ok', TRUE);
END $$;

-- 5. Funções do instrutor ------------------------------------------------------------------
-- O convite vale uma vez: o aparelho que abrir primeiro fica com o acesso
CREATE OR REPLACE FUNCTION public.wake_acesso_ativar(p_convite TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_t TEXT := wake_priv.segredo(); v RECORD;
BEGIN
  UPDATE public.wake_acessos SET hash = wake_priv.hash(v_t), convite_hash = NULL, ativado_em = now()
   WHERE convite_hash = wake_priv.hash(p_convite) AND convite_expira_em > now() AND revogado_em IS NULL AND expira_em > now()
  RETURNING nome INTO v;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_CONVITE'); END IF;
  PERFORM wake_priv.evento(v.nome, 'aparelho liberado', NULL);
  RETURN jsonb_build_object('ok', TRUE, 'token', v_t, 'nome', v.nome);
END $$;

CREATE OR REPLACE FUNCTION public.wake_inst_dia(p_acesso TEXT, p_data DATE) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_nome TEXT := wake_priv.exige_instrutor(p_acesso); c JSONB; v_hoje DATE := wake_priv.agora()::DATE; v_data DATE;
BEGIN
  SELECT dados INTO c FROM public.wake_config WHERE id = 1;
  -- Sem dia informado: hoje, se tiver operação; senão, o próximo dia com reserva
  v_data := coalesce(p_data, (SELECT min(r.data) FROM public.wake_reservas r WHERE r.data >= v_hoje AND r.status = 'confirmada'), v_hoje);
  RETURN jsonb_build_object('ok', TRUE, 'quem', v_nome, 'hoje', v_hoje, 'data', v_data,
    'vagas', (c->>'vagasPorHorario')::INT, 'duracaoMin', (c->>'duracaoMin')::INT, 'dias', c->'dias', 'diasAFrente', c->'diasAFrente',
    'reservas', (SELECT coalesce(jsonb_agg(wake_priv.ficha(r) ORDER BY r.hora, r.nome), '[]'::JSONB)
                   FROM public.wake_reservas r WHERE r.data = v_data AND r.status = 'confirmada'));
END $$;

CREATE OR REPLACE FUNCTION public.wake_inst_abrir(p_acesso TEXT, p_codigo TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v TEXT := wake_priv.exige_instrutor(p_acesso); v_out JSONB;
BEGIN
  SELECT jsonb_agg(wake_priv.ficha(r) ORDER BY r.data, r.hora) INTO v_out
    FROM public.wake_pedidos p JOIN public.wake_reservas r ON r.pedido_id = p.id
   WHERE p.codigo = upper(wake_priv.limpa(p_codigo));
  IF v_out IS NULL THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_NAO_ACHEI'); END IF;
  RETURN jsonb_build_object('ok', TRUE, 'hoje', wake_priv.agora()::DATE, 'reservas', v_out);
END $$;

CREATE OR REPLACE FUNCTION public.wake_inst_checkin(p_acesso TEXT, p_id UUID, p_itens TEXT[]) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_quem TEXT := wake_priv.exige_instrutor(p_acesso); r public.wake_reservas; v_precisa TEXT[];
BEGIN
  SELECT * INTO r FROM public.wake_reservas WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'WAKE_NAO_ACHEI'; END IF;
  IF r.status <> 'confirmada' THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_NAO_CONFIRMADA', 'reserva', wake_priv.ficha(r)); END IF;
  IF r.checkin_em IS NOT NULL THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_JA_CHEGOU', 'reserva', wake_priv.ficha(r)); END IF;
  IF r.data <> wake_priv.agora()::DATE AND r.ambiente <> 'homologacao' THEN
    RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_OUTRO_DIA', 'reserva', wake_priv.ficha(r));
  END IF;
  v_precisa := ARRAY['doc', 'termo', 'equip'] || CASE WHEN r.menor THEN ARRAY['resp'] ELSE ARRAY[]::TEXT[] END;
  IF NOT coalesce(p_itens, ARRAY[]::TEXT[]) @> v_precisa THEN RAISE EXCEPTION 'WAKE_ITENS'; END IF;
  UPDATE public.wake_reservas SET checkin_em = now(), checkin_por = v_quem, termo_assinado_em = now(), atualizado_em = now(), atualizado_por = v_quem
   WHERE id = p_id RETURNING * INTO r;
  PERFORM wake_priv.evento(v_quem, 'check-in', r.codigo, array_to_string(v_precisa, ', '));
  RETURN jsonb_build_object('ok', TRUE, 'reserva', wake_priv.ficha(r));
END $$;

CREATE OR REPLACE FUNCTION public.wake_inst_desfazer(p_acesso TEXT, p_id UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_quem TEXT := wake_priv.exige_instrutor(p_acesso); r public.wake_reservas;
BEGIN
  UPDATE public.wake_reservas SET checkin_em = NULL, checkin_por = NULL, termo_assinado_em = NULL, atualizado_em = now(), atualizado_por = v_quem
   WHERE id = p_id AND checkin_em > now() - interval '12 hours' RETURNING * INTO r;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', FALSE, 'erro', 'WAKE_NAO_DESFAZ'); END IF;
  PERFORM wake_priv.evento(v_quem, 'check-in desfeito', r.codigo);
  RETURN jsonb_build_object('ok', TRUE, 'reserva', wake_priv.ficha(r));
END $$;

-- 6. Funções da equipe ------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.wake_admin_acesso_criar(p_papel TEXT, p_nome TEXT, p_dias INT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_t TEXT := wake_priv.segredo(); v_nome TEXT := wake_priv.limpa(p_nome); v_dias INT := least(greatest(coalesce(p_dias, 30), 1), 180);
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  IF p_papel IS NULL OR p_papel NOT IN ('instrutor', 'teste') OR length(v_nome) NOT BETWEEN 2 AND 60 THEN RAISE EXCEPTION 'WAKE_DADOS: acesso'; END IF;
  IF p_papel = 'instrutor' THEN
    INSERT INTO public.wake_acessos (papel, nome, convite_hash, convite_expira_em, expira_em, criado_por)
    VALUES (p_papel, v_nome, wake_priv.hash(v_t), now() + interval '3 days', now() + make_interval(days => v_dias), auth.jwt() ->> 'email');
  ELSE
    INSERT INTO public.wake_acessos (papel, nome, hash, expira_em, criado_por)
    VALUES (p_papel, v_nome, wake_priv.hash(v_t), now() + make_interval(days => v_dias), auth.jwt() ->> 'email');
  END IF;
  PERFORM wake_priv.evento('equipe', 'acesso criado', NULL, p_papel || ': ' || v_nome);
  RETURN jsonb_build_object('ok', TRUE, 'codigo', v_t);
END $$;

CREATE OR REPLACE FUNCTION public.wake_admin_acesso_revogar(p_id UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_nome TEXT;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  UPDATE public.wake_acessos SET revogado_em = now(), hash = NULL, convite_hash = NULL
   WHERE id = p_id AND revogado_em IS NULL RETURNING nome INTO v_nome;
  IF v_nome IS NOT NULL THEN PERFORM wake_priv.evento('equipe', 'acesso cortado', NULL, v_nome); END IF;
  RETURN jsonb_build_object('ok', TRUE);
END $$;

-- Mesma função da etapa 1, agora sabendo de hora exclusiva, pedido e check-in
CREATE OR REPLACE FUNCTION public.wake_admin_status(p_id UUID, p_status TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.wake_reservas; v_vagas INT;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('confirmada', 'cancelada') THEN RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: status'; END IF;
  SELECT * INTO r FROM public.wake_reservas WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: reserva'; END IF;
  PERFORM wake_priv.trava(ARRAY[r.data]);
  SELECT * INTO r FROM public.wake_reservas WHERE id = p_id FOR UPDATE;
  IF r.status = p_status THEN RETURN jsonb_build_object('ok', TRUE, 'id', p_id, 'status', p_status); END IF;
  IF p_status = 'cancelada' AND r.checkin_em IS NOT NULL THEN RAISE EXCEPTION 'WAKE_JA_CHEGOU'; END IF;
  IF p_status = 'confirmada' AND NOT wake_priv.ocupa(r) THEN
    SELECT coalesce((dados->>'vagasPorHorario')::INT, 1) INTO v_vagas FROM public.wake_config WHERE id = 1;
    IF NOT wake_priv.cabe(r.data, r.hora, r.tipo, v_vagas) THEN RAISE EXCEPTION 'WAKE_ESGOTADO'; END IF;
  END IF;
  UPDATE public.wake_reservas SET status = p_status, atualizado_em = now(), atualizado_por = auth.jwt() ->> 'email' WHERE id = p_id;
  IF r.pedido_id IS NOT NULL THEN
    IF p_status = 'confirmada' THEN
      UPDATE public.wake_pedidos SET status = 'pago', forma = coalesce(forma, 'manual'), pago_em = coalesce(pago_em, now())
       WHERE id = r.pedido_id AND status <> 'pago'
         AND NOT EXISTS (SELECT 1 FROM public.wake_reservas x WHERE x.pedido_id = r.pedido_id AND x.status = 'pendente');
    ELSE
      UPDATE public.wake_pedidos SET status = 'cancelado'
       WHERE id = r.pedido_id AND NOT EXISTS (SELECT 1 FROM public.wake_reservas x WHERE x.pedido_id = r.pedido_id AND x.status <> 'cancelada');
    END IF;
  END IF;
  PERFORM wake_priv.evento('equipe', 'reserva ' || p_status, r.codigo);
  RETURN jsonb_build_object('ok', TRUE, 'id', p_id, 'status', p_status);
END $$;

-- Abrir ao público agora também exige pagamento de verdade e nenhum teste ocupando vaga
CREATE OR REPLACE FUNCTION public.wake_admin_abrir(p_aberto BOOLEAN) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE c public.wake_config; v_versao TEXT; v_texto TEXT; v_priv TEXT;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  IF p_aberto IS NULL THEN RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: aberto'; END IF;
  SELECT * INTO c FROM public.wake_config WHERE id = 1 FOR UPDATE;
  IF p_aberto THEN
    SELECT versao, texto INTO v_versao, v_texto FROM public.wake_termos WHERE vigente LIMIT 1;
    IF v_versao IS NULL OR v_versao ILIKE 'MINUTA%' OR v_texto ILIKE '%TEXTO PROVISÓRIO%' THEN RAISE EXCEPTION 'WAKE_TERMO_PROVISORIO'; END IF;
    v_priv := c.dados->>'privacidade';
    IF coalesce(trim(v_priv), '') = '' OR v_priv ILIKE '%TEXTO PROVISÓRIO%' THEN RAISE EXCEPTION 'WAKE_PRIVACIDADE_PROVISORIA'; END IF;
    IF c.dados->'precoSoloConfirmado' IS DISTINCT FROM 'true'::JSONB THEN RAISE EXCEPTION 'WAKE_VALOR_SOLO'; END IF;
    IF c.pagamento_modo = 'simulado' THEN RAISE EXCEPTION 'WAKE_PAGAMENTO_SIMULADO'; END IF;
    IF EXISTS (SELECT 1 FROM public.wake_reservas WHERE ambiente = 'homologacao' AND status <> 'cancelada') THEN RAISE EXCEPTION 'WAKE_APAGUE_TESTES'; END IF;
  END IF;
  UPDATE public.wake_config SET aberto = p_aberto, aberto_alterado_em = now(), aberto_alterado_por = auth.jwt() ->> 'email' WHERE id = 1;
  PERFORM wake_priv.evento('equipe', CASE WHEN p_aberto THEN 'reservas abertas' ELSE 'reservas fechadas' END, NULL);
  RETURN jsonb_build_object('ok', TRUE, 'aberto', p_aberto);
END $$;

-- Apaga só o que nasceu de teste
CREATE OR REPLACE FUNCTION public.wake_admin_apagar_testes() RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n INT;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'sem permissão'; END IF;
  DELETE FROM public.wake_reservas WHERE ambiente = 'homologacao';
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM public.wake_pedidos WHERE ambiente = 'homologacao';
  DELETE FROM public.wake_pessoas p WHERE p.ambiente = 'homologacao'
    AND NOT EXISTS (SELECT 1 FROM public.wake_pedidos d WHERE d.pessoa_id = p.id);
  PERFORM wake_priv.evento('equipe', 'testes apagados', NULL, n || ' reserva(s)');
  RETURN jsonb_build_object('ok', TRUE, 'apagadas', n);
END $$;

-- A tela antiga usava esta contagem. Continua existindo, agora com a regra nova.
CREATE OR REPLACE FUNCTION public.wake_disponibilidade(p_de DATE, p_ate DATE)
RETURNS TABLE (data DATE, hora TEXT, ocupadas INT, vagas INT, bloqueado BOOLEAN)
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT (x->>'data')::DATE, x->>'hora', v.n - (x->>'livres')::INT, v.n, coalesce(x->>'motivo' = 'bloqueado', FALSE)
    FROM jsonb_array_elements(public.wake_agenda(p_de, p_ate)) x,
         (SELECT coalesce((dados->>'vagasPorHorario')::INT, 1) AS n FROM public.wake_config WHERE id = 1) v
$$;

-- 6b. Termo de conhecimento de risco da operação (versão 2.0). Continua marcado como provisório
-- até o jurídico aprovar: com essa marca, o banco não deixa abrir ao público.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.wake_termos WHERE versao = '2.0 (29/12/2026)') THEN
    UPDATE public.wake_termos SET vigente = FALSE WHERE vigente;
    INSERT INTO public.wake_termos (versao, texto, vigente) VALUES ('2.0 (29/12/2026)', $termo$[TEXTO PROVISÓRIO: aguardando validação do jurídico do parque.]

TERMO DE CONHECIMENTO DE RISCO - CABLE PARK, LAGO 2D
Versão 2.0 (29/12/2026)

1. A ATIVIDADE E SEUS RISCOS: No cable park, o praticante é puxado sobre a água por um cabo aéreo movido a motor. É um esporte de aventura e envolve riscos. Mesmo com a estrita observância de todas as normas de segurança, o praticante pode sofrer acidentes ou danos. Os principais riscos são: queda em velocidade e impacto com a água; choque com obstáculos, deck, margem, fundo, equipamentos ou outros praticantes; tranco ou enrosco no cabo e no manete; cortes, contusões, entorses, luxações e fraturas; lesões na cabeça e na coluna; cansaço, cãibra e insolação; afogamento; e, em casos extremos, lesão permanente ou morte.

2. EQUIPAMENTO DE SEGURANÇA: O uso de colete e capacete, fechados e ajustados, é OBRIGATÓRIO durante toda a atividade, para sua segurança e a dos demais participantes. Confira o equipamento com a equipe antes de entrar na água e avise se algo estiver solto, danificado ou do tamanho errado. Equipamento próprio só pode ser usado depois de liberado pela equipe.

3. QUEM NÃO PODE PARTICIPAR:
- Gestantes.
- Quem tiver consumido bebida alcoólica, drogas ou remédio que altere os reflexos ou o raciocínio.
- Quem tiver problema cardíaco, respiratório, neurológico, de coluna ou articulação, prótese ou cirurgia recente, sem liberação médica.
- Quem não atender aos limites de idade, altura e peso informados na recepção.
- Menor de 18 anos sem este termo assinado pelo responsável legal e sem adulto responsável presente no local.

4. REGRAS NA ÁGUA: Antes do início, a equipe passa as instruções técnicas e de segurança. É obrigação do participante prestar atenção, esclarecer suas dúvidas e seguir rigorosamente as instruções.
- Saia somente ao sinal do operador e mantenha distância dos demais praticantes.
- Caiu? Solte o manete na hora, afaste-se do cabo, levante o braço para mostrar que está bem e saia pela rota indicada, atento a quem vem atrás.
- Nunca enrole o cabo ou o manete no corpo, nas mãos ou no colete, nem toque no cabo em movimento.
- Não mergulhe de cabeça, não nade na pista e não passe por baixo dos obstáculos. Há trechos rasos.
- Retire anéis, colares, relógio e objetos soltos. Câmera, só com liberação da equipe.
- Cansaço, cãibra, dor, tontura ou pancada na cabeça: pare e avise a equipe imediatamente.

5. OBSTÁCULOS E MANOBRAS: Os obstáculos só podem ser usados com liberação da equipe, capacete, colete e prancha apropriada. É proibido usá-los com prancha de chinelo ou com quilhas. Evolua aos poucos e não tente manobras acima do seu nível.

6. CLIMA, ANIMAIS E SUSPENSÃO: O operador ou instrutor tem total autonomia para alterar, interromper ou cancelar a atividade quando, em sua análise, houver risco à integridade física de alguém, inclusive por vento, raios, chuva forte, condição da água ou falha do sistema. Ao aviso da equipe, saia da água imediatamente. Os horários estão sujeitos a variações. O parque fica em meio à natureza e pode haver animais como capivaras, jacarés, cobras, aranhas, abelhas, formigas e peixes como piranhas. Ao avistar algum deles, não se aproxime, saia da área e avise a equipe.

7. RECOMENDAMOS USAR OU LEVAR: Roupa de banho, bermuda ou shorts, camiseta (pode ser de manga longa, para proteger do sol), boné para usar fora da água, toalha, protetor solar e remédios de uso prescrito.

8. CANCELAMENTO OU NO SHOW: A sessão poderá ser remarcada com até 24h de antecedência, para crédito em outras atividades da empresa ou nova data em até 6 meses. Reembolso solicitado com até 3 dias de antecedência: 100% do valor pago. Após esse prazo não haverá devolução, como garantia de "no show", salvo em casos fortuitos ou de força maior. Nas compras pela internet ou telefone, vale também o prazo de arrependimento do art. 49 do Código de Defesa do Consumidor. Sessão suspensa pela equipe por clima, segurança ou falha do sistema será remarcada ou convertida em crédito pelo tempo não utilizado; não sendo possível, esse valor será devolvido. Quem for retirado da água por descumprir as regras não tem direito a remarcação ou devolução.

9. EMERGÊNCIA: Autorizo a equipe a prestar os primeiros socorros, acionar o SAMU (192) ou os Bombeiros (193) e avisar meu contato de emergência. O atendimento em hospital particular escolhido por mim ou por minha família é pago por mim, por minha família ou pelo plano de saúde, salvo quando a lei atribuir essa despesa à empresa.

10. RESPONSABILIDADES DO PARTICIPANTE: Jamais exceda seus limites em atitudes impulsivas, pois elas são as maiores causas de acidentes. A responsabilidade por não seguir as instruções da equipe, ou por tomar atitudes irresponsáveis e não autorizadas, é sua, assim como os riscos que assumir pela conduta não apropriada. Você responde pelas perdas e danos causados por sua culpa a si, a outras pessoas, às instalações e aos equipamentos, inclusive perda ou dano por mau uso do material emprestado ou alugado. Guarde seus pertences: a empresa não recebe objetos em depósito. Lembre-se de que sua integridade física também depende das ações que você praticar. Este termo informa os riscos próprios do esporte e não retira direitos garantidos por lei.

11. DADOS PESSOAIS E VALIDADE: Autorizo o uso dos meus dados, inclusive os de saúde, somente para cadastro, segurança, atendimento de emergência, seguro e cumprimento de obrigações legais (Lei 13.709/2018). Este termo vale para a data acima e para novas sessões em até 12 meses. Devo avisar a equipe e preencher novo termo se minha saúde ou qualquer informação mudar.

12. USO DE IMAGEM (opcional, não impede a participação): Autorizo ou não autorizo o uso gratuito de fotos e vídeos meus, ou do menor que represento, feitos durante a atividade, na divulgação do Wake Park, do Parque Novo Mato Grosso e da Companhia da Aventura. Posso cancelar a autorização a qualquer momento, por escrito.$termo$, TRUE);
  END IF;
END $$;

-- 7. Quem pode chamar o quê -----------------------------------------------------------------------
-- A reserva antiga (sem pagamento e sem hora exclusiva) sai de uso para todo mundo.
REVOKE ALL ON FUNCTION public.wake_reservar(JSONB) FROM PUBLIC, anon, authenticated;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'wake_entrada(TEXT)', 'wake_agenda(DATE, DATE)', 'wake_entrar(TEXT, JSONB)', 'wake_cadastrar(TEXT, JSONB)', 'wake_conta(TEXT)',
    'wake_atualizar(TEXT, JSONB)', 'wake_sair(TEXT)', 'wake_cupom(TEXT, TEXT, TEXT)', 'wake_pedir(TEXT, TEXT, JSONB)',
    'wake_pagar_teste(TEXT, TEXT, TEXT)', 'wake_desistir(TEXT, TEXT)', 'wake_acesso_ativar(TEXT)', 'wake_inst_dia(TEXT, DATE)',
    'wake_inst_abrir(TEXT, TEXT)', 'wake_inst_checkin(TEXT, UUID, TEXT[])', 'wake_inst_desfazer(TEXT, UUID)', 'wake_disponibilidade(DATE, DATE)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO anon, authenticated', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY['wake_admin_acesso_criar(TEXT, TEXT, INT)', 'wake_admin_acesso_revogar(UUID)', 'wake_admin_status(UUID, TEXT)',
    'wake_admin_abrir(BOOLEAN)', 'wake_admin_apagar_testes()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
