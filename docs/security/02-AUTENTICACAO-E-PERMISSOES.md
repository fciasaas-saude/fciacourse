# 02 — Autenticação, Papéis e Permissões (FCIA Course Engine (`fciacourse`))

## 1. Fluxo de Autenticação e Sessão
Autenticação via Supabase Auth (`on_auth_user_created` em `auth.users` chama `public.handle_new_user()`). O isolamento multi-tenant utiliza `organization_members` e funções SQL `SECURITY DEFINER` (`is_super_admin`, `has_role_in_org`, `is_member_of_org`).

## 2. Matriz de Papéis (Roles)

| Papel | Descrição Operacional | Limite de Acesso |
|---|---|---|
| `super_admin` | Fábrica FCIA (gestão global multi-tenant) | Acesso irrestrito via `public.is_super_admin(auth.uid())` em todas as organizações, `platform_ai_settings` e `audit_logs` |
| `client_admin` / `owner` / `admin` | Gestor do órgão público, clínica ou empresa | Visualiza relatórios/membros da própria `organization_id` e atualiza identidade visual (`organizations` white-label) |
| `content_director` | Diretor de conteúdo da organização | Cria briefings, fontes, arquiteturas, módulos, vouchers (`admins_insert_vouchers`) e branding da própria organização |
| `student` / `member` | Colaborador / servidor / aluno | Consome cursos matriculados (`enrollments`), registra progresso (`lesson_progress`), realiza provas (`assessment_attempts`) e emite certificados (`certificates`) |

## 3. Isolamento Multi-Tenant e Row-Level Security (RLS)
- **Estado das Migrations:** 14 migrations em `supabase/migrations/` cobrindo **22 tabelas** (`organizations`, `profiles`, `organization_members`, `ai_jobs`, `audit_logs`, `briefings`, `course_projects`, `knowledge_sources`, `source_knowledge_cards`, `course_architectures`, `course_modules`, `module_versions`, `question_banks`, `questions`, `enrollments`, `lesson_progress`, `assessment_attempts`, `certificates`, `vouchers`, `voucher_redemptions`, `source_chunks`, `platform_ai_settings`), além de `supabase/seed.sql`.
- **Modelo de Policies:** Todas as **22 tabelas `public`** possuem `ENABLE ROW LEVEL SECURITY` com **80 policies** baseadas em `organization_id` e `auth.uid()`. `platform_ai_settings` restringe leitura e escrita a `is_super_admin(auth.uid())`. **Ponto de melhoria aberto:** adicionar `FORCE ROW LEVEL SECURITY` nas 22 tabelas.

## 4. Superfície de Endpoints Privilegiados (Edge Functions & Server/API)

| Endpoint / Função | Camada | Mecanismo de Autorização |
|---|---|---|
| Edge Function `admin-telemetry` | Supabase Edge | Valida caller via `auth.getUser` / `Authorization` e usa `SUPABASE_SERVICE_ROLE_KEY` para métricas administrativas. |
| Edge Function `generate-lessons` | Supabase Edge | Valida usuário autenticado (`Authorization`) e consulta `platform_ai_settings` server-side para gerar aulas. |
| Edge Function `process-source` | Supabase Edge | Valida caller autenticado e processa documentos em `source_chunks` via `SUPABASE_SERVICE_ROLE_KEY`. |
| Edge Function `sync-google-drive` | Supabase Edge | Valida caller autenticado e sincroniza fontes do Google Drive da organização. |
| Edge Function `test-ai-gateway` | Supabase Edge | Valida caller autenticado e testa conectividade com o gateway configurado em `platform_ai_settings`. |
| RPC `verify_certificate(p_code TEXT)` | PostgreSQL `SECURITY DEFINER` | Endpoint público seguro que expõe apenas `certificate_code`, `issued_at`, `recipient_name`, `course_title`, `workload_hours` e dados da organização. |
| RPCs `validate_voucher` / `redeem_voucher` | PostgreSQL `SECURITY DEFINER` | Validação e resgate transacional de vouchers de matrícula por organização. |
