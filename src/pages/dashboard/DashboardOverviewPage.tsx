import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  FolderGit2,
  GraduationCap,
  Loader2,
  PlayCircle,
  Plus,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { useTeamMetrics } from "@/lib/use-team-metrics";
import { getHumanRoleLabel } from "@/lib/roles";
import { supabase } from "@/lib/supabase";
import type { CourseArchitecture, CourseModule, Enrollment } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { cn } from "@/lib/utils";

interface FactoryStats {
  sources: number;
  briefings: number;
  projects: number;
  courses: number;
  certificates: number;
}

interface StudentCourseSummary {
  course: CourseArchitecture;
  enrollment: Enrollment | null;
  modules: CourseModule[];
  completedModuleIds: Set<string>;
  nextModuleId: string | null;
}

export function DashboardOverviewPage() {
  const { user } = useAuth();
  const {
    profile,
    activeOrgId,
    activeMembership,
    roleTier,
    isSuperAdmin,
    loading,
  } = useOrganization();
  const prefersReduced = useReducedMotion();

  const [factoryStats, setFactoryStats] = useState<FactoryStats>({
    sources: 0,
    briefings: 0,
    projects: 0,
    courses: 0,
    certificates: 0,
  });

  const [studentCourses, setStudentCourses] = useState<StudentCourseSummary[]>([]);
  const [studentCertCount, setStudentCertCount] = useState(0);
  const [loadingStudent, setLoadingStudent] = useState(false);

  const teamMetrics = useTeamMetrics(activeOrgId, roleTier === "supervisor");

  // Factory KPIs
  useEffect(() => {
    if (!supabase || !activeOrgId || !user || roleTier !== "factory") return;
    let active = true;

    Promise.all([
      supabase
        .from("knowledge_sources")
        .select("*", { count: "exact", head: true })
        .eq("organization_id", activeOrgId),
      supabase
        .from("briefings")
        .select("*", { count: "exact", head: true })
        .eq("organization_id", activeOrgId),
      supabase
        .from("course_projects")
        .select("*", { count: "exact", head: true })
        .eq("organization_id", activeOrgId),
      supabase
        .from("course_architectures")
        .select("id, course_projects!inner(organization_id)", { count: "exact", head: true })
        .eq("course_projects.organization_id", activeOrgId),
      supabase
        .from("certificates")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]).then(([srcRes, brfRes, prjRes, crsRes, certRes]) => {
      if (!active) return;
      setFactoryStats({
        sources: srcRes.count ?? 0,
        briefings: brfRes.count ?? 0,
        projects: prjRes.count ?? 0,
        courses: crsRes.count ?? 0,
        certificates: certRes.count ?? 0,
      });
    });

    return () => {
      active = false;
    };
  }, [activeOrgId, user, roleTier]);

  // Student classroom data
  useEffect(() => {
    if (!supabase || !activeOrgId || !user || roleTier !== "student") return;
    let active = true;
    setLoadingStudent(true);

    (async () => {
      const [archRes, enrollRes, certRes] = await Promise.all([
        supabase
          .from("course_architectures")
          .select("*, course_projects!inner(id, organization_id, project_name)")
          .eq("course_projects.organization_id", activeOrgId)
          .order("created_at", { ascending: false }),
        supabase
          .from("enrollments")
          .select("*")
          .eq("user_id", user.id)
          .eq("organization_id", activeOrgId),
        supabase
          .from("certificates")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id),
      ]);

      if (!active) return;
      setStudentCertCount(certRes.count ?? 0);

      const courses = (archRes.data ?? []) as CourseArchitecture[];
      const enrollmentList = (enrollRes.data ?? []) as Enrollment[];
      const courseIds = courses.map((c) => c.id);
      const enrollmentIds = enrollmentList.map((e) => e.id);

      const [modsRes, progRes] = await Promise.all([
        courseIds.length > 0
          ? supabase
              .from("course_modules")
              .select("*")
              .in("course_id", courseIds)
              .order("sort_order", { ascending: true })
          : Promise.resolve({ data: [] }),
        enrollmentIds.length > 0
          ? supabase
              .from("lesson_progress")
              .select("enrollment_id, module_id, status")
              .in("enrollment_id", enrollmentIds)
          : Promise.resolve({ data: [] }),
      ]);

      if (!active) return;

      const allMods = (modsRes.data ?? []) as CourseModule[];
      const allProg = (progRes.data ?? []) as Array<{
        enrollment_id: string;
        module_id: string;
        status: string;
      }>;

      const summaries: StudentCourseSummary[] = courses.map((course) => {
        const enrollment = enrollmentList.find((e) => e.course_id === course.id) ?? null;
        const mods = allMods.filter((m) => m.course_id === course.id);
        const completedSet = new Set(
          enrollment
            ? allProg
                .filter((p) => p.enrollment_id === enrollment.id && p.status === "completed")
                .map((p) => p.module_id)
            : [],
        );
        const nextMod = mods.find((m) => !completedSet.has(m.id)) ?? mods[0] ?? null;

        return {
          course,
          enrollment,
          modules: mods,
          completedModuleIds: completedSet,
          nextModuleId: nextMod?.id ?? null,
        };
      });

      setStudentCourses(summaries);
      setLoadingStudent(false);
    })();

    return () => {
      active = false;
    };
  }, [activeOrgId, user, roleTier]);

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const activeCoursesForStudent = studentCourses.filter((s) => s.enrollment !== null);
  const continueTarget =
    activeCoursesForStudent.find((s) => s.nextModuleId) ??
    studentCourses.find((s) => s.nextModuleId) ??
    null;

  const pipelineSteps = [
    {
      step: 1,
      title: "Sincronizar Fontes",
      description: "Documentos institucionais indexados",
      to: factoryStats.sources === 0 ? "/dashboard/sources/new" : "/dashboard/sources",
      done: factoryStats.sources > 0,
      meta: `${factoryStats.sources} fonte(s)`,
    },
    {
      step: 2,
      title: "Criar Briefing",
      description: "Diretrizes e público-alvo",
      to: factoryStats.briefings === 0 ? "/dashboard/briefings/new" : "/dashboard/briefings",
      done: factoryStats.briefings > 0,
      meta: `${factoryStats.briefings} briefing(s)`,
    },
    {
      step: 3,
      title: "Arquitetar Curso",
      description: "Estrutura modular pedagógica",
      to: "/dashboard/projects",
      done: factoryStats.projects > 0,
      meta: `${factoryStats.projects} projeto(s)`,
    },
    {
      step: 4,
      title: "Produzir & Avaliar Módulos",
      description: "Aulas IA, quiz e certificação",
      to: "/dashboard/courses",
      done: factoryStats.courses > 0,
      meta: `${factoryStats.courses} curso(s)`,
    },
  ];

  const completedPipelineCount = pipelineSteps.filter((s) => s.done).length;
  const pipelinePercent = Math.round((completedPipelineCount / pipelineSteps.length) * 100);
  const nextPendingIndex = pipelineSteps.findIndex((s) => !s.done);

  return (
    <div className="space-y-8">
      {/* Header Adaptado ao Papel */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>
            {roleTier === "factory"
              ? "Fábrica FCIA"
              : roleTier === "supervisor"
                ? "Painel do Gestor"
                : "Sala de Aula"}
          </Badge>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {roleTier === "factory"
              ? "Estúdio de Produção FCIA"
              : roleTier === "supervisor"
                ? `Gestão de Equipe — ${activeMembership?.organizations?.name ?? "Organização"}`
                : `Olá, ${profile?.display_name ?? user?.email?.split("@")[0] ?? "Aluno"}`}
          </h1>
          <p className="text-sm text-muted-foreground">
            {roleTier === "factory"
              ? "Visão consolidada do acervo corporativo, diagnósticos pedagógicos, cursos e governança."
              : roleTier === "supervisor"
                ? "Acompanhe o engajamento da equipe, resgate de vouchers, notas de avaliação e certificados."
                : "Continue seus módulos, converse com a estrutura pedagógica e acompanhe seus certificados."}
          </p>
        </div>

        {roleTier === "factory" && isSuperAdmin && (
          <Button asChild variant="outline">
            <Link to="/dashboard/admin">Abrir Painel Super Admin</Link>
          </Button>
        )}
        {roleTier === "supervisor" && (
          <Button asChild>
            <Link to="/dashboard/team">
              <Users className="h-4 w-4" /> Relatório Completo da Equipe
            </Link>
          </Button>
        )}
        {roleTier === "student" && continueTarget?.nextModuleId && (
          <Button asChild>
            <Link
              to={`/dashboard/courses/${continueTarget.course.id}/modules/${continueTarget.nextModuleId}`}
            >
              <PlayCircle className="h-4 w-4" /> Continuar de onde parou
            </Link>
          </Button>
        )}
      </div>

      {/* 1) FACTORY KPIs + INTERACTIVE PIPELINE STEPPER */}
      {roleTier === "factory" && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Link to={factoryStats.sources === 0 ? "/dashboard/sources/new" : "/dashboard/sources"}>
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Fontes
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                      {factoryStats.sources}
                    </p>
                    {factoryStats.sources === 0 && (
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                        <Plus className="h-3 w-3" /> Criar
                      </span>
                    )}
                  </div>
                  <BookOpen className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>

            <Link
              to={factoryStats.briefings === 0 ? "/dashboard/briefings/new" : "/dashboard/briefings"}
            >
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Briefings
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                      {factoryStats.briefings}
                    </p>
                    {factoryStats.briefings === 0 && (
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                        <Plus className="h-3 w-3" /> Criar
                      </span>
                    )}
                  </div>
                  <Sparkles className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/projects">
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Projetos
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                      {factoryStats.projects}
                    </p>
                    {factoryStats.projects === 0 && (
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                        <Plus className="h-3 w-3" /> Criar
                      </span>
                    )}
                  </div>
                  <FolderGit2 className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/certificates">
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Certificados
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                      {factoryStats.certificates}
                    </p>
                    {factoryStats.certificates === 0 && (
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                        <Plus className="h-3 w-3" /> Criar
                      </span>
                    )}
                  </div>
                  <Award className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>
          </div>

          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <GraduationCap className="h-5 w-5 text-primary" />
                    Pipeline FCIA: Aprender &rarr; Aplicar &rarr; Evoluir
                  </CardTitle>
                  <CardDescription>
                    Progresso real da esteira educacional na organização ativa.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium tabular-nums">
                  <span className="text-muted-foreground">
                    {completedPipelineCount}/{pipelineSteps.length} etapas
                  </span>
                  <Badge className="tabular-nums">{pipelinePercent}%</Badge>
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <motion.div
                  initial={prefersReduced ? { width: `${pipelinePercent}%` } : { width: 0 }}
                  animate={{ width: `${pipelinePercent}%` }}
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { duration: 0.25, ease: [0.22, 1, 0.36, 1] }
                  }
                  className="h-full rounded-full bg-gradient-to-r from-primary via-accent to-emerald-400"
                />
              </div>
            </CardHeader>

            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {pipelineSteps.map((step, index) => {
                  const isNext = index === nextPendingIndex;

                  return (
                    <Link
                      key={step.step}
                      to={step.to}
                      className={cn(
                        "group flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all duration-200",
                        step.done
                          ? "border-emerald-500/30 bg-emerald-500/[0.06] hover:border-emerald-500/50"
                          : isNext
                            ? "border-primary/50 bg-primary/10 ring-1 ring-primary/25 hover:bg-primary/15"
                            : "border-border bg-surface/50 hover:border-primary/30",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        {step.done ? (
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" />
                          </span>
                        ) : (
                          <span
                            className={cn(
                              "inline-flex h-7 w-7 items-center justify-center rounded-full font-display text-xs font-semibold tabular-nums",
                              isNext
                                ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                                : "border border-border bg-muted text-muted-foreground",
                            )}
                          >
                            {step.step}
                          </span>
                        )}

                        {step.done ? (
                          <span className="text-[11px] font-semibold text-emerald-500 dark:text-emerald-400">
                            Concluído
                          </span>
                        ) : isNext ? (
                          <span className="text-[11px] font-semibold text-primary">
                            Próxima etapa
                          </span>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Pendente</span>
                        )}
                      </div>

                      <div>
                        <p className="font-display text-sm font-semibold tracking-tight text-foreground">
                          {step.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{step.description}</p>
                      </div>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <span className="font-medium text-muted-foreground tabular-nums">
                          {step.meta}
                        </span>
                        <ArrowRight
                          className={cn(
                            "h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5",
                            step.done
                              ? "text-emerald-500 dark:text-emerald-400"
                              : isNext
                                ? "text-primary"
                                : "text-muted-foreground",
                          )}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* 2) SUPERVISOR EXECUTIVE DASHBOARD */}
      {roleTier === "supervisor" && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Link to="/dashboard/team">
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Equipe Cadastrada
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
                      {teamMetrics.stats.totalMembers}
                    </p>
                  </div>
                  <Users className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/admin/vouchers">
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Vouchers Resgatados
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
                      {teamMetrics.stats.redeemedUses}/{teamMetrics.stats.maxUses}
                    </p>
                  </div>
                  <Ticket className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/team">
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Progresso Médio
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-primary tabular-nums sm:text-3xl">
                      {teamMetrics.stats.averageProgress}%
                    </p>
                  </div>
                  <TrendingUp className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/certificates">
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Certificados
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-emerald-400 tabular-nums sm:text-3xl">
                      {teamMetrics.stats.totalCertificates}
                    </p>
                  </div>
                  <Award className="h-6 w-6 shrink-0 text-emerald-400 sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Resumo da Equipe</CardTitle>
                <CardDescription>
                  Progresso recente dos membros vinculados à sua organização.
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/dashboard/team">
                  Ver Todos <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {teamMetrics.loading ? (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              ) : teamMetrics.members.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum integrante na organização.</p>
              ) : (
                <div className="space-y-3">
                  {teamMetrics.members.slice(0, 5).map((m) => (
                    <div
                      key={m.userId}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-surface/60 px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-semibold text-foreground">{m.displayName}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {getHumanRoleLabel(m.role)} &bull; {m.enrolledCoursesCount} curso(s) &bull;{" "}
                          {m.certificatesCount} certificado(s)
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-primary tabular-nums">
                          {m.progressPercent}% concluído
                        </span>
                        {m.bestQuizScore !== null && (
                          <Badge className="tabular-nums">{m.bestQuizScore}% quiz</Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* 3) STUDENT CLASSROOM HOME */}
      {roleTier === "student" && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Link to="/dashboard/courses">
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Cursos Disponíveis
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
                      {studentCourses.length}
                    </p>
                  </div>
                  <GraduationCap className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/courses">
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Matrículas Ativas
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-primary tabular-nums sm:text-3xl">
                      {activeCoursesForStudent.length}
                    </p>
                  </div>
                  <PlayCircle className="h-6 w-6 shrink-0 text-primary sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/certificates" className="col-span-2 sm:col-span-1">
              <GlassCard3D className="h-full rounded-2xl p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Certificados Conquistados
                    </p>
                    <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-emerald-400 tabular-nums sm:text-3xl">
                      {studentCertCount}
                    </p>
                  </div>
                  <Award className="h-6 w-6 shrink-0 text-emerald-400 sm:h-7 sm:w-7" />
                </div>
              </GlassCard3D>
            </Link>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Sua Jornada de Aprendizado</CardTitle>
                <CardDescription>
                  Retome o próximo módulo ou acesse a avaliação final para emitir seu certificado.
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/dashboard/courses">Ver Catálogo</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {loadingStudent ? (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              ) : studentCourses.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Nenhum curso liberado para sua organização no momento.
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {studentCourses.map((item) => {
                    const total = item.modules.length;
                    const done = item.completedModuleIds.size;
                    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

                    return (
                      <div
                        key={item.course.id}
                        className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface/60 p-5"
                      >
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <Badge>{item.enrollment ? "Matriculado" : "Disponível"}</Badge>
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {done}/{total} módulos ({pct}%)
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">
                            {item.course.title}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                            {item.course.promise}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {item.nextModuleId ? (
                            <Button asChild size="sm">
                              <Link
                                to={`/dashboard/courses/${item.course.id}/modules/${item.nextModuleId}`}
                              >
                                <PlayCircle className="h-4 w-4" />
                                {done > 0 ? "Continuar" : "Iniciar Curso"}
                              </Link>
                            </Button>
                          ) : (
                            <Button asChild size="sm" variant="outline">
                              <Link to="/dashboard/courses">Abrir Curso</Link>
                            </Button>
                          )}
                          <Button asChild size="sm" variant="outline">
                            <Link to={`/dashboard/courses/${item.course.id}/assessment`}>
                              Avaliação
                            </Link>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
