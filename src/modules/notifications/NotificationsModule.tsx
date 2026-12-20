import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, Compass, Heart } from 'lucide-react';
import { TopBar } from '../../components/shared/AppUI';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { NotificationCategory } from '../../types/jivlay';

export const NotificationsScreen: React.FC = () => {
  const { notifications, markNotificationRead, markAllNotificationsRead, navigate, settings } = useApp();
  const lang = settings.language;
  const [filter, setFilter] = useState<'semua' | NotificationCategory>('semua');

  const filtered = useMemo(
    () =>
      filter === 'semua'
        ? notifications
        : notifications.filter((n) => n.category === filter),
    [filter, notifications]
  );

  const iconForCategory = (cat: NotificationCategory) => {
    switch (cat) {
      case 'sosial':
        return Heart;
      case 'mobility':
        return Compass;
    }
  };

  const labelForCategory = (cat: NotificationCategory) => {
    switch (cat) {
      case 'sosial':
        return pickText(lang, 'Sosial', 'Social', 'اجتماعي');
      case 'mobility':
        return pickText(lang, 'Mobility', 'Mobility', 'التنقل');
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Notifikasi', 'Notifications', 'الإشعارات')}
        subtitle={pickText(lang, 'Aktivitas Sosial & Mobility', 'Social & Mobility Activity', 'النشاط الاجتماعي والتنقل')}
        rightSlot={
          <button
            type="button"
            onClick={markAllNotificationsRead}
            aria-label={pickText(lang, 'Tandai semua dibaca', 'Mark all as read', 'تحديد الكل كمقروء')}
            className="min-h-[38px] px-2 bg-transparent text-xs font-medium text-violet-200 hover:text-white flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4" />
            <span className="hidden sm:inline">
              {pickText(lang, 'Tandai Dibaca', 'Mark Read', 'تحديد كمقروء')}
            </span>
          </button>
        }
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'semua' as const, label: pickText(lang, 'Semua', 'All', 'الكل') },
            { id: 'sosial' as const, label: pickText(lang, 'Sosial', 'Social', 'اجتماعي') },
            { id: 'mobility' as const, label: pickText(lang, 'Mobility', 'Mobility', 'التنقل') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap ${
                filter === tab.id ? 'aurora-cta text-white font-semibold' : 'crystal-glass text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {filtered.length === 0 ? (
            <div className="col-span-full rounded-2xl crystal-glass p-6 text-center text-sm text-slate-400">
              {pickText(lang, 'Belum ada notifikasi.', 'No notifications yet.', 'لا توجد إشعارات بعد.')}
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = iconForCategory(item.category);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(item.id);
                    navigate({ screen: 'notification-detail', params: { notificationId: item.id } });
                  }}
                  className={`w-full rounded-2xl p-4 flex items-start gap-3.5 text-start transition-colors ${
                    item.isRead
                      ? 'crystal-glass opacity-85 hover:opacity-100'
                      : 'crystal-glass aurora-border-glow'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-white/[0.08] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-violet-300" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                      <span className="text-[11px] text-slate-400 shrink-0">{item.timestamp}</span>
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-2">{item.body}</p>
                    <p className="text-[11px] text-slate-500">
                      {labelForCategory(item.category)} ·{' '}
                      {item.isRead
                        ? pickText(lang, 'Sudah dibaca', 'Read', 'مقروء')
                        : pickText(lang, 'Belum dibaca', 'Unread', 'غير مقروء')}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export const NotificationDetailScreen: React.FC<{ notificationId: string }> = ({
  notificationId,
}) => {
  const { notifications, navigate, settings } = useApp();
  const lang = settings.language;
  const notif = notifications.find((n) => n.id === notificationId);

  if (!notif) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title={pickText(lang, 'Detail Notifikasi', 'Notification Details', 'تفاصيل الإشعار')} />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-6 text-center text-sm text-slate-400">
          {pickText(lang, 'Notifikasi tidak ditemukan.', 'Notification not found.', 'لم يتم العثور على الإشعار.')}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Detail Notifikasi', 'Notification Details', 'تفاصيل الإشعار')}
        subtitle={notif.timestamp}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-4">
        <div className="rounded-2xl crystal-glass p-5 space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-violet-500/20 border border-violet-400/30 flex items-center justify-center">
            <Bell className="w-5 h-5 text-violet-300" />
          </div>
          <p className="text-xs text-violet-300">
            {pickText(lang, 'Kategori', 'Category', 'الفئة')}:{' '}
            {notif.category === 'sosial'
              ? pickText(lang, 'Sosial', 'Social', 'اجتماعي')
              : pickText(lang, 'Mobility', 'Mobility', 'التنقل')}
          </p>
          <h2 className="font-display text-lg font-bold text-white">{notif.title}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">{notif.detailText}</p>
        </div>

        {notif.targetRoute && (
          <button
            type="button"
            onClick={() => navigate(notif.targetRoute!)}
            className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold"
          >
            {pickText(lang, 'Buka Halaman Terkait', 'Open Related Screen', 'فتح الصفحة ذات الصلة')}
          </button>
        )}
      </div>
    </div>
  );
};
