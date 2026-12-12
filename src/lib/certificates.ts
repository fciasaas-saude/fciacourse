export interface PublicCertificateVerification {
  certificate_code: string;
  issued_at: string;
  recipient_name: string;
  course_title: string;
  workload_hours: number;
  organization_name: string;
  organization_logo_url: string | null;
  organization_primary_color: string;
}

export function getPublicCertificateUrl(code: string): string {
  const safeCode = encodeURIComponent(code.trim().toUpperCase());
  if (typeof window === "undefined") {
    return `/certificado/${safeCode}`;
  }
  return `${window.location.origin}/certificado/${safeCode}`;
}

export function buildLinkedInCertificationUrl(params: {
  courseTitle: string;
  organizationName: string;
  issuedAt: string;
  certificateCode: string;
  publicUrl: string;
}): string {
  const parsed = new Date(params.issuedAt);
  const validDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const issueYear = String(validDate.getFullYear());
  const issueMonth = String(validDate.getMonth() + 1);

  const query = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: params.courseTitle,
    organizationName: params.organizationName,
    issueYear,
    issueMonth,
    certUrl: params.publicUrl,
    certId: params.certificateCode,
  });

  return `https://www.linkedin.com/profile/add?${query.toString()}`;
}

export function buildWhatsAppShareUrl(params: {
  courseTitle: string;
  organizationName: string;
  publicUrl: string;
}): string {
  const text = `Concluí a formação "${params.courseTitle}" por ${params.organizationName} com certificação verificável! Confira meu diploma oficial: ${params.publicUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
