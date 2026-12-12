import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Loader2, Plus, Power, ShieldAlert, Ticket } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { canManageVouchers } from "@/lib/roles";
import { supabase } from "@/lib/supabase";
import { generateVoucherBatchSchema } from "@/lib/validations/schemas";
import type { CourseArchitecture, Voucher } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-fields";

function generateRandomCode(): string {
  const bytes = new Uint8Array(4);
  window.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `FCIA-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

export function AdminVouchersPage() {
  const { user } = useAuth();
  const { activeOrgId, activeRole, roleTier, isSuperAdmin } = useOrganization();
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [courses, setCourses] = useState<Array<Pick<CourseArchitecture, "id" | "title">>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [batchName, setBatchName] = useState("");
  const [quantity, setQuantity] = useState(5);
  const [maxUses, setMaxUses] = useState(1);
  const [courseId, setCourseId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const canManage = canManageVouchers(activeRole, isSuperAdmin);
  const canView = canManage || roleTier === "supervisor";

  const loadData = useCallback(async () => {
    if (!supabase || !activeOrgId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    const [vouchersRes, coursesRes] = await Promise.all([
      supabase
        .from("vouchers")
        .select("*")
        .eq("organization_id", activeOrgId)
        .order("created_at", { ascending: false }),
      supabase
        .from("course_architectures")
        .select("id, title, course_projects!inner(organization_id)")
        .eq("course_projects.organization_id", activeOrgId)
        .order("created_at", { ascending: false }),
    ]);

    if (vouchersRes.error) {
      setError(vouchersRes.error.message);
    } else {
      setVouchers((vouchersRes.data ?? []) as Voucher[]);
    }

    if (!coursesRes.error && coursesRes.data) {
      setCourses(coursesRes.data.map((c) => ({ id: c.id as string, title: c.title as string })));
    }
    setLoading(false);
  }, [activeOrgId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleGenerateBatch(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !activeOrgId || !user) return;
    setFormMsg(null);
    setError(null);

    const parsed = generateVoucherBatchSchema.safeParse({
      batch_name: batchName,
      quantity: Number(quantity),
      max_uses: Number(maxUses),
      course_id: courseId || null,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    const codes = new Set<string>();
    while (codes.size < parsed.data.quantity) {
      codes.add(generateRandomCode());
    }

    const rows = Array.from(codes).map((code) => ({
      code,
      batch_name: parsed.data.batch_name,
      organization_id: activeOrgId,
      course_id: parsed.data.course_id ?? null,
      max_uses: parsed.data.max_uses,
      current_uses: 0,
      is_active: true,
      expires_at: parsed.data.expires_at ?? null,
      created_by: user.id,
    }));

    const { error: insertError } = await supabase.from("vouchers").insert(rows);
    if (insertError) {
      setError(`Erro ao gerar lote: ${insertError.message}`);
    } else {
      setFormMsg(`${rows.length} voucher(s) gerado(s) no lote "${parsed.data.batch_name}".`);
      setBatchName("");
      await loadData();
    }
    setSubmitting(false);
  }

  async function handleToggleActive(voucher: Voucher) {
    if (!supabase) return;
    const { error: updateError } = await supabase
      .from("vouchers")
      .update({ is_active: !voucher.is_active })
      .eq("id", voucher.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await loadData();
  }

  if (!canView) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <ShieldAlert className="mb-2 h-6 w-6 text-red-400" />
          <CardTitle>Permissão Insuficiente</CardTitle>
          <CardDescription>
            Apenas administradores ou gestores da organização podem visualizar vouchers.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Badge>{canManage ? "Controle de Acesso" : "Painel do Gestor"}</Badge>
        <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          <Ticket className="h-7 w-7 text-primary" />
          {canManage ? "Gerenciamento de Vouchers" : "Vouchers da Organização"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {canManage
            ? "Gere lotes de códigos de convite e monitore o consumo de cada voucher."
            : "Acompanhe os lotes e códigos de convite disponíveis e resgatados pela sua equipe."}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}
      {formMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {formMsg}
        </div>
      )}

      {canManage && (
        <Card>
        <CardHeader>
          <CardTitle>Gerar Lote de Vouchers</CardTitle>
          <CardDescription>Códigos no formato <code>FCIA-XXXX-XXXX</code> vinculados à organização ativa.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerateBatch} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <Label htmlFor="batchName">Nome do Lote *</Label>
              <Input
                id="batchName"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="Ex: Turma Piloto 2026"
                required
              />
            </div>

            <div>
              <Label htmlFor="quantity">Quantidade *</Label>
              <Input
                id="quantity"
                type="number"
                min={1}
                max={500}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                required
              />
            </div>

            <div>
              <Label htmlFor="maxUses">Usos / Código</Label>
              <Input
                id="maxUses"
                type="number"
                min={1}
                max={1000}
                value={maxUses}
                onChange={(e) => setMaxUses(Number(e.target.value))}
                required
              />
            </div>

            <div>
              <Label htmlFor="expiresAt">Expira em</Label>
              <Input
                id="expiresAt"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <Label htmlFor="courseId">Vincular a Curso (opcional)</Label>
              <Select id="courseId" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                <option value="">Acesso geral da organização</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-end lg:col-span-2">
              <Button type="submit" disabled={submitting || !activeOrgId} className="w-full">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Gerando...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" /> Gerar Lote
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Vouchers Existentes ({vouchers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : vouchers.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum voucher gerado para esta organização.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="py-3 pr-4">Código</th>
                    <th className="py-3 pr-4">Lote</th>
                    <th className="py-3 pr-4">Usos</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Expiração</th>
                    {canManage && <th className="py-3 text-right">Ação</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {vouchers.map((v) => (
                    <tr key={v.id} className="hover:bg-muted/30">
                      <td className="py-3 pr-4 font-mono font-semibold text-primary">{v.code}</td>
                      <td className="py-3 pr-4">{v.batch_name}</td>
                      <td className="py-3 pr-4">
                        {v.current_uses} / {v.max_uses}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={
                            v.is_active
                              ? "rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400"
                              : "rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-400"
                          }
                        >
                          {v.is_active ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">
                        {v.expires_at ? new Date(v.expires_at).toLocaleDateString("pt-BR") : "Sem validade"}
                      </td>
                      {canManage && (
                        <td className="py-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleActive(v)}
                          >
                            <Power className="h-3.5 w-3.5" />
                            {v.is_active ? "Desativar" : "Ativar"}
                          </Button>
                        </td>
                      )}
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
