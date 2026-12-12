import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  buildLinkedInCertificationUrl,
  buildWhatsAppShareUrl,
  getPublicCertificateUrl,
  type PublicCertificateVerification,
} from "@/lib/certificates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-fields";
import { OrgBrandMark } from "@/components/ui/OrgBrandMark";

export function PublicCertificatePage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const [certificate, setCertificate] = useState<PublicCertificateVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lookupCode, setLookupCode] = useState(code ?? "");
  const [copied, setCopied] = useState(false);

  const normalizedCode = (code ?? "").trim().toUpperCase();

  useEffect(() => {
    setLookupCode(normalizedCode);
    if (!supabase || !normalizedCode) {
      setCertificate(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setErrorMessage(null);

    supabase
      .rpc("verify_certificate", { p_code: normalizedCode })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setErrorMessage(error.message);
          setCertificate(null);
        } else {
          const row = Array.isArray(data) ? data[0] : data;
          setCertificate((row as PublicCertificateVerification | undefined) ?? null);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [normalizedCode]);

  function handleLookupSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = lookupCode.trim().toUpperCase();
    if (!trimmed) return;
    navigate(`/certificado/${encodeURIComponent(trimmed)}`);
  }

  async function handleCopyLink() {
    if (!certificate) return;
    const publicUrl = getPublicCertificateUrl(certificate.certificate_code);
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070C1B] text-slate-100">
        <Loader2 className="h-7 w-7 animate-spin text-[#D4AF37]" />
        <p className="mt-3 text-sm text-slate-400">Verificando autenticidade do certificado...</p>
      </div>
    );
  }

  if (!certificate) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070C1B] px-4 py-12 text-slate-100">
        <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#0D152B]/80 p-8 text-center backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/15 text-red-400">
            <XCircle className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-medium tracking-[-0.03em] text-white">
            Certificado não encontrado
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Não localizamos um diploma válido para o código{" "}
            <span className="font-mono text-slate-200">{normalizedCode || "informado"}</span>.
          </p>
          {errorMessage && (
            <p className="mt-2 text-xs text-red-400">{errorMessage}</p>
          )}

          <form onSubmit={handleLookupSubmit} className="mt-6 flex gap-2">
            <Input
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
              placeholder="FCIA-CERT-XXXX"
              className="border-white/15 bg-white/[0.04] font-mono uppercase text-white placeholder:text-slate-500"
            />
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" /> Consultar
            </Button>
          </form>

          <div className="mt-6 flex justify-center">
            <Button asChild variant="ghost" size="sm" className="text-slate-300 hover:text-white">
              <Link to="/login">
                <ArrowLeft className="h-4 w-4" /> Ir para o Portal
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const accent = certificate.organization_primary_color || "#EAB308";
  const publicUrl = getPublicCertificateUrl(certificate.certificate_code);
  const linkedInUrl = buildLinkedInCertificationUrl({
    courseTitle: certificate.course_title,
    organizationName: certificate.organization_name,
    issuedAt: certificate.issued_at,
    certificateCode: certificate.certificate_code,
    publicUrl,
  });
  const whatsAppUrl = buildWhatsAppShareUrl({
    courseTitle: certificate.course_title,
    organizationName: certificate.organization_name,
    publicUrl,
  });
  const issuedDateFormatted = new Date(certificate.issued_at).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="relative min-h-screen bg-[#070C1B] px-4 py-8 text-slate-100 sm:px-6 lg:py-12 print:min-h-0 print:bg-white print:p-0">
      <style>{`@media print { @page { size: landscape; margin: 10mm; } }`}</style>

      {/* Ambient radial glow (screen only) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full opacity-20 blur-3xl print:hidden"
        style={{ background: `radial-gradient(circle, ${accent}, transparent 70%)` }}
      />

      <div className="relative z-10 mx-auto max-w-4xl space-y-5 print:max-w-none print:space-y-0">
        {/* Top Navigation + Share & Export Bar (hidden on print) */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#0D152B]/80 p-4 backdrop-blur-xl sm:flex-row sm:items-center print:hidden">
          <div className="flex items-center gap-2.5">
            <Button asChild variant="ghost" size="sm" className="text-slate-300 hover:text-white">
              <Link to="/login">
                <ArrowLeft className="h-4 w-4" /> Portal
              </Link>
            </Button>
            {copied && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                <Check className="h-3.5 w-3.5" /> Link copiado!
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm">
              <a href={linkedInUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" /> Publicar no LinkedIn
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={whatsAppUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" /> Compartilhar no WhatsApp
              </a>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleCopyLink}>
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? "Link copiado!" : "Copiar Link"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
              <Download className="h-4 w-4" /> Baixar Diploma (PDF)
            </Button>
          </div>
        </div>

        {/* Executive Diploma Card */}
        <article
          className="overflow-hidden rounded-3xl border-2 bg-[#FCFBF7] p-3 text-slate-900 shadow-[0_30px_80px_rgba(0,0,0,0.55)] sm:p-5 print:rounded-xl print:shadow-none"
          style={{ borderColor: accent }}
        >
          <div
            className="rounded-2xl border p-6 sm:p-10"
            style={{ borderColor: `${accent}55` }}
          >
            {/* Diploma Header */}
            <header className="flex flex-col items-start justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <OrgBrandMark
                  logoUrl={certificate.organization_logo_url}
                  name={certificate.organization_name}
                  accentColor={accent}
                  size="lg"
                />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                    Certificação Corporativa
                  </p>
                  <p className="font-display text-lg font-semibold tracking-tight text-slate-900">
                    {certificate.organization_name}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-600/25 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Certificado Verificado
              </div>
            </header>

            {/* Diploma Body */}
            <div className="space-y-4 py-10 text-center sm:py-12">
              <div
                className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full border"
                style={{
                  borderColor: `${accent}66`,
                  backgroundColor: `${accent}18`,
                  color: accent,
                }}
              >
                <Award className="h-5 w-5" />
              </div>

              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                Certificamos que
              </p>

              <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                {certificate.recipient_name}
              </h1>

              <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                concluiu com êxito e aprovação oficial o programa de capacitação executiva
              </p>

              <h2 className="mx-auto max-w-2xl font-display text-xl font-medium tracking-[-0.02em] text-slate-900 sm:text-2xl">
                {certificate.course_title}
              </h2>
            </div>

            {/* Diploma Footer & QR Verification */}
            <footer className="flex flex-col justify-between gap-6 border-t border-slate-200 pt-6 sm:flex-row sm:items-end">
              <div className="grid grid-cols-2 gap-x-8 gap-y-4 text-left sm:grid-cols-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Carga Horária
                  </p>
                  <p className="mt-1 font-display text-sm font-semibold text-slate-900 tabular-nums">
                    {certificate.workload_hours}h
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Data de Emissão
                  </p>
                  <p className="mt-1 font-display text-sm font-semibold text-slate-900 tabular-nums">
                    {issuedDateFormatted}
                  </p>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Código de Autenticidade
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-900">
                    {certificate.certificate_code}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-start rounded-2xl border border-slate-200 bg-white p-2.5 sm:self-end">
                <QRCodeSVG
                  value={publicUrl}
                  size={80}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#070C1B"
                />
                <div className="pr-1 text-left">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Validação Pública
                  </p>
                  <p className="mt-0.5 max-w-[130px] text-[11px] leading-snug text-slate-600">
                    Escaneie o QR Code para conferir este registro oficial.
                  </p>
                </div>
              </div>
            </footer>
          </div>
        </article>
      </div>
    </div>
  );
}
