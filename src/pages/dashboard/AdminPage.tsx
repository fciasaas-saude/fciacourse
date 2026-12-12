import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Building2,
  CheckCircle2,
  Cpu,
  Flame,
  Globe,
  GraduationCap,
  KeyRound,
  Loader2,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { SUPER_ADMIN_EMAIL, useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { IconInput, Label, PasswordInput } from "@/components/ui/form-fields";

interface AdminCounts {
  vouchers: number;
  users: number;
  courses: number;
  sources: number;
  briefings: number;
  organizations: number;
}

const DEFAULT_GATEWAY_URL = "https://api.cosmospro.dev/v1/chat/completions";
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
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiToast, setAiToast] = useState<string | null>(null);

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

    return () => {
      active = false;
    };
  }, [isSuperAdmin, orgLoading]);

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
            Esta área é exclusiva do Super Admin Master ({SUPER_ADMIN_EMAIL}) ou membros com papel{" "}
            <code>super_admin</code>.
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>Super Admin</Badge>
          <h1 className="mt-2 flex items-center gap-2 text-3xl font-black tracking-tight">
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
                <h2 className="text-xl font-black tracking-tight">
                  Motor de IA &amp; Gateway (Combustível)
                </h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Credenciais globais consumidas server-side pelas Edge Functions (
                <code>generate-lessons</code> e <code>process-source</code>).
              </p>
            </div>
            {lastUpdated && (
              <Badge className="shrink-0">
                Atualizado em {new Date(lastUpdated).toLocaleDateString("pt-BR")}
              </Badge>
            )}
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

          <form onSubmit={handleSaveAiSettings} className="grid gap-4 lg:grid-cols-3">
            <div>
              <Label htmlFor="gatewayUrl">URL do Gateway *</Label>
              <IconInput
                id="gatewayUrl"
                type="url"
                icon={<Globe className="h-4 w-4" />}
                value={gatewayUrl}
                onChange={(e) => setGatewayUrl(e.target.value)}
                placeholder="https://api.cosmospro.dev/v1/chat/completions"
                className="border-border bg-background/70 text-foreground"
                required
              />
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

            <div className="flex items-center justify-end lg:col-span-3">
              <Button type="submit" disabled={savingAi}>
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Organizações</p>
              <p className="mt-1 text-3xl font-black">{counts.organizations}</p>
            </div>
            <Building2 className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Usuários</p>
              <p className="mt-1 text-3xl font-black">{counts.users}</p>
            </div>
            <Users className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Vouchers</p>
              <p className="mt-1 text-3xl font-black">{counts.vouchers}</p>
            </div>
            <Ticket className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Fontes</p>
              <p className="mt-1 text-3xl font-black">{counts.sources}</p>
            </div>
            <BookOpen className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Briefings</p>
              <p className="mt-1 text-3xl font-black">{counts.briefings}</p>
            </div>
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Cursos</p>
              <p className="mt-1 text-3xl font-black">{counts.courses}</p>
            </div>
            <GraduationCap className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
      </div>
    </div>
  );
}
