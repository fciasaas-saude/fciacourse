import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useOrganization, type RoleTier } from "@/lib/organization";

interface RoleGuardProps {
  allowed: RoleTier[];
  children: ReactNode;
}

export function RoleGuard({ allowed, children }: RoleGuardProps) {
  const { roleTier, loading } = useOrganization();

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!allowed.includes(roleTier)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
