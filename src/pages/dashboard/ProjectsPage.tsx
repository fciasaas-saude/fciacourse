import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, FolderGit2, Loader2, Plus } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import type { Briefing, CourseProject } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { Input, Label, Select } from "@/components/ui/form-fields";

export function ProjectsPage() {
  const { user } = useAuth();
  const { activeOrgId } = useOrganization();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<CourseProject[]>([]);
  const [briefings, setBriefings] = useState<Briefing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [selectedBriefingId, setSelectedBriefingId] = useState("");
  const [projectName, setProjectName] = useState("");
  const [vertical, setVertical] = useState("Negócios & Liderança");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!supabase || !activeOrgId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const [projRes, briefRes] = await Promise.all([
      supabase
        .from("course_projects")
        .select("*, briefings(id, title, status)")
        .eq("organization_id", activeOrgId)
        .order("created_at", { ascending: false }),
      supabase
        .from("briefings")
        .select("*")
        .eq("organization_id", activeOrgId)
        .order("created_at", { ascending: false }),
    ]);

    if (projRes.error) {
      setError(projRes.error.message);
    } else {
      setProjects((projRes.data ?? []) as unknown as CourseProject[]);
    }

    const brList = (briefRes.data ?? []) as Briefing[];
    setBriefings(brList);
    if (brList.length > 0 && !selectedBriefingId) {
      setSelectedBriefingId(brList[0].id);
      setProjectName(brList[0].title);
    }

    setLoading(false);
  }, [activeOrgId, selectedBriefingId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !activeOrgId || !user || !selectedBriefingId) return;

    setSaving(true);
    setError(null);
    const { data, error: insertError } = await supabase
      .from("course_projects")
      .insert({
        organization_id: activeOrgId,
        briefing_id: selectedBriefingId,
        project_name: projectName.trim(),
        vertical: vertical.trim() || null,
        stage: "planning",
        priority: 1,
        owner_id: user.id,
      })
      .select("id")
      .single();

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    setSaving(false);
    navigate(`/dashboard/projects/${data.id}/architecture`);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>Engenharia Curricular</Badge>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <FolderGit2 className="h-7 w-7 text-primary" />
            Projetos de Curso
          </h1>
          <p className="text-sm text-muted-foreground">
            Projetos persistidos em <code>course_projects</code> vinculados aos briefings da organização.
          </p>
        </div>
        <Button onClick={() => setShowCreate((v) => !v)}>
          <Plus className="h-4 w-4" /> Novo Projeto
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {showCreate && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>Criar Projeto a partir de Briefing</CardTitle>
            <CardDescription>
              Todo projeto em <code>course_projects</code> referencia um briefing existente.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {briefings.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                Nenhum briefing disponível.{" "}
                <Link to="/dashboard/briefings/new" className="text-primary hover:underline">
                  Crie um briefing primeiro
                </Link>
                .
              </div>
            ) : (
              <form onSubmit={handleCreateProject} className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="briefingId">Briefing Base *</Label>
                  <Select
                    id="briefingId"
                    value={selectedBriefingId}
                    onChange={(e) => {
                      setSelectedBriefingId(e.target.value);
                      const found = briefings.find((b) => b.id === e.target.value);
                      if (found) setProjectName(found.title);
                    }}
                  >
                    {briefings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title} ({b.status})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="projectName">Nome do Projeto *</Label>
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
                <div className="sm:col-span-3">
                  <Button type="submit" disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    Criar e Abrir Arquitetura
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Nenhum projeto cadastrado nesta organização ainda.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <GlassCard3D key={p.id} className="rounded-2xl p-6">
              <div className="flex h-full flex-col justify-between gap-4">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <Badge className="text-[10px]">{p.stage}</Badge>
                    <span className="text-xs text-muted-foreground">Prioridade {p.priority}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">{p.project_name}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {p.vertical ?? "Geral"} &bull; Briefing: {p.briefings?.title ?? "—"}
                  </p>
                </div>
                <Button asChild variant="outline" size="sm" className="w-full justify-between">
                  <Link to={`/dashboard/projects/${p.id}/architecture`}>
                    Abrir Arquitetura <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </GlassCard3D>
          ))}
        </div>
      )}
    </div>
  );
}
