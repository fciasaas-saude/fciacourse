import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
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
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/use-auth";
import { useOrganization } from "@/lib/organization";
import { getHumanRoleLabel, getRoleBadgeLabel, type RoleTier } from "@/lib/roles";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { OrgBrandMark } from "@/components/ui/OrgBrandMark";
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
    profile,
    memberships,
    activeOrgId,
    activeMembership,
    roleTier,
    isSuperAdmin,
    orgAccent,
    orgLogoUrl,
    setActiveOrgId,
  } = useOrganization();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReduced = useReducedMotion();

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

  const mobileBottomNav: NavItem[] =
    roleTier === "factory"
      ? (isSuperAdmin
          ? [
              "/dashboard",
              "/dashboard/sources",
              "/dashboard/briefings",
              "/dashboard/projects",
              "/dashboard/admin",
            ]
          : [
              "/dashboard",
              "/dashboard/sources",
              "/dashboard/briefings",
              "/dashboard/projects",
              "/dashboard/courses",
            ]
        )
          .map((path) => visibleNav.find((item) => item.to === path))
          .filter((item): item is NavItem => Boolean(item))
      : roleTier === "supervisor"
        ? visibleNav.slice(0, 5)
        : [
            ...visibleNav,
            {
              to: "/dashboard/perfil",
              label: "Meu Perfil",
              mobileLabel: "Perfil",
              icon: UserCircle2,
              tiers: ["student"] as RoleTier[],
            },
          ].slice(0, 4);

  const mobileColsClass =
    mobileBottomNav.length >= 5
      ? "grid-cols-5"
      : mobileBottomNav.length === 4
        ? "grid-cols-4"
        : "grid-cols-3";
  const roleBadgeLabel = getRoleBadgeLabel(roleTier);
  const activeOrgName = activeMembership?.organizations?.name ?? "FCIA Course";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <OrgBrandMark
              logoUrl={orgLogoUrl}
              name={activeOrgName}
              accentColor={orgAccent}
              size="sm"
            />
            <div className="min-w-0">
              <span className="block truncate font-display font-semibold tracking-tight text-foreground">
                {activeOrgName}
              </span>
              <span
                className="text-[10px] font-semibold uppercase tracking-widest"
                style={{ color: orgAccent }}
              >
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
                    {m.organizations?.name ?? m.organization_id} ({getHumanRoleLabel(m.role)})
                  </option>
                ))}
              </Select>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-foreground">
                  {activeMembership?.organizations?.name ?? "Organização"}
                </span>
                <Badge className="shrink-0 text-[9px]">
                  {getHumanRoleLabel(activeMembership?.role)}
                </Badge>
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

      <div className="space-y-2 border-t border-border pt-4">
        <Link
          to="/dashboard/perfil"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors",
            location.pathname === "/dashboard/perfil"
              ? "border border-primary/30 bg-primary/15 text-primary"
              : "hover:bg-muted/60",
          )}
        >
          <UserCircle2 className="h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">
              {profile?.display_name ?? user?.email}
            </p>
            <p className="text-[11px] text-muted-foreground">Perfil &amp; Segurança</p>
          </div>
        </Link>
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
      <aside className="hidden w-72 shrink-0 border-r border-border bg-surface/60 backdrop-blur-xl print:hidden md:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex print:hidden md:hidden">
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
        <header className="glass-navbar sticky top-0 z-40 print:hidden">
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
                <OrgBrandMark
                  logoUrl={orgLogoUrl}
                  name={activeOrgName}
                  accentColor={orgAccent}
                  size="sm"
                  className="h-7 w-7 rounded-lg md:hidden"
                />
                <span className="truncate font-display font-semibold tracking-tight text-foreground">
                  {activeMembership?.organizations?.name ?? "FCIA Course Engine"}
                </span>
                <Badge className="hidden sm:inline-flex">{roleBadgeLabel}</Badge>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                asChild
                variant={location.pathname === "/dashboard/perfil" ? "default" : "outline"}
                size="sm"
                className="min-h-[36px]"
              >
                <Link to="/dashboard/perfil" aria-label="Meu Perfil e Segurança">
                  <UserCircle2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Perfil</span>
                </Link>
              </Button>
              <Button variant="outline" size="sm" onClick={toggleMode} className="min-h-[36px]">
                {mode === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                <span className="hidden md:inline">
                  {mode === "dark" ? "Modo A (Leve)" : "Modo B (Navy/Gold)"}
                </span>
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-28 sm:p-8 md:pb-8 print:max-w-none print:p-0">
          <motion.div
            key={location.pathname}
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* PWA Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação inferior"
        className="glass-navbar fixed inset-x-0 bottom-0 z-40 border-t border-slate-900/10 pb-[env(safe-area-inset-bottom)] dark:border-white/10 print:hidden md:hidden"
      >
        <div className={cn("grid gap-1 px-2 py-1.5", mobileColsClass)}>
          {mobileBottomNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors duration-200",
                    isActive
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="mobile-bottom-nav-active"
                        transition={
                          prefersReduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 420, damping: 32 }
                        }
                        aria-hidden="true"
                        className="absolute inset-0 rounded-xl border border-primary/25 bg-primary/15 shadow-[inset_0_1px_0_0_rgba(212,175,55,0.2)]"
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4 shrink-0" />
                    <span className="relative z-10 max-w-full truncate">{item.mobileLabel}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
