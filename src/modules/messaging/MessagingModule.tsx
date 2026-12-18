import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Image as ImageIcon, Search, Send, ShoppingBag } from 'lucide-react';
import {
  Avatar,
  DemoNoticeBanner,
  SmartImage,
  TopBar,
} from '../../components/shared/AppUI';
import { ASSET_IMAGES } from '../../data/demoData';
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
        title={pickText(lang, 'Kotak Masuk', 'Inbox')}
        subtitle={pickText(lang, 'Percakapan Sosial & Market', 'Social & Market Messages')}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={pickText(lang, 'Cari percakapan atau penjual...', 'Search chats or sellers...')}
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl crystal-glass text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {filtered.map((conv) => {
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
                className="w-full rounded-2xl crystal-glass hover:bg-white/[0.07] p-3.5 flex items-center gap-3.5 text-left transition-colors"
              >
                <Avatar user={partner} size="md" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white truncate">
                      {partner?.name ?? 'Pengguna JIVLAY'}
                    </p>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {lastMsg?.timestamp ?? 'Baru'}
                    </span>
                  </div>
                  {conv.contextLabel && (
                    <p className="text-[11px] text-violet-300 truncate">{conv.contextLabel}</p>
                  )}
                  <p className="text-xs text-slate-300 truncate">
                    {lastMsg ? lastMsg.text || '[Lampiran Foto]' : 'Mulai percakapan demo...'}
                  </p>
                </div>
                {conv.unreadCount > 0 && (
                  <span className="min-w-[22px] h-[22px] px-1.5 rounded-full aurora-cta text-[11px] font-bold text-white flex items-center justify-center font-mono-num">
                    {conv.unreadCount}
                  </span>
                )}
              </button>
            );
          })}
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
    products,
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
        <TopBar title={pickText(lang, 'Ruang Percakapan', 'Chat Room')} />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-6 text-center text-sm text-slate-400">
          {pickText(lang, 'Percakapan tidak ditemukan.', 'Conversation not found.')}
        </div>
      </div>
    );
  }

  const partner = users[conversation.participantId];
  const linkedProduct = conversation.productId
    ? products.find((p) => p.id === conversation.productId)
    : undefined;
  const canMsg = partner ? canViewerMessageUser(partner.id) : true;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    if (!canMsg) {
      showToast(pickText(lang, 'Pengiriman pesan diblokir oleh pengaturan privasi.', 'Messaging blocked by privacy settings.'));
      return;
    }
    sendChatMessage(conversation.id, draft);
    setDraft('');
  };

  const handleAttachPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    sendChatMessage(conversation.id, pickText(lang, 'Mengirim lampiran foto', 'Sent a photo attachment'), url);
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden">
      <TopBar
        title={partner?.name ?? pickText(lang, 'Percakapan', 'Chat')}
        subtitle={conversation.contextLabel ?? `@${partner?.username ?? 'user'}`}
        rightSlot={
          partner && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigate({ screen: 'profile-other', params: { userId: partner.id } })}
                className="min-h-[38px] px-2 bg-transparent text-xs font-semibold text-white hover:opacity-80"
              >
                {pickText(lang, 'Profil', 'Profile')}
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    screen: 'settings-report',
                    params: { targetType: 'user', targetId: partner.id, targetTitle: partner.name },
                  })
                }
                aria-label={pickText(lang, 'Laporkan akun', 'Report account')}
                className="min-w-[36px] min-h-[38px] flex items-center justify-center text-rose-200 hover:text-rose-100"
              >
                <Flag className="w-4 h-4" />
              </button>
            </div>
          )
        }
      />

      <div className="scroll-area flex-1 pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe w-full space-y-3">
        {linkedProduct && (
          <button
            type="button"
            onClick={() => navigate({ screen: 'market-detail', params: { productId: linkedProduct.id } })}
            className="px-4 py-2.5 rounded-2xl crystal-glass flex items-center gap-3 text-left w-full"
          >
            <SmartImage src={linkedProduct.images[0]} alt={linkedProduct.title} className="w-10 h-10 rounded-lg object-cover shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{linkedProduct.title}</p>
              <p className="text-[11px] text-violet-300 flex items-center gap-1">
                <ShoppingBag className="w-3 h-3" />
                <span>Lihat produk di Market</span>
              </p>
            </div>
          </button>
        )}
        <DemoNoticeBanner compact text="Pesan teks & lampiran foto ini adalah simulasi chat lokal." />

        {displayedMessages.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-8">
            Belum ada pesan. Kirim pesan pertama Anda di bawah.
          </p>
        ) : (
          displayedMessages.map((msg) => {
            const isMe = msg.senderId === currentUser.id || msg.senderId === 'user-me';
            return (
              <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] sm:max-w-md rounded-2xl p-3 space-y-2 ${
                    isMe
                      ? 'aurora-cta text-white rounded-br-sm'
                      : 'crystal-glass text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {msg.imageUrl && (
                    <SmartImage
                      src={msg.imageUrl}
                      alt="Lampiran foto chat"
                      className="w-full max-h-56 rounded-xl object-cover"
                    />
                  )}
                  {msg.text && <p className="text-sm leading-relaxed">{msg.text}</p>}
                  <p className={`text-[10px] text-right ${isMe ? 'text-white/75' : 'text-slate-400'}`}>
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
            aria-label="Lampirkan foto perangkat"
            className="min-w-[44px] min-h-[44px] rounded-xl crystal-glass flex items-center justify-center text-slate-200 hover:bg-white/[0.08]"
          >
            <ImageIcon className="w-5 h-5 text-violet-300" />
          </button>
          <button
            type="button"
            onClick={() => sendChatMessage(conversation.id, 'Foto kondisi produk (Contoh Demo)', ASSET_IMAGES.headphones)}
            className="hidden sm:flex min-h-[44px] px-3 rounded-xl crystal-glass items-center text-xs text-slate-300 hover:text-white whitespace-nowrap"
          >
            + Foto Demo
          </button>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Tulis pesan demo..."
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
          <button
            type="submit"
            aria-label="Kirim pesan"
            className="min-w-[44px] min-h-[44px] rounded-xl aurora-cta text-white flex items-center justify-center"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
