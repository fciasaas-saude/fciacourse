import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { AppRole } from "@/lib/roles";
import type { AssessmentAttempt, Certificate, Enrollment, Voucher } from "@/types/domain";

export interface TeamMemberProgress {
  userId: string;
  displayName: string;
  role: AppRole;
  joinedAt: string;
  enrolledCoursesCount: number;
  completedModulesCount: number;
  totalModulesCount: number;
  progressPercent: number;
  bestQuizScore: number | null;
  latestQuizPassed: boolean | null;
  attemptsCount: number;
  certificatesCount: number;
}

export interface TeamSummaryStats {
  totalMembers: number;
  totalVouchers: number;
  redeemedUses: number;
  maxUses: number;
  averageProgress: number;
  totalCertificates: number;
  passedAttempts: number;
}

export interface TeamMetricsResult {
  members: TeamMemberProgress[];
  vouchers: Voucher[];
  certificates: Certificate[];
  stats: TeamSummaryStats;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useTeamMetrics(orgId: string | null, enabled: boolean): TeamMetricsResult {
  const [members, setMembers] = useState<TeamMemberProgress[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [stats, setStats] = useState<TeamSummaryStats>({
    totalMembers: 0,
    totalVouchers: 0,
    redeemedUses: 0,
    maxUses: 0,
    averageProgress: 0,
    totalCertificates: 0,
    passedAttempts: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase || !orgId || !enabled) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [membersRes, vouchersRes, enrollmentsRes, certsRes] = await Promise.all([
        supabase
          .from("organization_members")
          .select("user_id, role, invited_at, joined_at")
          .eq("organization_id", orgId)
          .order("invited_at", { ascending: false }),
        supabase
          .from("vouchers")
          .select("*")
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false }),
        supabase
          .from("enrollments")
          .select("*")
          .eq("organization_id", orgId),
        supabase
          .from("certificates")
          .select("*, course_architectures(title)")
          .eq("organization_id", orgId)
          .order("issued_at", { ascending: false }),
      ]);

      if (membersRes.error) throw new Error(membersRes.error.message);
      if (vouchersRes.error) throw new Error(vouchersRes.error.message);
      if (enrollmentsRes.error) throw new Error(enrollmentsRes.error.message);
      if (certsRes.error) throw new Error(certsRes.error.message);

      const rawMembers = (membersRes.data ?? []) as Array<{
        user_id: string;
        role: AppRole;
        invited_at: string;
        joined_at: string | null;
      }>;
      const voucherList = (vouchersRes.data ?? []) as Voucher[];
      const enrollmentList = (enrollmentsRes.data ?? []) as Enrollment[];
      const certList = (certsRes.data ?? []) as unknown as Certificate[];

      const userIds = Array.from(new Set(rawMembers.map((m) => m.user_id)));
      const enrollmentIds = enrollmentList.map((e) => e.id);
      const courseIds = Array.from(new Set(enrollmentList.map((e) => e.course_id)));

      const [profilesRes, progressRes, attemptsRes, modulesRes] = await Promise.all([
        userIds.length > 0
          ? supabase.from("profiles").select("id, display_name").in("id", userIds)
          : Promise.resolve({ data: [], error: null }),
        enrollmentIds.length > 0
          ? supabase
              .from("lesson_progress")
              .select("enrollment_id, module_id, status")
              .in("enrollment_id", enrollmentIds)
          : Promise.resolve({ data: [], error: null }),
        enrollmentIds.length > 0
          ? supabase
              .from("assessment_attempts")
              .select("*")
              .in("enrollment_id", enrollmentIds)
              .order("submitted_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        courseIds.length > 0
          ? supabase.from("course_modules").select("id, course_id").in("course_id", courseIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const profileMap = new Map<string, string>();
      for (const p of (profilesRes.data ?? []) as Array<{ id: string; display_name: string | null }>) {
        if (p.display_name) profileMap.set(p.id, p.display_name);
      }

      const moduleCountByCourse = new Map<string, number>();
      for (const m of (modulesRes.data ?? []) as Array<{ id: string; course_id: string }>) {
        moduleCountByCourse.set(m.course_id, (moduleCountByCourse.get(m.course_id) ?? 0) + 1);
      }

      const completedByEnrollment = new Map<string, number>();
      for (const lp of (progressRes.data ?? []) as Array<{
        enrollment_id: string;
        module_id: string;
        status: string;
      }>) {
        if (lp.status === "completed") {
          completedByEnrollment.set(
            lp.enrollment_id,
            (completedByEnrollment.get(lp.enrollment_id) ?? 0) + 1,
          );
        }
      }

      const attemptsByEnrollment = new Map<string, AssessmentAttempt[]>();
      for (const att of (attemptsRes.data ?? []) as AssessmentAttempt[]) {
        const arr = attemptsByEnrollment.get(att.enrollment_id) ?? [];
        arr.push(att);
        attemptsByEnrollment.set(att.enrollment_id, arr);
      }

      const computedMembers: TeamMemberProgress[] = rawMembers.map((member) => {
        const userEnrollments = enrollmentList.filter((e) => e.user_id === member.user_id);
        let totalModules = 0;
        let completedModules = 0;
        let pctSum = 0;

        const userAttempts: AssessmentAttempt[] = [];
        for (const enr of userEnrollments) {
          const courseMods = moduleCountByCourse.get(enr.course_id) ?? 0;
          const comp = completedByEnrollment.get(enr.id) ?? 0;
          totalModules += courseMods;
          completedModules += comp;
          pctSum +=
            courseMods > 0
              ? Math.min(100, Math.round((comp / courseMods) * 100))
              : Number(enr.progress_percentage ?? 0);

          const enrAtts = attemptsByEnrollment.get(enr.id) ?? [];
          userAttempts.push(...enrAtts);
        }

        const progressPercent =
          userEnrollments.length > 0 ? Math.round(pctSum / userEnrollments.length) : 0;

        const bestQuizScore =
          userAttempts.length > 0
            ? Math.max(...userAttempts.map((a) => Number(a.score)))
            : null;
        const latestQuizPassed = userAttempts.length > 0 ? userAttempts[0].passed : null;
        const certsCount = certList.filter((c) => c.user_id === member.user_id).length;

        return {
          userId: member.user_id,
          displayName:
            profileMap.get(member.user_id) ?? `Integrante #${member.user_id.slice(0, 8)}`,
          role: member.role,
          joinedAt: member.joined_at ?? member.invited_at,
          enrolledCoursesCount: userEnrollments.length,
          completedModulesCount: completedModules,
          totalModulesCount: totalModules,
          progressPercent,
          bestQuizScore,
          latestQuizPassed,
          attemptsCount: userAttempts.length,
          certificatesCount: certsCount,
        };
      });

      const redeemedUses = voucherList.reduce((sum, v) => sum + Number(v.current_uses ?? 0), 0);
      const maxUses = voucherList.reduce((sum, v) => sum + Number(v.max_uses ?? 0), 0);
      const enrolledMembers = computedMembers.filter((m) => m.enrolledCoursesCount > 0);
      const averageProgress =
        enrolledMembers.length > 0
          ? Math.round(
              enrolledMembers.reduce((sum, m) => sum + m.progressPercent, 0) /
                enrolledMembers.length,
            )
          : 0;
      const passedAttempts = Array.from(attemptsByEnrollment.values())
        .flat()
        .filter((a) => a.passed).length;

      setMembers(computedMembers);
      setVouchers(voucherList);
      setCertificates(certList);
      setStats({
        totalMembers: computedMembers.length,
        totalVouchers: voucherList.length,
        redeemedUses,
        maxUses,
        averageProgress,
        totalCertificates: certList.length,
        passedAttempts,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar métricas da equipe.");
    } finally {
      setLoading(false);
    }
  }, [orgId, enabled]);

  useEffect(() => {
    void load();
  }, [load]);

  return { members, vouchers, certificates, stats, loading, error, refresh: load };
}
