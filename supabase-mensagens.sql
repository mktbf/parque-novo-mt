-- ==============================================================================
-- PARQUE NOVO MATO GROSSO — CENTRAL DE MENSAGENS DO PAINEL (02/01/2027)
-- Rodar no SQL Editor do Supabase (projeto parque-novo-mt). Pode rodar mais de uma
-- vez sem estragar nada: não apaga tabela nem dado.
--
-- O que guarda: tudo que chega pelos formulários do site (contato, evento, imprensa,
-- visita, trabalhe conosco e cadastro para receber novidades).
-- Regra de acesso:
--   * Visitante NÃO lê nem altera nada. O site só grava pela função registrar_mensagem.
--   * Só quem está em site_admins (e logado) lê, muda a situação, anota e apaga.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.site_mensagens (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  criado_em      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  origem         TEXT NOT NULL CHECK (origem IN ('contato','evento','imprensa','visita','trabalhe-conosco','novidades')),
  nome           TEXT,
  email          TEXT,
  telefone       TEXT,
  empresa        TEXT,
  assunto        TEXT,
  mensagem       TEXT,
  pagina         TEXT,                       -- de qual página do site veio (novidades)
  dados          JSONB NOT NULL DEFAULT '{}'::jsonb,  -- todos os campos, como chegaram
  consentimento  BOOLEAN NOT NULL DEFAULT FALSE,
  email_sugestao TEXT,                       -- preenchido quando o e-mail parece digitado errado
  email_enviado  BOOLEAN NOT NULL DEFAULT TRUE,  -- falso quando o aviso por e-mail falhou
  teste          BOOLEAN NOT NULL DEFAULT FALSE,
  vezes          INTEGER NOT NULL DEFAULT 1,  -- novidades: quantas vezes a pessoa se cadastrou
  chave          TEXT UNIQUE,                -- novidades: um cadastro por e-mail
  status         TEXT NOT NULL DEFAULT 'nova' CHECK (status IN ('nova','andamento','respondida','arquivada')),
  responsavel    TEXT,
  anotacao       TEXT,
  atualizado_por TEXT
);

CREATE INDEX IF NOT EXISTS site_mensagens_origem_idx ON public.site_mensagens (origem, criado_em DESC);
CREATE INDEX IF NOT EXISTS site_mensagens_status_idx ON public.site_mensagens (status);
CREATE INDEX IF NOT EXISTS site_mensagens_email_idx ON public.site_mensagens (lower(email));

ALTER TABLE public.site_mensagens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin le mensagens" ON public.site_mensagens;
CREATE POLICY "Admin le mensagens"
  ON public.site_mensagens FOR SELECT
  TO authenticated
  USING (public.is_site_admin());

DROP POLICY IF EXISTS "Admin atualiza mensagens" ON public.site_mensagens;
CREATE POLICY "Admin atualiza mensagens"
  ON public.site_mensagens FOR UPDATE
  TO authenticated
  USING (public.is_site_admin())
  WITH CHECK (public.is_site_admin());

DROP POLICY IF EXISTS "Admin apaga mensagens" ON public.site_mensagens;
CREATE POLICY "Admin apaga mensagens"
  ON public.site_mensagens FOR DELETE
  TO authenticated
  USING (public.is_site_admin());

-- Visitante não tem permissão nenhuma na tabela. O painel só muda situação, responsável e anotação.
REVOKE ALL ON public.site_mensagens FROM anon, authenticated;
GRANT SELECT, DELETE ON public.site_mensagens TO authenticated;
GRANT UPDATE (status, responsavel, anotacao) ON public.site_mensagens TO authenticated;

-- Marca data e autor de cada alteração feita no painel.
CREATE OR REPLACE FUNCTION public.site_mensagens_carimbo()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.atualizado_em := NOW();
  NEW.atualizado_por := COALESCE(auth.jwt() ->> 'email', NEW.atualizado_por);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS site_mensagens_carimbo ON public.site_mensagens;
CREATE TRIGGER site_mensagens_carimbo
  BEFORE UPDATE ON public.site_mensagens
  FOR EACH ROW EXECUTE FUNCTION public.site_mensagens_carimbo();

-- Única porta de entrada: o servidor do site chama esta função a cada formulário enviado.
-- Tem freio próprio, para um robô não lotar a tabela chamando a função direto.
CREATE OR REPLACE FUNCTION public.registrar_mensagem(p JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_origem TEXT := lower(coalesce(p ->> 'origem', ''));
  v_email  TEXT := lower(btrim(coalesce(p ->> 'email', '')));
  v_chave  TEXT;
  v_id     UUID;
  v_qt     INTEGER;
BEGIN
  IF v_origem NOT IN ('contato','evento','imprensa','visita','trabalhe-conosco','novidades') THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'origem');
  END IF;
  IF length(p::text) > 40000 THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'tamanho');
  END IF;

  SELECT count(*) INTO v_qt FROM public.site_mensagens WHERE criado_em > NOW() - INTERVAL '1 hour';
  IF v_qt >= 300 THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'limite');
  END IF;
  IF v_email <> '' THEN
    SELECT count(*) INTO v_qt FROM public.site_mensagens
      WHERE lower(email) = v_email AND criado_em > NOW() - INTERVAL '1 day';
    IF v_qt >= 20 THEN
      RETURN jsonb_build_object('ok', false, 'erro', 'limite');
    END IF;
  END IF;

  IF v_origem = 'novidades' AND v_email <> '' THEN
    v_chave := 'novidades:' || v_email;
  END IF;

  INSERT INTO public.site_mensagens
    (origem, nome, email, telefone, empresa, assunto, mensagem, pagina, dados,
     consentimento, email_sugestao, email_enviado, teste, chave)
  VALUES
    (v_origem,
     nullif(left(btrim(coalesce(p ->> 'nome', '')), 160), ''),
     nullif(left(v_email, 200), ''),
     nullif(left(btrim(coalesce(p ->> 'telefone', '')), 40), ''),
     nullif(left(btrim(coalesce(p ->> 'empresa', '')), 200), ''),
     nullif(left(btrim(coalesce(p ->> 'assunto', '')), 200), ''),
     nullif(left(btrim(coalesce(p ->> 'mensagem', '')), 4000), ''),
     nullif(left(btrim(coalesce(p ->> 'pagina', '')), 80), ''),
     CASE WHEN jsonb_typeof(p -> 'dados') = 'object' THEN p -> 'dados' ELSE '{}'::jsonb END,
     coalesce((p ->> 'consentimento')::boolean, false),
     nullif(left(btrim(coalesce(p ->> 'email_sugestao', '')), 80), ''),
     coalesce((p ->> 'email_enviado')::boolean, true),
     coalesce((p ->> 'teste')::boolean, false),
     v_chave)
  ON CONFLICT (chave) DO UPDATE
    SET vezes = public.site_mensagens.vezes + 1,
        atualizado_em = NOW(),
        nome = coalesce(EXCLUDED.nome, public.site_mensagens.nome),
        pagina = coalesce(public.site_mensagens.pagina, EXCLUDED.pagina)
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('ok', true, 'id', v_id);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('ok', false, 'erro', 'falha');
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_mensagem(JSONB) FROM public;
GRANT EXECUTE ON FUNCTION public.registrar_mensagem(JSONB) TO anon, authenticated, service_role;

-- Conferência: deve mostrar a tabela com a proteção ligada (rowsecurity = true).
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename = 'site_mensagens';
