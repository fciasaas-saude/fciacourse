import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Loader2, Ticket } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { signupSchema, voucherCodeSchema } from "@/lib/validations/schemas";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { Input, Label } from "@/components/ui/form-fields";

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
      setVoucherMessage("Supabase não configurado.");
      return;
    }

    setVoucherStatus("validating");
    setVoucherMessage("");
    const { data, error: rpcError } = await supabase.rpc("validate_voucher", {
      _code: voucherCode.trim(),
    });

    const result = data as { valid?: boolean; error?: string; batch_name?: string; uses_remaining?: number } | null;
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
      setError("Supabase não configurado.");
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
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <Badge>Cadastro por Voucher</Badge>
          <h1 className="text-3xl font-black tracking-tight">Criar Conta</h1>
          <p className="text-sm text-muted-foreground">
            Informe seu código de convite emitido pelo administrador da organização.
          </p>
        </div>

        <GlassCard3D className="rounded-3xl p-7">
          {error && (
            <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          {success ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <p className="text-sm text-foreground">
                Conta criada e voucher resgatado com sucesso! Verifique seu e-mail caso a confirmação esteja ativa.
              </p>
              <Button asChild className="w-full">
                <Link to="/login">Ir para Login</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <Label htmlFor="voucherCode">Código de Voucher *</Label>
                <div className="flex gap-2">
                  <Input
                    id="voucherCode"
                    type="text"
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
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleValidateVoucher}
                    disabled={voucherStatus === "validating" || !voucherCode}
                    className="shrink-0"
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
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@empresa.com"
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
                  required
                />
              </div>

              <div>
                <Label htmlFor="confirmPassword">Confirmar Senha</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Criando conta...
                  </>
                ) : (
                  <>
                    <Ticket className="h-4 w-4" /> Resgatar Voucher e Criar Conta
                  </>
                )}
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Já tem conta?{" "}
                <Link to="/login" className="text-primary hover:underline">
                  Entrar
                </Link>
              </p>
            </form>
          )}
        </GlassCard3D>
      </div>
    </div>
  );
}
