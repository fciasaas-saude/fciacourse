import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Loader2, Lock, LogIn, Mail } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { clearPasswordRecovery, useAuth } from "@/lib/use-auth";
import { loginSchema } from "@/lib/validations/schemas";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { IconInput, Label, PasswordInput } from "@/components/ui/form-fields";

export function LoginPage() {
  const { user, loading: authLoading, isPasswordRecovery } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!authLoading && isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }

  if (!authLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      setLoading(false);
      return;
    }

    if (!supabase) {
      setError("Serviço de autenticação não configurado neste ambiente.");
      setLoading(false);
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (signInError) {
      setError("Email ou senha incorretos.");
      setLoading(false);
      return;
    }

    clearPasswordRecovery();
    navigate(from, { replace: true });
  }

  return (
    <AuthShell
      badge="Acesso Seguro"
      title="Entrar na Plataforma"
      subtitle="Conecte-se à sua organização para acessar briefings, fontes e cursos."
    >
      {error && (
        <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <Label htmlFor="email" className="text-slate-300">
            Email Corporativo
          </Label>
          <IconInput
            id="email"
            type="email"
            icon={<Mail className="h-4 w-4" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@organizacao.com"
            autoComplete="email"
            required
          />
        </div>

        <div>
          <Label htmlFor="password" className="text-slate-300">
            Senha
          </Label>
          <PasswordInput
            id="password"
            icon={<Lock className="h-4 w-4" />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
        </div>

        <div className="flex items-center justify-between pt-1 text-xs">
          <Link to="/forgot-password" className="font-medium text-[#D4AF37] hover:underline">
            Esqueceu sua senha?
          </Link>
          <Link to="/signup" className="text-slate-400 transition hover:text-white hover:underline">
            Tenho um voucher
          </Link>
        </div>

        <Button type="submit" disabled={loading} size="lg" className="mt-2 w-full">
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Autenticando...
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" /> Entrar
            </>
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
