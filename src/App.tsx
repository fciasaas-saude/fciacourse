import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "@/lib/theme";
import { OrganizationProvider } from "@/lib/organization";
import { useAuth } from "@/lib/use-auth";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { LoginPage } from "@/pages/auth/LoginPage";
import { SignupPage } from "@/pages/auth/SignupPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/auth/ResetPasswordPage";
import { PublicCertificatePage } from "@/pages/PublicCertificatePage";
import { DashboardOverviewPage } from "@/pages/dashboard/DashboardOverviewPage";
import { TeamProgressPage } from "@/pages/dashboard/TeamProgressPage";
import { AdminPage } from "@/pages/dashboard/AdminPage";
import { AdminVouchersPage } from "@/pages/dashboard/AdminVouchersPage";
import { SourcesPage } from "@/pages/dashboard/SourcesPage";
import { NewSourcePage } from "@/pages/dashboard/NewSourcePage";
import { BriefingsPage } from "@/pages/dashboard/BriefingsPage";
import { NewBriefingPage } from "@/pages/dashboard/NewBriefingPage";
import { BriefingDetailPage } from "@/pages/dashboard/BriefingDetailPage";
import { ProjectsPage } from "@/pages/dashboard/ProjectsPage";
import { ProjectArchitecturePage } from "@/pages/dashboard/ProjectArchitecturePage";
import { CoursesPage } from "@/pages/dashboard/CoursesPage";
import { ModuleDetailPage } from "@/pages/dashboard/ModuleDetailPage";
import { CourseAssessmentPage } from "@/pages/dashboard/CourseAssessmentPage";
import { CertificatesPage } from "@/pages/dashboard/CertificatesPage";
import { ProfilePage } from "@/pages/dashboard/ProfilePage";

function RootRedirect() {
  const { isPasswordRecovery } = useAuth();
  if (isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }
  return <Navigate to="/dashboard" replace />;
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider defaultMode="dark">
        <BrowserRouter>
          <OrganizationProvider>
            <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/certificado/:code" element={<PublicCertificatePage />} />

            <Route
              path="/dashboard"
              element={
                <AuthGuard>
                  <DashboardLayout />
                </AuthGuard>
              }
            >
              <Route index element={<DashboardOverviewPage />} />
              <Route
                path="team"
                element={
                  <RoleGuard allowed={["supervisor", "factory"]}>
                    <TeamProgressPage />
                  </RoleGuard>
                }
              />
              <Route
                path="admin"
                element={
                  <RoleGuard allowed={["factory"]}>
                    <AdminPage />
                  </RoleGuard>
                }
              />
              <Route
                path="admin/vouchers"
                element={
                  <RoleGuard allowed={["factory", "supervisor"]}>
                    <AdminVouchersPage />
                  </RoleGuard>
                }
              />
              <Route
                path="sources"
                element={
                  <RoleGuard allowed={["factory"]}>
                    <SourcesPage />
                  </RoleGuard>
                }
              />
              <Route
                path="sources/new"
                element={
                  <RoleGuard allowed={["factory"]}>
                    <NewSourcePage />
                  </RoleGuard>
                }
              />
              <Route
                path="briefings"
                element={
                  <RoleGuard allowed={["factory"]}>
                    <BriefingsPage />
                  </RoleGuard>
                }
              />
              <Route
                path="briefings/new"
                element={
                  <RoleGuard allowed={["factory"]}>
                    <NewBriefingPage />
                  </RoleGuard>
                }
              />
              <Route
                path="briefings/:id"
                element={
                  <RoleGuard allowed={["factory"]}>
                    <BriefingDetailPage />
                  </RoleGuard>
                }
              />
              <Route
                path="projects"
                element={
                  <RoleGuard allowed={["factory"]}>
                    <ProjectsPage />
                  </RoleGuard>
                }
              />
              <Route
                path="projects/:id/architecture"
                element={
                  <RoleGuard allowed={["factory"]}>
                    <ProjectArchitecturePage />
                  </RoleGuard>
                }
              />
              <Route path="courses" element={<CoursesPage />} />
              <Route path="courses/:id/modules/:moduleId" element={<ModuleDetailPage />} />
              <Route path="courses/:id/assessment" element={<CourseAssessmentPage />} />
              <Route path="certificates" element={<CertificatesPage />} />
              <Route path="perfil" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </OrganizationProvider>
      </BrowserRouter>
    </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
