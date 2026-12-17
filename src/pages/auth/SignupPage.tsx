import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Loader2, Lock, Mail, Ticket } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { signupSchema, voucherCodeSchema } from "@/lib/validations/schemas";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { IconInput, Label, PasswordInput } from "@/components/ui/form-fields";

export function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherStatus, setVoucherStatus] = useState<"idle" | "validating" | "valid" | "invalid">("idle");
  const [voucherMessage, setVoucherMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleValidateVoucher() {
    const parsed = voucherCodeSchema.safeParse(voucherCode);
    if (!parsed.success) {
      setVoucherStatus("invalid");
      setVoucherMessage(parsed.error.issues[0].message);
      return;
    }
    if (!supabase) {
      setVoucherStatus("invalid");
      setVoucherMessage("Serviço de validação indisponível.");
      return;
    }

    setVoucherStatus("validating");
    setVoucherMessage("");
    const { data, error: rpcError } = await supabase.rpc("validate_voucher", {
      _code: voucherCode.trim(),
    });

    const result = data as {
      valid?: boolean;
      error?: string;
      batch_name?: string;
      uses_remaining?: number;
    } | null;

    if (rpcError || !result?.valid) {
      setVoucherStatus("invalid");
      setVoucherMessage(result?.error ?? rpcError?.message ?? "Código inválido.");
    } else {
      setVoucherStatus("valid");
      setVoucherMessage(
        `Válido — lote "${result.batch_name}", ${result.uses_remaining} uso(s) restante(s).`,
      );
    }
  }

  async function handleSignup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setLoading(true);

    const parsed = signupSchema.safeParse({ email, password, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      setLoading(false);
      return;
    }

    const voucherParsed = voucherCodeSchema.safeParse(voucherCode);
    if (!voucherParsed.success) {
      setError(`Código de voucher obrigatório: ${voucherParsed.error.issues[0].message}`);
      setLoading(false);
      return;
    }

    if (!supabase) {
      setError("Serviço de cadastro indisponível.");
      setLoading(false);
      return;
    }

    const { data: voucherCheck, error: voucherRpcError } = await supabase.rpc("validate_voucher", {
      _code: voucherCode.trim(),
    });
    const checkResult = voucherCheck as { valid?: boolean; error?: string } | null;
    if (voucherRpcError || !checkResult?.valid) {
      setError(checkResult?.error ?? voucherRpcError?.message ?? "Código de voucher inválido.");
      setLoading(false);
      return;
    }

    const { data: authData, error: signUpError } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (signUpError || !authData.user) {
      setError(signUpError?.message ?? "Erro ao criar conta.");
      setLoading(false);
      return;
    }

    const { data: redemption, error: redeemError } = await supabase.rpc("redeem_voucher", {
      _code: voucherCode.trim(),
      _user_id: authData.user.id,
    });
    const redeemResult = redemption as { success?: boolean; error?: string } | null;

    if (redeemError || !redeemResult?.success) {
      setError(
        `Conta criada, mas falha ao resgatar voucher: ${redeemResult?.error ?? redeemError?.message ?? "erro desconhecido"}.`,
      );
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
  }

  return (
    <AuthShell
      badge="Cadastro por Voucher"
      title="Ativar Nova Conta"
      subtitle="Insira seu código de convite corporativo para liberar seu acesso."
    >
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
          <p className="text-sm text-slate-200">
            Conta criada e voucher resgatado com sucesso! Verifique seu e-mail caso a confirmação esteja ativa.
          </p>
          <Button asChild size="lg" className="w-full">
            <Link to="/login">
              Ir para Login <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <Label htmlFor="voucherCode" className="text-slate-300">
              Código de Voucher *
            </Label>
            <div className="flex gap-2">
              <div className="flex-1">
                <IconInput
                  id="voucherCode"
                  type="text"
                  icon={<Ticket className="h-4 w-4" />}
                  value={voucherCode}
                  onChange={(e) => {
                    setVoucherCode(e.target.value.toUpperCase());
                    setVoucherStatus("idle");
                    setVoucherMessage("");
                  }}
                  placeholder="FCIA-XXXX-XXXX"
                  className="font-mono uppercase"
                  required
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleValidateVoucher}
                disabled={voucherStatus === "validating" || !voucherCode}
                className="h-11 shrink-0 border-[#D4AF37]/30 text-[#D4AF37] hover:bg-[#D4AF37]/10"
              >
                {voucherStatus === "validating" ? "..." : "Validar"}
              </Button>
            </div>
            {voucherStatus === "valid" && (
              <p className="mt-1.5 text-xs text-emerald-400">✓ {voucherMessage}</p>
            )}
            {voucherStatus === "invalid" && (
              <p className="mt-1.5 text-xs text-red-400">✗ {voucherMessage}</p>
            )}
          </div>

          <div>
            <Label htmlFor="email" className="text-slate-300">
              Email
            </Label>
            <IconInput
              id="email"
              type="email"
              icon={<Mail className="h-4 w-4" />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@empresa.com"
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
              placeholder="Mínimo 6 caracteres"
              autoComplete="new-password"
              required
            />
          </div>

          <div>
            <Label htmlFor="confirmPassword" className="text-slate-300">
              Confirmar Senha
            </Label>
            <PasswordInput
              id="confirmPassword"
              icon={<Lock className="h-4 w-4" />}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita a senha"
              autoComplete="new-password"
              required
            />
          </div>

          <Button type="submit" disabled={loading} size="lg" className="mt-2 w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Criando conta...
              </>
            ) : (
              <>
                Resgatar Voucher e Criar Conta <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <p className="text-center text-xs text-slate-400">
            Já tem conta?{" "}
            <Link to="/login" className="font-medium text-[#D4AF37] hover:underline">
              Entrar
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
