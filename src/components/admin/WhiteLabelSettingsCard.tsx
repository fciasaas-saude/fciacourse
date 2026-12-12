import { useEffect, useState, type FormEvent } from "react";
import { Check, Image as ImageIcon, Loader2, Palette, Save } from "lucide-react";
import { DEFAULT_ORG_ACCENT, useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { GlassCard3D } from "@/components/ui/GlassCard3D";
import { OrgBrandMark } from "@/components/ui/OrgBrandMark";
import { IconInput, Input, Label } from "@/components/ui/form-fields";
import { cn } from "@/lib/utils";

const COLOR_PRESETS = [
  { label: "Ouro Executivo", hex: "#EAB308" },
  { label: "Ouro Clássico", hex: "#D4AF37" },
  { label: "Esmeralda", hex: "#10B981" },
  { label: "Azul Royal", hex: "#3B82F6" },
  { label: "Índigo", hex: "#6366F1" },
  { label: "Ardósia", hex: "#64748B" },
];

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export function WhiteLabelSettingsCard() {
  const { activeOrgId, activeMembership, orgAccent, orgLogoUrl, refresh } = useOrganization();

  const [logoUrl, setLogoUrl] = useState(orgLogoUrl ?? "");
  const [primaryColor, setPrimaryColor] = useState(orgAccent || DEFAULT_ORG_ACCENT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setLogoUrl(activeMembership?.organizations?.logo_url ?? "");
    setPrimaryColor(activeMembership?.organizations?.primary_color?.trim() || DEFAULT_ORG_ACCENT);
    setError(null);
    setToast(null);
  }, [activeMembership]);

  const orgName = activeMembership?.organizations?.name ?? "Organização Ativa";
  const previewColor = HEX_COLOR_REGEX.test(primaryColor.trim())
    ? primaryColor.trim().toUpperCase()
    : DEFAULT_ORG_ACCENT;

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !activeOrgId) return;
    setError(null);
    setToast(null);

    const normalizedColor = primaryColor.trim().toUpperCase();
    if (!HEX_COLOR_REGEX.test(normalizedColor)) {
      setError("Informe uma cor hexadecimal válida no formato #RRGGBB (ex: #EAB308).");
      return;
    }

    const trimmedLogo = logoUrl.trim();
    if (trimmedLogo && !/^https?:\/\//i.test(trimmedLogo)) {
      setError("A URL do logotipo deve iniciar com https:// ou http://.");
      return;
    }

    setSaving(true);
    const { error: updateErr } = await supabase
      .from("organizations")
      .update({
        logo_url: trimmedLogo || null,
        primary_color: normalizedColor,
      })
      .eq("id", activeOrgId);

    if (updateErr) {
      setError(
        `Erro ao salvar identidade visual: ${updateErr.message}. Verifique se a migration 20261211000002 foi aplicada.`,
      );
    } else {
      await refresh();
      setToast("Identidade visual atualizada e aplicada em toda a plataforma!");
    }
    setSaving(false);
  }

  return (
    <GlassCard3D className="rounded-3xl p-6 sm:p-8" disabled>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
                <Palette className="h-5 w-5" />
              </div>
              <h2 className="font-display text-xl font-semibold tracking-tight">
                Identidade Visual (White-Label)
              </h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Personalize logotipo e cor institucional para <strong>{orgName}</strong> no painel,
              relatórios executivos e diplomas verificáveis.
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}
        {toast && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
            {toast}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <Label htmlFor="wlLogoUrl">URL do Logotipo (PNG ou SVG)</Label>
              <IconInput
                id="wlLogoUrl"
                variant="dashboard"
                type="url"
                icon={<ImageIcon className="h-4 w-4" />}
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://sua-empresa.com.br/logo.svg"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Deixe em branco para exibir o monograma padrão com a cor institucional.
              </p>
            </div>

            <div className="space-y-2.5">
              <Label htmlFor="wlPrimaryColor">Cor Institucional (Hex)</Label>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  aria-label="Selecionar cor institucional"
                  value={previewColor}
                  onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                  className="h-10 w-12 shrink-0 cursor-pointer rounded-xl border border-border bg-surface p-1"
                />
                <Input
                  id="wlPrimaryColor"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  placeholder="#EAB308"
                  maxLength={7}
                  className="font-mono uppercase"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {COLOR_PRESETS.map((preset) => {
                  const selected = previewColor === preset.hex.toUpperCase();
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setPrimaryColor(preset.hex)}
                      title={preset.label}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                        selected
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border bg-surface/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: preset.hex }}
                      />
                      {preset.label}
                      {selected && <Check className="h-3 w-3 text-primary" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Preview Strip */}
          <div className="rounded-2xl border border-border bg-surface/60 p-4">
            <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Pré-visualização em tempo real
            </p>
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background/80 px-4 py-3"
              style={{ borderColor: `${previewColor}55` }}
            >
              <div className="flex items-center gap-3">
                <OrgBrandMark logoUrl={logoUrl} name={orgName} accentColor={previewColor} size="md" />
                <div>
                  <p className="font-display text-sm font-semibold tracking-tight text-foreground">
                    {orgName}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Universidade Corporativa &bull; Certificação Verificável
                  </p>
                </div>
              </div>
              <span
                className="rounded-full border px-3 py-1 text-[11px] font-semibold"
                style={{
                  borderColor: `${previewColor}66`,
                  backgroundColor: `${previewColor}1A`,
                  color: previewColor,
                }}
              >
                Destaque Institucional
              </span>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving || !activeOrgId}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Salvando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" /> Salvar Identidade Visual
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </GlassCard3D>
  );
}
