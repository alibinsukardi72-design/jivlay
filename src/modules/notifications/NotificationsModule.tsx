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
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title={pickText(lang, 'Notifikasi', 'Notifications', 'الإشعارات')}
        subtitle={pickText(lang, 'Aktivitas Sosial & Mobility', 'Social & Mobility Activity', 'النشاط الاجتماعي والتنقل')}
        rightSlot={
          <button
            type="button"
            onClick={markAllNotificationsRead}
            aria-label={pickText(lang, 'Tandai semua dibaca', 'Mark all as read', 'تحديد الكل كمقروء')}
            className="min-h-[38px] px-2 bg-transparent text-xs font-medium text-violet-300 hover:text-white flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4" />
            <span className="hidden sm:inline">
              {pickText(lang, 'Tandai Dibaca', 'Mark Read', 'تحديد كمقروء')}
            </span>
          </button>
        }
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        <div role="tablist" className="grid grid-cols-3 border-b border-white/[0.10]">
          {[
            { id: 'semua' as const, label: pickText(lang, 'Semua', 'All', 'الكل') },
            { id: 'sosial' as const, label: pickText(lang, 'Sosial', 'Social', 'اجتماعي') },
            { id: 'mobility' as const, label: pickText(lang, 'Mobility', 'Mobility', 'التنقل') },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[44px] px-2 text-xs font-semibold border-b-2 transition-colors ${
                  active ? 'border-violet-400 text-white' : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-white/[0.10]">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-400">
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
                  className="w-full px-4 py-3.5 flex items-start gap-3 text-start bg-[#080a1c] hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors"
                >
                  <div className="relative mt-0.5 shrink-0">
                    <Icon className={`w-5 h-5 ${item.isRead ? 'text-slate-400' : 'text-violet-300'}`} />
                    {!item.isRead && (
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-violet-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm break-words leading-snug ${item.isRead ? 'font-medium text-slate-200' : 'font-semibold text-white'}`}>
                        {item.title}
                      </p>
                      <span className="text-[11px] text-slate-400 shrink-0">{item.timestamp}</span>
                    </div>
                    <p className="text-xs text-slate-300 break-words leading-relaxed">{item.body}</p>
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
      <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
        <TopBar title={pickText(lang, 'Detail Notifikasi', 'Notification Details', 'تفاصيل الإشعار')} />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+53px)] p-6 text-center text-sm text-slate-400">
          {pickText(lang, 'Notifikasi tidak ditemukan.', 'Notification not found.', 'لم يتم العثور على الإشعار.')}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title={pickText(lang, 'Detail Notifikasi', 'Notification Details', 'تفاصيل الإشعار')}
        subtitle={notif.timestamp}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        <div className="px-4 sm:px-6 py-5 space-y-3 border-b border-white/[0.10]">
          <Bell className="w-5 h-5 text-violet-300" />
          <p className="text-xs text-violet-300">
            {pickText(lang, 'Kategori', 'Category', 'الفئة')}:{' '}
            {notif.category === 'sosial'
              ? pickText(lang, 'Sosial', 'Social', 'اجتماعي')
              : pickText(lang, 'Mobility', 'Mobility', 'التنقل')}
          </p>
          <h2 className="font-display text-lg font-bold text-white break-words">{notif.title}</h2>
          <p className="text-sm text-slate-300 leading-relaxed break-words">{notif.detailText}</p>
        </div>

        {notif.targetRoute && (
          <div className="px-4 sm:px-6 py-4">
            <button
              type="button"
              onClick={() => navigate(notif.targetRoute!)}
              className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold"
            >
              {pickText(lang, 'Buka Halaman Terkait', 'Open Related Screen', 'فتح الصفحة ذات الصلة')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
