import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flag,
  Image as ImageIcon,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Search,
  Send,
  ShieldCheck,
  Video,
  VideoOff,
} from 'lucide-react';
import {
  Avatar,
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
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title={pickText(lang, 'Kotak Masuk', 'Inbox', 'صندوق الوارد')}
        subtitle={pickText(lang, 'Percakapan Sosial & Layanan', 'Social & Service Messages', 'الرسائل الاجتماعية والخدمات')}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        <div className="px-4 py-3 border-b border-white/[0.10]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pickText(lang, 'Cari percakapan...', 'Search conversations...', 'ابحث في المحادثات...')}
              className="w-full min-h-[42px] ps-9 pe-3 rounded-md bg-[#080a1c] border border-white/[0.16] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
          </div>
        </div>

        <div className="divide-y divide-white/[0.10]">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-400">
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
                  className="w-full px-4 py-3.5 flex items-center gap-3.5 text-start bg-[#080a1c] hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors"
                >
                  <Avatar user={partner} size="md" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-white break-words leading-snug">
                        {partner?.name ?? pickText(lang, 'Pengguna JIVLAY', 'JIVLAY User', 'مستخدم JIVLAY')}
                      </p>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {lastMsg?.timestamp ?? pickText(lang, 'Baru', 'New', 'جديد')}
                      </span>
                    </div>
                    {conv.contextLabel && (
                      <p className="text-[11px] text-violet-300 break-words">{conv.contextLabel}</p>
                    )}
                    <p className="text-xs text-slate-300 break-words leading-relaxed">
                      {lastMsg
                        ? lastMsg.text || pickText(lang, '[Lampiran Foto]', '[Photo Attachment]', '[مرفق صورة]')
                        : pickText(lang, 'Mulai percakapan...', 'Start a conversation...', 'ابدأ محادثة...')}
                    </p>
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-violet-700 text-[11px] font-bold text-white flex items-center justify-center font-mono-num shrink-0">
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

  // In-app private call state (phone number stays strictly hidden)
  const [activeCallMode, setActiveCallMode] = useState<'voice' | 'video' | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [micMuted, setMicMuted] = useState(false);
  const [camEnabled, setCamEnabled] = useState(true);
  const [callError, setCallError] = useState('');
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const callStreamRef = useRef<MediaStream | null>(null);

  const stopCallMedia = () => {
    if (callStreamRef.current) {
      callStreamRef.current.getTracks().forEach((track) => track.stop());
      callStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  };

  const endCall = () => {
    stopCallMedia();
    setActiveCallMode(null);
    setCallSeconds(0);
    setMicMuted(false);
    setCamEnabled(true);
    setCallError('');
  };

  const startCall = async (mode: 'voice' | 'video') => {
    setActiveCallMode(mode);
    setCallSeconds(0);
    setMicMuted(false);
    setCamEnabled(mode === 'video');
    setCallError('');
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: mode === 'video',
        });
        callStreamRef.current = stream;
        if (mode === 'video' && localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } else {
        setCallError('Izinkan mikrofon dan kamera pada perangkat Anda untuk terhubung.');
      }
    } catch {
      setCallError(
        mode === 'video'
          ? 'Izinkan akses kamera dan mikrofon untuk panggilan video.'
          : 'Izinkan akses mikrofon untuk panggilan suara.'
      );
    }
  };

  useEffect(() => {
    if (!activeCallMode) return;
    const t = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeCallMode]);

  useEffect(() => {
    return () => {
      stopCallMedia();
    };
  }, []);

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
      <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
        <TopBar title={pickText(lang, 'Ruang Percakapan', 'Chat Room', 'غرفة المحادثة')} />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+53px)] p-6 text-center text-sm text-slate-400">
          {pickText(lang, 'Percakapan tidak ditemukan.', 'Conversation not found.', 'لم يتم العثور على المحادثة.')}
        </div>
      </div>
    );
  }

  const partner = users[conversation.participantId];
  const canMsg = partner ? canViewerMessageUser(partner.id) : true;
  const formattedDuration = `${String(Math.floor(callSeconds / 60)).padStart(2, '0')}:${String(
    callSeconds % 60
  ).padStart(2, '0')}`;

  const toggleMute = () => {
    const next = !micMuted;
    setMicMuted(next);
    callStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleCam = () => {
    const next = !camEnabled;
    setCamEnabled(next);
    callStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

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
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-[#080a1c]">
      <TopBar
        title={partner?.name ?? pickText(lang, 'Percakapan', 'Chat', 'محادثة')}
        subtitle={conversation.contextLabel ?? `@${partner?.username ?? 'user'}`}
        rightSlot={
          partner && (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => void startCall('voice')}
                aria-label={pickText(lang, 'Telepon privat', 'Private voice call', 'مكالمة صوتية خاصة')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md text-cyan-300 hover:bg-white/[0.06]"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void startCall('video')}
                aria-label={pickText(lang, 'Video call privat', 'Private video call', 'مكالمة فيديو خاصة')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-md text-violet-300 hover:bg-white/[0.06]"
              >
                <Video className="w-4 h-4" />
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
                className="min-w-[36px] min-h-[40px] flex items-center justify-center text-rose-300 hover:text-rose-200"
              >
                <Flag className="w-4 h-4" />
              </button>
            </div>
          )
        }
      />

      {/* Full-screen Masked In-App Voice / Video Call Overlay */}
      {activeCallMode && partner && (
        <div className="fixed inset-0 z-50 aurora-global-bg flex flex-col items-center justify-between pt-[calc(var(--safe-top,0px)+2rem)] pb-[calc(var(--safe-bottom,0px)+2.5rem)] px-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="w-4 h-4" />
              <span>Nomor disembunyikan demi privasi</span>
            </span>
            <h2 className="font-display text-2xl font-bold text-white mt-2">{partner.name}</h2>
            <p className="text-sm text-slate-300 font-mono-num">
              {callSeconds === 0
                ? activeCallMode === 'video'
                  ? 'Menghubungkan panggilan video...'
                  : 'Menghubungkan panggilan suara...'
                : formattedDuration}
            </p>
          </div>

          <div className="w-full max-w-sm flex flex-col items-center justify-center gap-4">
            {activeCallMode === 'video' ? (
              <div className="relative w-full aspect-[3/4] max-h-[46vh] rounded-lg overflow-hidden border border-white/[0.15] bg-black flex items-center justify-center">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`w-full h-full object-cover ${camEnabled ? 'opacity-100' : 'opacity-0'}`}
                />
                {!camEnabled && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300">
                    <VideoOff className="w-10 h-10" />
                    <span className="text-xs">Kamera dimatikan</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-full border border-white/[0.16] bg-[#080a1c]">
                <Avatar user={partner} size="xl" />
              </div>
            )}

            {callError && (
              <p className="text-xs text-amber-200 text-center leading-relaxed">{callError}</p>
            )}
          </div>

          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={micMuted ? 'Nyalakan mikrofon' : 'Matikan mikrofon'}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors border ${
                micMuted ? 'bg-amber-900/40 text-amber-100 border-amber-400/50' : 'bg-[#080a1c] border-white/[0.20] text-white'
              }`}
            >
              {micMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>

            {activeCallMode === 'video' && (
              <button
                type="button"
                onClick={toggleCam}
                aria-label={camEnabled ? 'Matikan kamera' : 'Nyalakan kamera'}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors border ${
                  !camEnabled ? 'bg-amber-900/40 text-amber-100 border-amber-400/50' : 'bg-[#080a1c] border-white/[0.20] text-white'
                }`}
              >
                {camEnabled ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
              </button>
            )}

            <button
              type="button"
              onClick={endCall}
              aria-label="Akhiri panggilan"
              className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
          </div>
        </div>
      )}

      <div className="scroll-area flex-1 pt-[calc(var(--safe-top,0px)+53px)] p-4 sm:p-6 w-full space-y-3 bg-[#080a1c]">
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
                  className={`max-w-[80%] sm:max-w-md rounded-lg p-3 space-y-2 ${
                    isMe
                      ? 'bg-violet-700 text-white'
                      : 'bg-[#080a1c] border border-white/[0.16] text-slate-100'
                  }`}
                >
                  {msg.imageUrl && (
                    <SmartImage
                      src={msg.imageUrl}
                      alt={pickText(lang, 'Lampiran foto chat', 'Chat photo attachment', 'مرفق صورة المحادثة')}
                      className="w-full max-h-56 rounded-md object-cover"
                    />
                  )}
                  {msg.text && <p className="text-sm leading-relaxed break-words">{msg.text}</p>}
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
        className="sticky bottom-0 pb-safe border-t border-white/[0.12] jivlay-sticky-bar px-3.5 py-2.5"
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
            className="min-w-[44px] min-h-[44px] rounded-md border border-white/[0.16] bg-[#080a1c] flex items-center justify-center text-slate-200 hover:bg-white/[0.05] shrink-0"
          >
            <ImageIcon className="w-5 h-5 text-violet-300" />
          </button>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={pickText(lang, 'Tulis pesan...', 'Write a message...', 'اكتب رسالة...')}
            className="flex-1 min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.16] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
          <button
            type="submit"
            aria-label={pickText(lang, 'Kirim pesan', 'Send message', 'إرسال الرسالة')}
            className="min-w-[44px] min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-white flex items-center justify-center shrink-0"
          >
            <Send className={`w-4 h-4 ${lang === 'ar' ? '-scale-x-100' : ''}`} />
          </button>
        </div>
      </form>
    </div>
  );
};
