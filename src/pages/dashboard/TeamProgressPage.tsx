import { Link } from "react-router-dom";
import { Award, CheckCircle2, Loader2, Ticket, TrendingUp, Users } from "lucide-react";
import { useOrganization } from "@/lib/organization";
import { useTeamMetrics } from "@/lib/use-team-metrics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";

export function TeamProgressPage() {
  const { activeOrgId, activeMembership, roleTier } = useOrganization();
  const enabled = roleTier === "supervisor" || roleTier === "factory";
  const { members, vouchers, certificates, stats, loading, error } = useTeamMetrics(
    activeOrgId,
    enabled,
  );

  if (loading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>Painel do Gestor</Badge>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <Users className="h-7 w-7 text-primary" />
            Equipe &amp; Progresso
          </h1>
          <p className="text-sm text-muted-foreground">
            Acompanhamento operacional da organização{" "}
            <strong>{activeMembership?.organizations?.name ?? "Ativa"}</strong>: membros,
            resgate de vouchers, módulos, notas e certificados.
          </p>
        </div>

        <Button asChild variant="outline">
          <Link to="/dashboard/admin/vouchers">
            <Ticket className="h-4 w-4" /> Ver Vouchers da Organização
          </Link>
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Membros na Equipe
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums">{stats.totalMembers}</p>
            </div>
            <Users className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>

        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Vouchers Resgatados
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums">
                {stats.redeemedUses}
                <span className="text-base font-medium text-muted-foreground">
                  /{stats.maxUses}
                </span>
              </p>
            </div>
            <Ticket className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>

        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Progresso Médio
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums text-primary">{stats.averageProgress}%</p>
            </div>
            <TrendingUp className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>

        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Certificados Emitidos
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums text-emerald-400">
                {stats.totalCertificates}
              </p>
            </div>
            <Award className="h-6 w-6 text-emerald-400" />
          </div>
        </GlassCard3D>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Desempenho por Integrante ({members.length})</CardTitle>
          <CardDescription>
            Dados consolidados de <code>organization_members</code>, <code>lesson_progress</code>,{" "}
            <code>assessment_attempts</code> e <code>certificates</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum membro registrado nesta organização.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="py-3 pr-4">Membro</th>
                    <th className="py-3 pr-4">Papel</th>
                    <th className="py-3 pr-4">Cursos</th>
                    <th className="py-3 pr-4">Progresso Módulos</th>
                    <th className="py-3 pr-4">Melhor Nota</th>
                    <th className="py-3 text-right">Certificados</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {members.map((m) => (
                    <tr key={m.userId} className="hover:bg-muted/30">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-foreground">{m.displayName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {m.userId.slice(0, 8)}...
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className="text-[10px]">{m.role}</Badge>
                      </td>
                      <td className="py-3 pr-4 tabular-nums">{m.enrolledCoursesCount}</td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${m.progressPercent}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium tabular-nums">
                            {m.progressPercent}% ({m.completedModulesCount}/{m.totalModulesCount})
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 tabular-nums">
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
                      <td className="py-3 text-right font-semibold tabular-nums">{m.certificatesCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Status dos Vouchers ({vouchers.length})</CardTitle>
            <CardDescription>Consumo de convites da organização.</CardDescription>
          </CardHeader>
          <CardContent>
            {vouchers.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum voucher emitido para esta org.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {vouchers.slice(0, 8).map((v) => (
                  <li key={v.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <span className="font-mono font-semibold text-primary">{v.code}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{v.batch_name}</span>
                    </div>
                    <span className="text-xs font-medium">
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
            <CardTitle>Certificados Recentes ({certificates.length})</CardTitle>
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
                    <Badge>{c.final_score}%</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
