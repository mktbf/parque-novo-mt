-- ==============================================================================
-- PRODUTORA DO PARQUE: acesso, prévias privadas e correções do banco de imagens
-- Rodar no SQL Editor do Supabase do site. Pode rodar mais de uma vez.
-- Não mexe em nenhuma tabela que já existe. Os arquivos originais ficam no Google Drive.
-- Perfis: admin (quem já é admin do site), organiza (corrige), baixa (vê e baixa).
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.produtora_usuarios (
  email TEXT PRIMARY KEY CHECK (email = lower(email)),
  nome TEXT,
  perfil TEXT NOT NULL DEFAULT 'baixa' CHECK (perfil IN ('organiza','baixa')),
  ativo BOOLEAN NOT NULL DEFAULT true,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.produtora_usuarios ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.produtora_perfil() RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN public.is_site_admin() THEN 'admin'
    ELSE (SELECT u.perfil FROM public.produtora_usuarios u
          WHERE u.ativo AND u.email = lower(coalesce(auth.jwt() ->> 'email', ''))) END;
$$;
REVOKE ALL ON FUNCTION public.produtora_perfil() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.produtora_perfil() TO authenticated;

DROP POLICY IF EXISTS "Admin cuida das pessoas da produtora" ON public.produtora_usuarios;
CREATE POLICY "Admin cuida das pessoas da produtora" ON public.produtora_usuarios
  FOR ALL TO authenticated USING (public.is_site_admin()) WITH CHECK (public.is_site_admin());
REVOKE ALL ON public.produtora_usuarios FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.produtora_usuarios TO authenticated;

CREATE TABLE IF NOT EXISTS public.produtora_ajustes (
  drive_id TEXT PRIMARY KEY CHECK (length(drive_id) BETWEEN 10 AND 100),
  espaco TEXT CHECK (length(espaco) <= 2),
  evento TEXT CHECK (length(evento) <= 80),
  oculto BOOLEAN NOT NULL DEFAULT false,
  por TEXT,
  em TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.produtora_ajustes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.produtora_carimbo() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN NEW.por := auth.jwt() ->> 'email'; NEW.em := now(); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.produtora_carimbo() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS produtora_carimbo ON public.produtora_ajustes;
CREATE TRIGGER produtora_carimbo BEFORE INSERT OR UPDATE ON public.produtora_ajustes
  FOR EACH ROW EXECUTE FUNCTION public.produtora_carimbo();

DROP POLICY IF EXISTS "Produtora le ajustes" ON public.produtora_ajustes;
CREATE POLICY "Produtora le ajustes" ON public.produtora_ajustes
  FOR SELECT TO authenticated USING ((SELECT public.produtora_perfil()) IS NOT NULL);
DROP POLICY IF EXISTS "Produtora cria ajustes" ON public.produtora_ajustes;
CREATE POLICY "Produtora cria ajustes" ON public.produtora_ajustes
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.produtora_perfil()) IN ('admin','organiza'));
DROP POLICY IF EXISTS "Produtora muda ajustes" ON public.produtora_ajustes;
CREATE POLICY "Produtora muda ajustes" ON public.produtora_ajustes
  FOR UPDATE TO authenticated USING ((SELECT public.produtora_perfil()) IN ('admin','organiza'))
  WITH CHECK ((SELECT public.produtora_perfil()) IN ('admin','organiza'));
REVOKE ALL ON public.produtora_ajustes FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.produtora_ajustes TO authenticated;

-- Prévias pequenas: pasta PRIVADA (só abre com login)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('produtora', 'produtora', false, 5242880, ARRAY['image/jpeg','application/json'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Produtora ve previas" ON storage.objects;
CREATE POLICY "Produtora ve previas" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'produtora' AND (SELECT public.produtora_perfil()) IS NOT NULL);
DROP POLICY IF EXISTS "Admin envia previas" ON storage.objects;
CREATE POLICY "Admin envia previas" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'produtora' AND public.is_site_admin());
DROP POLICY IF EXISTS "Admin troca previas" ON storage.objects;
CREATE POLICY "Admin troca previas" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'produtora' AND public.is_site_admin())
  WITH CHECK (bucket_id = 'produtora' AND public.is_site_admin());
