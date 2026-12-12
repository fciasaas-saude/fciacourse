import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Layers, Loader2, Sparkles } from "lucide-react";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import type {
  ArchitectureModuleOutline,
  ArchitectureStatus,
  Briefing,
  CourseArchitecture,
  CourseProject,
} from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/form-fields";

function normalizeModules(arch: CourseArchitecture): ArchitectureModuleOutline[] {
  if (Array.isArray(arch.structure_json)) {
    return arch.structure_json;
  }
  if (arch.structure_json && Array.isArray(arch.structure_json.modules)) {
    return arch.structure_json.modules;
  }
  return [];
}

export function ProjectArchitecturePage() {
  const { id: projectId } = useParams<{ id: string }>();
  const { activeOrgId } = useOrganization();

  const [project, setProject] = useState<(CourseProject & { briefings: Briefing | null }) | null>(null);
  const [architecture, setArchitecture] = useState<CourseArchitecture | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!supabase || !projectId || !activeOrgId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const { data: projData, error: projErr } = await supabase
      .from("course_projects")
      .select("*, briefings(*)")
      .eq("id", projectId)
      .eq("organization_id", activeOrgId)
      .maybeSingle();

    if (projErr) {
      setError(projErr.message);
      setLoading(false);
      return;
    }
    setProject((projData as unknown as CourseProject & { briefings: Briefing | null }) ?? null);

    const { data: archData, error: archErr } = await supabase
      .from("course_architectures")
      .select("*")
      .eq("course_project_id", projectId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (archErr) {
      setError(archErr.message);
    } else {
      setArchitecture((archData as CourseArchitecture | null) ?? null);
    }
    setLoading(false);
  }, [projectId, activeOrgId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateArchitecture() {
    if (!supabase || !project) return;
    setGenerating(true);
    setError(null);
    setFeedback(null);

    const briefing = project.briefings;
    const nextVersion = (architecture?.version ?? 0) + 1;

    const moduleOutlines: ArchitectureModuleOutline[] = [
      {
        module_number: 1,
        title: "Fundamentos & Diagnóstico",
        description: `Bases estratégicas voltadas para ${briefing?.target_audience ?? project.project_name}.`,
        learning_objective: `Compreender os princípios centrais de ${project.project_name}.`,
        duration_minutes: 60,
      },
      {
        module_number: 2,
        title: "Aplicação Prática & Ferramentas",
        description: `Aplicação direta para resolver: ${briefing?.problem_statement ?? project.project_name}.`,
        learning_objective: `Aplicar frameworks práticos em cenários reais de ${briefing?.target_audience ?? "trabalho"}.`,
        duration_minutes: 90,
      },
      {
        module_number: 3,
        title: "Consolidação & Plano de Evolução",
        description: `Entrega prática visando: ${briefing?.desired_outcome ?? "domínio aplicado"}.`,
        learning_objective: "Construir e validar plano de ação aplicável imediatamente.",
        duration_minutes: 90,
      },
    ];

    const { data: createdArch, error: archInsertErr } = await supabase
      .from("course_architectures")
      .insert({
        course_project_id: project.id,
        version: nextVersion,
        title: briefing?.title ?? project.project_name,
        subtitle: briefing?.problem_statement?.slice(0, 120) ?? null,
        promise: briefing?.desired_outcome ?? `Capacitar ${briefing?.target_audience ?? "alunos"} com método aplicável.`,
        target_audience: briefing?.target_audience ?? "Profissionais e Líderes",
        learning_outcomes: [
          {
            id: crypto.randomUUID(),
            description: `Dominar fundamentos de ${project.project_name}`,
            bloom_level: "understand",
            assessment_method: "quiz",
          },
          {
            id: crypto.randomUUID(),
            description: briefing?.desired_outcome ?? "Aplicar o método na prática",
            bloom_level: "apply",
            assessment_method: "project",
          },
        ],
        course_format: briefing?.requested_format ?? "microlearning_modular",
        estimated_duration_minutes: briefing?.estimated_duration ?? 240,
        final_assessment: {
          type: "project",
          description: "Avaliação objetiva + entregável prático",
          passing_score: 70,
        },
        structure_json: moduleOutlines,
        status: "draft",
      })
      .select("*")
      .single();

    if (archInsertErr || !createdArch) {
      setError(archInsertErr?.message ?? "Erro ao criar arquitetura.");
      setGenerating(false);
      return;
    }

    // Sincronizar módulos iniciais em course_modules para permitir geração de aulas imediata
    const modulesToInsert = moduleOutlines.map((m, idx) => ({
      course_id: createdArch.id,
      module_number: m.module_number ?? idx + 1,
      title: m.title,
      description: m.description ?? null,
      learning_objective: m.learning_objective ?? `Dominar ${m.title}`,
      status: "draft",
      estimated_duration_minutes: m.duration_minutes ?? 60,
      sort_order: idx + 1,
    }));

    const { error: modErr } = await supabase.from("course_modules").insert(modulesToInsert);
    if (modErr) {
      setError(`Arquitetura criada, mas erro ao criar módulos: ${modErr.message}`);
    } else {
      setFeedback(
        `Arquitetura v${nextVersion} com ${modulesToInsert.length} módulos publicada com sucesso.`,
      );
    }

    await loadData();
    setGenerating(false);
  }

  async function handleStatusChange(status: ArchitectureStatus) {
    if (!supabase || !architecture) return;
    const { error: updateErr } = await supabase
      .from("course_architectures")
      .update({ status })
      .eq("id", architecture.id);
    if (updateErr) {
      setError(updateErr.message);
      return;
    }
    setArchitecture({ ...architecture, status });
  }

  if (loading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!project) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Projeto não encontrado</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/dashboard/projects">Voltar para Projetos</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const modules = architecture ? normalizeModules(architecture) : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>Arquitetura Pedagógica</Badge>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <Layers className="h-7 w-7 text-primary" />
            {architecture?.title ?? project.project_name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Projeto: {project.project_name} &bull;{" "}
            {architecture ? `Versão ${architecture.version}` : "Sem arquitetura gerada"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {architecture && (
            <Select
              value={architecture.status}
              onChange={(e) => handleStatusChange(e.target.value as ArchitectureStatus)}
              className="w-36"
            >
              <option value="draft">draft</option>
              <option value="review">review</option>
              <option value="approved">approved</option>
              <option value="archived">archived</option>
            </Select>
          )}
          <Button onClick={handleCreateArchitecture} disabled={generating}>
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Gerando...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {architecture ? "Nova Versão de Arquitetura" : "Gerar Arquitetura & Módulos"}
              </>
            )}
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard/projects">
              <ArrowLeft className="h-4 w-4" /> Voltar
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

      {!architecture ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Nenhuma arquitetura criada para este projeto ainda. Clique em{" "}
            <strong>Gerar Arquitetura &amp; Módulos</strong> acima.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="border-primary/30">
              <CardHeader>
                <CardTitle>Promessa do Curso</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-foreground">{architecture.promise}</CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Público-Alvo &amp; Formato</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p>{architecture.target_audience}</p>
                <p className="text-xs text-muted-foreground">
                  Formato: {architecture.course_format} &bull; Duração:{" "}
                  {architecture.estimated_duration_minutes ?? "—"} min
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Estrutura de Módulos ({modules.length})</CardTitle>
                <CardDescription>
                  Módulos estruturados e prontos para produção assistida de aulas.
                </CardDescription>
              </div>
              <Button asChild size="sm">
                <Link to="/dashboard/courses">
                  <CheckCircle2 className="h-4 w-4" /> Ir para Cursos &amp; Módulos
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {modules.map((mod, idx) => (
                <div key={mod.id ?? idx} className="rounded-xl border border-border bg-surface/60 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-semibold tracking-tight text-foreground">
                      Módulo {mod.module_number ?? idx + 1}: {mod.title}
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      {mod.duration_minutes ?? mod.estimated_duration_minutes ?? 60} min
                    </span>
                  </div>
                  {mod.description && (
                    <p className="mt-1 text-sm text-muted-foreground">{mod.description}</p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
