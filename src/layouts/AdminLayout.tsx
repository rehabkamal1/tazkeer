import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BellRing,
  BookOpen,
  FileClock,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Badge } from '@/components/ui/Badge';
import { getRoleLabel } from '@/features/admin/utils/adminLabels';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { cn } from '@/utils/cn';

const ADMIN_NAV = [
  { label: 'نظرة عامة', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'إدارة المستخدمين', to: '/admin/users', icon: Users },
  { label: 'إدارة المحاضرات', to: '/admin/lectures', icon: BookOpen },
  { label: 'مراقبة الإشعارات', to: '/admin/notifications', icon: BellRing },
  { label: 'سجل التدقيق', to: '/admin/audit-logs', icon: FileClock },
  { label: 'إعدادات المنصة', to: '/admin/settings', icon: Settings },
];

const ADMIN_TITLES: Record<string, string> = {
  '/admin': 'نظرة عامة على المنصة',
  '/admin/users': 'إدارة المستخدمين والصلاحيات',
  '/admin/lectures': 'إدارة المحاضرات على مستوى المنصة',
  '/admin/notifications': 'مراقبة الإشعارات والطابور',
  '/admin/audit-logs': 'سجل التدقيق الإداري',
  '/admin/settings': 'إعدادات المنصة العامة',
};

export function AdminLayout() {
  const { profile, user, role, isSuperAdmin, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const pageTitle = ADMIN_TITLES[location.pathname] ?? 'لوحة الإدارة';
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'مشرف تذكير';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/admin/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const renderLinks = () => (
    <nav aria-label="قائمة لوحة الإدارة" className="space-y-1.5">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition-all duration-200',
                isActive
                  ? 'bg-brand-gradient text-white shadow-glow'
                  : 'text-dark/70 hover:bg-primary-50/90 hover:text-primary dark:text-white/75 dark:hover:bg-white/[0.06] dark:hover:text-lavender',
              )
            }
          >
            <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background text-dark dark:bg-dark-bg dark:text-white flex flex-col">
      <OfflineBanner />

      <div className="flex flex-1">
        {/* Desktop Admin Sidebar */}
        <aside className="hidden lg:flex lg:w-[276px] lg:flex-col lg:border-l lg:border-primary/[0.09] lg:bg-surface lg:dark:border-white/[0.06] lg:dark:bg-dark-surface">
          <div className="flex h-20 items-center justify-between border-b border-primary/[0.08] px-5 dark:border-white/[0.06]">
            <BrandLogo size="sm" linkTo="/admin" />
            <Badge variant={isSuperAdmin ? 'accent' : 'primary'} className="px-2.5 py-0.5 text-[10px]">
              <ShieldCheck className="h-3 w-3" />
              {getRoleLabel(role)}
            </Badge>
          </div>

          <div className="flex flex-1 flex-col justify-between p-4">
            <div className="space-y-5">
              <div className="rounded-2xl border border-primary/10 bg-background/70 px-3.5 py-3 dark:border-white/[0.06] dark:bg-dark-bg/60">
                <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  <Activity className="h-3.5 w-3.5" />
                  <span>بيئة الإدارة المؤمّنة</span>
                </div>
                <p className="mt-1 truncate text-xs font-extrabold text-dark dark:text-white">
                  {displayName}
                </p>
                <p className="truncate text-[11px] text-dark/55 dark:text-white/55" dir="ltr">
                  {profile?.email || user?.email}
                </p>
              </div>

              {renderLinks()}
            </div>

            <div className="space-y-2.5 pt-6">
              <Link
                to="/dashboard"
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-primary/15 bg-background px-4 py-2.5 text-xs font-bold text-dark/80 transition-colors hover:border-primary/35 hover:text-primary dark:border-white/10 dark:bg-dark-elevated dark:text-white/80 dark:hover:text-lavender"
              >
                <span>العودة لتطبيق المستخدم</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>

              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleLogout()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200/70 bg-rose-50/70 px-4 py-2.5 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100/80 dark:border-rose-500/25 dark:bg-rose-950/25 dark:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
                <span>{signingOut ? 'جاري تسجيل الخروج...' : 'تسجيل الخروج'}</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Admin Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
            <div
              className="fixed inset-0 bg-dark/60 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <div className="fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-surface shadow-2xl dark:bg-dark-surface">
              <div className="flex h-16 items-center justify-between border-b border-primary/10 px-4 dark:border-white/[0.07]">
                <BrandLogo size="sm" linkTo="/admin" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-dark/70 hover:bg-primary-50 dark:text-white/70"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4">
                {renderLinks()}
                <div className="space-y-2.5 border-t border-primary/10 pt-4 dark:border-white/[0.07]">
                  <Link
                    to="/dashboard"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary/15 px-3 py-2 text-xs font-bold text-dark dark:border-white/10 dark:text-white"
                  >
                    <span>تطبيق المستخدم</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 dark:bg-rose-950/30 dark:text-rose-300"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-primary/[0.08] bg-surface/85 px-4 backdrop-blur-xl sm:h-20 sm:px-6 lg:px-8 dark:border-white/[0.06] dark:bg-dark-surface/85">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="فتح قائمة الإدارة"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/15 bg-background text-dark lg:hidden dark:border-white/10 dark:bg-dark-elevated dark:text-white"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg font-extrabold text-dark sm:text-xl dark:text-white">
                  {pageTitle}
                </h1>
                <p className="hidden text-[11px] text-dark/50 sm:block dark:text-white/50">
                  مركز إدارة منصة تذكير • توقيت القاهرة (Africa/Cairo)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Badge variant={isSuperAdmin ? 'accent' : 'primary'} className="hidden sm:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{getRoleLabel(role)}</span>
              </Badge>
              <ThemeToggle />
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
