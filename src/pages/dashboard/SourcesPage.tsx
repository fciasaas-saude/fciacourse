import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import type { KnowledgeSource, SourceKnowledgeCard } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { Input, Label } from "@/components/ui/form-fields";

const DEFAULT_DRIVE_FOLDER_ID = "1Opd0Ly_GcXTUklAH-jHoOyLGCoXI5lP4";

export function SourcesPage() {
  const { activeOrgId } = useOrganization();
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [folderId, setFolderId] = useState(DEFAULT_DRIVE_FOLDER_ID);
  const [syncing, setSyncing] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selectedSource, setSelectedSource] = useState<KnowledgeSource | null>(null);
  const [cards, setCards] = useState<SourceKnowledgeCard[]>([]);
  const [loadingCards, setLoadingCards] = useState(false);

  const loadSources = useCallback(async () => {
    if (!supabase || !activeOrgId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from("knowledge_sources")
      .select("*")
      .eq("organization_id", activeOrgId)
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
    } else {
      setSources((data ?? []) as KnowledgeSource[]);
    }
    setLoading(false);
  }, [activeOrgId]);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  async function handleSyncDrive() {
    if (!supabase || !activeOrgId) return;
    setSyncing(true);
    setError(null);
    setFeedback(null);

    const { data, error: fnError } = await supabase.functions.invoke("sync-google-drive", {
      body: {
        organization_id: activeOrgId,
        folder_id: folderId.trim() || DEFAULT_DRIVE_FOLDER_ID,
      },
    });

    if (fnError) {
      setError(`Falha ao sincronizar Google Drive: ${fnError.message}`);
    } else {
      const payload = data as { total_files_found?: number; error?: string } | null;
      if (payload?.error) {
        setError(payload.error);
      } else {
        setFeedback(
          `Sincronização concluída (${payload?.total_files_found ?? 0} arquivo(s) verificado(s)).`,
        );
        await loadSources();
      }
    }
    setSyncing(false);
  }

  async function handleProcessSource(source: KnowledgeSource) {
    if (!supabase || !activeOrgId) return;
    setProcessingId(source.id);
    setError(null);
    setFeedback(null);

    const { data, error: fnError } = await supabase.functions.invoke("process-source", {
      body: { source_id: source.id, organization_id: activeOrgId },
    });

    if (fnError) {
      setError(`Erro ao processar "${source.title}": ${fnError.message}`);
    } else {
      const payload = data as { success?: boolean; chunks_count?: number; error?: string } | null;
      if (payload?.error) {
        setError(payload.error);
      } else {
        setFeedback(
          `Fonte "${source.title}" processada com sucesso (${payload?.chunks_count ?? 0} chunks indexados).`,
        );
        await loadSources();
      }
    }
    setProcessingId(null);
  }

  async function handleViewCards(source: KnowledgeSource) {
    if (!supabase) return;
    setSelectedSource(source);
    setLoadingCards(true);
    const { data } = await supabase
      .from("source_knowledge_cards")
      .select("*")
      .eq("source_id", source.id)
      .order("version", { ascending: false });
    setCards((data ?? []) as SourceKnowledgeCard[]);
    setLoadingCards(false);
  }

  const completedCount = sources.filter((s) => s.processing_status === "completed").length;
  const pendingCount = sources.filter(
    (s) =>
      s.processing_status === "pending" ||
      s.processing_status === "extracting" ||
      s.processing_status === "generating_cards",
  ).length;
  const reviewCount = sources.filter((s) => s.rights_status === "pending_review").length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <Badge>Biblioteca &amp; RAG</Badge>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <BookOpen className="h-7 w-7 text-primary" />
            Biblioteca de Conhecimento
          </h1>
          <p className="text-sm text-muted-foreground">
            Fontes reais em <code>knowledge_sources</code> sincronizadas via Google Drive e indexadas em{" "}
            <code>source_chunks</code>.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div>
            <Label htmlFor="folderId">Pasta Drive ID</Label>
            <Input
              id="folderId"
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="h-10 font-mono text-xs sm:w-64"
            />
          </div>
          <Button onClick={handleSyncDrive} disabled={syncing || !activeOrgId}>
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Sincronizando..." : "Sincronizar Drive"}
          </Button>
          <Button asChild variant="outline">
            <Link to="/dashboard/sources/new">
              <Plus className="h-4 w-4" /> Nova Fonte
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Total de Fontes</p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums">{sources.length}</p>
            </div>
            <BookOpen className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Processadas</p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums text-emerald-400">{completedCount}</p>
            </div>
            <CheckCircle2 className="h-6 w-6 text-emerald-400" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Em Fila / Análise</p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums text-amber-400">{pendingCount}</p>
            </div>
            <Clock className="h-6 w-6 text-amber-400" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Revisão Direitos</p>
              <p className="mt-2 font-display text-3xl font-semibold tracking-tight tabular-nums text-rose-400">{reviewCount}</p>
            </div>
            <AlertTriangle className="h-6 w-6 text-rose-400" />
          </div>
        </GlassCard3D>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Documentos Cadastrados</CardTitle>
          <CardDescription>
            Execute <strong>Processar IA</strong> para extrair o PDF, gerar Ficha de Conhecimento e indexar vetores.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : sources.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhuma fonte cadastrada nesta organização. Sincronize o Google Drive ou cadastre manualmente.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="py-3 pr-4">Título</th>
                    <th className="py-3 pr-4">Tipo</th>
                    <th className="py-3 pr-4">Processamento</th>
                    <th className="py-3 pr-4">Direitos</th>
                    <th className="py-3 pr-4">Páginas</th>
                    <th className="py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sources.map((source) => (
                    <tr key={source.id} className="hover:bg-muted/30">
                      <td className="py-3 pr-4 font-medium text-foreground">
                        <div>{source.title}</div>
                        {source.author && (
                          <div className="text-xs text-muted-foreground">{source.author}</div>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className="text-[10px]">{source.source_type}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
                          {source.processing_status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">
                        {source.rights_status}
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">
                        {source.page_count ?? "—"}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleViewCards(source)}
                          >
                            <FileText className="h-3.5 w-3.5" /> Ficha
                          </Button>
                          {source.drive_file_id && (
                            <Button
                              size="sm"
                              disabled={processingId === source.id}
                              onClick={() => handleProcessSource(source)}
                            >
                              {processingId === source.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Cpu className="h-3.5 w-3.5" />
                              )}
                              Processar IA
                            </Button>
                          )}
                          {source.drive_url && (
                            <a
                              href={source.drive_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-primary"
                              title="Abrir no Drive"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedSource && (
        <Card className="border-primary/40">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Fichas de Conhecimento: {selectedSource.title}</CardTitle>
              <CardDescription>Registros em <code>source_knowledge_cards</code></CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelectedSource(null)}>
              Fechar
            </Button>
          </CardHeader>
          <CardContent>
            {loadingCards ? (
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            ) : cards.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma ficha extraída ainda para esta fonte. Clique em &quot;Processar IA&quot;.
              </p>
            ) : (
              <div className="space-y-4">
                {cards.map((card) => (
                  <div key={card.id} className="space-y-3 rounded-xl border border-border bg-surface/60 p-4">
                    <div className="flex items-center justify-between">
                      <Badge>Versão {card.version}</Badge>
                      <span className="text-xs text-muted-foreground">Modelo: {card.model_name}</span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase text-muted-foreground">Tese Central</p>
                      <p className="text-sm text-foreground">{card.thesis}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase text-muted-foreground">Objetivo Didático</p>
                      <p className="text-sm text-foreground">{card.teaching_goal}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
