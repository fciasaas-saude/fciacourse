import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  BookOpen,
  Building2,
  CheckCircle2,
  Cpu,
  Database,
  Flame,
  Globe,
  GraduationCap,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  Wifi,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { SUPER_ADMIN_EMAIL, useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { WhiteLabelSettingsCard } from "@/components/admin/WhiteLabelSettingsCard";
import { IconInput, Label, PasswordInput } from "@/components/ui/form-fields";

interface AdminCounts {
  vouchers: number;
  users: number;
  courses: number;
  sources: number;
  briefings: number;
  organizations: number;
}

interface GatewayTestResult {
  ok: boolean;
  latencyMs: number;
  model?: string;
  reply?: string;
  error?: string;
}

interface TelemetryState {
  keepAliveOk: boolean;
  keepAliveTimestamp: string | null;
  keepAliveLatencyMs: number | null;
  totalUsers: number | null;
  newUsers24h: number | null;
  tablesWithoutRls: string[] | null;
  telemetryLatencyMs: number | null;
  error: string | null;
}

const DEFAULT_GATEWAY_URL = "https://br1-api.cosmospro.dev/v1/messages";
const DEFAULT_MODEL_NAME = "claude-sonnet-4-5";

export function AdminPage() {
  const { user } = useAuth();
  const { isSuperAdmin, loading: orgLoading } = useOrganization();
  const [counts, setCounts] = useState<AdminCounts>({
    vouchers: 0,
    users: 0,
    courses: 0,
    sources: 0,
    briefings: 0,
    organizations: 0,
  });
  const [loading, setLoading] = useState(true);

  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [gatewayUrl, setGatewayUrl] = useState(DEFAULT_GATEWAY_URL);
  const [apiKey, setApiKey] = useState("");
  const [modelName, setModelName] = useState(DEFAULT_MODEL_NAME);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [savingAi, setSavingAi] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [testResult, setTestResult] = useState<GatewayTestResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiToast, setAiToast] = useState<string | null>(null);

  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetryState>({
    keepAliveOk: false,
    keepAliveTimestamp: null,
    keepAliveLatencyMs: null,
    totalUsers: null,
    newUsers24h: null,
    tablesWithoutRls: null,
    telemetryLatencyMs: null,
    error: null,
  });

  const refreshTelemetry = useCallback(async () => {
    if (!supabase || !isSuperAdmin) return;
    setLoadingTelemetry(true);

    const keepStart = performance.now();
    const keepRes = await supabase.rpc("keep_alive");
    const keepAliveLatencyMs = Math.round(performance.now() - keepStart);

    const keepData = keepRes.data as { ok?: boolean; ts?: string } | null;
    const keepAliveOk = !keepRes.error && Boolean(keepData?.ok);

    const telRes = await supabase.functions.invoke("admin-telemetry");
    const telPayload = telRes.data as {
      ok?: boolean;
      latencyMs?: number;
      error?: string;
      telemetry?: {
        total_users?: number;
        new_users_24h?: number;
        tables_without_rls?: string[];
        checked_at?: string;
      };
    } | null;

    if (telRes.error || !telPayload?.ok) {
      setTelemetry({
        keepAliveOk,
        keepAliveTimestamp: keepData?.ts ?? null,
        keepAliveLatencyMs,
        totalUsers: null,
        newUsers24h: null,
        tablesWithoutRls: null,
        telemetryLatencyMs: telPayload?.latencyMs ?? null,
        error:
          keepRes.error?.message ??
          telPayload?.error ??
          telRes.error?.message ??
          "Edge Function admin-telemetry ainda não implantada.",
      });
    } else {
      const t = telPayload.telemetry;
      setTelemetry({
        keepAliveOk,
        keepAliveTimestamp: keepData?.ts ?? t?.checked_at ?? new Date().toISOString(),
        keepAliveLatencyMs,
        totalUsers: Number(t?.total_users ?? 0),
        newUsers24h: Number(t?.new_users_24h ?? 0),
        tablesWithoutRls: Array.isArray(t?.tables_without_rls) ? t.tables_without_rls : [],
        telemetryLatencyMs: telPayload.latencyMs ?? null,
        error: null,
      });
    }

    setLoadingTelemetry(false);
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!supabase || orgLoading || !isSuperAdmin) {
      setLoading(false);
      return;
    }

    let active = true;
    Promise.all([
      supabase.from("vouchers").select("*", { count: "exact", head: true }),
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("course_architectures").select("*", { count: "exact", head: true }),
      supabase.from("knowledge_sources").select("*", { count: "exact", head: true }),
      supabase.from("briefings").select("*", { count: "exact", head: true }),
      supabase.from("organizations").select("*", { count: "exact", head: true }),
      supabase
        .from("platform_ai_settings")
        .select("id, gateway_url, api_key, model_name, updated_at")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]).then(([v, u, c, s, b, o, aiRes]) => {
      if (!active) return;
      setCounts({
        vouchers: v.count ?? 0,
        users: u.count ?? 0,
        courses: c.count ?? 0,
        sources: s.count ?? 0,
        briefings: b.count ?? 0,
        organizations: o.count ?? 0,
      });

      if (aiRes.error) {
        setAiError(
          `Tabela platform_ai_settings indisponível (${aiRes.error.message}). Aplique a migration 20261211000001.`,
        );
      } else if (aiRes.data) {
        setSettingsId(aiRes.data.id as string);
        setGatewayUrl((aiRes.data.gateway_url as string) || DEFAULT_GATEWAY_URL);
        setApiKey((aiRes.data.api_key as string) || "");
        setModelName((aiRes.data.model_name as string) || DEFAULT_MODEL_NAME);
        setLastUpdated((aiRes.data.updated_at as string) || null);
      }
      setLoading(false);
    });

    void refreshTelemetry();

    return () => {
      active = false;
    };
  }, [isSuperAdmin, orgLoading, refreshTelemetry]);

  async function handleSaveAiSettings(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user) return;
    setAiError(null);
    setAiToast(null);

    if (!gatewayUrl.trim() || !apiKey.trim() || !modelName.trim()) {
      setAiError("Preencha URL do Gateway, Chave de API e Modelo Ativo.");
      return;
    }

    setSavingAi(true);
    const payload = {
      gateway_url: gatewayUrl.trim(),
      api_key: apiKey.trim(),
      model_name: modelName.trim(),
      updated_by: user.id,
    };

    if (settingsId) {
      const { data, error } = await supabase
        .from("platform_ai_settings")
        .update(payload)
        .eq("id", settingsId)
        .select("updated_at")
        .single();

      if (error) {
        setAiError(`Erro ao salvar configurações de IA: ${error.message}`);
      } else {
        setLastUpdated((data?.updated_at as string) ?? new Date().toISOString());
        setAiToast("Configurações do Motor de IA atualizadas com sucesso!");
      }
    } else {
      const { data, error } = await supabase
        .from("platform_ai_settings")
        .insert(payload)
        .select("id, updated_at")
        .single();

      if (error) {
        setAiError(`Erro ao salvar configurações de IA: ${error.message}`);
      } else if (data) {
        setSettingsId(data.id as string);
        setLastUpdated((data.updated_at as string) ?? new Date().toISOString());
        setAiToast("Motor de IA configurado e salvo com sucesso!");
      }
    }

    setSavingAi(false);
  }

  async function handleTestGateway() {
    if (!supabase) return;
    setTestingAi(true);
    setTestResult(null);
    setAiError(null);

    const { data, error } = await supabase.functions.invoke("test-ai-gateway", {
      body: {
        gateway_url: gatewayUrl.trim() || undefined,
        api_key: apiKey.trim() || undefined,
        model_name: modelName.trim() || undefined,
      },
    });

    if (error) {
      setTestResult({
        ok: false,
        latencyMs: 0,
        error: `Falha ao chamar Edge Function test-ai-gateway: ${error.message}`,
      });
    } else {
      const res = data as GatewayTestResult | null;
      setTestResult(
        res ?? {
          ok: false,
          latencyMs: 0,
          error: "Resposta inválida da função de teste.",
        },
      );
    }

    setTestingAi(false);
  }

  if (orgLoading || loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-red-500/15 text-red-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <CardTitle>Acesso Restrito</CardTitle>
          <CardDescription>
            Esta área é exclusiva do Diretor Master ({SUPER_ADMIN_EMAIL}).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/dashboard">Voltar ao Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const rlsExposedCount = telemetry.tablesWithoutRls?.length ?? null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>Super Admin</Badge>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <ShieldCheck className="h-7 w-7 text-primary" />
            Painel do Super Admin
          </h1>
          <p className="text-sm text-muted-foreground">
            Controle global da plataforma FCIA Course Engine ({user?.email}).
          </p>
        </div>
        <Button asChild>
          <Link to="/dashboard/admin/vouchers">Gerenciar Vouchers</Link>
        </Button>
      </div>

      {/* Motor de IA & Gateway (Combustível) */}
      <GlassCard3D className="rounded-3xl p-6 sm:p-8" disabled>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
                  <Flame className="h-5 w-5" />
                </div>
                <h2 className="font-display text-xl font-semibold tracking-tight">
                  Motor de IA &amp; Gateway (Combustível)
                </h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Credenciais globais consumidas server-side pelas Edge Functions (
                <code>generate-lessons</code> e <code>process-source</code>).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {testResult && (
                <span
                  className={
                    testResult.ok
                      ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300"
                      : "inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-300"
                  }
                >
                  {testResult.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {testResult.ok ? "Conectado" : "Erro de Endpoint ou Chave"}
                  {testResult.latencyMs > 0 ? ` (${testResult.latencyMs}ms)` : ""}
                </span>
              )}
              {lastUpdated && (
                <Badge className="shrink-0">
                  Atualizado em {new Date(lastUpdated).toLocaleDateString("pt-BR")}
                </Badge>
              )}
            </div>
          </div>

          {aiError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
              {aiError}
            </div>
          )}

          {aiToast && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{aiToast}</span>
            </div>
          )}

          {testResult && !testResult.ok && testResult.error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              <strong>Detalhe do Gateway:</strong> {testResult.error}
            </div>
          )}

          {testResult && testResult.ok && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              Gateway respondeu em <strong>{testResult.latencyMs}ms</strong> usando{" "}
              <code>{testResult.model}</code>: &quot;{testResult.reply}&quot;
            </div>
          )}

          <form onSubmit={handleSaveAiSettings} className="grid gap-4 lg:grid-cols-3">
            <div>
              <Label htmlFor="gatewayUrl">URL do Gateway *</Label>
              <IconInput
                id="gatewayUrl"
                type="url"
                icon={<Globe className="h-4 w-4" />}
                value={gatewayUrl}
                onChange={(e) => setGatewayUrl(e.target.value)}
                placeholder="https://br1-api.cosmospro.dev/v1/messages"
                className="border-border bg-background/70 text-foreground"
                required
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                CosmosPRO (<code>/v1/messages</code>) e OpenAI (<code>/v1/chat/completions</code>) detectados automaticamente.
              </p>
            </div>

            <div>
              <Label htmlFor="apiKey">Chave de API *</Label>
              <PasswordInput
                id="apiKey"
                variant="dashboard"
                icon={<KeyRound className="h-4 w-4" />}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                autoComplete="off"
                required
              />
            </div>

            <div>
              <Label htmlFor="modelName">Modelo Ativo *</Label>
              <IconInput
                id="modelName"
                type="text"
                icon={<Cpu className="h-4 w-4" />}
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="claude-sonnet-4-5"
                className="border-border bg-background/70 text-foreground"
                required
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 lg:col-span-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleTestGateway}
                disabled={testingAi || savingAi}
              >
                {testingAi ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Testando...
                  </>
                ) : (
                  <>
                    <Wifi className="h-4 w-4" /> Testar Conexão
                  </>
                )}
              </Button>
              <Button type="submit" disabled={savingAi || testingAi}>
                {savingAi ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" /> Salvar Configurações de IA
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      </GlassCard3D>

      {/* Identidade Visual (White-Label) */}
      <WhiteLabelSettingsCard />

      {/* Telemetria & Saúde do Banco (Zordbot SRE) */}
      <GlassCard3D className="rounded-3xl p-6 sm:p-8" disabled>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
                  <Activity className="h-5 w-5" />
                </div>
                <h2 className="font-display text-xl font-semibold tracking-tight">
                  Telemetria &amp; Saúde do Banco (Zordbot SRE)
                </h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Monitoramento em tempo real via <code>public.keep_alive()</code> e{" "}
                <code>public.zord_telemetry()</code> no projeto <code>ujjhjgogtkmzkfaujjio</code>.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={refreshTelemetry}
              disabled={loadingTelemetry}
            >
              <RefreshCw className={`h-4 w-4 ${loadingTelemetry ? "animate-spin" : ""}`} />
              Atualizar Telemetria
            </Button>
          </div>

          {telemetry.error && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
              {telemetry.error}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface/60 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Status do Banco
                </span>
                <Database className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 font-display text-lg font-semibold text-foreground">
                {telemetry.keepAliveOk ? (
                  <span className="text-emerald-400">Ativo / Anti-Pausa OK</span>
                ) : (
                  <span className="text-amber-400">Aguardando keep_alive()</span>
                )}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {telemetry.keepAliveTimestamp
                  ? `Último ping: ${new Date(telemetry.keepAliveTimestamp).toLocaleString("pt-BR")}`
                  : "Sem timestamp registrado"}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface/60 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Auditoria de Segurança RLS
                </span>
                <ShieldCheck className="h-4 w-4 text-primary" />
              </div>
              <div className="mt-2">
                {rlsExposedCount === null ? (
                  <span className="text-sm text-muted-foreground">Aguardando telemetria...</span>
                ) : rlsExposedCount === 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> 0 tabelas expostas
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/15 px-3 py-1 text-xs font-bold text-red-300">
                    <ShieldAlert className="h-3.5 w-3.5" /> {rlsExposedCount} tabela(s) sem RLS
                  </span>
                )}
              </div>
              {telemetry.tablesWithoutRls && telemetry.tablesWithoutRls.length > 0 && (
                <p className="mt-1.5 font-mono text-[11px] text-red-300">
                  {telemetry.tablesWithoutRls.join(", ")}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-surface/60 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Novos Usuários (24h) &amp; Latência
                </span>
                <Users className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 font-display text-lg font-semibold text-foreground tabular-nums">
                {telemetry.newUsers24h !== null
                  ? `+${telemetry.newUsers24h} / ${telemetry.totalUsers} totais`
                  : `${counts.users} totais`}
              </p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                Latência keep_alive:{" "}
                {telemetry.keepAliveLatencyMs !== null ? `${telemetry.keepAliveLatencyMs}ms` : "—"}
                {telemetry.telemetryLatencyMs !== null
                  ? ` • zord_telemetry: ${telemetry.telemetryLatencyMs}ms`
                  : ""}
              </p>
            </div>
          </div>
        </div>
      </GlassCard3D>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Organizações</p>
              <p className="mt-1 font-display text-3xl font-semibold tracking-tight tabular-nums">{counts.organizations}</p>
            </div>
            <Building2 className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Usuários</p>
              <p className="mt-1 font-display text-3xl font-semibold tracking-tight tabular-nums">{counts.users}</p>
            </div>
            <Users className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Vouchers</p>
              <p className="mt-1 font-display text-3xl font-semibold tracking-tight tabular-nums">{counts.vouchers}</p>
            </div>
            <Ticket className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Fontes</p>
              <p className="mt-1 font-display text-3xl font-semibold tracking-tight tabular-nums">{counts.sources}</p>
            </div>
            <BookOpen className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Briefings</p>
              <p className="mt-1 font-display text-3xl font-semibold tracking-tight tabular-nums">{counts.briefings}</p>
            </div>
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Cursos</p>
              <p className="mt-1 font-display text-3xl font-semibold tracking-tight tabular-nums">{counts.courses}</p>
            </div>
            <GraduationCap className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
      </div>
    </div>
  );
}
