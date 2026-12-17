import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Check,
  KeyRound,
  Loader2,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { getHumanRoleLabel, getRoleBadgeLabel } from "@/lib/roles";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { WhiteLabelSettingsCard } from "@/components/admin/WhiteLabelSettingsCard";
import { Input, Label, PasswordInput } from "@/components/ui/form-fields";

export function ProfilePage() {
  const { user } = useAuth();
  const { profile, memberships, activeMembership, roleTier, loading, refresh } = useOrganization();

  const [displayName, setDisplayName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
  }, [profile]);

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
      setPasswordError("Serviço de autenticação indisponível.");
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
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>{getRoleBadgeLabel(roleTier)}</Badge>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <UserCircle2 className="h-7 w-7 text-primary" />
            Perfil, Segurança &amp; Organizações
          </h1>
          <p className="text-sm text-muted-foreground">
            Gerencie seus dados de exibição, senha de acesso e vínculos multi-tenant.
          </p>
        </div>

        <Button asChild variant="outline" size="sm">
          <Link to="/dashboard">
            <ArrowLeft className="h-4 w-4" /> Voltar ao Início
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard3D className="rounded-2xl p-6" disabled>
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-tight">Seu Perfil</h2>
              <p className="text-sm text-muted-foreground">
                Informações de identificação da sua conta corporativa.
              </p>
            </div>

            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Email</p>
                <p className="mt-1 truncate font-medium text-foreground">{user?.email}</p>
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
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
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

      {roleTier === "supervisor" && <WhiteLabelSettingsCard />}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            Organizações Vinculadas
          </CardTitle>
          <CardDescription>
            Ambientes corporativos aos quais sua conta possui acesso.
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
                      Ambiente Corporativo Isolado
                    </p>
                  </div>
                  <Badge>{getHumanRoleLabel(m.role)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
