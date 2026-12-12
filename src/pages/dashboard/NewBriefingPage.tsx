import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import { createBriefingSchema } from "@/lib/validations/schemas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/form-fields";

export function NewBriefingPage() {
  const { user } = useAuth();
  const { activeOrgId } = useOrganization();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [problemStatement, setProblemStatement] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [desiredOutcome, setDesiredOutcome] = useState("");
  const [audienceLevel, setAudienceLevel] = useState("");
  const [estimatedDuration, setEstimatedDuration] = useState("");
  const [requestedFormat, setRequestedFormat] = useState("");
  const [communicationTone, setCommunicationTone] = useState("");
  const [restrictions, setRestrictions] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!supabase || !activeOrgId || !user) {
      setError("Organização ativa ou sessão ausente.");
      return;
    }

    const parsed = createBriefingSchema.safeParse({
      title,
      problem_statement: problemStatement,
      target_audience: targetAudience,
      desired_outcome: desiredOutcome,
      audience_level: audienceLevel || null,
      estimated_duration: estimatedDuration ? Number(estimatedDuration) : null,
      requested_format: requestedFormat || null,
      communication_tone: communicationTone || null,
      restrictions: restrictions || null,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setSaving(true);
    const { data, error: insertError } = await supabase
      .from("briefings")
      .insert({
        ...parsed.data,
        organization_id: activeOrgId,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    navigate(`/dashboard/briefings/${data.id}`, { replace: true });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Badge>Novo Diagnóstico</Badge>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">Novo Briefing</h1>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/dashboard/briefings">
            <ArrowLeft className="h-4 w-4" /> Voltar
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
          <CardTitle>Especificação Pedagógica</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="title">Título *</Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>

            <div>
              <Label htmlFor="problem_statement">Problema / Contexto *</Label>
              <Textarea
                id="problem_statement"
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="target_audience">Público-alvo *</Label>
              <Input
                id="target_audience"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="desired_outcome">Resultado Desejado *</Label>
              <Textarea
                id="desired_outcome"
                value={desiredOutcome}
                onChange={(e) => setDesiredOutcome(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="audience_level">Nível do Público</Label>
                <Input
                  id="audience_level"
                  value={audienceLevel}
                  onChange={(e) => setAudienceLevel(e.target.value)}
                  placeholder="Ex: Intermediário, Executivo"
                />
              </div>
              <div>
                <Label htmlFor="estimated_duration">Duração Estimada (min)</Label>
                <Input
                  id="estimated_duration"
                  type="number"
                  min={1}
                  value={estimatedDuration}
                  onChange={(e) => setEstimatedDuration(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="requested_format">Formato Solicitado</Label>
                <Input
                  id="requested_format"
                  value={requestedFormat}
                  onChange={(e) => setRequestedFormat(e.target.value)}
                  placeholder="Ex: microlearning_modular"
                />
              </div>
              <div>
                <Label htmlFor="communication_tone">Tom de Comunicação</Label>
                <Input
                  id="communication_tone"
                  value={communicationTone}
                  onChange={(e) => setCommunicationTone(e.target.value)}
                  placeholder="Ex: Prático e executivo"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="restrictions">Restrições / Observações</Label>
              <Textarea
                id="restrictions"
                value={restrictions}
                onChange={(e) => setRestrictions(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" /> Criar Briefing
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
