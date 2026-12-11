import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Building2, GraduationCap, Loader2, ShieldAlert, ShieldCheck, Sparkles, Ticket, Users } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { SUPER_ADMIN_EMAIL, useOrganization } from "@/lib/organization";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassCard3D } from "@/components/ui/GlassCard3D";

interface AdminCounts {
  vouchers: number;
  users: number;
  courses: number;
  sources: number;
  briefings: number;
  organizations: number;
}

export function AdminPage() {
  const { user } = useAuth();
  const { isSuperAdmin, loading: orgLoading } = useOrganization();
  const [counts, setCounts] = useState<AdminCounts>({
    vouchers: 0,
    users: 0,
    courses: 0,
    sources: 0,
    briefings: 0,
    organizations: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase || orgLoading || !isSuperAdmin) {
      setLoading(false);
      return;
    }

    let active = true;
    Promise.all([
      supabase.from("vouchers").select("*", { count: "exact", head: true }),
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("course_architectures").select("*", { count: "exact", head: true }),
      supabase.from("knowledge_sources").select("*", { count: "exact", head: true }),
      supabase.from("briefings").select("*", { count: "exact", head: true }),
      supabase.from("organizations").select("*", { count: "exact", head: true }),
    ]).then(([v, u, c, s, b, o]) => {
      if (!active) return;
      setCounts({
        vouchers: v.count ?? 0,
        users: u.count ?? 0,
        courses: c.count ?? 0,
        sources: s.count ?? 0,
        briefings: b.count ?? 0,
        organizations: o.count ?? 0,
      });
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [isSuperAdmin, orgLoading]);

  if (orgLoading || loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-red-500/15 text-red-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <CardTitle>Acesso Restrito</CardTitle>
          <CardDescription>
            Esta área é exclusiva do Super Admin Master ({SUPER_ADMIN_EMAIL}) ou membros com papel{" "}
            <code>super_admin</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/dashboard">Voltar ao Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Badge>Super Admin</Badge>
          <h1 className="mt-2 flex items-center gap-2 text-3xl font-black tracking-tight">
            <ShieldCheck className="h-7 w-7 text-primary" />
            Painel do Super Admin
          </h1>
          <p className="text-sm text-muted-foreground">
            Controle global da plataforma FCIA Course Engine ({user?.email}).
          </p>
        </div>
        <Button asChild>
          <Link to="/dashboard/admin/vouchers">Gerenciar Vouchers</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Organizações</p>
              <p className="mt-1 text-3xl font-black">{counts.organizations}</p>
            </div>
            <Building2 className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Usuários</p>
              <p className="mt-1 text-3xl font-black">{counts.users}</p>
            </div>
            <Users className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Vouchers</p>
              <p className="mt-1 text-3xl font-black">{counts.vouchers}</p>
            </div>
            <Ticket className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Fontes</p>
              <p className="mt-1 text-3xl font-black">{counts.sources}</p>
            </div>
            <BookOpen className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Briefings</p>
              <p className="mt-1 text-3xl font-black">{counts.briefings}</p>
            </div>
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
        <GlassCard3D className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Cursos</p>
              <p className="mt-1 text-3xl font-black">{counts.courses}</p>
            </div>
            <GraduationCap className="h-6 w-6 text-primary" />
          </div>
        </GlassCard3D>
      </div>
    </div>
  );
}
