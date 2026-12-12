import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, FolderGit2, Loader2, Plus } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import type { Briefing, BriefingStatus, CourseProject, KnowledgeSource } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-fields";

export function BriefingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { activeOrgId } = useOrganization();
  const navigate = useNavigate();

  const [briefing, setBriefing] = useState<Briefing | null>(null);
  const [projects, setProjects] = useState<CourseProject[]>([]);
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [projectName, setProjectName] = useState("");
  const [vertical, setVertical] = useState("Negócios & Liderança");
  const [creatingProject, setCreatingProject] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase || !id || !activeOrgId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const [briefRes, projRes, srcRes] = await Promise.all([
      supabase.from("briefings").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("course_projects")
        .select("*")
        .eq("briefing_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("knowledge_sources")
        .select("*")
        .eq("organization_id", activeOrgId)
        .order("created_at", { ascending: false })
        .limit(8),
    ]);

    if (briefRes.error) {
      setError(briefRes.error.message);
    } else {
      const b = briefRes.data as Briefing | null;
      setBriefing(b);
      if (b && !projectName) {
        setProjectName(b.title);
      }
    }

    setProjects((projRes.data ?? []) as CourseProject[]);
    setSources((srcRes.data ?? []) as KnowledgeSource[]);
    setLoading(false);
  }, [id, activeOrgId, projectName]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleStatusChange(newStatus: BriefingStatus) {
    if (!supabase || !briefing) return;
    const { error: updateErr } = await supabase
      .from("briefings")
      .update({ status: newStatus })
      .eq("id", briefing.id);

    if (updateErr) {
      setError(updateErr.message);
      return;
    }
    setBriefing({ ...briefing, status: newStatus });
  }

  async function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !briefing || !activeOrgId || !user) return;
    setCreatingProject(true);
    setError(null);

    const { data, error: insertErr } = await supabase
      .from("course_projects")
      .insert({
        organization_id: activeOrgId,
        briefing_id: briefing.id,
        project_name: projectName.trim() || briefing.title,
        vertical: vertical.trim() || null,
        stage: "planning",
        priority: 1,
        owner_id: user.id,
      })
      .select("id")
      .single();

    if (insertErr) {
      setError(insertErr.message);
      setCreatingProject(false);
      return;
    }

    navigate(`/dashboard/projects/${data.id}/architecture`);
  }

  if (loading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!briefing) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Briefing não encontrado</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/dashboard/briefings">Voltar para Briefings</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>{briefing.status}</Badge>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{briefing.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={briefing.status}
            onChange={(e) => handleStatusChange(e.target.value as BriefingStatus)}
            className="w-40"
          >
            <option value="draft">draft</option>
            <option value="review">review</option>
            <option value="approved">approved</option>
            <option value="archived">archived</option>
          </Select>
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard/briefings">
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Contexto &amp; Resultado</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Problema Central</p>
              <p className="mt-1 text-foreground">{briefing.problem_statement}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Público-Alvo</p>
              <p className="mt-1 text-foreground">{briefing.target_audience}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Resultado Esperado</p>
              <p className="mt-1 text-foreground">{briefing.desired_outcome}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
              <div>Formato: {briefing.requested_format ?? "—"}</div>
              <div>Tom: {briefing.communication_tone ?? "—"}</div>
              <div>Nível: {briefing.audience_level ?? "—"}</div>
              <div>Duração: {briefing.estimated_duration ? `${briefing.estimated_duration} min` : "—"}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderGit2 className="h-5 w-5 text-primary" />
              Iniciar Projeto de Curso
            </CardTitle>
            <CardDescription>
              Cria um registro em <code>course_projects</code> e abre a Arquitetura Pedagógica.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleCreateProject} className="space-y-3">
              <div>
                <Label htmlFor="projectName">Nome do Projeto</Label>
                <Input
                  id="projectName"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="vertical">Vertical</Label>
                <Input
                  id="vertical"
                  value={vertical}
                  onChange={(e) => setVertical(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={creatingProject} className="w-full">
                {creatingProject ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Criando Projeto...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" /> Criar Projeto &amp; Arquitetar Curso
                  </>
                )}
              </Button>
            </form>

            {projects.length > 0 && (
              <div className="border-t border-border pt-4">
                <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                  Projetos Vinculados ({projects.length})
                </p>
                <ul className="space-y-2">
                  {projects.map((p) => (
                    <li key={p.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-sm">
                      <span className="font-medium">{p.project_name}</span>
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/dashboard/projects/${p.id}/architecture`}>Arquitetura</Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-primary" />
            Fontes Disponíveis na Organização ({sources.length})
          </CardTitle>
          <CardDescription>
            Materiais reais da biblioteca que podem embasar este curso via RAG.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sources.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma fonte encontrada na organização.{" "}
              <Link to="/dashboard/sources" className="text-primary hover:underline">
                Ir para Biblioteca de Fontes
              </Link>
              .
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {sources.map((s) => (
                <div key={s.id} className="rounded-xl border border-border bg-surface/60 p-3 text-xs">
                  <p className="font-semibold text-foreground line-clamp-2">{s.title}</p>
                  <p className="mt-1 text-muted-foreground">
                    {s.source_type} &bull; {s.processing_status}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
