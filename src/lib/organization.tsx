import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/use-auth";
import { resolveRoleTier, type AppRole, type RoleTier } from "@/lib/roles";

export const SUPER_ADMIN_EMAIL = "fciaoficial@gmail.com";

export type { AppRole, RoleTier };

export interface OrganizationInfo {
  id: string;
  name: string;
  slug: string;
}

export interface OrganizationMembership {
  id: string;
  organization_id: string;
  role: AppRole;
  invited_at: string;
  joined_at: string | null;
  organizations: OrganizationInfo | null;
}

export interface UserProfile {
  id: string;
  display_name: string | null;
  created_at: string;
  updated_at: string;
}

interface OrganizationContextValue {
  profile: UserProfile | null;
  memberships: OrganizationMembership[];
  activeOrgId: string | null;
  activeMembership: OrganizationMembership | null;
  activeRole: AppRole | null;
  roleTier: RoleTier;
  isSuperAdmin: boolean;
  loading: boolean;
  error: string | null;
  setActiveOrgId: (orgId: string) => void;
  refresh: () => Promise<void>;
}

const ORG_STORAGE_KEY = "fcia-active-org-id";

const OrganizationContext = createContext<OrganizationContextValue>({
  profile: null,
  memberships: [],
  activeOrgId: null,
  activeMembership: null,
  activeRole: null,
  roleTier: "student",
  isSuperAdmin: false,
  loading: true,
  error: null,
  setActiveOrgId: () => {},
  refresh: async () => {},
});

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<OrganizationMembership[]>([]);
  const [activeOrgId, setActiveOrgIdState] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(ORG_STORAGE_KEY);
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrganizationContext = useCallback(async () => {
    if (authLoading) return;
    if (!user || !supabase) {
      setProfile(null);
      setMemberships([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [profileRes, memberRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, display_name, created_at, updated_at")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("organization_members")
          .select("id, organization_id, role, invited_at, joined_at, organizations(id, name, slug)")
          .eq("user_id", user.id),
      ]);

      if (profileRes.error) {
        throw new Error(profileRes.error.message);
      }
      if (memberRes.error) {
        throw new Error(memberRes.error.message);
      }

      setProfile((profileRes.data as UserProfile | null) ?? null);

      const rawMemberships = (memberRes.data ?? []) as unknown as Array<{
        id: string;
        organization_id: string;
        role: AppRole;
        invited_at: string;
        joined_at: string | null;
        organizations: OrganizationInfo | OrganizationInfo[] | null;
      }>;

      const normalized: OrganizationMembership[] = rawMemberships.map((m) => ({
        id: m.id,
        organization_id: m.organization_id,
        role: m.role,
        invited_at: m.invited_at,
        joined_at: m.joined_at,
        organizations: Array.isArray(m.organizations)
          ? (m.organizations[0] ?? null)
          : m.organizations,
      }));

      setMemberships(normalized);

      const stored =
        typeof window !== "undefined" ? window.localStorage.getItem(ORG_STORAGE_KEY) : null;
      const validStored = normalized.find((m) => m.organization_id === stored)?.organization_id;
      const fallbackOrg = normalized[0]?.organization_id ?? null;
      const resolved = validStored ?? fallbackOrg;
      setActiveOrgIdState(resolved);
      if (resolved && typeof window !== "undefined") {
        window.localStorage.setItem(ORG_STORAGE_KEY, resolved);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar contexto da organização.");
    } finally {
      setLoading(false);
    }
  }, [user, authLoading]);

  useEffect(() => {
    void loadOrganizationContext();
  }, [loadOrganizationContext]);

  const setActiveOrgId = useCallback((orgId: string) => {
    setActiveOrgIdState(orgId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ORG_STORAGE_KEY, orgId);
    }
  }, []);

  const activeMembership =
    memberships.find((m) => m.organization_id === activeOrgId) ?? memberships[0] ?? null;
  const activeRole = activeMembership?.role ?? null;
  const isSuperAdmin =
    user?.email?.toLowerCase() === SUPER_ADMIN_EMAIL ||
    memberships.some((m) => m.role === "super_admin");
  const roleTier = resolveRoleTier(activeRole, isSuperAdmin);

  return (
    <OrganizationContext.Provider
      value={{
        profile,
        memberships,
        activeOrgId: activeMembership?.organization_id ?? null,
        activeMembership,
        activeRole,
        roleTier,
        isSuperAdmin,
        loading: authLoading || loading,
        error,
        setActiveOrgId,
        refresh: loadOrganizationContext,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  return useContext(OrganizationContext);
}
