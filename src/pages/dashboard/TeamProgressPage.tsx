import { Link } from "react-router-dom";
import { Award, CheckCircle2, Loader2, Printer, Ticket, TrendingUp, Users } from "lucide-react";
import { useOrganization } from "@/lib/organization";
import { getHumanRoleLabel } from "@/lib/roles";
import { useTeamMetrics, type TeamMemberProgress } from "@/lib/use-team-metrics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { OrgBrandMark } from "@/components/ui/OrgBrandMark";
import { cn } from "@/lib/utils";

function getMemberStatus(member: TeamMemberProgress): {
  label: "Concluído" | "Em andamento" | "Não iniciado";
  className: string;
  printTextClass: string;
} {
  if (member.progressPercent >= 100) {
    return {
      label: "Concluído",
      className:
        "border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
      printTextClass: "text-emerald-700 font-semibold",
    };
  }

  if (member.progressPercent > 0 || member.enrolledCoursesCount > 0) {
    return {
      label: "Em andamento",
      className: "border-primary/35 bg-primary/15 text-primary",
      printTextClass: "text-amber-700 font-semibold",
    };
  }

  return {
    label: "Não iniciado",
    className: "border-border bg-muted text-muted-foreground",
    printTextClass: "text-slate-500",
  };
}

export function TeamProgressPage() {
  const { activeOrgId, activeMembership, roleTier, orgAccent, orgLogoUrl } = useOrganization();
  const enabled = roleTier === "supervisor" || roleTier === "factory";
  const { members, vouchers, certificates, stats, loading, error } = useTeamMetrics(
    activeOrgId,
    enabled,
  );

  const organizationName = activeMembership?.organizations?.name ?? "Organização Corporativa";
  const emittedAt = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  if (loading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      {/* INTERACTIVE VIEW (HIDDEN ON PRINT) */}
      <div className="space-y-8 print:hidden">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Badge>Painel do Gestor</Badge>
            <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              <Users className="h-7 w-7 text-primary" />
              Equipe &amp; Progresso
            </h1>
            <p className="text-sm text-muted-foreground">
              Acompanhamento executivo de <strong>{organizationName}</strong>: adesão da equipe,
              evolução nos módulos, avaliações e certificações.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Exportar Relatório Executivo
            </Button>
            <Button asChild variant="outline">
              <Link to="/dashboard/admin/vouchers">
                <Ticket className="h-4 w-4" /> Ver Vouchers
              </Link>
            </Button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Membros na Equipe
                </p>
                <p className="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
                  {stats.totalMembers}
                </p>
              </div>
              <Users className="h-6 w-6 shrink-0 text-primary" />
            </div>
          </GlassCard3D>

          <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Vouchers Resgatados
                </p>
                <p className="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
                  {stats.redeemedUses}
                  <span className="text-sm font-medium text-muted-foreground sm:text-base">
                    /{stats.maxUses}
                  </span>
                </p>
              </div>
              <Ticket className="h-6 w-6 shrink-0 text-primary" />
            </div>
          </GlassCard3D>

          <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Progresso Médio
                </p>
                <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-primary tabular-nums sm:text-3xl">
                  {stats.averageProgress}%
                </p>
              </div>
              <TrendingUp className="h-6 w-6 shrink-0 text-primary" />
            </div>
          </GlassCard3D>

          <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Certificados Emitidos
                </p>
                <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-emerald-400 tabular-nums sm:text-3xl">
                  {stats.totalCertificates}
                </p>
              </div>
              <Award className="h-6 w-6 shrink-0 text-emerald-400" />
            </div>
          </GlassCard3D>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="tabular-nums">
              Desempenho por Integrante ({members.length})
            </CardTitle>
            <CardDescription>
              Visão consolidada de participação, evolução nos módulos e certificações da equipe.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhum integrante registrado nesta organização.
              </p>
            ) : (
              <>
                {/* MOBILE SCANNABLE MEMBER CARDS (< lg) */}
                <div className="grid gap-3 lg:hidden">
                  {members.map((m) => {
                    const status = getMemberStatus(m);
                    return (
                      <div
                        key={m.userId}
                        className="space-y-3 rounded-2xl border border-border bg-surface/60 p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-display text-base font-semibold tracking-tight text-foreground">
                              {m.displayName}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <Badge className="text-[10px]">{getHumanRoleLabel(m.role)}</Badge>
                              <span className="text-[11px] text-muted-foreground tabular-nums">
                                Desde {new Date(m.joinedAt).toLocaleDateString("pt-BR")}
                              </span>
                            </div>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                              status.className,
                            )}
                          >
                            {status.label}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="text-muted-foreground">Evolução nos módulos</span>
                            <span className="font-semibold text-foreground">
                              {m.progressPercent}% ({m.completedModulesCount}/{m.totalModulesCount})
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all duration-200"
                              style={{ width: `${m.progressPercent}%` }}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 border-t border-border/70 pt-2.5 text-center text-xs tabular-nums">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              Cursos
                            </p>
                            <p className="mt-0.5 font-semibold text-foreground">
                              {m.enrolledCoursesCount}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              Melhor Nota
                            </p>
                            <p
                              className={cn(
                                "mt-0.5 font-semibold",
                                m.bestQuizScore !== null
                                  ? m.latestQuizPassed
                                    ? "text-emerald-400"
                                    : "text-amber-400"
                                  : "text-muted-foreground",
                              )}
                            >
                              {m.bestQuizScore !== null ? `${m.bestQuizScore}%` : "—"}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              Certificados
                            </p>
                            <p className="mt-0.5 font-semibold text-foreground">
                              {m.certificatesCount}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* DESKTOP SPACIOUS EXECUTIVE TABLE (lg+) */}
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="py-3 pr-4">Integrante</th>
                        <th className="py-3 pr-4">Função</th>
                        <th className="py-3 pr-4">Cursos</th>
                        <th className="py-3 pr-4">Progresso</th>
                        <th className="py-3 pr-4">Melhor Nota</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Certificados</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {members.map((m) => {
                        const status = getMemberStatus(m);
                        return (
                          <tr key={m.userId} className="hover:bg-muted/30">
                            <td className="py-3.5 pr-4">
                              <p className="font-semibold text-foreground">{m.displayName}</p>
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                Ingresso em {new Date(m.joinedAt).toLocaleDateString("pt-BR")}
                              </p>
                            </td>
                            <td className="py-3.5 pr-4">
                              <Badge className="text-[10px]">{getHumanRoleLabel(m.role)}</Badge>
                            </td>
                            <td className="py-3.5 pr-4 tabular-nums">{m.enrolledCoursesCount}</td>
                            <td className="py-3.5 pr-4">
                              <div className="flex items-center gap-2.5">
                                <div className="h-2 w-28 overflow-hidden rounded-full bg-muted">
                                  <div
                                    className="h-full rounded-full bg-primary"
                                    style={{ width: `${m.progressPercent}%` }}
                                  />
                                </div>
                                <span className="text-xs font-medium tabular-nums">
                                  {m.progressPercent}% ({m.completedModulesCount}/
                                  {m.totalModulesCount})
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 pr-4 tabular-nums">
                              {m.bestQuizScore !== null ? (
                                <span
                                  className={
                                    m.latestQuizPassed
                                      ? "font-semibold text-emerald-400"
                                      : "font-semibold text-amber-400"
                                  }
                                >
                                  {m.bestQuizScore}% ({m.attemptsCount}x)
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">Sem tentativas</span>
                              )}
                            </td>
                            <td className="py-3.5 pr-4">
                              <span
                                className={cn(
                                  "inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                                  status.className,
                                )}
                              >
                                {status.label}
                              </span>
                            </td>
                            <td className="py-3.5 text-right font-semibold tabular-nums">
                              {m.certificatesCount}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="tabular-nums">
                Status dos Vouchers ({vouchers.length})
              </CardTitle>
              <CardDescription>Consumo de convites corporativos da organização.</CardDescription>
            </CardHeader>
            <CardContent>
              {vouchers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum voucher emitido para esta organização.
                </p>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {vouchers.slice(0, 8).map((v) => (
                    <li key={v.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <span className="font-mono font-semibold text-primary">{v.code}</span>
                        <span className="ml-2 text-xs text-muted-foreground">{v.batch_name}</span>
                      </div>
                      <span className="text-xs font-medium tabular-nums">
                        {v.current_uses}/{v.max_uses} usos &bull;{" "}
                        {v.is_active ? "Ativo" : "Inativo"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="tabular-nums">
                Certificados Recentes ({certificates.length})
              </CardTitle>
              <CardDescription>Conclusões verificáveis da equipe.</CardDescription>
            </CardHeader>
            <CardContent>
              {certificates.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum certificado emitido ainda.</p>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {certificates.slice(0, 8).map((c) => (
                    <li key={c.id} className="flex items-center justify-between py-2.5">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <div>
                          <p className="font-medium text-foreground">
                            {c.course_architectures?.title ?? "Curso FCIA"}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {c.verification_code}
                          </p>
                        </div>
                      </div>
                      <Badge className="tabular-nums">{c.final_score}%</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* DEDICATED PRINTABLE EXECUTIVE REPORT (@media print) */}
      <section className="hidden space-y-6 text-slate-900 print:block">
        <header
          className="flex items-end justify-between border-b-2 pb-4"
          style={{ borderBottomColor: orgAccent }}
        >
          <div className="flex items-center gap-3.5">
            <OrgBrandMark
              logoUrl={orgLogoUrl}
              name={organizationName}
              accentColor={orgAccent}
              size="md"
            />
            <div>
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.2em]"
                style={{ color: orgAccent }}
              >
                FCIA Course Engine &bull; Relatório Executivo
              </p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900">
                Desempenho &amp; Capacitação — {organizationName}
              </h1>
            </div>
          </div>
          <div className="text-right text-xs text-slate-600 tabular-nums">
            <p>Emitido em {emittedAt}</p>
            <p>Total de participantes: {stats.totalMembers}</p>
          </div>
        </header>

        <div className="grid grid-cols-4 gap-3">
          <div className="rounded-lg border border-slate-300 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Membros na Equipe
            </p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
              {stats.totalMembers}
            </p>
          </div>
          <div className="rounded-lg border border-slate-300 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Vouchers Resgatados
            </p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
              {stats.redeemedUses}/{stats.maxUses}
            </p>
          </div>
          <div className="rounded-lg border border-slate-300 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Progresso Médio
            </p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
              {stats.averageProgress}%
            </p>
          </div>
          <div className="rounded-lg border border-slate-300 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Certificados Emitidos
            </p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
              {stats.totalCertificates}
            </p>
          </div>
        </div>

        <div>
          <h2 className="mb-2 font-display text-base font-semibold text-slate-900">
            Consolidado da Equipe ({members.length})
          </h2>
          {members.length === 0 ? (
            <p className="text-sm text-slate-600">Nenhum integrante registrado nesta organização.</p>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-400 bg-slate-100 text-[10px] uppercase tracking-wider text-slate-700">
                  <th className="px-3 py-2">Integrante</th>
                  <th className="px-3 py-2">Função</th>
                  <th className="px-3 py-2 text-right">Cursos</th>
                  <th className="px-3 py-2 text-right">Progresso</th>
                  <th className="px-3 py-2 text-right">Melhor Nota</th>
                  <th className="px-3 py-2 text-right">Certificados</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {members.map((m) => {
                  const status = getMemberStatus(m);
                  return (
                    <tr key={m.userId}>
                      <td className="px-3 py-2 font-medium text-slate-900">{m.displayName}</td>
                      <td className="px-3 py-2 text-slate-700">{getHumanRoleLabel(m.role)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {m.enrolledCoursesCount}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {m.progressPercent}% ({m.completedModulesCount}/{m.totalModulesCount})
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {m.bestQuizScore !== null ? `${m.bestQuizScore}%` : "—"}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{m.certificatesCount}</td>
                      <td className={cn("px-3 py-2", status.printTextClass)}>{status.label}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <footer className="border-t border-slate-300 pt-3 text-[10px] text-slate-500">
          FCIA Course Engine &bull; Ambiente Corporativo Isolado &bull; Certificação Verificável
        </footer>
      </section>
    </>
  );
}
