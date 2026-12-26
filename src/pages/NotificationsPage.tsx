import { useState } from 'react';
import { AlarmClock, Bell, SlidersHorizontal, Smartphone } from 'lucide-react';
import { AlarmSettingsPanel } from '@/features/alarm/components/AlarmSettingsPanel';
import { DevicePushPanel } from '@/features/notifications/components/DevicePushPanel';
import { NotificationHistoryPanel } from '@/features/notifications/components/NotificationHistoryPanel';
import { ReminderSettingsPanel } from '@/features/notifications/components/ReminderSettingsPanel';
import { useUnreadNotificationsCount } from '@/features/notifications/hooks/useNotifications';
import { cn } from '@/utils/cn';

type TabId = 'center' | 'alarm' | 'settings' | 'devices';

export function NotificationsPage() {
  const unreadCount = useUnreadNotificationsCount();
  const [activeTab, setActiveTab] = useState<TabId>('center');

  const tabs: { id: TabId; label: string; icon: typeof Bell; count?: number }[] = [
    { id: 'center', label: 'مركز الإشعارات', icon: Bell, count: unreadCount },
    { id: 'alarm', label: 'إعدادات المنبّه', icon: AlarmClock },
    { id: 'settings', label: 'إعدادات التذكيرات', icon: SlidersHorizontal },
    { id: 'devices', label: 'الأجهزة و Web Push', icon: Smartphone },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-dark dark:text-white">
            التذكيرات الذكية ومركز الإشعارات
          </h2>
          <p className="text-sm text-dark/60 dark:text-white/60">
            تابع تنبيهات محاضراتك، خصّص أوقات التذكير، وأدر الأجهزة المشتركة في إشعارات الويب.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="أقسام الإشعارات"
          className="inline-flex flex-wrap gap-1 rounded-2xl border border-primary/15 bg-surface p-1.5 shadow-soft dark:border-white/[0.08] dark:bg-dark-surface"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all',
                  active
                    ? 'bg-brand-gradient text-white shadow-soft'
                    : 'text-dark/70 hover:bg-primary-50 hover:text-primary dark:text-white/75 dark:hover:bg-white/[0.06] dark:hover:text-lavender',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px]',
                      active ? 'bg-white text-primary' : 'bg-accent text-dark',
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'center' && (
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <NotificationHistoryPanel />
          </div>
          <div className="xl:col-span-5">
            <DevicePushPanel />
          </div>
        </div>
      )}

      {activeTab === 'alarm' && (
        <div className="mx-auto max-w-3xl">
          <AlarmSettingsPanel />
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="mx-auto max-w-3xl">
          <ReminderSettingsPanel />
        </div>
      )}

      {activeTab === 'devices' && (
        <div className="mx-auto max-w-3xl">
          <DevicePushPanel />
        </div>
      )}
    </div>
  );
}
