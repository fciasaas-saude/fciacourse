-- Migration: 20261211000002_whitelabel_and_public_verify_certificate
-- Fase B2B/B2G Enterprise — Identidade Visual White-Label e Verificação Pública de Certificados
-- DEPENDÊNCIAS: organizations, certificates, profiles, course_architectures, is_super_admin(), has_role_in_org()

-- =============================================================================
-- 1. IDENTIDADE VISUAL WHITE-LABEL EM ORGANIZATIONS
-- =============================================================================
ALTER TABLE public.organizations
    ADD COLUMN IF NOT EXISTS logo_url TEXT,
    ADD COLUMN IF NOT EXISTS primary_color TEXT NOT NULL DEFAULT '#EAB308';

-- Permite que o Diretor Master ou Client Admin da organização atualize sua própria identidade visual,
-- mantendo RLS estritamente bloqueado para usuários anônimos e membros comuns.
DROP POLICY IF EXISTS "admins_update_own_organization_branding" ON public.organizations;
CREATE POLICY "admins_update_own_organization_branding"
    ON public.organizations
    FOR UPDATE
    USING (
        public.is_super_admin(auth.uid())
        OR LOWER(COALESCE(auth.jwt() ->> 'email', '')) = 'fciaoficial@gmail.com'
        OR public.has_role_in_org(auth.uid(), id, 'client_admin')
        OR public.has_role_in_org(auth.uid(), id, 'content_director')
    )
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR LOWER(COALESCE(auth.jwt() ->> 'email', '')) = 'fciaoficial@gmail.com'
        OR public.has_role_in_org(auth.uid(), id, 'client_admin')
        OR public.has_role_in_org(auth.uid(), id, 'content_director')
    );

-- =============================================================================
-- 2. VERIFICAÇÃO PÚBLICA SEGURA DE CERTIFICADOS (SECURITY DEFINER)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.verify_certificate(p_code TEXT)
RETURNS TABLE (
    certificate_code TEXT,
    issued_at TIMESTAMPTZ,
    recipient_name TEXT,
    course_title TEXT,
    workload_hours NUMERIC,
    organization_name TEXT,
    organization_logo_url TEXT,
    organization_primary_color TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        c.verification_code AS certificate_code,
        COALESCE(c.issued_at, c.completion_date::timestamptz) AS issued_at,
        COALESCE(NULLIF(BTRIM(p.display_name), ''), 'Profissional Certificado') AS recipient_name,
        ca.title AS course_title,
        ROUND(COALESCE(ca.estimated_duration_minutes, 60)::numeric / 60.0, 1) AS workload_hours,
        o.name AS organization_name,
        o.logo_url AS organization_logo_url,
        COALESCE(NULLIF(BTRIM(o.primary_color), ''), '#EAB308') AS organization_primary_color
    FROM public.certificates c
    INNER JOIN public.course_architectures ca ON ca.id = c.course_id
    INNER JOIN public.organizations o ON o.id = c.organization_id
    LEFT JOIN public.profiles p ON p.id = c.user_id
    WHERE NULLIF(BTRIM(p_code), '') IS NOT NULL
      AND UPPER(BTRIM(c.verification_code)) = UPPER(BTRIM(p_code))
    LIMIT 1;
$$;

COMMENT ON FUNCTION public.verify_certificate(TEXT) IS
'SECURITY DEFINER RPC: returns only non-sensitive public diploma metadata for a verification_code, keeping RLS locked on certificates and organizations.';

REVOKE ALL ON FUNCTION public.verify_certificate(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_certificate(TEXT) TO anon, authenticated;
