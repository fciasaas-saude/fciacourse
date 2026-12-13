# 01 — Segurança e Gestão de Segredos (FCIA Course Engine (`fciacourse`))

> **Escopo:** Inventário oficial baseado diretamente no código-fonte, `.env.example`, `supabase/migrations/` e endpoints reais deste repositório. Nenhum segredo literal deve constar neste documento.

## 1. Arquitetura de Segredos e Isolamento
- **Repositório / Produção:** `https://fciacourse.vercel.app`
- **Projeto Supabase:** `ujjhjgogtkmzkfaujjio (Conta 6)`
- **Prefixo no Roteador Financeiro (`fcia-webhook-hub`):** `N/A (acesso por Vouchers corporativos/B2G)`
- **Regra de Fronteira (`VITE_*` vs Servidor):**
  - Variáveis com prefixo `VITE_` são embutidas no bundle do navegador e devem conter **apenas** identificadores públicos (URL do Supabase, chave `anon`/`publishable` protegida por RLS e configurações visuais).
  - Credenciais privilegiadas (`SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`, chaves de LLM e `CRON_SECRET`) devem existir **exclusivamente** no servidor (Vercel Environment Variables marcadas como *Sensitive*, Supabase Edge Function Secrets e `.env` local não versionado).

## 2. Inventário de Variáveis de Ambiente

### Públicas (Client / Bundle Vite)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_ENABLE_GOOGLE_OAUTH`

### Privadas (Exclusivas de Servidor / Edge Functions)
- `SUPABASE_SERVICE_ROLE_KEY (Edge Functions)`
- `Credenciais de Gateway de IA armazenadas em `platform_ai_settings` (protegidas por RLS de `super_admin`)`

## 3. Proteção no Git e Cofre Local
- O arquivo `.gitignore` bloqueia explicitamente `.env`, `.env.*`, `!.env.example` e `.env.supabase-tokens`, impedindo o commit acidental de arquivos de ambiente.
- Tokens de gerenciamento (`sbp_*`) e chaves mestras permanecem exclusivamente no cofre local (`C:\Users\ACER\Documents\Projetos\.env.supabase-tokens` e Vault local fora do Git).
- Em scripts utilitários (`scripts/`), é proibido incluir strings de conexão ou chaves literais; toda leitura deve ocorrer via `process.env.*`.
