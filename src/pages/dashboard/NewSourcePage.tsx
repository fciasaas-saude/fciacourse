import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import { createKnowledgeSourceSchema } from "@/lib/validations/schemas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form-fields";

export function NewSourcePage() {
  const { activeOrgId } = useOrganization();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [sourceType, setSourceType] = useState("book");
  const [rightsStatus, setRightsStatus] = useState("pending_review");
  const [author, setAuthor] = useState("");
  const [publisher, setPublisher] = useState("");
  const [publicationYear, setPublicationYear] = useState("");
  const [language, setLanguage] = useState("pt-BR");
  const [pageCount, setPageCount] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [driveFileId, setDriveFileId] = useState("");
  const [permissionNotes, setPermissionNotes] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!supabase || !activeOrgId) {
      setError("Organização ativa não encontrada.");
      return;
    }

    const parsed = createKnowledgeSourceSchema.safeParse({
      title,
      source_type: sourceType,
      rights_status: rightsStatus,
      author: author || null,
      publisher: publisher || null,
      publication_year: publicationYear ? Number(publicationYear) : null,
      language,
      page_count: pageCount ? Number(pageCount) : null,
      drive_url: driveUrl || null,
      drive_file_id: driveFileId || null,
      permission_notes: permissionNotes || null,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setSaving(true);
    const { error: insertError } = await supabase.from("knowledge_sources").insert({
      ...parsed.data,
      drive_url: parsed.data.drive_url || null,
      organization_id: activeOrgId,
    });

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    navigate("/dashboard/sources", { replace: true });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Badge>Biblioteca de Fontes</Badge>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">Nova Fonte</h1>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/dashboard/sources">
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
          <CardTitle>Dados da Fonte</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="title">Título *</Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="source_type">Tipo de Fonte *</Label>
                <Select
                  id="source_type"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                >
                  <option value="book">Livro</option>
                  <option value="article">Artigo</option>
                  <option value="report">Relatório</option>
                  <option value="video">Vídeo</option>
                  <option value="podcast">Podcast</option>
                  <option value="internal_document">Documento Interno</option>
                  <option value="legislation">Legislação</option>
                  <option value="other">Outro</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="rights_status">Status de Direitos</Label>
                <Select
                  id="rights_status"
                  value={rightsStatus}
                  onChange={(e) => setRightsStatus(e.target.value)}
                >
                  <option value="pending_review">Pendente de Revisão</option>
                  <option value="public_domain">Domínio Público</option>
                  <option value="creative_commons">Creative Commons</option>
                  <option value="licensed">Licenciado</option>
                  <option value="fair_use">Fair Use</option>
                  <option value="proprietary">Proprietário</option>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="author">Autor</Label>
                <Input id="author" value={author} onChange={(e) => setAuthor(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="publisher">Editora / Publicador</Label>
                <Input
                  id="publisher"
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="publication_year">Ano</Label>
                <Input
                  id="publication_year"
                  type="number"
                  value={publicationYear}
                  onChange={(e) => setPublicationYear(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="language">Idioma</Label>
                <Input id="language" value={language} onChange={(e) => setLanguage(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="page_count">Nº Páginas</Label>
                <Input
                  id="page_count"
                  type="number"
                  value={pageCount}
                  onChange={(e) => setPageCount(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="drive_url">URL do Google Drive</Label>
                <Input
                  id="drive_url"
                  type="url"
                  value={driveUrl}
                  onChange={(e) => setDriveUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                />
              </div>
              <div>
                <Label htmlFor="drive_file_id">ID do Arquivo no Drive</Label>
                <Input
                  id="drive_file_id"
                  value={driveFileId}
                  onChange={(e) => setDriveFileId(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="permission_notes">Notas de Permissão</Label>
              <Textarea
                id="permission_notes"
                value={permissionNotes}
                onChange={(e) => setPermissionNotes(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" /> Cadastrar Fonte
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
