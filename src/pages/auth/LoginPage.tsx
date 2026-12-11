import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Loader2, Lock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/use-auth";
import { loginSchema } from "@/lib/validations/schemas";
import { Button } from "@/components/ui/button";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/form-fields";

export function LoginPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
      setError("Supabase não configurado neste ambiente.");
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

    navigate(from, { replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <Badge>FCIA Course Engine</Badge>
          <h1 className="text-3xl font-black tracking-tight">Entrar na Plataforma</h1>
          <p className="text-sm text-muted-foreground">
            Produção educacional inteligente &bull; Acesso restrito por organização
          </p>
        </div>

        <GlassCard3D className="rounded-3xl p-7">
          {error && (
            <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@organizacao.com"
                autoComplete="email"
                required
              />
            </div>

            <div>
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <Link to="/forgot-password" className="text-primary hover:underline">
                Esqueceu sua senha?
              </Link>
              <Link to="/signup" className="text-muted-foreground hover:text-foreground hover:underline">
                Tenho um voucher
              </Link>
            </div>

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Entrando...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" /> Entrar
                </>
              )}
            </Button>
          </form>
        </GlassCard3D>
      </div>
    </div>
  );
}
