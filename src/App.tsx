import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "@/lib/theme";
import { OrganizationProvider } from "@/lib/organization";
import { useAuth } from "@/lib/use-auth";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { LoginPage } from "@/pages/auth/LoginPage";
import { SignupPage } from "@/pages/auth/SignupPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/auth/ResetPasswordPage";
import { DashboardOverviewPage } from "@/pages/dashboard/DashboardOverviewPage";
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

function RootRedirect() {
  const { isPasswordRecovery } = useAuth();
  if (isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }
  return <Navigate to="/dashboard" replace />;
}

export function App() {
  return (
    <ThemeProvider defaultMode="dark">
      <BrowserRouter>
        <OrganizationProvider>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route
              path="/dashboard"
              element={
                <AuthGuard>
                  <DashboardLayout />
                </AuthGuard>
              }
            >
              <Route index element={<DashboardOverviewPage />} />
              <Route path="admin" element={<AdminPage />} />
              <Route path="admin/vouchers" element={<AdminVouchersPage />} />
              <Route path="sources" element={<SourcesPage />} />
              <Route path="sources/new" element={<NewSourcePage />} />
              <Route path="briefings" element={<BriefingsPage />} />
              <Route path="briefings/new" element={<NewBriefingPage />} />
              <Route path="briefings/:id" element={<BriefingDetailPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="projects/:id/architecture" element={<ProjectArchitecturePage />} />
              <Route path="courses" element={<CoursesPage />} />
              <Route path="courses/:id/modules/:moduleId" element={<ModuleDetailPage />} />
              <Route path="courses/:id/assessment" element={<CourseAssessmentPage />} />
              <Route path="certificates" element={<CertificatesPage />} />
            </Route>

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </OrganizationProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
