import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Shield,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { SupabaseConfigBanner } from '@/components/common/SupabaseConfigBanner';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useUnreadNotificationsCount } from '@/features/notifications/hooks/useNotifications';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/utils/cn';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  badgeCount?: number;
}

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'لوحة التحكم',
  '/lectures': 'المحاضرات',
  '/calendar': 'التقويم والجدول',
  '/notifications': 'التذكيرات والإشعارات',
  '/profile': 'الملف الشخصي',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ت';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

export function DashboardLayout() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const unreadCount = useUnreadNotificationsCount();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  const navItems: NavItem[] = [
    { label: 'لوحة التحكم', to: '/dashboard', icon: LayoutDashboard },
    { label: 'التقويم والجدول', to: '/calendar', icon: CalendarDays },
    { label: 'المحاضرات', to: '/lectures', icon: BookOpen },
    {
      label: 'الإشعارات والتذكيرات',
      to: '/notifications',
      icon: Bell,
      badgeCount: unreadCount,
    },
    { label: 'الملف الشخصي', to: '/profile', icon: User },
  ];

  const displayName =
    profile?.full_name ||
    (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
    user?.email?.split('@')[0] ||
    'مستخدم تذكير';

  const displayEmail = profile?.email || user?.email || '';
  const pageTitle = location.pathname.startsWith('/lectures/')
    ? 'تفاصيل المحاضرة'
    : PAGE_TITLES[location.pathname] ?? 'تذكير';

  useEffect(() => {
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleLogout = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/lectures?q=${encodeURIComponent(q)}` : '/lectures');
  };

  const renderNavLinks = () => (
    <nav aria-label="القائمة الرئيسية" className="space-y-1.5">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'group flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold transition-all duration-200',
                isActive
                  ? 'bg-brand-gradient text-white shadow-glow'
                  : 'text-dark/70 hover:bg-primary-50/90 hover:text-primary dark:text-white/75 dark:hover:bg-white/[0.06] dark:hover:text-lavender',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      'h-5 w-5 transition-transform duration-200 group-hover:scale-105',
                      isActive ? 'text-white' : 'text-dark/50 group-hover:text-primary dark:text-white/50 dark:group-hover:text-lavender',
                    )}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span
                    className={cn(
                      'flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold',
                      isActive
                        ? 'bg-white text-primary'
                        : 'bg-accent text-dark',
                    )}
                  >
                    {item.badgeCount > 99 ? '99+' : item.badgeCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background text-dark dark:bg-dark-bg dark:text-white flex flex-col">
      <OfflineBanner />
      <SupabaseConfigBanner />

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-[272px] lg:flex-col lg:border-l lg:border-primary/[0.08] lg:bg-surface lg:dark:border-white/[0.06] lg:dark:bg-dark-surface">
          <div className="flex h-20 items-center border-b border-primary/[0.08] px-6 dark:border-white/[0.06]">
            <BrandLogo size="sm" showTagline linkTo="/dashboard" />
          </div>

          <div className="flex flex-1 flex-col justify-between p-4">
            {renderNavLinks()}

            <div className="space-y-3 pt-6">
              <div className="rounded-2xl border border-primary/15 bg-gradient-to-br from-primary-50/90 via-surface to-accent-soft/40 p-4 dark:border-white/[0.07] dark:from-dark-elevated dark:via-dark-elevated/90 dark:to-primary/15">
                <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold text-primary dark:text-lavender">
                  <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>التذكيرات الذكية نشطة</span>
                </div>
                <p className="text-xs leading-relaxed text-dark/65 dark:text-white/65">
                  اضبط أوقات التنبيه قبل المحاضرة وفعّل إشعارات جهازك من مركز الإشعارات.
                </p>
                <Link
                  to="/notifications"
                  className="mt-2.5 inline-block text-xs font-extrabold text-primary hover:underline dark:text-accent"
                >
                  إدارة التذكيرات ←
                </Link>
              </div>

              {isAdmin && (
                <Link
                  to="/admin"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-primary/25 bg-primary-50/90 px-4 py-2.5 text-xs font-extrabold text-primary transition-colors hover:bg-primary hover:text-white dark:border-lavender/30 dark:bg-primary/20 dark:text-lavender dark:hover:bg-primary dark:hover:text-white"
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  <span>لوحة إدارة المنصة</span>
                </Link>
              )}

              <button
                type="button"
                onClick={handleLogout}
                disabled={isSigningOut}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200/70 bg-rose-50/70 px-4 py-3 text-sm font-bold text-rose-600 transition-colors hover:bg-rose-100/80 disabled:opacity-60 dark:border-rose-500/20 dark:bg-rose-950/25 dark:text-rose-300 dark:hover:bg-rose-950/45"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{isSigningOut ? 'جاري تسجيل الخروج...' : 'تسجيل الخروج'}</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="القائمة الجانبية"
          >
            <div
              className="fixed inset-0 bg-dark/60 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-surface shadow-2xl dark:bg-dark-surface">
              <div className="flex h-16 items-center justify-between border-b border-primary/10 px-4 dark:border-white/[0.07]">
                <BrandLogo size="sm" linkTo="/dashboard" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-dark/70 hover:bg-primary-50 dark:text-white/70 dark:hover:bg-white/[0.06]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-1 flex-col justify-between overflow-y-auto p-4">
                {renderNavLinks()}

                <div className="space-y-3 border-t border-primary/10 pt-4 dark:border-white/[0.07]">
                  <ThemeToggle showLabel className="w-full justify-center" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isSigningOut}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-600 dark:border-rose-500/25 dark:bg-rose-950/30 dark:text-rose-300"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{isSigningOut ? 'جاري الخروج...' : 'تسجيل الخروج'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Refined Top Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-primary/[0.08] bg-surface/85 px-4 backdrop-blur-xl sm:h-20 sm:px-6 lg:px-8 dark:border-white/[0.06] dark:bg-dark-surface/85">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="فتح القائمة"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/15 bg-background text-dark hover:bg-primary-50 lg:hidden dark:border-white/10 dark:bg-dark-elevated dark:text-white"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div>
                <h1 className="text-lg font-extrabold text-dark sm:text-xl dark:text-white">
                  {pageTitle}
                </h1>
                <p className="hidden text-[11px] font-medium text-dark/50 sm:block dark:text-white/50">
                  تذكير — جدولك.. في موعده
                </p>
              </div>
            </div>

            {/* Quick Search Bar (Desktop) */}
            <form
              onSubmit={handleQuickSearchSubmit}
              className="relative hidden max-w-sm flex-1 md:block"
            >
              <Search
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dark/40 dark:text-white/40"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="ابحث في محاضراتك..."
                aria-label="بحث سريع في المحاضرات"
                className="h-10 w-full rounded-2xl border border-primary/10 bg-background/80 pr-10 pl-4 text-xs font-medium text-dark placeholder:text-dark/40 transition-colors focus:border-primary/40 focus:bg-surface focus:outline-none dark:border-white/[0.08] dark:bg-dark-elevated/80 dark:text-white dark:placeholder:text-white/40 dark:focus:border-lavender/40"
              />
            </form>

            {/* Right Controls: Bell + Theme + User Pill */}
            <div className="flex items-center gap-2 sm:gap-2.5">
              <Link
                to="/notifications"
                aria-label="مركز الإشعارات"
                title="مركز الإشعارات"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-primary/15 bg-surface text-dark transition-all hover:border-primary/35 hover:bg-primary-50/70 dark:border-white/[0.09] dark:bg-dark-elevated/80 dark:text-white dark:hover:border-lavender/40"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -left-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-extrabold text-white ring-2 ring-surface dark:bg-accent dark:text-dark dark:ring-dark-surface">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              <ThemeToggle className="hidden sm:inline-flex" />

              {/* Profile Dropdown */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2.5 rounded-2xl border border-primary/15 bg-background/80 py-1.5 pl-3 pr-2 transition-colors hover:border-primary/35 hover:bg-primary-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:border-white/[0.09] dark:bg-dark-elevated/80 dark:hover:border-lavender/40"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-gradient text-xs font-extrabold text-white shadow-soft">
                    {getInitials(displayName)}
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="max-w-[130px] truncate text-xs font-bold text-dark dark:text-white">
                      {displayName}
                    </p>
                    <p className="max-w-[130px] truncate text-[10px] text-dark/50 dark:text-white/50">
                      {displayEmail}
                    </p>
                  </div>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 text-dark/50 transition-transform duration-200 dark:text-white/50',
                      profileMenuOpen && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 mt-2 w-64 rounded-2xl border border-primary/15 bg-surface p-2 shadow-card dark:border-white/[0.09] dark:bg-dark-surface"
                  >
                    <div className="border-b border-primary/10 px-3 py-2.5 dark:border-white/[0.07]">
                      <p className="truncate text-sm font-bold text-dark dark:text-white">
                        {displayName}
                      </p>
                      <p className="truncate text-xs text-dark/55 dark:text-white/55" dir="ltr">
                        {displayEmail}
                      </p>
                    </div>

                    <div className="py-1.5 space-y-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => navigate('/profile')}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-dark/80 transition-colors hover:bg-primary-50 hover:text-primary dark:text-white/85 dark:hover:bg-white/[0.06] dark:hover:text-lavender"
                      >
                        <User className="h-4 w-4" />
                        <span>الملف الشخصي</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => navigate('/notifications')}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-dark/80 transition-colors hover:bg-primary-50 hover:text-primary dark:text-white/85 dark:hover:bg-white/[0.06] dark:hover:text-lavender"
                      >
                        <span className="flex items-center gap-2.5">
                          <Bell className="h-4 w-4" />
                          <span>التذكيرات والإشعارات</span>
                        </span>
                        {unreadCount > 0 && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-white">
                            {unreadCount}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleTheme}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-dark/80 transition-colors hover:bg-primary-50 hover:text-primary dark:text-white/85 dark:hover:bg-white/[0.06] dark:hover:text-lavender"
                      >
                        {isDark ? (
                          <Sun className="h-4 w-4 text-accent" />
                        ) : (
                          <Moon className="h-4 w-4 text-primary" />
                        )}
                        <span>{isDark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}</span>
                      </button>
                    </div>

                    <div className="border-t border-primary/10 pt-1.5 dark:border-white/[0.07]">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        disabled={isSigningOut}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>{isSigningOut ? 'جاري الخروج...' : 'تسجيل الخروج'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="التنقل السريع للجوال"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-primary/10 bg-surface/95 px-2 py-2 backdrop-blur-xl lg:hidden dark:border-white/[0.08] dark:bg-dark-surface/95"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition-colors',
                isActive ? 'text-primary dark:text-lavender' : 'text-dark/55 dark:text-white/55',
              )
            }
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>الرئيسية</span>
          </NavLink>

          <NavLink
            to="/calendar"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition-colors',
                isActive ? 'text-primary dark:text-lavender' : 'text-dark/55 dark:text-white/55',
              )
            }
          >
            <CalendarDays className="h-5 w-5" />
            <span>التقويم</span>
          </NavLink>

          <NavLink
            to="/lectures"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition-colors',
                isActive ? 'text-primary dark:text-lavender' : 'text-dark/55 dark:text-white/55',
              )
            }
          >
            <BookOpen className="h-5 w-5" />
            <span>المحاضرات</span>
          </NavLink>

          <NavLink
            to="/notifications"
            className={({ isActive }) =>
              cn(
                'relative flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-bold transition-colors',
                isActive ? 'text-primary dark:text-lavender' : 'text-dark/55 dark:text-white/55',
              )
            }
          >
            <span className="relative">
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -left-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-extrabold text-white dark:bg-accent dark:text-dark">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </span>
            <span>الإشعارات</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
