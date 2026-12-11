import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Award,
  BookOpen,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { getRoleBadgeLabel, type RoleTier } from "@/lib/roles";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form-fields";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  tiers: RoleTier[];
  superAdminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: "/dashboard",
    label: "Visão Geral",
    mobileLabel: "Início",
    icon: LayoutDashboard,
    end: true,
    tiers: ["factory", "supervisor", "student"],
  },
  {
    to: "/dashboard/team",
    label: "Equipe & Progresso",
    mobileLabel: "Equipe",
    icon: Users,
    tiers: ["supervisor", "factory"],
  },
  {
    to: "/dashboard/sources",
    label: "Biblioteca de Fontes",
    mobileLabel: "Fontes",
    icon: BookOpen,
    tiers: ["factory"],
  },
  {
    to: "/dashboard/briefings",
    label: "Briefings Pedagógicos",
    mobileLabel: "Briefings",
    icon: Sparkles,
    tiers: ["factory"],
  },
  {
    to: "/dashboard/projects",
    label: "Projetos & Arquitetura",
    mobileLabel: "Projetos",
    icon: FolderGit2,
    tiers: ["factory"],
  },
  {
    to: "/dashboard/courses",
    label: "Meus Cursos",
    mobileLabel: "Cursos",
    icon: GraduationCap,
    tiers: ["factory", "supervisor", "student"],
  },
  {
    to: "/dashboard/certificates",
    label: "Meus Certificados",
    mobileLabel: "Certificados",
    icon: Award,
    tiers: ["factory", "supervisor", "student"],
  },
  {
    to: "/dashboard/admin",
    label: "Painel Super Admin",
    mobileLabel: "Admin",
    icon: ShieldCheck,
    end: true,
    tiers: ["factory"],
    superAdminOnly: true,
  },
  {
    to: "/dashboard/admin/vouchers",
    label: "Vouchers",
    mobileLabel: "Vouchers",
    icon: Ticket,
    tiers: ["factory", "supervisor"],
  },
];

export function DashboardLayout() {
  const { mode, toggleMode } = useTheme();
  const { user } = useAuth();
  const {
    memberships,
    activeOrgId,
    activeMembership,
    roleTier,
    isSuperAdmin,
    setActiveOrgId,
  } = useOrganization();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  async function handleLogout() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    navigate("/login", { replace: true });
  }

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (!item.tiers.includes(roleTier)) return false;
    if (item.superAdminOnly && !isSuperAdmin) return false;
    return true;
  }).map((item) => {
    if (roleTier === "factory" && item.to === "/dashboard/courses") {
      return { ...item, label: "Cursos & Módulos" };
    }
    if (roleTier === "supervisor" && item.to === "/dashboard") {
      return { ...item, label: "Painel do Gestor", mobileLabel: "Gestor" };
    }
    if (roleTier === "supervisor" && item.to === "/dashboard/courses") {
      return { ...item, label: "Cursos da Organização" };
    }
    if (roleTier === "supervisor" && item.to === "/dashboard/certificates") {
      return { ...item, label: "Certificados" };
    }
    return item;
  });

  const mobileBottomNav = visibleNav.slice(0, 4);
  const roleBadgeLabel = getRoleBadgeLabel(roleTier);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary font-black text-primary-foreground shadow-lg shadow-primary/20">
              FC
            </div>
            <div>
              <span className="block font-bold tracking-tight text-foreground">FCIA Course</span>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-primary">
                {roleBadgeLabel}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted md:hidden"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {memberships.length > 0 && (
          <div className="rounded-2xl border border-border bg-surface/80 p-3">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Organização Ativa
            </p>
            {memberships.length > 1 ? (
              <Select
                value={activeOrgId ?? ""}
                onChange={(e) => setActiveOrgId(e.target.value)}
                className="h-8 text-xs"
              >
                {memberships.map((m) => (
                  <option key={m.organization_id} value={m.organization_id}>
                    {m.organizations?.name ?? m.organization_id} ({m.role})
                  </option>
                ))}
              </Select>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-foreground">
                  {activeMembership?.organizations?.name ?? "Organização"}
                </span>
                <Badge className="shrink-0 text-[9px]">{activeMembership?.role}</Badge>
              </div>
            )}
          </div>
        )}

        <nav className="space-y-1 text-sm font-medium">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all",
                    isActive
                      ? "border border-primary/30 bg-primary/15 text-primary shadow-sm"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="px-2">
          <p className="truncate text-xs font-medium text-foreground">{user?.email}</p>
          <p className="text-[11px] text-muted-foreground">{roleBadgeLabel}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          className="w-full justify-start gap-2"
        >
          <LogOut className="h-4 w-4" />
          Sair
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground transition-colors">
      <aside className="hidden w-72 shrink-0 border-r border-border bg-surface/60 backdrop-blur-xl md:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 border-r border-border bg-background">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-navbar sticky top-0 z-40">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted md:hidden"
                aria-label="Abrir menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2.5 text-sm font-medium text-muted-foreground">
                <span className="font-semibold text-foreground">FCIA Course Engine</span>
                <Badge>{roleBadgeLabel}</Badge>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Button variant="outline" size="sm" onClick={toggleMode}>
                {mode === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                <span className="hidden sm:inline">
                  {mode === "dark" ? "Modo A (Leve)" : "Modo B (Navy/Gold)"}
                </span>
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-8 md:pb-8">
          <Outlet />
        </main>
      </div>

      {/* PWA Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação inferior"
        className="glass-navbar fixed inset-x-0 bottom-0 z-40 border-t border-border md:hidden"
      >
        <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
          {mobileBottomNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition",
                    isActive ? "bg-primary/15 text-primary" : "text-muted-foreground",
                  )
                }
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.mobileLabel}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
