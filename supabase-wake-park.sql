-- ==============================================================================
-- PARQUE NOVO MATO GROSSO — RESERVAS DO WAKE PARK 2D (vai e vem)
-- Rodar no SQL Editor do Supabase (projeto parque-novo-mt).
-- Depende de public.is_site_admin() (criada em supabase-schema.sql).
-- Idempotente: pode rodar mais de uma vez sem estragar dados existentes.
--
-- Regras de privacidade e acesso:
--   * NENHUMA tabela aceita leitura/escrita direta de visitantes (anon).
--   * Visitantes acessam apenas RPCs públicas:
--       - wake_publico(): configuração e versão vigente do termo (sem PII)
--       - wake_disponibilidade(de, ate): contagens e bloqueios (sem PII)
--       - wake_reservar(jsonb): cria pré-reserva com lock transacional
--   * As reservas nascem FECHADAS. Quem abre e fecha é a equipe, pelo painel
--     (wake_admin_abrir). Fechado, o banco recusa reserva do público mesmo que
--     alguém chame a API direto; só a equipe logada consegue testar.
--   * Não dá para abrir com termo ou aviso de privacidade provisórios.
--   * Somente usuários logados em public.site_admins leem/alteram reservas,
--     configuração, bloqueios e versões do termo.
-- ==============================================================================

-- 0. Utilitários -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.wake_cpf_valido(p_cpf TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v TEXT := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  i INT;
  s INT;
  d1 INT;
  d2 INT;
BEGIN
  IF length(v) <> 11 THEN
    RETURN FALSE;
  END IF;
  -- Rejeita sequências repetidas (00000000000 .. 99999999999)
  IF v ~ '^(\d)\1{10}$' THEN
    RETURN FALSE;
  END IF;

  s := 0;
  FOR i IN 1..9 LOOP
    s := s + substring(v, i, 1)::INT * (11 - i);
  END LOOP;
  d1 := (s * 10) % 11;
  IF d1 = 10 THEN d1 := 0; END IF;
  IF d1 <> substring(v, 10, 1)::INT THEN
    RETURN FALSE;
  END IF;

  s := 0;
  FOR i IN 1..10 LOOP
    s := s + substring(v, i, 1)::INT * (12 - i);
  END LOOP;
  d2 := (s * 10) % 11;
  IF d2 = 10 THEN d2 := 0; END IF;
  IF d2 <> substring(v, 11, 1)::INT THEN
    RETURN FALSE;
  END IF;

  RETURN TRUE;
END;
$$;

-- Remove acentos comuns em português para comparação de assinatura do termo
CREATE OR REPLACE FUNCTION public.wake_norm_nome(p_nome TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT trim(regexp_replace(
    lower(translate(
      coalesce(p_nome, ''),
      'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ',
      'AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn'
    )),
    '\s+', ' ', 'g'
  ));
$$;

-- 1. Configuração da operação (linha única id = 1) -------------------------------
CREATE TABLE IF NOT EXISTS public.wake_config (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  dados JSONB NOT NULL,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  aberto BOOLEAN NOT NULL DEFAULT FALSE,
  aberto_alterado_em TIMESTAMPTZ,
  aberto_alterado_por TEXT
);

INSERT INTO public.wake_config (id, dados)
VALUES (
  1,
  jsonb_build_object(
    'dias', jsonb_build_array(6, 0),
    'inicio', '09:00',
    'fim', '17:00',
    'duracaoMin', 20,
    'vagasPorHorario', 1,
    'limitePorHora', 3,
    'precoCentavos', 6000,
    'antecedenciaMinHoras', 2,
    'diasAFrente', 45,
    'fullCable', jsonb_build_object(
      'status', 'proxima-fase',
      'texto', 'A pista circular, com rampas e obstáculos, entra na próxima fase de operação.'
    ),
    'instrucoes', 'Chegue 20 minutos antes ao Wake Park (Complexo Sunset) com documento oficial com foto e roupa de banho. Menores de 18 anos devem estar acompanhados do responsável legal que assinou o termo. Apresente o código da reserva na recepção. Pagamento: a definir (nenhuma cobrança é feita neste momento).',
    'privacidade', E'[TEXTO PROVISÓRIO PARA HOMOLOGAÇÃO: sujeito à validação jurídica.]\n\n'
      || E'• Quais dados coletamos: nome completo, CPF, data de nascimento, WhatsApp, e-mail e registro do aceite do termo (versão, data, hora e nome de quem assina). Para menores de 18 anos, também coletamos nome, CPF e parentesco do responsável legal.\n'
      || E'• Para que usamos: identificação no check-in, contato operacional sobre a reserva e comprovação do termo de ciência de risco.\n'
      || E'• Controlador e contato: Parque Novo Mato Grosso, comunicacao@parquenovomt.com.\n'
      || E'• Prazo de guarda: a ser definido pelo jurídico antes da abertura ao público.\n'
      || E'• Seus direitos (LGPD): você pode solicitar confirmação, acesso, correção ou eliminação dos seus dados pelo e-mail acima.'
  )
)
ON CONFLICT (id) DO NOTHING;

-- 2. Versões do Termo de Ciência de Risco ----------------------------------------
CREATE TABLE IF NOT EXISTS public.wake_termos (
  versao TEXT PRIMARY KEY,
  texto TEXT NOT NULL,
  vigente BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS wake_termos_unica_vigente
  ON public.wake_termos (vigente)
  WHERE vigente = TRUE;

INSERT INTO public.wake_termos (versao, texto, vigente)
VALUES (
  'MINUTA-HOMOLOG-01',
  E'[TEXTO PROVISÓRIO PARA HOMOLOGAÇÃO — o texto definitivo será fornecido pela operação e validado pelo jurídico.]\n\n'
  || E'TERMO DE CIÊNCIA DE RISCO — WAKE PARK 2D (VAI E VEM)\n\n'
  || E'1. NATUREZA DA ATIVIDADE: Estou ciente de que a prática de wakeboard em sistema de cabo (vai e vem) é uma atividade esportiva aquática que envolve riscos inerentes à água, à velocidade e à movimentação sobre a prancha.\n\n'
  || E'2. EQUIPAMENTOS OBRIGATÓRIOS: Comprometo-me a utilizar corretamente o colete salva-vidas, capacete e demais equipamentos fornecidos ou exigidos pela operação durante todo o período na água.\n\n'
  || E'3. ORIENTAÇÕES DA EQUIPE: Comprometo-me a seguir todas as instruções de segurança, posicionamento, entrada e saída da água transmitidas pelos operadores do Wake Park.\n\n'
  || E'4. CONDIÇÕES DE SAÚDE: Comprometo-me a informar previamente à equipe qualquer condição de saúde relevante que possa afetar minha participação (ou a do menor pelo qual sou responsável) na atividade.\n\n'
  || E'5. PARTICIPAÇÃO DE MENORES: Quando o participante for menor de 18 anos, este termo deve ser lido e confirmado pelo responsável legal, que deverá acompanhar o menor no check-in presencial.',
  TRUE
)
ON CONFLICT (versao) DO NOTHING;

-- 3. Bloqueios de dias ou horários -----------------------------------------------
CREATE TABLE IF NOT EXISTS public.wake_bloqueios (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  data DATE NOT NULL,
  hora TIME NULL, -- NULL significa dia inteiro bloqueado
  motivo TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  criado_por TEXT
);

CREATE INDEX IF NOT EXISTS wake_bloqueios_data_idx
  ON public.wake_bloqueios (data);

-- 4. Reservas --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wake_reservas (
  id UUID PRIMARY KEY DEFAULT (md5(random()::text || clock_timestamp()::text))::uuid,
  codigo TEXT UNIQUE NOT NULL,
  data DATE NOT NULL,
  hora TIME NOT NULL,
  pista TEXT NOT NULL DEFAULT '2d' CHECK (pista = '2d'),
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'confirmada', 'cancelada')),
  valor_centavos INT NOT NULL CHECK (valor_centavos >= 0),
  nome TEXT NOT NULL,
  cpf TEXT NOT NULL CHECK (public.wake_cpf_valido(cpf)),
  nascimento DATE NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL,
  menor BOOLEAN NOT NULL DEFAULT FALSE,
  resp_nome TEXT,
  resp_cpf TEXT CHECK (resp_cpf IS NULL OR public.wake_cpf_valido(resp_cpf)),
  resp_parentesco TEXT,
  termo_versao TEXT NOT NULL REFERENCES public.wake_termos (versao),
  termo_aceito_em TIMESTAMPTZ NOT NULL,
  termo_assinante TEXT NOT NULL,
  privacidade_ciente_em TIMESTAMPTZ NOT NULL,
  gcal_event_id TEXT,
  ambiente TEXT NOT NULL DEFAULT 'homologacao',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_por TEXT
);

CREATE INDEX IF NOT EXISTS wake_reservas_ativas_idx
  ON public.wake_reservas (data, hora)
  WHERE status <> 'cancelada';

CREATE INDEX IF NOT EXISTS wake_reservas_cpf_data_idx
  ON public.wake_reservas (cpf, data)
  WHERE status <> 'cancelada';

-- 5. RLS e permissões de tabela --------------------------------------------------
ALTER TABLE public.wake_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_termos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_bloqueios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wake_reservas ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.wake_config FROM anon, authenticated;
REVOKE ALL ON public.wake_termos FROM anon, authenticated;
REVOKE ALL ON public.wake_bloqueios FROM anon, authenticated;
REVOKE ALL ON public.wake_reservas FROM anon, authenticated;

-- A coluna "aberto" fica de fora: só muda por wake_admin_abrir().
GRANT SELECT ON public.wake_config TO authenticated;
GRANT INSERT (id, dados, atualizado_em), UPDATE (id, dados, atualizado_em)
  ON public.wake_config TO authenticated;
-- Termo já assinado não pode ser editado nem apagado: só leitura e nova versão por RPC.
GRANT SELECT ON public.wake_termos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wake_bloqueios TO authenticated;
GRANT SELECT ON public.wake_reservas TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.wake_bloqueios_id_seq TO authenticated;

DROP POLICY IF EXISTS "Admin wake_config all" ON public.wake_config;
CREATE POLICY "Admin wake_config all"
  ON public.wake_config FOR ALL
  TO authenticated
  USING (public.is_site_admin())
  WITH CHECK (public.is_site_admin());

DROP POLICY IF EXISTS "Admin wake_termos all" ON public.wake_termos;
CREATE POLICY "Admin wake_termos all"
  ON public.wake_termos FOR ALL
  TO authenticated
  USING (public.is_site_admin())
  WITH CHECK (public.is_site_admin());

DROP POLICY IF EXISTS "Admin wake_bloqueios all" ON public.wake_bloqueios;
CREATE POLICY "Admin wake_bloqueios all"
  ON public.wake_bloqueios FOR ALL
  TO authenticated
  USING (public.is_site_admin())
  WITH CHECK (public.is_site_admin());

DROP POLICY IF EXISTS "Admin wake_reservas select" ON public.wake_reservas;
CREATE POLICY "Admin wake_reservas select"
  ON public.wake_reservas FOR SELECT
  TO authenticated
  USING (public.is_site_admin());

-- 6. RPCs públicas (SECURITY DEFINER, sem exposição de dados pessoais) -----------
CREATE OR REPLACE FUNCTION public.wake_publico()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cfg JSONB;
  v_aberto BOOLEAN;
  v_termo JSONB;
BEGIN
  SELECT c.dados, c.aberto INTO v_cfg, v_aberto FROM public.wake_config c WHERE c.id = 1;
  SELECT jsonb_build_object('versao', versao, 'texto', texto)
    INTO v_termo
    FROM public.wake_termos
    WHERE vigente = TRUE
    LIMIT 1;
  RETURN jsonb_build_object(
    'config', v_cfg,
    'termo', v_termo,
    'aberto', COALESCE(v_aberto, FALSE),
    'equipe', public.is_site_admin()
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.wake_disponibilidade(p_de DATE, p_ate DATE)
RETURNS TABLE (
  data DATE,
  hora TEXT,
  ocupadas INT,
  vagas INT,
  bloqueado BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cfg JSONB;
  v_dias INT[];
  v_ini TIME;
  v_fim TIME;
  v_dur INT;
  v_vagas INT;
  v_limite_hora INT;
  v_d DATE;
  v_t TIME;
  v_min INT;
  v_min_fim INT;
  v_oc INT;
  v_oc_hora INT;
  v_bloq BOOLEAN;
  v_slot_vagas INT;
BEGIN
  IF p_de IS NULL OR p_ate IS NULL OR p_ate < p_de OR (p_ate - p_de) > 90 THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: periodo';
  END IF;

  SELECT dados INTO v_cfg FROM public.wake_config WHERE id = 1;
  SELECT array_agg(x::INT) INTO v_dias FROM jsonb_array_elements_text(v_cfg->'dias') x;
  v_ini := (v_cfg->>'inicio')::TIME;
  v_fim := (v_cfg->>'fim')::TIME;
  v_dur := GREATEST(5, COALESCE((v_cfg->>'duracaoMin')::INT, 20));
  v_vagas := COALESCE((v_cfg->>'vagasPorHorario')::INT, 1);
  v_limite_hora := COALESCE((v_cfg->>'limitePorHora')::INT, 3);

  -- Conta em minutos: TIME dá a volta à meia-noite e prenderia o laço
  v_min_fim := EXTRACT(HOUR FROM v_fim)::INT * 60 + EXTRACT(MINUTE FROM v_fim)::INT;

  v_d := p_de;
  WHILE v_d <= p_ate LOOP
    IF EXTRACT(DOW FROM v_d)::INT = ANY(COALESCE(v_dias, ARRAY[]::INT[])) THEN
      v_min := EXTRACT(HOUR FROM v_ini)::INT * 60 + EXTRACT(MINUTE FROM v_ini)::INT;
      WHILE (v_min + v_dur) <= v_min_fim LOOP
        v_t := make_time(v_min / 60, v_min % 60, 0);
        SELECT COUNT(*)::INT INTO v_oc
          FROM public.wake_reservas r
          WHERE r.data = v_d AND r.hora = v_t AND r.status <> 'cancelada';

        SELECT COUNT(*)::INT INTO v_oc_hora
          FROM public.wake_reservas r
          WHERE r.data = v_d
            AND EXTRACT(HOUR FROM r.hora) = EXTRACT(HOUR FROM v_t)
            AND r.status <> 'cancelada';

        SELECT EXISTS (
          SELECT 1 FROM public.wake_bloqueios b
          WHERE b.data = v_d AND (b.hora IS NULL OR b.hora = v_t)
        ) INTO v_bloq;

        -- Se o limite por hora cheia já foi atingido, este slot não tem mais vagas livres
        v_slot_vagas := CASE
          WHEN v_oc_hora >= v_limite_hora THEN v_oc
          ELSE LEAST(v_vagas, v_oc + (v_limite_hora - v_oc_hora))
        END;

        data := v_d;
        hora := to_char(v_t, 'HH24:MI');
        ocupadas := v_oc;
        vagas := v_slot_vagas;
        bloqueado := v_bloq;
        RETURN NEXT;

        v_min := v_min + v_dur;
      END LOOP;
    END IF;
    v_d := v_d + 1;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.wake_reservar(p JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cfg JSONB;
  v_dias INT[];
  v_ini TIME;
  v_fim TIME;
  v_dur INT;
  v_vagas INT;
  v_limite_hora INT;
  v_preco INT;
  v_ant_h INT;
  v_dias_frente INT;
  -- Cuiabá é sempre UTC-4 (sem horário de verão); evita dependência de tzdata
  v_agora_local TIMESTAMP := (now() AT TIME ZONE 'UTC') - interval '4 hours';
  v_hoje DATE := ((now() AT TIME ZONE 'UTC') - interval '4 hours')::DATE;

  v_data DATE;
  v_hora TIME;
  v_slot_ts TIMESTAMP;
  v_mins_ini INT;
  v_mins_hora INT;

  v_nome TEXT;
  v_cpf TEXT;
  v_nasc DATE;
  v_whats TEXT;
  v_email TEXT;
  v_idade INT;
  v_menor BOOLEAN;

  v_resp_nome TEXT;
  v_resp_cpf TEXT;
  v_resp_parent TEXT;

  v_termo_versao TEXT;
  v_termo_vigente TEXT;
  v_termo_assinante TEXT;
  v_esperado TEXT;
  v_priv BOOLEAN;

  v_bloq BOOLEAN;
  v_oc INT;
  v_oc_hora INT;
  v_cpf_dup INT;
  v_whats_dia INT;
  v_aberto BOOLEAN;

  v_codigo TEXT;
  v_tentativa INT := 0;
  v_id UUID;
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'object' THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: payload';
  END IF;

  SELECT c.dados, c.aberto INTO v_cfg, v_aberto FROM public.wake_config c WHERE c.id = 1;
  IF NOT COALESCE(v_aberto, FALSE) AND NOT public.is_site_admin() THEN
    RAISE EXCEPTION 'WAKE_FECHADO';
  END IF;
  SELECT array_agg(x::INT) INTO v_dias FROM jsonb_array_elements_text(v_cfg->'dias') x;
  v_ini := (v_cfg->>'inicio')::TIME;
  v_fim := (v_cfg->>'fim')::TIME;
  v_dur := GREATEST(5, COALESCE((v_cfg->>'duracaoMin')::INT, 20));
  v_vagas := COALESCE((v_cfg->>'vagasPorHorario')::INT, 1);
  v_limite_hora := COALESCE((v_cfg->>'limitePorHora')::INT, 3);
  v_preco := COALESCE((v_cfg->>'precoCentavos')::INT, 6000);
  v_ant_h := COALESCE((v_cfg->>'antecedenciaMinHoras')::INT, 2);
  v_dias_frente := COALESCE((v_cfg->>'diasAFrente')::INT, 45);

  -- Data e hora
  BEGIN
    v_data := (p->>'data')::DATE;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: data';
  END;
  BEGIN
    v_hora := (p->>'hora')::TIME;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: hora';
  END;
  IF v_data IS NULL OR v_hora IS NULL THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: data_hora';
  END IF;

  IF NOT (EXTRACT(DOW FROM v_data)::INT = ANY(COALESCE(v_dias, ARRAY[]::INT[])))
     OR v_data < v_hoje
     OR v_data > (v_hoje + v_dias_frente) THEN
    RAISE EXCEPTION 'WAKE_DIA_INDISPONIVEL';
  END IF;

  v_slot_ts := v_data::TIMESTAMP + v_hora;
  IF v_slot_ts < (v_agora_local + make_interval(hours => v_ant_h)) THEN
    RAISE EXCEPTION 'WAKE_DIA_INDISPONIVEL';
  END IF;

  v_mins_ini := EXTRACT(HOUR FROM v_ini)::INT * 60 + EXTRACT(MINUTE FROM v_ini)::INT;
  v_mins_hora := EXTRACT(HOUR FROM v_hora)::INT * 60 + EXTRACT(MINUTE FROM v_hora)::INT;
  IF v_mins_hora < v_mins_ini
     OR (v_mins_hora + v_dur) > (EXTRACT(HOUR FROM v_fim)::INT * 60 + EXTRACT(MINUTE FROM v_fim)::INT)
     OR EXTRACT(SECOND FROM v_hora) <> 0
     OR ((v_mins_hora - v_mins_ini) % v_dur) <> 0 THEN
    RAISE EXCEPTION 'WAKE_DIA_INDISPONIVEL';
  END IF;

  -- Dados do participante
  v_nome := trim(regexp_replace(coalesce(p->>'nome', ''), '\s+', ' ', 'g'));
  IF array_length(string_to_array(v_nome, ' '), 1) < 2 OR length(v_nome) < 5 THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: nome';
  END IF;

  v_cpf := regexp_replace(coalesce(p->>'cpf', ''), '\D', '', 'g');
  IF NOT public.wake_cpf_valido(v_cpf) THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: cpf';
  END IF;

  BEGIN
    v_nasc := (p->>'nascimento')::DATE;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: nascimento';
  END;
  IF v_nasc IS NULL OR v_nasc >= v_hoje OR v_nasc < DATE '1900-01-01' THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: nascimento';
  END IF;

  v_whats := regexp_replace(coalesce(p->>'whatsapp', ''), '\D', '', 'g');
  IF length(v_whats) < 10 OR length(v_whats) > 11 THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: whatsapp';
  END IF;

  v_email := lower(trim(coalesce(p->>'email', '')));
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: email';
  END IF;

  v_idade := EXTRACT(YEAR FROM age(v_data, v_nasc))::INT;
  v_menor := v_idade < 18;

  IF v_menor THEN
    v_resp_nome := trim(regexp_replace(coalesce(p->>'resp_nome', ''), '\s+', ' ', 'g'));
    IF array_length(string_to_array(v_resp_nome, ' '), 1) < 2 OR length(v_resp_nome) < 5 THEN
      RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: resp_nome';
    END IF;
    v_resp_cpf := regexp_replace(coalesce(p->>'resp_cpf', ''), '\D', '', 'g');
    IF NOT public.wake_cpf_valido(v_resp_cpf) THEN
      RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: resp_cpf';
    END IF;
    v_resp_parent := trim(coalesce(p->>'resp_parentesco', ''));
    IF v_resp_parent = '' THEN
      RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: resp_parentesco';
    END IF;
  ELSE
    v_resp_nome := NULL;
    v_resp_cpf := NULL;
    v_resp_parent := NULL;
  END IF;

  -- Termo e aviso de privacidade
  SELECT versao INTO v_termo_vigente FROM public.wake_termos WHERE vigente = TRUE LIMIT 1;
  v_termo_versao := trim(coalesce(p->>'termo_versao', ''));
  IF v_termo_vigente IS NULL OR v_termo_versao <> v_termo_vigente THEN
    RAISE EXCEPTION 'WAKE_TERMO';
  END IF;

  IF COALESCE((p->>'termo_aceito')::BOOLEAN, FALSE) IS NOT TRUE THEN
    RAISE EXCEPTION 'WAKE_TERMO';
  END IF;

  v_termo_assinante := trim(regexp_replace(coalesce(p->>'termo_assinante', ''), '\s+', ' ', 'g'));
  v_esperado := CASE WHEN v_menor THEN v_resp_nome ELSE v_nome END;
  IF public.wake_norm_nome(v_termo_assinante) <> public.wake_norm_nome(v_esperado) THEN
    RAISE EXCEPTION 'WAKE_TERMO';
  END IF;

  v_priv := COALESCE((p->>'privacidade_ciente')::BOOLEAN, FALSE);
  IF v_priv IS NOT TRUE THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: privacidade';
  END IF;

  -- Controle de concorrência por data (evita corrida em vagas e limite/hora)
  PERFORM pg_advisory_xact_lock(hashtext('wake:' || v_data::TEXT));

  SELECT EXISTS (
    SELECT 1 FROM public.wake_bloqueios b
    WHERE b.data = v_data AND (b.hora IS NULL OR b.hora = v_hora)
  ) INTO v_bloq;
  IF v_bloq THEN
    RAISE EXCEPTION 'WAKE_BLOQUEADO';
  END IF;

  SELECT COUNT(*)::INT INTO v_oc
    FROM public.wake_reservas r
    WHERE r.data = v_data AND r.hora = v_hora AND r.status <> 'cancelada';
  IF v_oc >= v_vagas THEN
    RAISE EXCEPTION 'WAKE_ESGOTADO';
  END IF;

  SELECT COUNT(*)::INT INTO v_oc_hora
    FROM public.wake_reservas r
    WHERE r.data = v_data
      AND EXTRACT(HOUR FROM r.hora) = EXTRACT(HOUR FROM v_hora)
      AND r.status <> 'cancelada';
  IF v_oc_hora >= v_limite_hora THEN
    RAISE EXCEPTION 'WAKE_ESGOTADO';
  END IF;

  SELECT COUNT(*)::INT INTO v_cpf_dup
    FROM public.wake_reservas r
    WHERE r.cpf = v_cpf AND r.data = v_data AND r.status <> 'cancelada';
  IF v_cpf_dup > 0 THEN
    RAISE EXCEPTION 'WAKE_CPF_DUPLICADO';
  END IF;

  -- Freio contra uso indevido: até 6 participantes por WhatsApp no mesmo dia
  SELECT COUNT(*)::INT INTO v_whats_dia
    FROM public.wake_reservas r
    WHERE r.whatsapp = v_whats AND r.data = v_data AND r.status <> 'cancelada';
  IF v_whats_dia >= 6 THEN
    RAISE EXCEPTION 'WAKE_LIMITE';
  END IF;

  -- Inserção com código único
  LOOP
    v_tentativa := v_tentativa + 1;
    v_codigo := 'WK-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    BEGIN
      INSERT INTO public.wake_reservas (
        codigo, data, hora, pista, status, valor_centavos,
        nome, cpf, nascimento, whatsapp, email, menor,
        resp_nome, resp_cpf, resp_parentesco,
        termo_versao, termo_aceito_em, termo_assinante,
        privacidade_ciente_em, ambiente
      ) VALUES (
        v_codigo, v_data, v_hora, '2d', 'pendente', v_preco,
        v_nome, v_cpf, v_nasc, v_whats, v_email, v_menor,
        v_resp_nome, v_resp_cpf, v_resp_parent,
        v_termo_versao, now(), v_termo_assinante,
        now(), CASE WHEN v_aberto THEN 'producao' ELSE 'homologacao' END
      )
      RETURNING id INTO v_id;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_tentativa >= 10 THEN
        RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: codigo';
      END IF;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'id', v_id,
    'codigo', v_codigo,
    'data', to_char(v_data, 'YYYY-MM-DD'),
    'hora', to_char(v_hora, 'HH24:MI'),
    'status', 'pendente',
    'valor_centavos', v_preco,
    'termo_versao', v_termo_versao,
    'teste', NOT v_aberto
  );
END;
$$;

-- 7. RPCs exclusivas da equipe (admin) -------------------------------------------
CREATE OR REPLACE FUNCTION public.wake_admin_status(p_id UUID, p_status TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_r public.wake_reservas%ROWTYPE;
  v_cfg JSONB;
  v_oc INT;
  v_oc_hora INT;
BEGIN
  IF NOT public.is_site_admin() THEN
    RAISE EXCEPTION 'sem permissão';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('pendente', 'confirmada', 'cancelada') THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: status';
  END IF;
  SELECT * INTO v_r FROM public.wake_reservas r WHERE r.id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: reserva';
  END IF;

  -- Mesmo lock da reserva; relê o status depois de obter a vez
  PERFORM pg_advisory_xact_lock(hashtext('wake:' || v_r.data::TEXT));
  SELECT * INTO v_r FROM public.wake_reservas r WHERE r.id = p_id;

  -- Reativar uma cancelada só se o horário ainda estiver livre
  IF v_r.status = 'cancelada' AND p_status <> 'cancelada' THEN
    SELECT c.dados INTO v_cfg FROM public.wake_config c WHERE c.id = 1;
    SELECT COUNT(*) FILTER (WHERE r.hora = v_r.hora),
           COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM r.hora) = EXTRACT(HOUR FROM v_r.hora))
      INTO v_oc, v_oc_hora
      FROM public.wake_reservas r
      WHERE r.data = v_r.data AND r.status <> 'cancelada';
    IF v_oc >= COALESCE((v_cfg->>'vagasPorHorario')::INT, 1)
       OR v_oc_hora >= COALESCE((v_cfg->>'limitePorHora')::INT, 3) THEN
      RAISE EXCEPTION 'WAKE_ESGOTADO';
    END IF;
  END IF;

  UPDATE public.wake_reservas
     SET status = p_status, atualizado_em = now(), atualizado_por = auth.jwt() ->> 'email'
   WHERE id = p_id;
  RETURN jsonb_build_object('ok', TRUE, 'id', p_id, 'status', p_status);
END;
$$;

-- Abre ou fecha as reservas para o público
CREATE OR REPLACE FUNCTION public.wake_admin_abrir(p_aberto BOOLEAN)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_priv TEXT;
  v_versao TEXT;
  v_texto TEXT;
BEGIN
  IF NOT public.is_site_admin() THEN
    RAISE EXCEPTION 'sem permissão';
  END IF;
  IF p_aberto IS NULL THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: aberto';
  END IF;
  IF p_aberto THEN
    SELECT t.versao, t.texto INTO v_versao, v_texto
      FROM public.wake_termos t WHERE t.vigente = TRUE LIMIT 1;
    IF v_versao IS NULL OR v_versao ILIKE 'MINUTA%' OR v_texto ILIKE '%TEXTO PROVISÓRIO%' THEN
      RAISE EXCEPTION 'WAKE_TERMO_PROVISORIO';
    END IF;
    SELECT c.dados->>'privacidade' INTO v_priv FROM public.wake_config c WHERE c.id = 1;
    IF coalesce(trim(v_priv), '') = '' OR v_priv ILIKE '%TEXTO PROVISÓRIO%' THEN
      RAISE EXCEPTION 'WAKE_PRIVACIDADE_PROVISORIA';
    END IF;
  END IF;
  UPDATE public.wake_config
     SET aberto = p_aberto, aberto_alterado_em = now(), aberto_alterado_por = auth.jwt() ->> 'email'
   WHERE id = 1;
  RETURN jsonb_build_object('ok', TRUE, 'aberto', p_aberto);
END;
$$;

-- Publica nova versão do termo numa transação só (nunca fica sem termo vigente)
CREATE OR REPLACE FUNCTION public.wake_admin_publicar_termo(p_versao TEXT, p_texto TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_v TEXT := trim(coalesce(p_versao, ''));
  v_t TEXT := trim(coalesce(p_texto, ''));
BEGIN
  IF NOT public.is_site_admin() THEN
    RAISE EXCEPTION 'sem permissão';
  END IF;
  IF v_v = '' OR v_t = '' THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: termo';
  END IF;
  IF EXISTS (SELECT 1 FROM public.wake_termos t WHERE t.versao = v_v) THEN
    RAISE EXCEPTION 'WAKE_VERSAO_EXISTE';
  END IF;
  UPDATE public.wake_termos SET vigente = FALSE WHERE vigente = TRUE;
  INSERT INTO public.wake_termos (versao, texto, vigente) VALUES (v_v, v_t, TRUE);
  RETURN jsonb_build_object('ok', TRUE, 'versao', v_v);
END;
$$;

-- Apaga só as reservas de teste (feitas pela equipe com o sistema fechado)
CREATE OR REPLACE FUNCTION public.wake_admin_apagar_testes()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_n INT;
BEGIN
  IF NOT public.is_site_admin() THEN
    RAISE EXCEPTION 'sem permissão';
  END IF;
  DELETE FROM public.wake_reservas WHERE ambiente = 'homologacao';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN jsonb_build_object('ok', TRUE, 'apagadas', v_n);
END;
$$;

CREATE OR REPLACE FUNCTION public.wake_admin_evento(p_id UUID, p_event_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_site_admin() THEN
    RAISE EXCEPTION 'sem permissão';
  END IF;
  UPDATE public.wake_reservas
     SET gcal_event_id = NULLIF(trim(coalesce(p_event_id, '')), ''), atualizado_em = now()
   WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'WAKE_DADOS_INVALIDOS: reserva';
  END IF;
  RETURN jsonb_build_object('ok', TRUE, 'id', p_id, 'gcal_event_id', p_event_id);
END;
$$;

-- Permissões de execução das funções
REVOKE ALL ON FUNCTION public.wake_publico() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.wake_disponibilidade(DATE, DATE) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.wake_reservar(JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.wake_admin_status(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.wake_admin_abrir(BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.wake_admin_publicar_termo(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.wake_admin_apagar_testes() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.wake_admin_evento(UUID, TEXT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.wake_publico() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wake_disponibilidade(DATE, DATE) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wake_reservar(JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wake_admin_status(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wake_admin_abrir(BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wake_admin_publicar_termo(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wake_admin_apagar_testes() TO authenticated;
GRANT EXECUTE ON FUNCTION public.wake_admin_evento(UUID, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
