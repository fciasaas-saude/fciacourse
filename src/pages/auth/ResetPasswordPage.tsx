import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Loader2, Lock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { clearPasswordRecovery, useAuth } from "@/lib/use-auth";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Label, PasswordInput } from "@/components/ui/form-fields";

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("A senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }
    if (!supabase) {
      setError("Serviço de autenticação indisponível.");
      return;
    }

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setError(updateError.message);
      setLoading(false);
      return;
    }

    clearPasswordRecovery();
    setSuccess(true);
    setLoading(false);
    setTimeout(() => navigate("/dashboard", { replace: true }), 1600);
  }

  return (
    <AuthShell
      badge="Nova Credencial"
      title="Redefinir Senha"
      subtitle="Defina sua nova senha de acesso ao FCIA Course Engine."
    >
      {authLoading ? (
        <div className="flex flex-col items-center gap-3 py-8">
          <Loader2 className="h-6 w-6 animate-spin text-[#D4AF37]" />
          <p className="text-sm text-slate-400">Validando token de recuperação...</p>
        </div>
      ) : (
        <>
          {error && (
            <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
              {error}
            </div>
          )}

          {success ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
                Senha redefinida com sucesso! Redirecionando para o painel...
              </div>
              <Button asChild size="lg" className="w-full">
                <Link to="/dashboard">
                  Ir para Dashboard <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          ) : session ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="password" className="text-slate-300">
                  Nova senha (mín. 8 caracteres)
                </Label>
                <PasswordInput
                  id="password"
                  icon={<Lock className="h-4 w-4" />}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
              <div>
                <Label htmlFor="confirmPassword" className="text-slate-300">
                  Confirmar nova senha
                </Label>
                <PasswordInput
                  id="confirmPassword"
                  icon={<Lock className="h-4 w-4" />}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
              <Button type="submit" disabled={loading} size="lg" className="mt-2 w-full">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
                  </>
                ) : (
                  <>
                    Redefinir senha <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          ) : (
            <div className="space-y-4 text-center">
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                Sessão de recuperação não encontrada ou expirada. Solicite um novo link por e-mail.
              </div>
              <Button asChild variant="outline" className="w-full border-[#D4AF37]/30 text-[#D4AF37]">
                <Link to="/forgot-password">Solicitar novo link de recuperação</Link>
              </Button>
            </div>
          )}
        </>
      )}
    </AuthShell>
  );
}
