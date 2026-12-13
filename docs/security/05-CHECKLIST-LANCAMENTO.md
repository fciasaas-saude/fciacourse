# 05 — Checklist de Lançamento e Auditoria Pré-Deploy (FCIA Course Engine (`fciacourse`))

> Execute em conjunto com o workflow padrão `fcia-saas-starter/.agents/workflows/auditar-deploy.md` (presente em `.agents/workflows/auditar-deploy.md` no starter) antes de qualquer release para produção.

## 1. Código, Build e Higiene de Git
- [ ] `npx tsc --noEmit` concluído com **0 erros**.
- [ ] `npm run build` concluído com **0 erros**.
- [ ] `git ls-files .env .env.local .env.production` retorna vazio (nenhum arquivo `.env*` real rastreado).
- [ ] `.gitignore` contém `.env`, `.env.*`, `!.env.example` e `.env.supabase-tokens`.
- [ ] Nenhum segredo literal (`service_role`, `sbp_`, `$aact_`, `sk-*`, `postgresql://` com senha) presente em `HEAD` ou `scripts/`.

## 2. Banco de Dados & RLS (Supabase `ujjhjgogtkmzkfaujjio (Conta 6)`)
- [ ] 100% das tabelas `public` com `ENABLE ROW LEVEL SECURITY` ativo (meta padrão FCIA: `ENABLE` + `FORCE ROW LEVEL SECURITY`).
- [ ] Policies validadas para que `anon` e usuários de outro tenant não acessem dados alheios nem tabelas de configuração/chaves.
- [ ] RPC `public.keep_alive()` e `public.zord_telemetry()` operacionais para o monitoramento do `fcia-keep-alive`.

## 3. Variáveis na Vercel (`Production`) & Integrações
- [ ] Conferir `vercel env ls --environment production` comparando com `.env.example`.
- [ ] Confirmar que chaves privadas (`SUPABASE_SERVICE_ROLE_KEY`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`, `DATABASE_URL`, chaves LLM) estão marcadas como *Sensitive* e nunca prefixadas com `VITE_`.
- [ ] Confirmar `GET https://fcia-webhook-hub.vercel.app/api/health` com `configured: true` (quando integrado ao Hub para prefixo `N/A (acesso por Vouchers corporativos/B2G)`).
- [ ] Validar webhook Asaas em produção: `401` sem/com token inválido e `200` com `asaas-access-token` pareado.

## 4. Verificação Pós-Deploy em Produção
- [ ] `GET https://fciacourse.vercel.app` retorna **HTTP 200** sem erros de console.
- [ ] Fluxo de login/autenticação e leitura do tenant funcionando com a chave pública configurada.
- [ ] Plano de rollback preparado via Vercel Deployments em caso de regressão.
