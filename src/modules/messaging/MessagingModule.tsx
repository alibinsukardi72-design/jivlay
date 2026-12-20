import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Image as ImageIcon, Search, Send } from 'lucide-react';
import {
  Avatar,
  DemoNoticeBanner,
  SmartImage,
  TopBar,
} from '../../components/shared/AppUI';
import { pickText } from '../../i18n/translations';
import { isFirebaseReady, subscribeChatRoomMessages } from '../../services/firebaseService';
import { useApp } from '../../state/AppContext';
import { ChatMessage } from '../../types/jivlay';

export const InboxScreen: React.FC = () => {
  const { conversations, users, navigate, markConversationRead, settings } = useApp();
  const lang = settings.language;
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      const partner = users[c.participantId];
      if (settings.blockedUserIds.includes(c.participantId)) return false;
      if (!q) return true;
      return (
        partner?.name.toLowerCase().includes(q) ||
        c.contextLabel?.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
      );
    });
  }, [conversations, search, settings.blockedUserIds, users]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Kotak Masuk', 'Inbox', 'صندوق الوارد')}
        subtitle={pickText(lang, 'Percakapan Sosial & Layanan', 'Social & Service Messages', 'الرسائل الاجتماعية والخدمات')}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={pickText(lang, 'Cari percakapan...', 'Search conversations...', 'ابحث في المحادثات...')}
            className="w-full min-h-[44px] ps-10 pe-4 rounded-xl crystal-glass text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {filtered.length === 0 ? (
            <div className="col-span-full rounded-2xl crystal-glass p-6 text-center text-sm text-slate-400">
              {pickText(lang, 'Belum ada percakapan.', 'No conversations yet.', 'لا توجد محادثات بعد.')}
            </div>
          ) : (
            filtered.map((conv) => {
              const partner = users[conv.participantId];
              const lastMsg = conv.messages[conv.messages.length - 1];
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    markConversationRead(conv.id);
                    navigate({ screen: 'chat-room', params: { conversationId: conv.id } });
                  }}
                  className="w-full rounded-2xl crystal-glass hover:bg-white/[0.07] p-3.5 flex items-center gap-3.5 text-start transition-colors"
                >
                  <Avatar user={partner} size="md" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white truncate">
                        {partner?.name ?? pickText(lang, 'Pengguna JIVLAY', 'JIVLAY User', 'مستخدم JIVLAY')}
                      </p>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {lastMsg?.timestamp ?? pickText(lang, 'Baru', 'New', 'جديد')}
                      </span>
                    </div>
                    {conv.contextLabel && (
                      <p className="text-[11px] text-violet-300 truncate">{conv.contextLabel}</p>
                    )}
                    <p className="text-xs text-slate-300 truncate">
                      {lastMsg
                        ? lastMsg.text || pickText(lang, '[Lampiran Foto]', '[Photo Attachment]', '[مرفق صورة]')
                        : pickText(lang, 'Mulai percakapan...', 'Start a conversation...', 'ابدأ محادثة...')}
                    </p>
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full aurora-cta text-[11px] font-bold text-white flex items-center justify-center font-mono-num">
                      {conv.unreadCount}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export const ChatRoomScreen: React.FC<{ conversationId: string }> = ({ conversationId }) => {
  const {
    conversations,
    currentUser,
    firebaseUid,
    users,
    settings,
    canViewerMessageUser,
    sendChatMessage,
    markConversationRead,
    navigate,
    showToast,
  } = useApp();
  const lang = settings.language;

  const conversation = conversations.find((c) => c.id === conversationId);
  const [draft, setDraft] = useState('');
  const [remoteMessages, setRemoteMessages] = useState<ChatMessage[]>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const isRemoteChat = Boolean(firebaseUid && isFirebaseReady() && conversationId.startsWith('chat_'));

  useEffect(() => {
    markConversationRead(conversationId);
  }, [conversationId, markConversationRead]);

  useEffect(() => {
    if (!isRemoteChat) {
      setRemoteMessages([]);
      return;
    }
    return subscribeChatRoomMessages(conversationId, (msgs) => {
      setRemoteMessages(msgs);
    });
  }, [conversationId, isRemoteChat]);

  const displayedMessages = isRemoteChat ? remoteMessages : (conversation?.messages ?? []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayedMessages.length]);

  if (!conversation) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title={pickText(lang, 'Ruang Percakapan', 'Chat Room', 'غرفة المحادثة')} />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-6 text-center text-sm text-slate-400">
          {pickText(lang, 'Percakapan tidak ditemukan.', 'Conversation not found.', 'لم يتم العثور على المحادثة.')}
        </div>
      </div>
    );
  }

  const partner = users[conversation.participantId];
  const canMsg = partner ? canViewerMessageUser(partner.id) : true;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    if (!canMsg) {
      showToast(
        pickText(
          lang,
          'Pengiriman pesan diblokir oleh pengaturan privasi.',
          'Messaging blocked by privacy settings.',
          'تم حظر إرسال الرسائل حسب إعدادات الخصوصية.'
        )
      );
      return;
    }
    sendChatMessage(conversation.id, draft);
    setDraft('');
  };

  const handleAttachPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    sendChatMessage(
      conversation.id,
      pickText(lang, 'Mengirim lampiran foto', 'Sent a photo attachment', 'تم إرسال مرفق صورة'),
      url
    );
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden">
      <TopBar
        title={partner?.name ?? pickText(lang, 'Percakapan', 'Chat', 'محادثة')}
        subtitle={conversation.contextLabel ?? `@${partner?.username ?? 'user'}`}
        rightSlot={
          partner && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigate({ screen: 'profile-other', params: { userId: partner.id } })}
                className="min-h-[38px] px-2 bg-transparent text-xs font-semibold text-white hover:opacity-80"
              >
                {pickText(lang, 'Profil', 'Profile', 'الملف الشخصي')}
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    screen: 'settings-report',
                    params: { targetType: 'user', targetId: partner.id, targetTitle: partner.name },
                  })
                }
                aria-label={pickText(lang, 'Laporkan akun', 'Report account', 'الإبلاغ عن الحساب')}
                className="min-w-[36px] min-h-[38px] flex items-center justify-center text-rose-200 hover:text-rose-100"
              >
                <Flag className="w-4 h-4" />
              </button>
            </div>
          )
        }
      />

      <div className="scroll-area flex-1 pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe w-full space-y-3">
        <DemoNoticeBanner
          compact
          text={pickText(
            lang,
            'Pesan teks & lampiran foto disimpan pada sesi Anda.',
            'Text messages and photo attachments are saved for your session.',
            'تُحفظ الرسائل النصية ومرفقات الصور في جلستك.'
          )}
        />

        {displayedMessages.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-8">
            {pickText(
              lang,
              'Belum ada pesan. Kirim pesan pertama Anda di bawah.',
              'No messages yet. Send your first message below.',
              'لا توجد رسائل بعد. أرسل أول رسالة أدناه.'
            )}
          </p>
        ) : (
          displayedMessages.map((msg) => {
            const isMe = msg.senderId === currentUser.id || msg.senderId === 'user-me';
            return (
              <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] sm:max-w-md rounded-2xl p-3 space-y-2 ${
                    isMe
                      ? 'aurora-cta text-white rounded-be-sm'
                      : 'crystal-glass text-slate-100 rounded-bs-sm'
                  }`}
                >
                  {msg.imageUrl && (
                    <SmartImage
                      src={msg.imageUrl}
                      alt={pickText(lang, 'Lampiran foto chat', 'Chat photo attachment', 'مرفق صورة المحادثة')}
                      className="w-full max-h-56 rounded-xl object-cover"
                    />
                  )}
                  {msg.text && <p className="text-sm leading-relaxed">{msg.text}</p>}
                  <p className={`text-[10px] text-end ${isMe ? 'text-white/75' : 'text-slate-400'}`}>
                    {msg.timestamp}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSend}
        className="sticky bottom-0 pb-safe pl-safe pr-safe border-t border-white/[0.10] crystal-surface px-3.5 py-2.5"
      >
        <div className="w-full flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleAttachPhoto}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label={pickText(lang, 'Lampirkan foto perangkat', 'Attach photo from device', 'إرفاق صورة من الجهاز')}
            className="min-w-[44px] min-h-[44px] rounded-xl crystal-glass flex items-center justify-center text-slate-200 hover:bg-white/[0.08]"
          >
            <ImageIcon className="w-5 h-5 text-violet-300" />
          </button>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={pickText(lang, 'Tulis pesan...', 'Write a message...', 'اكتب رسالة...')}
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
          <button
            type="submit"
            aria-label={pickText(lang, 'Kirim pesan', 'Send message', 'إرسال الرسالة')}
            className="min-w-[44px] min-h-[44px] rounded-xl aurora-cta text-white flex items-center justify-center"
          >
            <Send className={`w-4 h-4 ${lang === 'ar' ? '-scale-x-100' : ''}`} />
          </button>
        </div>
      </form>
    </div>
  );
};
