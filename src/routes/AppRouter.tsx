import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { GlobalAlarmWatcher } from '@/features/alarm/components/GlobalAlarmWatcher';
import { AdminLayout } from '@/layouts/AdminLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { AlarmPage } from '@/pages/AlarmPage';
import { AuthCallbackPage } from '@/pages/AuthCallbackPage';
import { CalendarPage } from '@/pages/CalendarPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LandingPage } from '@/pages/LandingPage';
import { LectureDetailsPage } from '@/pages/LectureDetailsPage';
import { LecturesPage } from '@/pages/LecturesPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { AdminAuditLogsPage } from '@/pages/admin/AdminAuditLogsPage';
import { AdminLecturesPage } from '@/pages/admin/AdminLecturesPage';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminNotificationsPage } from '@/pages/admin/AdminNotificationsPage';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminRoute } from '@/routes/AdminRoute';
import { GuestRoute } from '@/routes/GuestRoute';
import { ProtectedRoute } from '@/routes/ProtectedRoute';

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Landing */}
      <Route path="/" element={<LandingPage />} />

      {/* Auth Callback & Password Reset Completion */}
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Guest-only User Authentication Routes */}
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      {/* Protected User Routes */}
      <Route element={<ProtectedRoute />}>
        {/* Dedicated Full-Screen Incoming-Call Alarm Screen (outside DashboardLayout) */}
        <Route path="/alarm/:lectureId" element={<AlarmPage />} />

        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/lectures" element={<LecturesPage />} />
          <Route path="/lectures/:id" element={<LectureDetailsPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* Dedicated Admin Login (NO public admin registration) */}
      <Route path="/admin/login" element={<AdminLoginPage />} />

      {/* Protected Admin Platform Routes */}
      <Route element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminOverviewPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/lectures" element={<AdminLecturesPage />} />
          <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
          <Route path="/admin/settings" element={<AdminSettingsPage />} />
          <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
        </Route>
      </Route>

      {/* Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <GlobalAlarmWatcher />
      <AppRoutes />
    </BrowserRouter>
  );
}
