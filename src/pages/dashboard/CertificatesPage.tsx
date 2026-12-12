import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Search,
  Share2,
} from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { buildLinkedInCertificationUrl, getPublicCertificateUrl } from "@/lib/certificates";
import { supabase } from "@/lib/supabase";
import type { Certificate } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { Input } from "@/components/ui/form-fields";

export function CertificatesPage() {
  const { user } = useAuth();
  const { activeMembership } = useOrganization();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [verifyCode, setVerifyCode] = useState("");
  const [verifiedCert, setVerifiedCert] = useState<Certificate | null | undefined>(undefined);
  const [verifying, setVerifying] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadCertificates = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const { data, error: fetchErr } = await supabase
      .from("certificates")
      .select("*, course_architectures(title)")
      .eq("user_id", user.id)
      .order("issued_at", { ascending: false });

    if (fetchErr) {
      setError(fetchErr.message);
    } else {
      setCertificates((data ?? []) as unknown as Certificate[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadCertificates();
  }, [loadCertificates]);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !verifyCode.trim()) return;
    setVerifying(true);
    const { data } = await supabase
      .from("certificates")
      .select("*, course_architectures(title)")
      .eq("verification_code", verifyCode.trim().toUpperCase())
      .maybeSingle();
    setVerifiedCert((data as unknown as Certificate | null) ?? null);
    setVerifying(false);
  }

  async function handleCopyCertificateLink(cert: Certificate) {
    const publicUrl = getPublicCertificateUrl(cert.verification_code);
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedId(cert.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === cert.id ? null : current));
      }, 2200);
    } catch {
      setCopiedId(null);
    }
  }

  const orgName = activeMembership?.organizations?.name ?? "FCIA Course";

  return (
    <div className="space-y-8">
      <div>
        <Badge>Credenciais &amp; Conclusão</Badge>
        <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          <Award className="h-7 w-7 text-primary" />
          Meus Certificados
        </h1>
        <p className="text-sm text-muted-foreground">
          Credenciais digitais verificáveis emitidas após a conclusão e aprovação nos cursos.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Validar Código de Autenticidade</CardTitle>
          <CardDescription>Consulte um certificado pelo código único.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleVerify} className="flex gap-2">
            <Input
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value.toUpperCase())}
              placeholder="FCIA-CERT-XXXX"
              className="max-w-sm font-mono uppercase"
            />
            <Button type="submit" disabled={verifying} variant="outline">
              {verifying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Verificar
            </Button>
          </form>
          {verifiedCert && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Válido: <strong>{verifiedCert.course_architectures?.title ?? "Curso FCIA"}</strong>{" "}
                — Nota {verifiedCert.final_score}% em{" "}
                {new Date(verifiedCert.completion_date).toLocaleDateString("pt-BR")}.
              </span>
              <Button asChild size="sm" variant="outline">
                <Link to={`/certificado/${verifiedCert.verification_code}`}>
                  Abrir Diploma <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          )}
          {verifiedCert === null && (
            <p className="text-xs text-red-400">Nenhum certificado encontrado com esse código.</p>
          )}
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : certificates.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhum certificado emitido ainda. Complete cursos e avaliações para receber seus
            certificados.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {certificates.map((cert) => {
            const courseTitle = cert.course_architectures?.title ?? "Curso FCIA";
            const publicUrl = getPublicCertificateUrl(cert.verification_code);
            const linkedInUrl = buildLinkedInCertificationUrl({
              courseTitle,
              organizationName: orgName,
              issuedAt: cert.issued_at || cert.completion_date,
              certificateCode: cert.verification_code,
              publicUrl,
            });
            const isCopied = copiedId === cert.id;

            return (
              <GlassCard3D key={cert.id} className="rounded-2xl p-6">
                <div className="flex h-full flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge>Certificado Oficial</Badge>
                      <span className="font-mono text-xs text-primary">
                        {cert.verification_code}
                      </span>
                    </div>
                    <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                      {courseTitle}
                    </h2>
                    <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                      <span>Nota Final: {cert.final_score}%</span>
                      <span>
                        Concluído em: {new Date(cert.completion_date).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                    <Button asChild size="sm">
                      <Link to={`/certificado/${cert.verification_code}`}>
                        <ExternalLink className="h-3.5 w-3.5" /> Abrir Diploma
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopyCertificateLink(cert)}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copiar Link
                        </>
                      )}
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <a href={linkedInUrl} target="_blank" rel="noopener noreferrer">
                        <Share2 className="h-3.5 w-3.5" /> LinkedIn
                      </a>
                    </Button>
                  </div>
                </div>
              </GlassCard3D>
            );
          })}
        </div>
      )}
    </div>
  );
}
