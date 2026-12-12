import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Loader2,
  Plus,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import type { CourseArchitecture, CourseModule, Enrollment } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-fields";

interface CourseWithModules extends CourseArchitecture {
  modules: CourseModule[];
}

export function CoursesPage() {
  const { user } = useAuth();
  const { activeOrgId, roleTier } = useOrganization();
  const isFactory = roleTier === "factory";

  const [courses, setCourses] = useState<CourseWithModules[]>([]);
  const [enrollments, setEnrollments] = useState<Record<string, Enrollment>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [generatingCourseId, setGeneratingCourseId] = useState<string | null>(null);
  const [addingModuleCourseId, setAddingModuleCourseId] = useState<string | null>(null);
  const [newModTitle, setNewModTitle] = useState("");
  const [newModObjective, setNewModObjective] = useState("");
  const [savingMod, setSavingMod] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase || !activeOrgId || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const { data: archData, error: archErr } = await supabase
      .from("course_architectures")
      .select("*, course_projects!inner(id, organization_id, project_name)")
      .eq("course_projects.organization_id", activeOrgId)
      .order("created_at", { ascending: false });

    if (archErr) {
      setError(archErr.message);
      setLoading(false);
      return;
    }

    const archList = (archData ?? []) as CourseArchitecture[];
    const courseIds = archList.map((c) => c.id);

    let modulesByCourse: Record<string, CourseModule[]> = {};
    const enrollmentMap: Record<string, Enrollment> = {};

    if (courseIds.length > 0) {
      const [modsRes, enrollRes] = await Promise.all([
        supabase
          .from("course_modules")
          .select("*")
          .in("course_id", courseIds)
          .order("sort_order", { ascending: true }),
        supabase
          .from("enrollments")
          .select("*")
          .eq("user_id", user.id)
          .in("course_id", courseIds),
      ]);

      if (!modsRes.error && modsRes.data) {
        modulesByCourse = (modsRes.data as CourseModule[]).reduce<Record<string, CourseModule[]>>(
          (acc, mod) => {
            if (!acc[mod.course_id]) acc[mod.course_id] = [];
            acc[mod.course_id].push(mod);
            return acc;
          },
          {},
        );
      }

      if (!enrollRes.error && enrollRes.data) {
        for (const en of enrollRes.data as Enrollment[]) {
          enrollmentMap[en.course_id] = en;
        }
      }
    }

    setCourses(
      archList.map((c) => ({
        ...c,
        modules: modulesByCourse[c.id] ?? [],
      })),
    );
    setEnrollments(enrollmentMap);
    setLoading(false);
  }, [activeOrgId, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleEnroll(courseId: string) {
    if (!supabase || !activeOrgId || !user) return;
    setError(null);
    const { error: enrollErr } = await supabase.from("enrollments").insert({
      user_id: user.id,
      course_id: courseId,
      organization_id: activeOrgId,
      status: "active",
    });

    if (enrollErr) {
      setError(enrollErr.message);
      return;
    }
    setFeedback("Matrícula realizada com sucesso!");
    await loadData();
  }

  async function handleGenerateLessons(courseId: string) {
    if (!supabase) return;
    setGeneratingCourseId(courseId);
    setError(null);
    setFeedback(null);

    const { data, error: fnErr } = await supabase.functions.invoke("generate-lessons", {
      body: { course_id: courseId },
    });

    if (fnErr) {
      setError(`Erro ao gerar aulas: ${fnErr.message}`);
    } else {
      const res = data as { processed_count?: number; message?: string; error?: string } | null;
      if (res?.error) {
        setError(res.error);
      } else {
        setFeedback(
          res?.message ??
            `Geração concluída: ${res?.processed_count ?? 0} módulo(s) processado(s) com inteligência artificial.`,
        );
      }
    }
    setGeneratingCourseId(null);
  }

  async function handleAddModule(e: FormEvent, course: CourseWithModules) {
    e.preventDefault();
    if (!supabase || !newModTitle.trim() || !newModObjective.trim()) return;
    setSavingMod(true);
    setError(null);

    const nextNumber =
      course.modules.reduce((max, m) => Math.max(max, m.module_number), 0) + 1;

    const { error: modErr } = await supabase.from("course_modules").insert({
      course_id: course.id,
      module_number: nextNumber,
      title: newModTitle.trim(),
      learning_objective: newModObjective.trim(),
      status: "draft",
      estimated_duration_minutes: 60,
      sort_order: nextNumber,
    });

    if (modErr) {
      setError(modErr.message);
    } else {
      setNewModTitle("");
      setNewModObjective("");
      setAddingModuleCourseId(null);
      await loadData();
    }
    setSavingMod(false);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>{isFactory ? "Fábrica de Módulos & LMS" : "Sala de Aula"}</Badge>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <GraduationCap className="h-7 w-7 text-primary" />
            {isFactory ? "Cursos & Módulos" : "Meus Cursos"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isFactory
              ? "Cursos, módulos e geração de aulas com IA."
              : "Acesse os módulos liberados para a sua organização e realize as avaliações."}
          </p>
        </div>
        {isFactory && (
          <Button asChild variant="outline">
            <Link to="/dashboard/projects">Gerenciar Projetos</Link>
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : courses.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Nenhuma arquitetura de curso encontrada nesta organização.{" "}
            <Link to="/dashboard/projects" className="text-primary hover:underline">
              Crie um projeto e gere sua arquitetura primeiro
            </Link>
            .
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {courses.map((course) => {
            const enrollment = enrollments[course.id];
            return (
              <Card key={course.id}>
                <CardHeader className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div>
                    <div className="mb-2 flex items-center gap-2">
                      <Badge>{course.status}</Badge>
                      <span className="text-xs text-muted-foreground">v{course.version}</span>
                      {enrollment && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
                          <UserCheck className="h-3 w-3" /> Matriculado ({enrollment.progress_percentage}%)
                        </span>
                      )}
                    </div>
                    <CardTitle className="text-xl">{course.title}</CardTitle>
                    <CardDescription className="mt-1">{course.promise}</CardDescription>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!enrollment && (
                      <Button size="sm" variant="outline" onClick={() => handleEnroll(course.id)}>
                        Matricular-se
                      </Button>
                    )}
                    {isFactory && (
                      <>
                        <Button
                          size="sm"
                          disabled={generatingCourseId === course.id || course.modules.length === 0}
                          onClick={() => handleGenerateLessons(course.id)}
                        >
                          {generatingCourseId === course.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                          Gerar Aulas (IA)
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setAddingModuleCourseId(
                              addingModuleCourseId === course.id ? null : course.id,
                            )
                          }
                        >
                          <Plus className="h-4 w-4" /> Módulo
                        </Button>
                      </>
                    )}
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/dashboard/courses/${course.id}/assessment`}>
                        <ClipboardCheck className="h-4 w-4" /> Avaliação
                      </Link>
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {addingModuleCourseId === course.id && (
                    <form
                      onSubmit={(e) => handleAddModule(e, course)}
                      className="grid gap-3 rounded-xl border border-primary/30 bg-surface/60 p-4 sm:grid-cols-3"
                    >
                      <div>
                        <Label htmlFor={`modTitle-${course.id}`}>Título do Módulo *</Label>
                        <Input
                          id={`modTitle-${course.id}`}
                          value={newModTitle}
                          onChange={(e) => setNewModTitle(e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor={`modObj-${course.id}`}>Objetivo de Aprendizagem *</Label>
                        <Input
                          id={`modObj-${course.id}`}
                          value={newModObjective}
                          onChange={(e) => setNewModObjective(e.target.value)}
                          required
                        />
                      </div>
                      <div className="flex items-end gap-2">
                        <Button type="submit" disabled={savingMod} size="sm">
                          {savingMod ? <Loader2 className="h-4 w-4 animate-spin" /> : "Adicionar"}
                        </Button>
                      </div>
                    </form>
                  )}

                  {course.modules.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nenhum módulo criado para este curso ainda.
                    </p>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                      {course.modules.map((mod) => (
                        <Link
                          key={mod.id}
                          to={`/dashboard/courses/${course.id}/modules/${mod.id}`}
                          className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface/50 p-4 transition hover:border-primary/40"
                        >
                          <div>
                            <span className="text-xs font-bold uppercase text-primary">
                              Módulo {mod.module_number}
                            </span>
                            <h3 className="font-semibold text-foreground">{mod.title}</h3>
                            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                              {mod.learning_objective}
                            </p>
                          </div>
                          <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
