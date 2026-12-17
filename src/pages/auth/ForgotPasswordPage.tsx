import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { IconInput, Label } from "@/components/ui/form-fields";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    const normalized = email.trim().toLowerCase();
    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setError("Informe um e-mail válido.");
      setLoading(false);
      return;
    }

    if (!supabase) {
      setError("Serviço de recuperação indisponível.");
      setLoading(false);
      return;
    }

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalized, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (resetError) {
      if (resetError.status === 429) {
        setError("Muitas solicitações. Tente novamente em alguns minutos.");
      } else {
        setError(resetError.message);
      }
      setLoading(false);
      return;
    }

    setMessage(
      "Se o e-mail estiver cadastrado, enviamos um link seguro para redefinir sua senha. Verifique sua caixa de entrada e spam.",
    );
    setLoading(false);
  }

  return (
    <AuthShell
      badge="Recuperação de Acesso"
      title="Recuperar Senha"
      subtitle="Receba um link de redefinição seguro diretamente no seu e-mail."
    >
      {error && (
        <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {message ? (
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
            {message}
          </div>
          <Link to="/login" className="inline-block text-sm font-medium text-[#D4AF37] hover:underline">
            Voltar para login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email" className="text-slate-300">
              Email Cadastrado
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

          <Button type="submit" disabled={loading} size="lg" className="w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Enviando...
              </>
            ) : (
              <>
                Enviar link de recuperação <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <p className="text-center text-xs text-slate-400">
            Lembrou a senha?{" "}
            <Link to="/login" className="font-medium text-[#D4AF37] hover:underline">
              Voltar para login
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
