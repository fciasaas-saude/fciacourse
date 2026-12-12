import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import type { ContentBlock, CourseModule, ModuleVersion, ModuleVersionStatus } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/form-fields";

export function ModuleDetailPage() {
  const { id: courseId, moduleId } = useParams<{ id: string; moduleId: string }>();
  const { user } = useAuth();
  const { roleTier } = useOrganization();
  const isFactory = roleTier === "factory";

  const [mod, setMod] = useState<CourseModule | null>(null);
  const [version, setVersion] = useState<ModuleVersion | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [markingDone, setMarkingDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadModule = useCallback(async () => {
    if (!supabase || !moduleId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const [modRes, verRes] = await Promise.all([
      supabase.from("course_modules").select("*").eq("id", moduleId).maybeSingle(),
      supabase
        .from("module_versions")
        .select("*")
        .eq("module_id", moduleId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (modRes.error) {
      setError(modRes.error.message);
    } else {
      setMod((modRes.data as CourseModule | null) ?? null);
    }

    if (verRes.error) {
      setError(verRes.error.message);
    } else {
      setVersion((verRes.data as ModuleVersion | null) ?? null);
    }

    setLoading(false);
  }, [moduleId]);

  useEffect(() => {
    void loadModule();
  }, [loadModule]);

  async function handleGenerateContent() {
    if (!supabase || !courseId || !moduleId) return;
    setGenerating(true);
    setError(null);
    setFeedback(null);

    const { data, error: fnErr } = await supabase.functions.invoke("generate-lessons", {
      body: { course_id: courseId, module_id: moduleId, force: true },
    });

    if (fnErr) {
      setError(`Erro ao gerar aula: ${fnErr.message}`);
    } else {
      const payload = data as { processed_count?: number; error?: string } | null;
      if (payload?.error) {
        setError(payload.error);
      } else {
        setFeedback("Conteúdo do módulo gerado e salvo com sucesso!");
        await loadModule();
      }
    }
    setGenerating(false);
  }

  async function handleVersionStatus(status: ModuleVersionStatus) {
    if (!supabase || !version) return;
    const { error: updErr } = await supabase
      .from("module_versions")
      .update({
        status,
        approved_at: status === "approved" ? new Date().toISOString() : null,
        approved_by: status === "approved" ? user?.id ?? null : null,
      })
      .eq("id", version.id);

    if (updErr) {
      setError(updErr.message);
      return;
    }
    setVersion({ ...version, status });
  }

  async function handleCompleteLesson() {
    if (!supabase || !user || !courseId || !moduleId) return;
    setMarkingDone(true);
    setError(null);

    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("id")
      .eq("user_id", user.id)
      .eq("course_id", courseId)
      .maybeSingle();

    if (!enrollment) {
      setError("Matricule-se no curso em Cursos & Módulos antes de registrar progresso.");
      setMarkingDone(false);
      return;
    }

    const { error: progErr } = await supabase.from("lesson_progress").upsert(
      {
        enrollment_id: enrollment.id,
        module_id: moduleId,
        status: "completed",
        completed_at: new Date().toISOString(),
      },
      { onConflict: "enrollment_id,module_id" },
    );

    if (progErr) {
      setError(progErr.message);
    } else {
      setFeedback("Módulo marcado como concluído!");
    }
    setMarkingDone(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!mod) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Módulo não encontrado</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/dashboard/courses">Voltar para Cursos</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const content = version?.content_jsonb ?? {};
  const blocks = Array.isArray(content.blocks) ? content.blocks : [];
  const lessons = Array.isArray(content.lessons) ? content.lessons : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <div className="flex items-center gap-2">
            <Badge>Módulo {mod.module_number}</Badge>
            <Badge>{mod.status}</Badge>
          </div>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{mod.title}</h1>
          {mod.description && <p className="mt-1 text-sm text-muted-foreground">{mod.description}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            Objetivo: {mod.learning_objective} &bull; Duração:{" "}
            {mod.estimated_duration_minutes ?? "—"} min
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFactory && version && (
            <Select
              value={version.status}
              onChange={(e) => handleVersionStatus(e.target.value as ModuleVersionStatus)}
              className="w-36"
            >
              <option value="draft">draft</option>
              <option value="review">review</option>
              <option value="approved">approved</option>
              <option value="rejected">rejected</option>
            </Select>
          )}
          {isFactory && (
            <Button onClick={handleGenerateContent} disabled={generating}>
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {version ? "Regerar com IA" : "Gerar Aula com IA"}
            </Button>
          )}
          <Button variant="outline" onClick={handleCompleteLesson} disabled={markingDone}>
            <CheckCircle2 className="h-4 w-4" />
            Concluir Módulo
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard/courses">
              <ArrowLeft className="h-4 w-4" /> Cursos
            </Link>
          </Button>
        </div>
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

      {!version ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Nenhuma versão de conteúdo gerada ainda. Clique em{" "}
            <strong>Gerar Aula com IA</strong> para criar o material a partir do acervo da
            organização.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {lessons.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Estrutura de Lições (Versão {version.version})</CardTitle>
                <CardDescription>Roteiro sugerido para o módulo</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {lessons.map((lesson) => (
                  <div
                    key={lesson.lesson_number}
                    className="rounded-xl border border-border bg-surface/60 p-3 text-sm"
                  >
                    <span className="text-xs font-bold text-primary">
                      Lição {lesson.lesson_number}
                    </span>
                    <p className="font-semibold text-foreground">{lesson.title}</p>
                    <p className="text-xs text-muted-foreground">{lesson.duration_minutes} min</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {content.introduction && (
            <Card className="border-primary/30">
              <CardHeader>
                <CardTitle>Introdução</CardTitle>
              </CardHeader>
              <CardContent className="whitespace-pre-line text-sm text-foreground">
                {content.introduction}
              </CardContent>
            </Card>
          )}

          {blocks.length > 0 && (
            <div className="space-y-4">
              {blocks.map((block: ContentBlock, idx: number) => (
                <Card key={idx}>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <Badge className="text-[10px]">{block.type.replace("_", " ")}</Badge>
                      <CardTitle>{block.title}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {block.type === "theory" && (
                      <>
                        <div className="whitespace-pre-line text-foreground">{block.content}</div>
                        {block.key_points && block.key_points.length > 0 && (
                          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                            {block.key_points.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                    {block.type === "example" && (
                      <>
                        <p>
                          <strong>Cenário:</strong> {block.scenario}
                        </p>
                        {block.solution && (
                          <p>
                            <strong>Solução:</strong> {block.solution}
                          </p>
                        )}
                        {block.analysis && (
                          <p className="text-emerald-300">
                            <strong>Análise:</strong> {block.analysis}
                          </p>
                        )}
                      </>
                    )}
                    {block.type === "activity" && (
                      <>
                        <p className="whitespace-pre-line">{block.instructions}</p>
                        {block.expected_output && (
                          <p className="text-xs text-muted-foreground">
                            Entregável esperado: {block.expected_output}
                          </p>
                        )}
                      </>
                    )}
                    {block.type === "common_mistake" && (
                      <>
                        <p className="text-red-300">
                          <strong>Erro:</strong> {block.mistake}
                        </p>
                        <p className="text-emerald-300">
                          <strong>Correção:</strong> {block.correction}
                        </p>
                      </>
                    )}
                    {block.type === "checklist" && (
                      <ul className="space-y-1.5">
                        {block.items.map((item, i) => (
                          <li key={i} className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-primary" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {block.type === "quiz" && (
                      <div className="space-y-3">
                        {block.questions.map((q, qi) => (
                          <div key={q.id || qi} className="rounded-xl border border-border p-3">
                            <p className="font-semibold">{q.question}</p>
                            <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
                              {q.options.map((opt, oi) => (
                                <li key={oi}>
                                  {opt} {oi === q.correct_answer_index ? "✓" : ""}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {version.content_markdown && (
            <Card>
              <CardHeader>
                <CardTitle>Conteúdo Completo da Aula (Markdown)</CardTitle>
                <CardDescription>Conteúdo editorial completo preparado para estudo.</CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground">
                  {version.content_markdown}
                </pre>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
