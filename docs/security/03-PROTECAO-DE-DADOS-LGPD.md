# 03 — Proteção de Dados e Conformidade LGPD (FCIA Course Engine (`fciacourse`))

## 1. Finalidade do Tratamento
Plataforma B2B/B2G de capacitação corporativa e governamental com geração assistida de cursos, provas, vouchers, certificados verificáveis e RAG (`source_chunks`).

## 2. Inventário de Dados Pessoais Tratados

| Tabela / Armazenamento | Dados Pessoais / Sensíveis | Finalidade | Retenção e Exclusão |
|---|---|---|---|
| `profiles` & `auth.users` | Nome de exibição (`display_name`), e-mail e metadados de perfil | Identificação do aluno/gestor e emissão nominal de certificados | Enquanto vínculo com a organização estiver ativo |
| `enrollments`, `lesson_progress`, `assessment_attempts` | Matrículas, percentual concluído, respostas e notas | Comprovação de capacitação corporativa/governamental | Retenção pelo período contratual da organização contratante |
| `certificates` | Código de verificação (`verification_code`), data de conclusão e nome do titular | Validação pública de autenticidade via `verify_certificate(p_code)` | Registro histórico verificável; dados extras minimizados na RPC pública |
| `audit_logs` & `ai_jobs` | Trilha de ações administrativas, IDs de usuário/org e jobs de geração | Auditoria, segurança e rastreabilidade B2B/B2G | Retenção controlada por organização e `super_admin` |
| `briefings`, `knowledge_sources`, `source_chunks` | Documentos e bases de conhecimento enviadas pelo cliente | Geração de cursos exclusivos da organização | Isoladas por `organization_id` via RLS |

## 3. Princípios Aplicados
1. **Minimização e Segregação por Tenant:** cada organização, clínica, empresa ou município acessa exclusivamente os registros vinculados ao seu identificador multi-tenant sob controle do PostgreSQL (RLS).
2. **Proteção de Credenciais e Chaves em Repouso:** segredos de integração e tokens financeiros ficam separados das colunas públicas de UI (por views sanitizadas, RPCs restritas ou isolamento server-side).
3. **Direitos do Titular (Art. 18 LGPD):** exclusão e correção de conta seguem o fluxo de autenticação Supabase (`auth.users` com propagação `ON DELETE CASCADE` nas tabelas vinculadas quando aplicável) e atendimento pelo controlador do tenant.
4. **Minimização em Logs:** logs técnicos e de telemetria registram IDs de execução, status HTTP, consumo de tokens e latência, vedado o registro de senhas ou tokens secretos em claro.
