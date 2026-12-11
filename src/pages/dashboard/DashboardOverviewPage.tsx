import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Check,
  FolderGit2,
  GraduationCap,
  KeyRound,
  Loader2,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { useTeamMetrics } from "@/lib/use-team-metrics";
import { supabase } from "@/lib/supabase";
import type { CourseArchitecture, CourseModule, Enrollment } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { Input, Label, PasswordInput } from "@/components/ui/form-fields";

interface FactoryStats {
  sources: number;
  briefings: number;
  projects: number;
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
    memberships,
    activeOrgId,
    activeMembership,
    roleTier,
    isSuperAdmin,
    loading,
    refresh,
  } = useOrganization();

  const [displayName, setDisplayName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [factoryStats, setFactoryStats] = useState<FactoryStats>({
    sources: 0,
    briefings: 0,
    projects: 0,
    certificates: 0,
  });

  const [studentCourses, setStudentCourses] = useState<StudentCourseSummary[]>([]);
  const [studentCertCount, setStudentCertCount] = useState(0);
  const [loadingStudent, setLoadingStudent] = useState(false);

  const teamMetrics = useTeamMetrics(activeOrgId, roleTier === "supervisor");

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
  }, [profile]);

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
        .from("certificates")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]).then(([srcRes, brfRes, prjRes, certRes]) => {
      if (!active) return;
      setFactoryStats({
        sources: srcRes.count ?? 0,
        briefings: brfRes.count ?? 0,
        projects: prjRes.count ?? 0,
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

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user) return;
    setSavingProfile(true);
    setProfileSaved(false);
    await supabase
      .from("profiles")
      .upsert({ id: user.id, display_name: displayName.trim() || null });
    await refresh();
    setSavingProfile(false);
    setProfileSaved(true);
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8) {
      setPasswordError("A nova senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("As senhas não coincidem.");
      return;
    }
    if (!supabase) {
      setPasswordError("Supabase não configurado.");
      return;
    }

    setSavingPassword(true);
    const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });

    if (updateErr) {
      setPasswordError(updateErr.message);
    } else {
      setPasswordSuccess("Senha atualizada com sucesso!");
      setNewPassword("");
      setConfirmNewPassword("");
    }
    setSavingPassword(false);
  }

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
          <h1 className="mt-2 text-3xl font-black tracking-tight">
            {roleTier === "factory"
              ? "Estúdio de Produção FCIA"
              : roleTier === "supervisor"
                ? `Gestão de Equipe — ${activeMembership?.organizations?.name ?? "Organização"}`
                : `Olá, ${profile?.display_name ?? user?.email?.split("@")[0] ?? "Aluno"}`}
          </h1>
          <p className="text-sm text-muted-foreground">
            {roleTier === "factory"
              ? "Visão completa da fábrica de cursos, fontes RAG, briefings e administração."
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

      {/* 1) FACTORY KPIs */}
      {roleTier === "factory" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link to="/dashboard/sources">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Fontes de Conhecimento
                    </p>
                    <p className="mt-2 text-3xl font-black text-foreground">
                      {factoryStats.sources}
                    </p>
                  </div>
                  <BookOpen className="h-7 w-7 text-primary" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/briefings">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Briefings
                    </p>
                    <p className="mt-2 text-3xl font-black text-foreground">
                      {factoryStats.briefings}
                    </p>
                  </div>
                  <Sparkles className="h-7 w-7 text-primary" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/projects">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Projetos de Curso
                    </p>
                    <p className="mt-2 text-3xl font-black text-foreground">
                      {factoryStats.projects}
                    </p>
                  </div>
                  <FolderGit2 className="h-7 w-7 text-primary" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/certificates">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Meus Certificados
                    </p>
                    <p className="mt-2 text-3xl font-black text-foreground">
                      {factoryStats.certificates}
                    </p>
                  </div>
                  <Award className="h-7 w-7 text-primary" />
                </div>
              </GlassCard3D>
            </Link>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-primary" />
                Pipeline FCIA: Aprender &rarr; Aplicar &rarr; Evoluir
              </CardTitle>
              <CardDescription>
                Navegue pelas etapas da produção educacional diretamente conectadas ao Postgres.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button asChild variant="outline" size="sm">
                <Link to="/dashboard/sources">1. Sincronizar Fontes</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/dashboard/briefings">2. Criar Briefing</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/dashboard/projects">3. Arquitetar Curso</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/dashboard/courses">4. Produzir &amp; Avaliar Módulos</Link>
              </Button>
            </CardContent>
          </Card>
        </>
      )}

      {/* 2) SUPERVISOR EXECUTIVE DASHBOARD */}
      {roleTier === "supervisor" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link to="/dashboard/team">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Equipe Cadastrada
                    </p>
                    <p className="mt-2 text-3xl font-black">{teamMetrics.stats.totalMembers}</p>
                  </div>
                  <Users className="h-7 w-7 text-primary" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/admin/vouchers">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Vouchers Resgatados
                    </p>
                    <p className="mt-2 text-3xl font-black">
                      {teamMetrics.stats.redeemedUses}/{teamMetrics.stats.maxUses}
                    </p>
                  </div>
                  <Ticket className="h-7 w-7 text-primary" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/team">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Progresso Médio
                    </p>
                    <p className="mt-2 text-3xl font-black text-primary">
                      {teamMetrics.stats.averageProgress}%
                    </p>
                  </div>
                  <TrendingUp className="h-7 w-7 text-primary" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/certificates">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Certificados Emitidos
                    </p>
                    <p className="mt-2 text-3xl font-black text-emerald-400">
                      {teamMetrics.stats.totalCertificates}
                    </p>
                  </div>
                  <Award className="h-7 w-7 text-emerald-400" />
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
                        <p className="text-xs text-muted-foreground">
                          {m.role} &bull; {m.enrolledCoursesCount} curso(s) &bull;{" "}
                          {m.certificatesCount} certificado(s)
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-primary">
                          {m.progressPercent}% concluído
                        </span>
                        {m.bestQuizScore !== null && (
                          <Badge>{m.bestQuizScore}% quiz</Badge>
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
          <div className="grid gap-4 sm:grid-cols-3">
            <Link to="/dashboard/courses">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Cursos Disponíveis
                    </p>
                    <p className="mt-2 text-3xl font-black">{studentCourses.length}</p>
                  </div>
                  <GraduationCap className="h-7 w-7 text-primary" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/courses">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Matrículas Ativas
                    </p>
                    <p className="mt-2 text-3xl font-black text-primary">
                      {activeCoursesForStudent.length}
                    </p>
                  </div>
                  <PlayCircle className="h-7 w-7 text-primary" />
                </div>
              </GlassCard3D>
            </Link>

            <Link to="/dashboard/certificates">
              <GlassCard3D className="rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Certificados Conquistados
                    </p>
                    <p className="mt-2 text-3xl font-black text-emerald-400">
                      {studentCertCount}
                    </p>
                  </div>
                  <Award className="h-7 w-7 text-emerald-400" />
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
                            <span className="text-xs text-muted-foreground">
                              {done}/{total} módulos ({pct}%)
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-foreground">
                            {item.course.title}
                          </h3>
                          <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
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

      {/* PERFIL + SEGURANÇA (COMUM A TODOS OS PAPÉIS) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard3D className="rounded-2xl p-6" disabled>
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight">Seu Perfil</h2>
              <p className="text-sm text-muted-foreground">
                Dados vinculados à sua sessão no Supabase Auth.
              </p>
            </div>

            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Email</p>
                <p className="mt-1 font-medium text-foreground">{user?.email}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Organização Ativa
                </p>
                <p className="mt-1 font-medium text-foreground">
                  {activeMembership?.organizations?.name ?? "Nenhuma"}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSaveProfile}
              className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <Label htmlFor="displayName">Nome de exibição</Label>
                <Input
                  id="displayName"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Seu nome completo"
                />
              </div>
              <Button type="submit" disabled={savingProfile} size="sm">
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : profileSaved ? (
                  <>
                    <Check className="h-4 w-4" /> Salvo
                  </>
                ) : (
                  "Atualizar Nome"
                )}
              </Button>
            </form>
          </div>
        </GlassCard3D>

        <GlassCard3D className="rounded-2xl p-6" disabled>
          <div className="space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Segurança &amp; Senha
              </h2>
              <p className="text-sm text-muted-foreground">
                Atualize sua senha de acesso diretamente no painel.
              </p>
            </div>

            {passwordError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
                {passwordError}
              </div>
            )}
            {passwordSuccess && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                {passwordSuccess}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="newPassword">Nova senha</Label>
                  <PasswordInput
                    id="newPassword"
                    variant="dashboard"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mín. 8 caracteres"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="confirmNewPassword">Confirmar senha</Label>
                  <PasswordInput
                    id="confirmNewPassword"
                    variant="dashboard"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Repita a senha"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
              </div>
              <Button type="submit" disabled={savingPassword} size="sm">
                {savingPassword ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" /> Alterar Senha
                  </>
                )}
              </Button>
            </form>
          </div>
        </GlassCard3D>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            Organizações Vinculadas
          </CardTitle>
          <CardDescription>
            Isolamento multi-tenant via <code>organization_members</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {memberships.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Sua conta ainda não está vinculada a nenhuma organização. Solicite acesso ao
              administrador da sua organização.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {memberships.map((m) => (
                <li key={m.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-semibold text-foreground">
                      {m.organizations?.name ?? "Organização desconhecida"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      slug: <code>{m.organizations?.slug ?? "—"}</code>
                    </p>
                  </div>
                  <Badge>{m.role}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
