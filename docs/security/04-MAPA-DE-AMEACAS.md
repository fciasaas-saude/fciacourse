# 04 — Mapa de Ameaças e Hardening (FCIA Course Engine (`fciacourse`))

## 1. Superfície de Ataque Avaliada
- Autenticação Supabase e claims JWT em chamadas PostgREST diretas do navegador;
- Endpoints públicos de webhook (`asaas-access-token`), RPCs `SECURITY DEFINER` e crons;
- Funções Edge / SSR que utilizam `SUPABASE_SERVICE_ROLE_KEY` ou `DATABASE_URL`;
- Buckets do Supabase Storage e fluxo de upload;
- Histórico Git e variáveis de ambiente (`VITE_*` vs servidor).

## 2. Matriz de Riscos e Controles Reais

| Ameaça / Vetor | Análise no Código Atual | Status |
|---|---|---|
| Bypass de RLS pelo dono da tabela (`FORCE ROW LEVEL SECURITY` ausente) | Todas as 22 tabelas têm `ENABLE ROW LEVEL SECURITY`, mas ainda não possuem `FORCE ROW LEVEL SECURITY` explícito. | Em aberto: criar migration aplicando `FORCE ROW LEVEL SECURITY` nas 22 tabelas |
| Exposição de `api_key` em `platform_ai_settings` | Mitigado por RLS exclusivo para `super_admin` (sem acesso `anon` ou `member`); chave consumida apenas nas Edge Functions. | Mitigado (considerar fallback apenas via Secret `Deno.env`) |
| Regra nominal na policy (`fciaoficial@gmail.com`) | Migrations `20261211000001` e `20261211000002` incluem fallback por e-mail no JWT além de `is_super_admin()`. | Em aberto: migrar 100% para papel explícito em `profiles`/`roles` |
| Enumeração de certificados públicos (`verify_certificate`) | RPC expõe apenas colunas públicas não sensíveis (sem e-mail/CPF) dado `p_code`. | Mitigado (recomenda-se rate limit no API Gateway) |

## 3. Controles Padrão de Prevenção
- Validação de webhooks em tempo constante / token dedicado (`asaas-access-token`) e idempotência por `event_id` antes de conceder créditos ou alterar assinaturas;
- Separação estrita entre cliente público (`anon` / `publishable`) e servidor privilegiado (`service_role` / `DATABASE_URL`);
- Proibição de segredos em logs, respostas de erro e commits Git.
