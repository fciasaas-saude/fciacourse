-- Migration: 20261211000001_create_platform_ai_settings
-- Configurações globais do Motor de IA & Gateway (acesso exclusivo Super Admin)
-- DEPENDÊNCIAS: is_super_admin(), set_updated_at()

CREATE TABLE IF NOT EXISTS public.platform_ai_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gateway_url TEXT NOT NULL,
    api_key TEXT NOT NULL,
    model_name TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by UUID REFERENCES auth.users(id)
);

ALTER TABLE public.platform_ai_settings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE TRIGGER platform_ai_settings_updated_at
    BEFORE UPDATE ON public.platform_ai_settings
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

DROP POLICY IF EXISTS "super_admin_select_ai_settings" ON public.platform_ai_settings;
CREATE POLICY "super_admin_select_ai_settings"
    ON public.platform_ai_settings FOR SELECT
    USING (
        public.is_super_admin(auth.uid())
        OR LOWER(COALESCE(auth.jwt() ->> 'email', '')) = 'fciaoficial@gmail.com'
    );

DROP POLICY IF EXISTS "super_admin_insert_ai_settings" ON public.platform_ai_settings;
CREATE POLICY "super_admin_insert_ai_settings"
    ON public.platform_ai_settings FOR INSERT
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR LOWER(COALESCE(auth.jwt() ->> 'email', '')) = 'fciaoficial@gmail.com'
    );

DROP POLICY IF EXISTS "super_admin_update_ai_settings" ON public.platform_ai_settings;
CREATE POLICY "super_admin_update_ai_settings"
    ON public.platform_ai_settings FOR UPDATE
    USING (
        public.is_super_admin(auth.uid())
        OR LOWER(COALESCE(auth.jwt() ->> 'email', '')) = 'fciaoficial@gmail.com'
    )
    WITH CHECK (
        public.is_super_admin(auth.uid())
        OR LOWER(COALESCE(auth.jwt() ->> 'email', '')) = 'fciaoficial@gmail.com'
    );
