import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  BookOpen,
  Building2,
  Check,
  FolderGit2,
  GraduationCap,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { Input, Label, PasswordInput } from "@/components/ui/form-fields";

interface OrgStats {
  sources: number;
  briefings: number;
  projects: number;
  certificates: number;
}

export function DashboardOverviewPage() {
  const { user } = useAuth();
  const { profile, memberships, activeOrgId, activeMembership, isSuperAdmin, loading, refresh } =
    useOrganization();

  const [displayName, setDisplayName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [stats, setStats] = useState<OrgStats>({
    sources: 0,
    briefings: 0,
    projects: 0,
    certificates: 0,
  });

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
  }, [profile]);

  useEffect(() => {
    if (!supabase || !activeOrgId || !user) return;
    let active = true;

    Promise.all([
      supabase
        .from("knowledge_sources")
        .select("*", { count: "exact", head: true })
        .eq("organization_id", activeOrgId),
      supabase
        .from("briefings")
        .select("*", { count: "exact", head: true })
        .eq("organization_id", activeOrgId),
      supabase
        .from("course_projects")
        .select("*", { count: "exact", head: true })
        .eq("organization_id", activeOrgId),
      supabase
        .from("certificates")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]).then(([srcRes, brfRes, prjRes, certRes]) => {
      if (!active) return;
      setStats({
        sources: srcRes.count ?? 0,
        briefings: brfRes.count ?? 0,
        projects: prjRes.count ?? 0,
        certificates: certRes.count ?? 0,
      });
    });

    return () => {
      active = false;
    };
  }, [activeOrgId, user]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user) return;
    setSavingProfile(true);
    setProfileSaved(false);
    await supabase
      .from("profiles")
      .upsert({ id: user.id, display_name: displayName.trim() || null });
    await refresh();
    setSavingProfile(false);
    setProfileSaved(true);
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8) {
      setPasswordError("A nova senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("As senhas não coincidem.");
      return;
    }
    if (!supabase) {
      setPasswordError("Supabase não configurado.");
      return;
    }

    setSavingPassword(true);
    const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });

    if (updateErr) {
      setPasswordError(updateErr.message);
    } else {
      setPasswordSuccess("Senha atualizada com sucesso!");
      setNewPassword("");
      setConfirmNewPassword("");
    }
    setSavingPassword(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>Painel Operacional</Badge>
          <h1 className="mt-2 text-3xl font-black tracking-tight">Visão Geral</h1>
          <p className="text-sm text-muted-foreground">
            Perfil autenticado, organizações vinculadas e resumo em tempo real do Supabase.
          </p>
        </div>
        {isSuperAdmin && (
          <Button asChild variant="outline">
            <Link to="/dashboard/admin">Abrir Painel Super Admin</Link>
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/dashboard/sources">
          <GlassCard3D className="rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Fontes de Conhecimento
                </p>
                <p className="mt-2 text-3xl font-black text-foreground">{stats.sources}</p>
              </div>
              <BookOpen className="h-7 w-7 text-primary" />
            </div>
          </GlassCard3D>
        </Link>

        <Link to="/dashboard/briefings">
          <GlassCard3D className="rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Briefings
                </p>
                <p className="mt-2 text-3xl font-black text-foreground">{stats.briefings}</p>
              </div>
              <Sparkles className="h-7 w-7 text-primary" />
            </div>
          </GlassCard3D>
        </Link>

        <Link to="/dashboard/projects">
          <GlassCard3D className="rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Projetos de Curso
                </p>
                <p className="mt-2 text-3xl font-black text-foreground">{stats.projects}</p>
              </div>
              <FolderGit2 className="h-7 w-7 text-primary" />
            </div>
          </GlassCard3D>
        </Link>

        <Link to="/dashboard/certificates">
          <GlassCard3D className="rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Meus Certificados
                </p>
                <p className="mt-2 text-3xl font-black text-foreground">{stats.certificates}</p>
              </div>
              <Award className="h-7 w-7 text-primary" />
            </div>
          </GlassCard3D>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard3D className="rounded-2xl p-6" disabled>
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight">Seu Perfil</h2>
              <p className="text-sm text-muted-foreground">
                Dados vinculados à sua sessão no Supabase Auth.
              </p>
            </div>

            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Email</p>
                <p className="mt-1 font-medium text-foreground">{user?.email}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Organização Ativa
                </p>
                <p className="mt-1 font-medium text-foreground">
                  {activeMembership?.organizations?.name ?? "Nenhuma"}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSaveProfile}
              className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <Label htmlFor="displayName">Nome de exibição</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Seu nome completo"
                />
              </div>
              <Button type="submit" disabled={savingProfile} size="sm">
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : profileSaved ? (
                  <>
                    <Check className="h-4 w-4" /> Salvo
                  </>
                ) : (
                  "Atualizar Nome"
                )}
              </Button>
            </form>
          </div>
        </GlassCard3D>

        <GlassCard3D className="rounded-2xl p-6" disabled>
          <div className="space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Segurança &amp; Senha
              </h2>
              <p className="text-sm text-muted-foreground">
                Atualize sua senha de acesso diretamente no painel.
              </p>
            </div>

            {passwordError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
                {passwordError}
              </div>
            )}
            {passwordSuccess && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                {passwordSuccess}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="newPassword">Nova senha</Label>
                  <PasswordInput
                    id="newPassword"
                    variant="dashboard"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mín. 8 caracteres"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="confirmNewPassword">Confirmar senha</Label>
                  <PasswordInput
                    id="confirmNewPassword"
                    variant="dashboard"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Repita a senha"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
              </div>
              <Button type="submit" disabled={savingPassword} size="sm">
                {savingPassword ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" /> Alterar Senha
                  </>
                )}
              </Button>
            </form>
          </div>
        </GlassCard3D>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            Organizações Vinculadas
          </CardTitle>
          <CardDescription>
            Isolamento multi-tenant via <code>organization_members</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {memberships.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Sua conta ainda não está vinculada a nenhuma organização. Solicite acesso ao
              administrador da sua organização.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {memberships.map((m) => (
                <li key={m.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-semibold text-foreground">
                      {m.organizations?.name ?? "Organização desconhecida"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      slug: <code>{m.organizations?.slug ?? "—"}</code>
                    </p>
                  </div>
                  <Badge>{m.role}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-primary" />
            Pipeline FCIA: Aprender &rarr; Aplicar &rarr; Evoluir
          </CardTitle>
          <CardDescription>
            Navegue pelas etapas da produção educacional diretamente conectadas ao Postgres.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard/sources">1. Sincronizar Fontes</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard/briefings">2. Criar Briefing</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard/projects">3. Arquitetar Curso</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard/courses">4. Produzir &amp; Avaliar Módulos</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
