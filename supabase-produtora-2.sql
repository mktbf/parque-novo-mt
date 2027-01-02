-- ==============================================================================
-- PRODUTORA 2: logins sem e-mail criados no painel, material novo do Drive e leitura do Drive
-- Rodar depois de supabase-produtora.sql. Pode rodar mais de uma vez. Não apaga nenhum dado.
-- ==============================================================================

-- 1. Logins da Produtora --------------------------------------------------------------
-- O login "marketing" vira marketing@produtora.parquenovomt.com por dentro. Esse e-mail não existe de verdade.
-- Só mexe em contas desse final de endereço: a conta do painel nunca é alterada aqui.
CREATE OR REPLACE FUNCTION public.produtora_login_salvar(p_login TEXT, p_senha TEXT, p_perfil TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_login TEXT := lower(trim(coalesce(p_login, ''))); v_email TEXT; v_id UUID;
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;
  IF v_login !~ '^[a-z0-9][a-z0-9._-]{2,29}$' THEN RETURN jsonb_build_object('ok', false, 'erro', 'O login precisa ter de 3 a 30 letras ou números, sem espaço nem acento.'); END IF;
  IF length(coalesce(p_senha, '')) < 8 OR octet_length(p_senha) > 72 THEN RETURN jsonb_build_object('ok', false, 'erro', 'A senha precisa ter de 8 a 72 caracteres.'); END IF;
  IF p_perfil IS NULL OR p_perfil NOT IN ('organiza', 'baixa') THEN RETURN jsonb_build_object('ok', false, 'erro', 'Escolha o que esse login pode fazer.'); END IF;
  v_email := v_login || '@produtora.parquenovomt.com';
  SELECT id INTO v_id FROM auth.users WHERE email = v_email;
  IF v_id IS NULL THEN
    v_id := gen_random_uuid();
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
    VALUES ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, extensions.crypt(p_senha, extensions.gen_salt('bf', 10)), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');
    INSERT INTO auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    VALUES (gen_random_uuid(), v_id, v_id::text, 'email', jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), now(), now(), now());
  ELSE
    UPDATE auth.users SET encrypted_password = extensions.crypt(p_senha, extensions.gen_salt('bf', 10)), updated_at = now() WHERE id = v_id;
    DELETE FROM auth.sessions WHERE user_id = v_id; -- senha trocada: quem estava dentro entra de novo
  END IF;
  INSERT INTO public.produtora_usuarios (email, nome, perfil, ativo) VALUES (v_email, v_login, p_perfil, true)
  ON CONFLICT (email) DO UPDATE SET perfil = EXCLUDED.perfil, ativo = true;
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.produtora_login_mudar(p_login TEXT, p_perfil TEXT, p_ativo BOOLEAN)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_email TEXT := lower(trim(coalesce(p_login, ''))) || '@produtora.parquenovomt.com';
BEGIN
  IF NOT public.is_site_admin() THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;
  UPDATE public.produtora_usuarios SET perfil = coalesce(p_perfil, perfil), ativo = coalesce(p_ativo, ativo) WHERE email = v_email;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'erro', 'Login não encontrado.'); END IF;
  IF p_ativo IS FALSE THEN DELETE FROM auth.sessions WHERE user_id = (SELECT id FROM auth.users WHERE email = v_email); END IF;
  RETURN jsonb_build_object('ok', true);
END $$;

-- 2. Material novo que chegou no Drive ------------------------------------------------
CREATE TABLE IF NOT EXISTS public.produtora_itens (
  drive_id TEXT PRIMARY KEY CHECK (drive_id ~ '^[A-Za-z0-9_-]{10,100}$'),
  nome TEXT NOT NULL CHECK (length(nome) BETWEEN 1 AND 300),
  video BOOLEAN NOT NULL DEFAULT false,
  espaco TEXT NOT NULL DEFAULT '' CHECK (length(espaco) <= 2),
  evento TEXT NOT NULL DEFAULT '' CHECK (length(evento) <= 80),
  hora TEXT NOT NULL DEFAULT '' CHECK (hora = '' OR hora ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d$'),
  dur TEXT NOT NULL DEFAULT '' CHECK (length(dur) <= 8),
  pasta TEXT NOT NULL DEFAULT '' CHECK (length(pasta) <= 400),
  pronto BOOLEAN NOT NULL DEFAULT false,
  sinal TEXT NOT NULL DEFAULT '' CHECK (length(sinal) <= 32),
  mini BOOLEAN NOT NULL DEFAULT false,
  em TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.produtora_itens ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Produtora le itens" ON public.produtora_itens;
CREATE POLICY "Produtora le itens" ON public.produtora_itens FOR SELECT TO authenticated
  USING ((SELECT public.produtora_perfil()) IS NOT NULL);
REVOKE ALL ON public.produtora_itens FROM anon, authenticated;
GRANT SELECT ON public.produtora_itens TO authenticated;

-- Qualquer login da Produtora pode trazer material novo. Quem já está no banco só ganha data e duração que faltavam.
CREATE OR REPLACE FUNCTION public.produtora_trazer(p_itens JSONB) RETURNS INT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n INT;
BEGIN
  IF public.produtora_perfil() IS NULL THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;
  IF jsonb_typeof(p_itens) <> 'array' OR jsonb_array_length(p_itens) > 500 THEN RAISE EXCEPTION 'Lista inválida'; END IF;
  INSERT INTO public.produtora_itens AS t (drive_id, nome, video, espaco, evento, hora, dur, pasta, pronto, sinal)
  SELECT x.drive_id, x.nome, coalesce(x.video, false), coalesce(x.espaco, ''), coalesce(x.evento, ''), coalesce(x.hora, ''), coalesce(x.dur, ''),
    left(coalesce(x.pasta, ''), 400), coalesce(x.pronto, false), coalesce(x.sinal, '')
  FROM jsonb_to_recordset(p_itens) AS x(drive_id TEXT, nome TEXT, video BOOLEAN, espaco TEXT, evento TEXT, hora TEXT, dur TEXT, pasta TEXT, pronto BOOLEAN, sinal TEXT)
  ON CONFLICT (drive_id) DO UPDATE SET
    hora = CASE WHEN t.hora = '' THEN EXCLUDED.hora ELSE t.hora END,
    dur = CASE WHEN t.dur = '' THEN EXCLUDED.dur ELSE t.dur END;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.produtora_mini(p_ids TEXT[]) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.produtora_perfil() IS NULL THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;
  UPDATE public.produtora_itens i SET mini = true WHERE i.drive_id = ANY (p_ids)
    AND EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'produtora' AND o.name = 't/' || i.drive_id || '.jpg');
END $$;

-- 3. Última leitura do Drive e chave do Google (a chave só lê pasta aberta por link) ---
CREATE TABLE IF NOT EXISTS public.produtora_drive (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  chave TEXT NOT NULL DEFAULT '' CHECK (length(chave) <= 200),
  pasta TEXT NOT NULL DEFAULT '' CHECK (pasta ~ '^[A-Za-z0-9_-]{0,100}$'), -- código da pasta no Drive, preenchido fora daqui
  lido_em TIMESTAMPTZ,
  lido_por TEXT,
  resumo JSONB NOT NULL DEFAULT '{}'::jsonb,
  sumidos TEXT[] NOT NULL DEFAULT '{}'
);
INSERT INTO public.produtora_drive (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.produtora_drive ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Produtora le leitura" ON public.produtora_drive;
CREATE POLICY "Produtora le leitura" ON public.produtora_drive FOR SELECT TO authenticated
  USING ((SELECT public.produtora_perfil()) IS NOT NULL);
DROP POLICY IF EXISTS "Admin muda chave" ON public.produtora_drive;
CREATE POLICY "Admin muda chave" ON public.produtora_drive FOR UPDATE TO authenticated
  USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
REVOKE ALL ON public.produtora_drive FROM anon, authenticated;
GRANT SELECT, UPDATE (chave, pasta) ON public.produtora_drive TO authenticated;

CREATE OR REPLACE FUNCTION public.produtora_fechar_leitura(p_resumo JSONB, p_sumidos TEXT[]) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.produtora_perfil() IS NULL THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;
  IF coalesce(array_length(p_sumidos, 1), 0) > 5000 OR length(p_resumo::text) > 2000 THEN RAISE EXCEPTION 'Leitura inválida'; END IF;
  UPDATE public.produtora_drive SET lido_em = now(), lido_por = split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1),
    resumo = coalesce(p_resumo, '{}'::jsonb), sumidos = coalesce(p_sumidos, '{}') WHERE id = 1;
END $$;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY['produtora_login_salvar(TEXT, TEXT, TEXT)', 'produtora_login_mudar(TEXT, TEXT, BOOLEAN)', 'produtora_trazer(JSONB)',
    'produtora_mini(TEXT[])', 'produtora_fechar_leitura(JSONB, TEXT[])'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

-- 4. Miniaturas novas: qualquer login da Produtora guarda, só na pasta t/ e sem trocar as que já existem
DROP POLICY IF EXISTS "Produtora guarda miniaturas" ON storage.objects;
CREATE POLICY "Produtora guarda miniaturas" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'produtora' AND name ~ '^t/[A-Za-z0-9_-]{10,100}\.jpg$' AND (SELECT public.produtora_perfil()) IS NOT NULL);
