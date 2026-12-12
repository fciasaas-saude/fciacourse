import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface OrgBrandMarkProps {
  logoUrl?: string | null;
  name?: string | null;
  accentColor?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<OrgBrandMarkProps["size"]>, string> = {
  sm: "h-9 w-9 rounded-xl text-xs",
  md: "h-11 w-11 rounded-xl text-sm",
  lg: "h-14 w-14 rounded-2xl text-base",
};

/**
 * Renders the organization's custom logo when available, falling back gracefully
 * to the FC monogram tinted with the organization's accent color.
 */
export function OrgBrandMark({
  logoUrl,
  name,
  accentColor,
  size = "sm",
  className,
}: OrgBrandMarkProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  const resolvedAccent = accentColor?.trim() || "var(--org-accent, #EAB308)";
  const trimmedLogo = logoUrl?.trim();

  if (trimmedLogo && !imgError) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden border bg-white/95 p-1 shadow-sm",
          SIZE_CLASSES[size],
          className,
        )}
        style={{ borderColor: resolvedAccent }}
      >
        <img
          src={trimmedLogo}
          alt={name ? `Logo ${name}` : "Logo da organização"}
          onError={() => setImgError(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center font-display font-semibold text-[#070C1B] shadow-md",
        SIZE_CLASSES[size],
        className,
      )}
      style={{
        backgroundColor: resolvedAccent,
        boxShadow: `0 8px 20px -6px ${resolvedAccent}`,
      }}
      aria-label={name ? `Monograma ${name}` : "Monograma FCIA"}
    >
      FC
    </div>
  );
}
