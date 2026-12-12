import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, Loader2, Plus, Sparkles } from "lucide-react";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import type { Briefing } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function BriefingsPage() {
  const { activeOrgId } = useOrganization();
  const [briefings, setBriefings] = useState<Briefing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBriefings = useCallback(async () => {
    if (!supabase || !activeOrgId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from("briefings")
      .select("*")
      .eq("organization_id", activeOrgId)
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setBriefings((data ?? []) as Briefing[]);
    }
    setLoading(false);
  }, [activeOrgId]);

  useEffect(() => {
    void loadBriefings();
  }, [loadBriefings]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>Diagnóstico</Badge>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <Sparkles className="h-7 w-7 text-primary" />
            Briefings Pedagógicos
          </h1>
          <p className="text-sm text-muted-foreground">
            Diretrizes estratégicas e diagnósticos de necessidade educacional da organização.
          </p>
        </div>
        <Button asChild>
          <Link to="/dashboard/briefings/new">
            <Plus className="h-4 w-4" /> Novo Briefing
          </Link>
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Lista de Briefings ({briefings.length})</CardTitle>
          <CardDescription>Abra um briefing para aprová-lo ou iniciar um Projeto de Curso.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : briefings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Nenhum briefing cadastrado ainda. Crie o primeiro para iniciar um curso.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="py-3 pr-4">Título</th>
                    <th className="py-3 pr-4">Público-Alvo</th>
                    <th className="py-3 pr-4">Duração</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {briefings.map((b) => (
                    <tr key={b.id} className="hover:bg-muted/30">
                      <td className="py-3 pr-4 font-semibold text-foreground">{b.title}</td>
                      <td className="py-3 pr-4 text-muted-foreground">{b.target_audience}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {b.estimated_duration ? `${b.estimated_duration} min` : "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className="text-[10px]">{b.status}</Badge>
                      </td>
                      <td className="py-3 text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link to={`/dashboard/briefings/${b.id}`}>
                            <Eye className="h-3.5 w-3.5" /> Abrir
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
