import React, { useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Ban,
  Check,
  Edit3,
  Flag,
  Globe,
  Heart,
  Image as ImageIcon,
  Info,
  Loader2,
  Lock,
  LogOut,
  MoreVertical,
  Send,
  Share2,
  Shield,
  Trash2,
  Type,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { Avatar } from '../../components/shared/AppUI';
import { GlassSelect } from '../../components/shared/GlassSelect';
import {
  bakeTextOverlaysOntoImage,
  MediaTextOverlayModal,
  TextOverlayStaticLayer,
} from '../../components/shared/MediaTextOverlayEditor';
import { db } from '../../config/firebase';
import { checkIsCurrentUserAdmin } from '../../services/firebaseService';
import {
  approveJoinRequest,
  checkHasReportedGroup,
  checkMyGroupPostLikes,
  checkMyPendingJoinRequest,
  createGroupPost,
  deleteGroupPost,
  joinPublicGroup,
  leaveGroup,
  rejectJoinRequest,
  removeMember,
  reportGroup,
  requestJoinPrivateGroup,
  subscribeGroupDetail,
  subscribeGroupJoinRequests,
  subscribeGroupMembers,
  subscribeGroupPosts,
  toggleGroupPostLike,
  updateGroupInfo,
  updateMemberRole,
} from '../../services/groupService';
import { useApp } from '../../state/AppContext';
import {
  GroupDoc,
  GroupJoinRequest,
  GroupMember,
  GroupPost,
  GroupRole,
  KabarkuTextOverlay,
  UserProfile,
} from '../../types/jivlay';
import {
  GROUP_FORBIDDEN_ERROR,
  GROUP_MAX_DESCRIPTION_LENGTH,
  GROUP_MAX_NAME_LENGTH,
  GROUP_MAX_POST_LENGTH,
  GROUP_POST_FORBIDDEN_ERROR,
  checkGroupForbiddenWords,
} from '../../utils/groupModeration';
import { MAX_AVATAR_DATA_URL_LENGTH, compressImageFileToDataUrl } from '../../utils/imageCompress';
import { useThemeMode } from '../../utils/theme';
import { formatFacebookTime, useNowTick } from '../../utils/timeFormat';
import { copyTextSafe } from '../video/VideoShareSheet';
import { formatGroupError, getGroupInitials, getGroupThemeClasses } from './groupUiHelpers';

interface GroupDetailPageProps {
  groupId: string;
}

type DetailTab = 'posts' | 'members' | 'requests';

function makeFallbackProfile(uid: string, currentUser: UserProfile): UserProfile {
  return {
    ...currentUser,
    id: uid,
    name: 'Pengguna JIVLAY',
    username: 'pengguna',
    initials: 'JV',
    avatarUrl: undefined,
  };
}

export const GroupDetailPage: React.FC<GroupDetailPageProps> = ({ groupId }) => {
  const { firebaseUid, currentUser, users, goBack, showToast } = useApp();
  const { resolvedTheme } = useThemeMode();
  const ui = getGroupThemeClasses(resolvedTheme);
  const nowMs = useNowTick(30_000);

  const [group, setGroup] = useState<GroupDoc | null>(null);
  const [loadingGroup, setLoadingGroup] = useState(true);
  const [myRole, setMyRole] = useState<GroupRole | null>(null);
  const [checkingMember, setCheckingMember] = useState(true);
  const [isAppAdmin, setIsAppAdmin] = useState(false);

  const [pendingRequest, setPendingRequest] = useState(false);
  const [hasReported, setHasReported] = useState(false);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [joinRequests, setJoinRequests] = useState<GroupJoinRequest[]>([]);
  const [posts, setPosts] = useState<GroupPost[]>([]);
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [profileCache, setProfileCache] = useState<Record<string, UserProfile>>({});

  const [activeTab, setActiveTab] = useState<DetailTab>('posts');
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Edit group state
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCover, setEditCover] = useState('');
  const [editError, setEditError] = useState('');
  const [editCompressing, setEditCompressing] = useState(false);
  const editCoverRef = useRef<HTMLInputElement | null>(null);

  // Composer state
  const [postText, setPostText] = useState('');
  const [postImage, setPostImage] = useState('');
  const [postOverlays, setPostOverlays] = useState<KabarkuTextOverlay[]>([]);
  const [postOverlayEditorOpen, setPostOverlayEditorOpen] = useState(false);
  const [postError, setPostError] = useState('');
  const [posting, setPosting] = useState(false);
  const [postCompressing, setPostCompressing] = useState(false);
  const postFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    if (!firebaseUid) {
      setIsAppAdmin(false);
      return;
    }
    void checkIsCurrentUserAdmin().then((flag) => {
      if (alive) setIsAppAdmin(flag);
    });
    return () => {
      alive = false;
    };
  }, [firebaseUid]);

  // Subscribe to group metadata
  useEffect(() => {
    if (!groupId || !firebaseUid) {
      setLoadingGroup(false);
      return;
    }
    setLoadingGroup(true);
    const unsub = subscribeGroupDetail(
      groupId,
      (docData) => {
        setGroup(docData);
        setLoadingGroup(false);
      },
      (err) => {
        setLoadingGroup(false);
        showToast(formatGroupError(err, 'Gagal memuat grup.'));
      }
    );
    return () => unsub();
  }, [groupId, firebaseUid, showToast]);

  // Check my membership directly (works even for private groups!)
  useEffect(() => {
    let alive = true;
    if (!groupId || !firebaseUid || !db) {
      setMyRole(null);
      setCheckingMember(false);
      return;
    }
    setCheckingMember(true);
    void getDoc(doc(db, 'groups', groupId, 'members', firebaseUid))
      .then((snap) => {
        if (!alive) return;
        if (snap.exists()) {
          const r = (snap.data() as Record<string, unknown>).role;
          setMyRole(r === 'admin' || r === 'moderator' ? r : 'member');
        } else {
          setMyRole(null);
        }
      })
      .catch(() => {
        if (alive) setMyRole(null);
      })
      .finally(() => {
        if (alive) setCheckingMember(false);
      });
    return () => {
      alive = false;
    };
  }, [groupId, firebaseUid, group?.memberCount]);

  // Check pending join request & report state
  useEffect(() => {
    let alive = true;
    if (!groupId || !firebaseUid) return;
    void checkHasReportedGroup(groupId).then((flag) => {
      if (alive) setHasReported(flag);
    });
    if (group?.privacy === 'private' && !myRole) {
      void checkMyPendingJoinRequest(groupId).then((pending) => {
        if (alive) setPendingRequest(pending);
      });
    } else {
      setPendingRequest(false);
    }
    return () => {
      alive = false;
    };
  }, [groupId, firebaseUid, group?.privacy, myRole]);

  const isMember = Boolean(myRole);
  const isGroupAdmin = myRole === 'admin';
  const isModOrAdmin = myRole === 'admin' || myRole === 'moderator';
  const isBlocked = group?.status === 'blocked';
  const canViewContent = Boolean(
    group && !isBlocked && (group.privacy === 'public' || isMember || isAppAdmin)
  );

  // Subscribe to members ONLY when allowed (never for private non-members!)
  useEffect(() => {
    if (!canViewContent || !groupId) {
      setMembers([]);
      return;
    }
    return subscribeGroupMembers(groupId, (list) => {
      setMembers(list);
      if (firebaseUid) {
        const me = list.find((m) => m.uid === firebaseUid);
        setMyRole(me ? me.role : null);
      }
    });
  }, [canViewContent, groupId, firebaseUid]);

  // Subscribe to posts ONLY when allowed (never for private non-members!)
  useEffect(() => {
    if (!canViewContent || !groupId) {
      setPosts([]);
      return;
    }
    return subscribeGroupPosts(groupId, (list) => setPosts(list));
  }, [canViewContent, groupId]);

  // Subscribe to joinRequests for private group admins/moderators
  useEffect(() => {
    if (!group || group.privacy !== 'private' || !(isModOrAdmin || isAppAdmin) || !groupId) {
      setJoinRequests([]);
      return;
    }
    return subscribeGroupJoinRequests(groupId, (reqs) => setJoinRequests(reqs));
  }, [group, isModOrAdmin, isAppAdmin, groupId]);

  // Load liked state for visible posts
  useEffect(() => {
    let alive = true;
    if (!canViewContent || !posts.length || !groupId) {
      setLikedPostIds(new Set());
      return;
    }
    void checkMyGroupPostLikes(
      groupId,
      posts.map((p) => p.id)
    ).then((set) => {
      if (alive) setLikedPostIds(set);
    });
    return () => {
      alive = false;
    };
  }, [canViewContent, posts, groupId]);

  // Resolve profiles from pengguna/{uid} for authors/members/requesters missing in AppContext
  useEffect(() => {
    if (!db) return;
    const needed = new Set<string>();
    members.forEach((m) => needed.add(m.uid));
    posts.forEach((p) => needed.add(p.authorId));
    joinRequests.forEach((r) => needed.add(r.uid));

    const missing = Array.from(needed).filter(
      (uid) => uid && uid !== firebaseUid && !users[uid] && !profileCache[uid]
    );
    if (!missing.length) return;

    let alive = true;
    void Promise.all(
      missing.slice(0, 30).map(async (uid) => {
        try {
          const snap = await getDoc(doc(db!, 'pengguna', uid));
          if (!snap.exists()) return null;
          const d = snap.data() as Record<string, unknown>;
          const profile: UserProfile = {
            ...makeFallbackProfile(uid, currentUser),
            name: String(d.name ?? 'Pengguna JIVLAY'),
            username: String(d.username ?? 'pengguna'),
            initials: String(d.initials ?? 'JV').slice(0, 2).toUpperCase(),
            avatarUrl: typeof d.avatarUrl === 'string' && d.avatarUrl ? d.avatarUrl : undefined,
          };
          return { uid, profile };
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (!alive) return;
      const updates: Record<string, UserProfile> = {};
      for (const item of results) {
        if (item) updates[item.uid] = item.profile;
      }
      if (Object.keys(updates).length > 0) {
        setProfileCache((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      alive = false;
    };
  }, [members, posts, joinRequests, firebaseUid, users, profileCache, currentUser]);

  const memberRoleMap = useMemo(() => {
    const map: Record<string, GroupRole> = {};
    for (const m of members) map[m.uid] = m.role;
    return map;
  }, [members]);

  const resolveUser = (uid: string): UserProfile => {
    if (uid === firebaseUid || uid === currentUser.id) return currentUser;
    return users[uid] || profileCache[uid] || makeFallbackProfile(uid, currentUser);
  };

  const handleJoin = async () => {
    if (!group || busyAction) return;
    setBusyAction(true);
    try {
      if (group.privacy === 'public') {
        await joinPublicGroup(group.id);
        setMyRole('member');
        showToast(`Berhasil masuk ke ${group.name}`);
      } else {
        await requestJoinPrivateGroup(group.id);
        setPendingRequest(true);
        showToast('Permintaan masuk terkirim. Menunggu persetujuan admin.');
      }
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal masuk grup.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleShare = async () => {
    if (!group) return;
    setMenuOpen(false);
    const shareUrl = `${window.location.origin}/?groupId=${encodeURIComponent(group.id)}`;
    const shareText = `Yuk lihat grup "${group.name}" (${group.category}) di JIVLAY: ${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: group.name, text: shareText, url: shareUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    const ok = await copyTextSafe(shareUrl);
    showToast(ok ? 'Tautan grup disalin.' : 'Gagal menyalin tautan grup.');
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group || busyAction) return;
    setBusyAction(true);
    try {
      const res = await reportGroup(group.id, reportReason || 'Melanggar pedoman komunitas');
      setHasReported(true);
      setReportOpen(false);
      setReportReason('');
      if (res.movedToReview) {
        showToast('Laporan diterima. Grup kini sedang ditinjau oleh admin.');
      } else {
        showToast('Terima kasih, laporan Anda telah dikirim.');
      }
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal mengirim laporan.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleLeaveConfirm = async () => {
    if (!group || busyAction) return;
    setBusyAction(true);
    try {
      const res = await leaveGroup(group.id);
      setConfirmLeaveOpen(false);
      setMyRole(null);
      if (res.promotedUid) {
        showToast('Anda keluar dari grup. Anggota terlama otomatis menjadi admin baru.');
      } else {
        showToast('Anda telah keluar dari grup.');
      }
      goBack();
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal keluar dari grup.'));
    } finally {
      setBusyAction(false);
    }
  };

  const openEditModal = () => {
    if (!group) return;
    setMenuOpen(false);
    setEditName(group.name);
    setEditDesc(group.description);
    setEditCover(group.coverUrl);
    setEditError('');
    setEditOpen(true);
  };

  const handlePickEditCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setEditCompressing(true);
    setEditError('');
    try {
      let dataUrl = await compressImageFileToDataUrl(file, 900, 0.72);
      if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
        dataUrl = await compressImageFileToDataUrl(file, 640, 0.56);
      }
      if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
        setEditError('Ukuran foto sampul terlalu besar.');
        return;
      }
      setEditCover(dataUrl);
    } catch {
      setEditError('Gagal memproses foto.');
    } finally {
      setEditCompressing(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group || busyAction) return;
    setEditError('');
    const cleanName = editName.trim();
    const cleanDesc = editDesc.trim();
    if (cleanName.length < 2) {
      setEditError('Nama grup minimal 2 karakter.');
      return;
    }
    if (
      checkGroupForbiddenWords(cleanName).blocked ||
      checkGroupForbiddenWords(cleanDesc).blocked
    ) {
      setEditError(GROUP_FORBIDDEN_ERROR);
      return;
    }
    setBusyAction(true);
    try {
      await updateGroupInfo({
        groupId: group.id,
        name: cleanName,
        description: cleanDesc,
        coverUrl: editCover,
      });
      setEditOpen(false);
      showToast('Informasi grup diperbarui.');
    } catch (err) {
      setEditError(formatGroupError(err, 'Gagal menyimpan perubahan.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handlePickPostImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setPostCompressing(true);
    setPostError('');
    try {
      let dataUrl = await compressImageFileToDataUrl(file, 900, 0.7);
      if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
        dataUrl = await compressImageFileToDataUrl(file, 640, 0.55);
      }
      if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
        setPostError('Ukuran foto terlalu besar. Pilih foto lain.');
        return;
      }
      setPostImage(dataUrl);
      setPostOverlays([]);
    } catch {
      setPostError('Gagal memproses foto.');
    } finally {
      setPostCompressing(false);
    }
  };

  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group || posting) return;
    setPostError('');
    const cleanText = postText.trim();
    if (!cleanText && !postImage) {
      setPostError('Tulis sesuatu atau pilih foto terlebih dahulu.');
      return;
    }
    if (cleanText && checkGroupForbiddenWords(cleanText).blocked) {
      setPostError(GROUP_POST_FORBIDDEN_ERROR);
      return;
    }
    setPosting(true);
    try {
      let finalImageUrl = postImage;
      if (postImage && postOverlays.length > 0) {
        try {
          finalImageUrl = await bakeTextOverlaysOntoImage(postImage, postOverlays, 900, 0.7);
          if (finalImageUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
            finalImageUrl = await bakeTextOverlaysOntoImage(postImage, postOverlays, 640, 0.56);
          }
        } catch {
          // fallback to clean image if canvas fails
        }
      }
      await createGroupPost({
        groupId: group.id,
        text: cleanText,
        imageUrl: finalImageUrl,
      });
      setPostText('');
      setPostImage('');
      setPostOverlays([]);
      showToast('Postingan terkirim ke grup.');
    } catch (err) {
      setPostError(formatGroupError(err, 'Gagal mengirim postingan.'));
    } finally {
      setPosting(false);
    }
  };

  const handleDeletePost = async (post: GroupPost) => {
    if (!group) return;
    try {
      await deleteGroupPost(group.id, post.id);
      showToast('Postingan dihapus.');
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal menghapus postingan.'));
    }
  };

  const handleToggleLike = async (post: GroupPost) => {
    if (!group) return;
    try {
      const nowLiked = await toggleGroupPostLike(group.id, post.id);
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        if (nowLiked) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal menyukai postingan.'));
    }
  };

  const handleChangeRole = async (targetUid: string, nextRole: GroupRole) => {
    if (!group) return;
    try {
      await updateMemberRole(group.id, targetUid, nextRole);
      showToast('Peran anggota diperbarui.');
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal mengubah peran anggota.'));
    }
  };

  const handleRemoveMember = async (targetUid: string) => {
    if (!group) return;
    try {
      await removeMember(group.id, targetUid);
      showToast('Anggota dikeluarkan dari grup.');
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal mengeluarkan anggota.'));
    }
  };

  const handleApproveRequest = async (targetUid: string) => {
    if (!group) return;
    try {
      await approveJoinRequest(group.id, targetUid);
      showToast('Permintaan masuk disetujui.');
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal menyetujui permintaan.'));
    }
  };

  const handleRejectRequest = async (targetUid: string) => {
    if (!group) return;
    try {
      await rejectJoinRequest(group.id, targetUid);
      showToast('Permintaan masuk ditolak.');
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal menolak permintaan.'));
    }
  };

  const canDeletePost = (post: GroupPost): boolean => {
    if (isAppAdmin || isGroupAdmin) return true;
    if (post.authorId === firebaseUid) return true;
    if (myRole === 'moderator') {
      const authorRole = memberRoleMap[post.authorId];
      return !authorRole || authorRole === 'member';
    }
    return false;
  };

  const renderRoleLabel = (role: GroupRole) => {
    if (role === 'admin') return 'Admin';
    if (role === 'moderator') return 'Moderator';
    return 'Anggota';
  };

  if (loadingGroup || checkingMember) {
    return (
      <div className="w-full h-full flex flex-col">
        <header
          className={`shrink-0 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-3 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] flex items-center gap-3 ${ui.surfaceHeader}`}
        >
          <button
            type="button"
            onClick={goBack}
            aria-label="Kembali"
            className={`w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center ${ui.backBtn}`}
          >
            <ArrowLeft className={`w-6 h-6 ${ui.iconColor}`} />
          </button>
          <h1 className={`text-[20px] font-bold ${ui.textPrimary}`}>Grup</h1>
        </header>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className={`w-8 h-8 animate-spin ${ui.iconColor}`} />
        </div>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="w-full h-full flex flex-col">
        <header
          className={`shrink-0 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-3 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] flex items-center gap-3 ${ui.surfaceHeader}`}
        >
          <button
            type="button"
            onClick={goBack}
            aria-label="Kembali"
            className={`w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center ${ui.backBtn}`}
          >
            <ArrowLeft className={`w-6 h-6 ${ui.iconColor}`} />
          </button>
          <h1 className={`text-[20px] font-bold ${ui.textPrimary}`}>Grup</h1>
        </header>
        <div className="p-6 text-center space-y-2">
          <p className={`text-[20px] font-bold ${ui.textPrimary}`}>Grup tidak ditemukan</p>
          <p className={`text-[18px] ${ui.textPrimary}`}>
            Grup mungkin sudah dihapus atau tautan tidak valid.
          </p>
        </div>
      </div>
    );
  }

  if (isBlocked && !isAppAdmin) {
    return (
      <div className="w-full h-full flex flex-col">
        <header
          className={`shrink-0 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-3 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] flex items-center gap-3 ${ui.surfaceHeader}`}
        >
          <button
            type="button"
            onClick={goBack}
            aria-label="Kembali"
            className={`w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center ${ui.backBtn}`}
          >
            <ArrowLeft className={`w-6 h-6 ${ui.iconColor}`} />
          </button>
          <h1 className={`text-[20px] font-bold truncate ${ui.textPrimary}`}>{group.name}</h1>
        </header>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className={`w-full max-w-md rounded-2xl p-6 text-center space-y-3 ${ui.surfaceCard}`}>
            <Ban className="w-12 h-12 mx-auto text-red-400" />
            <p className={`text-[20px] font-bold ${ui.textPrimary}`}>Grup Diblokir</p>
            <p className={`text-[18px] ${ui.textPrimary}`}>
              Grup ini diblokir oleh administrator dan tidak dapat dibuka atau digunakan untuk posting.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Header */}
      <header
        className={`shrink-0 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-3 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] flex items-center justify-between gap-2 ${ui.surfaceHeader}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={goBack}
            aria-label="Kembali"
            className={`w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-95 ${ui.backBtn}`}
          >
            <ArrowLeft className={`w-6 h-6 ${ui.iconColor}`} />
          </button>
          <h1 className={`text-[20px] font-bold truncate ${ui.textPrimary}`}>{group.name}</h1>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Menu Grup"
          className={`w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-95 shrink-0 ${ui.backBtn}`}
        >
          <MoreVertical className={`w-6 h-6 ${ui.iconColor}`} />
        </button>
      </header>

      {/* Scrollable Content */}
      <div className="scroll-area flex-1 overflow-y-auto pb-[calc(var(--safe-bottom,0px)+2rem)]">
        {/* Cover */}
        <div className="w-full h-44 relative bg-gradient-to-br from-violet-700 via-purple-800 to-fuchsia-900 overflow-hidden">
          {group.coverUrl ? (
            <img src={group.coverUrl} alt={group.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-[44px] font-bold text-[#FFFFFF]">
                {getGroupInitials(group.name)}
              </span>
            </div>
          )}
        </div>

        {/* Group Summary Metadata (Visible to everyone, including private non-members) */}
        <div className="px-3.5 sm:px-4 pt-3 pb-3 space-y-2.5">
          <div className="space-y-1">
            <h2 className={`text-[22px] font-bold leading-snug break-words ${ui.textPrimary}`}>
              {group.name}
            </h2>
            <p className={`text-[17px] flex items-center gap-1.5 flex-wrap ${ui.textPrimary}`}>
              {group.privacy === 'private' ? (
                <Lock className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
              ) : (
                <Globe className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
              )}
              <span>{group.privacy === 'private' ? 'Grup Privat' : 'Grup Publik'}</span>
              <span>·</span>
              <span>{group.category}</span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Users className={`w-4 h-4 ${ui.iconColor}`} />
                {group.memberCount} anggota
              </span>
            </p>
            {group.description && (
              <p className={`text-[18px] leading-snug pt-1 break-words ${ui.textPrimary}`}>
                {group.description}
              </p>
            )}
          </div>

          {group.status === 'review' && (
            <div className="p-3 rounded-xl bg-amber-700 text-[#FFFFFF] text-[16px] font-semibold">
              Grup ini sedang ditinjau oleh administrator karena menerima banyak laporan. Posting sementara dinonaktifkan.
            </div>
          )}

          {group.status === 'blocked' && isAppAdmin && (
            <div className="p-3 rounded-xl bg-red-700 text-[#FFFFFF] text-[16px] font-semibold">
              Status grup: DIBLOKIR (terlihat hanya untuk admin aplikasi).
            </div>
          )}

          {/* Join Action Button for non-members */}
          {!isMember && !isBlocked && (
            <div className="pt-1">
              {pendingRequest ? (
                <button
                  type="button"
                  disabled
                  className={`w-full min-h-[46px] px-4 rounded-xl text-[18px] font-bold ${ui.disabledBtn}`}
                >
                  Menunggu Persetujuan
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleJoin}
                  className={`w-full min-h-[46px] px-4 rounded-xl text-[18px] active:scale-[0.98] ${ui.joinBtn}`}
                >
                  {busyAction ? 'Memproses...' : 'Masuk'}
                </button>
              )}
            </div>
          )}

          {/* Admin quick edit button */}
          {isGroupAdmin && !isBlocked && (
            <button
              type="button"
              onClick={openEditModal}
              className={`w-full min-h-[42px] px-4 rounded-xl text-[16px] font-bold flex items-center justify-center gap-2 ${ui.secondaryBtn}`}
            >
              <Edit3 className={`w-5 h-5 ${ui.iconColor}`} />
              <span>Edit Nama & Keterangan Grup</span>
            </button>
          )}
        </div>

        {/* Strict Private Group Gate for Non-Members */}
        {!canViewContent ? (
          <div className="px-3.5 sm:px-4 pt-2 pb-6">
            <div className={`rounded-2xl p-6 text-center space-y-2.5 ${ui.surfaceCard}`}>
              <Lock className={`w-10 h-10 mx-auto ${ui.iconColor}`} />
              <p className={`text-[20px] font-bold ${ui.textPrimary}`}>Grup Ini Privat</p>
              <p className={`text-[18px] ${ui.textPrimary}`}>
                Masuk menjadi anggota untuk melihat postingan dan daftar anggota grup ini.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div
              className={`px-3.5 sm:px-4 flex items-center gap-2 pb-2.5 ${
                ui.isDark ? 'border-b border-white/20' : 'border-b border-black/15'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveTab('posts')}
                className={`flex-1 min-h-[42px] px-2 rounded-xl text-[16px] font-bold ${
                  activeTab === 'posts' ? ui.joinBtn : ui.secondaryBtn
                }`}
              >
                Postingan
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('members')}
                className={`flex-1 min-h-[42px] px-2 rounded-xl text-[16px] font-bold ${
                  activeTab === 'members' ? ui.joinBtn : ui.secondaryBtn
                }`}
              >
                Anggota ({group.memberCount})
              </button>
              {group.privacy === 'private' && (isModOrAdmin || isAppAdmin) && (
                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className={`flex-1 min-h-[42px] px-2 rounded-xl text-[16px] font-bold flex items-center justify-center gap-1.5 ${
                    activeTab === 'requests' ? ui.joinBtn : ui.secondaryBtn
                  }`}
                >
                  <span>Permintaan</span>
                  {joinRequests.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-[#FFFFFF] text-[13px] font-bold leading-none">
                      {joinRequests.length}
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* TAB: POSTINGAN */}
            {activeTab === 'posts' && (
              <div className="px-3.5 sm:px-4 pt-3 space-y-3.5">
                {isMember && group.status === 'active' && (
                  <form
                    onSubmit={handleSubmitPost}
                    className={`rounded-2xl p-3 space-y-2.5 ${ui.surfaceCard}`}
                  >
                    <textarea
                      rows={2}
                      value={postText}
                      onChange={(e) => setPostText(e.target.value)}
                      maxLength={GROUP_MAX_POST_LENGTH}
                      placeholder="Tulis sesuatu di grup..."
                      className={`w-full p-3 rounded-xl text-[18px] focus:outline-none resize-none ${ui.inputClass}`}
                    />
                    {postImage && (
                      <div className="relative rounded-xl overflow-hidden bg-black">
                        <img
                          src={postImage}
                          alt="Pratinjau foto postingan"
                          className="w-full max-h-56 object-cover"
                        />
                        <TextOverlayStaticLayer overlays={postOverlays} zIndexClass="z-[5]" />
                        <button
                          type="button"
                          onClick={() => setPostOverlayEditorOpen(true)}
                          className="absolute top-2 left-2 z-10 min-h-[36px] px-3 rounded-full bg-black/75 border border-white/50 text-[#FFFFFF] text-[13px] font-bold flex items-center gap-1.5"
                        >
                          <Type className="w-4 h-4" />
                          <span>Edit Teks</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPostImage('');
                            setPostOverlays([]);
                          }}
                          aria-label="Hapus foto"
                          className="absolute top-2 right-2 z-10 w-9 h-9 rounded-full bg-black/75 text-[#FFFFFF] flex items-center justify-center"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    )}
                    <MediaTextOverlayModal
                      open={postOverlayEditorOpen && Boolean(postImage)}
                      mediaType="photo"
                      mediaUrl={postImage}
                      initialOverlays={postOverlays}
                      onClose={() => setPostOverlayEditorOpen(false)}
                      onSave={(next) => {
                        setPostOverlays(next);
                        setPostOverlayEditorOpen(false);
                      }}
                    />
                    {postError && (
                      <p role="alert" className="p-2.5 rounded-xl bg-red-700 text-[#FFFFFF] text-[15px] font-semibold">
                        {postError}
                      </p>
                    )}
                    <input
                      ref={postFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePickPostImage}
                      className="hidden"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={postCompressing}
                        onClick={() => postFileRef.current?.click()}
                        className={`min-h-[42px] px-3.5 rounded-xl text-[16px] font-bold flex items-center gap-1.5 ${ui.secondaryBtn}`}
                      >
                        <ImageIcon className={`w-5 h-5 ${ui.iconColor}`} />
                        <span>{postCompressing ? 'Memproses...' : 'Foto'}</span>
                      </button>
                      <button
                        type="submit"
                        disabled={posting || postCompressing}
                        className={`min-h-[42px] px-5 rounded-xl text-[16px] flex items-center gap-1.5 ${ui.joinBtn}`}
                      >
                        {posting ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Send className="w-5 h-5" />
                        )}
                        <span>{posting ? 'Mengirim...' : 'Kirim'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {posts.length === 0 ? (
                  <div className={`rounded-2xl p-5 text-center ${ui.surfaceCard}`}>
                    <p className={`text-[18px] ${ui.textPrimary}`}>
                      Belum ada postingan di grup ini.
                    </p>
                  </div>
                ) : (
                  posts.map((post) => {
                    const author = resolveUser(post.authorId);
                    const liked = likedPostIds.has(post.id);
                    const timeLabel = formatFacebookTime(post.createdAtMs, '', nowMs);
                    return (
                      <article
                        key={post.id}
                        className={`rounded-2xl overflow-hidden ${ui.surfaceCard}`}
                      >
                        <div className="p-3 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar user={author} size="sm" />
                            <div className="min-w-0">
                              <p className={`text-[18px] font-bold leading-tight truncate ${ui.textPrimary}`}>
                                {author.name}
                              </p>
                              <p className={`text-[15px] leading-tight truncate ${ui.textPrimary}`}>
                                {timeLabel}
                              </p>
                            </div>
                          </div>
                          {canDeletePost(post) && (
                            <button
                              type="button"
                              onClick={() => handleDeletePost(post)}
                              aria-label="Hapus postingan"
                              className={`min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center ${ui.secondaryBtn}`}
                            >
                              <Trash2 className={`w-5 h-5 ${ui.iconColor}`} />
                            </button>
                          )}
                        </div>

                        {post.text && (
                          <p className={`px-3 pb-2.5 text-[18px] leading-relaxed whitespace-pre-line break-words ${ui.textPrimary}`}>
                            {post.text}
                          </p>
                        )}
                        {post.imageUrl && (
                          <img
                            src={post.imageUrl}
                            alt="Foto postingan grup"
                            className="w-full max-h-96 object-cover"
                          />
                        )}
                        <div
                          className={`px-3 py-2 flex items-center ${
                            ui.isDark ? 'border-t border-white/15' : 'border-t border-black/10'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleLike(post)}
                            className={`min-h-[40px] px-3.5 rounded-xl flex items-center gap-2 text-[16px] font-bold active:scale-95 ${
                              liked ? ui.joinBtn : ui.secondaryBtn
                            }`}
                          >
                            <Heart className={`w-5 h-5 ${liked ? 'fill-white text-white' : ui.iconColor}`} />
                            <span>{post.likeCount} Suka</span>
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB: ANGGOTA */}
            {activeTab === 'members' && (
              <div className="px-3.5 sm:px-4 pt-3 space-y-2">
                {members.map((m) => {
                  const user = resolveUser(m.uid);
                  const isSelf = m.uid === firebaseUid;
                  const canRemove =
                    !isSelf &&
                    (isGroupAdmin ||
                      isAppAdmin ||
                      (myRole === 'moderator' && m.role === 'member'));
                  return (
                    <div
                      key={m.uid}
                      className={`rounded-2xl p-3 flex items-center justify-between gap-2 ${ui.surfaceCard}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar user={user} size="sm" />
                        <div className="min-w-0">
                          <p className={`text-[18px] font-bold leading-tight truncate ${ui.textPrimary}`}>
                            {user.name}
                          </p>
                          <p className={`text-[15px] flex items-center gap-1 ${ui.textPrimary}`}>
                            {(m.role === 'admin' || m.role === 'moderator') && (
                              <Shield className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
                            )}
                            <span>{renderRoleLabel(m.role)}</span>
                          </p>
                        </div>
                      </div>

                      {!isSelf && (isGroupAdmin || isAppAdmin || canRemove) && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(isGroupAdmin || isAppAdmin) && (
                            <div className="min-w-[118px]">
                              <GlassSelect<GroupRole>
                                compact
                                title={`Ubah peran ${user.name}`}
                                ariaLabel={`Ubah peran ${user.name}`}
                                value={m.role}
                                onChange={(nextRole) => handleChangeRole(m.uid, nextRole)}
                                options={[
                                  { value: 'member', label: 'Anggota' },
                                  { value: 'moderator', label: 'Moderator' },
                                  { value: 'admin', label: 'Admin' },
                                ]}
                              />
                            </div>
                          )}
                          {canRemove && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(m.uid)}
                              aria-label={`Keluarkan ${user.name}`}
                              className="w-[38px] h-[38px] rounded-lg bg-red-700 text-[#FFFFFF] flex items-center justify-center active:scale-95"
                            >
                              <UserMinus className="w-5 h-5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB: PERMINTAAN MASUK (Privat Admin/Moderator) */}
            {activeTab === 'requests' && (
              <div className="px-3.5 sm:px-4 pt-3 space-y-2.5">
                {joinRequests.length === 0 ? (
                  <div className={`rounded-2xl p-5 text-center ${ui.surfaceCard}`}>
                    <p className={`text-[18px] ${ui.textPrimary}`}>
                      Tidak ada permintaan masuk saat ini.
                    </p>
                  </div>
                ) : (
                  joinRequests.map((req) => {
                    const user = resolveUser(req.uid);
                    return (
                      <div
                        key={req.uid}
                        className={`rounded-2xl p-3 space-y-2.5 ${ui.surfaceCard}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar user={user} size="sm" />
                          <div className="min-w-0">
                            <p className={`text-[18px] font-bold truncate ${ui.textPrimary}`}>
                              {user.name}
                            </p>
                            <p className={`text-[15px] ${ui.textPrimary}`}>
                              Meminta masuk · {formatFacebookTime(req.requestedAtMs, '', nowMs)}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleApproveRequest(req.uid)}
                            className={`min-h-[42px] rounded-xl text-[16px] flex items-center justify-center gap-1.5 ${ui.joinBtn}`}
                          >
                            <Check className="w-5 h-5" />
                            <span>Setujui</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectRequest(req.uid)}
                            className={`min-h-[42px] rounded-xl text-[16px] font-bold flex items-center justify-center gap-1.5 ${ui.secondaryBtn}`}
                          >
                            <X className={`w-5 h-5 ${ui.iconColor}`} />
                            <span>Tolak</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Menu Sheet: Info Grup, Bagikan Grup, Laporkan Grup, Keluar Grup */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className={`w-full sm:max-w-lg rounded-t-2xl p-4 space-y-2 ${ui.surfaceSheet}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2">
              <p className={`text-[20px] font-bold ${ui.textPrimary}`}>Menu Grup</p>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Tutup menu"
                className="w-[44px] h-[44px] rounded-full flex items-center justify-center"
              >
                <X className={`w-6 h-6 ${ui.iconColor}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setInfoOpen(true);
              }}
              className={`w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3 text-[18px] font-bold ${ui.secondaryBtn}`}
            >
              <Info className={`w-6 h-6 shrink-0 ${ui.iconColor}`} />
              <span>Info Grup</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className={`w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3 text-[18px] font-bold ${ui.secondaryBtn}`}
            >
              <Share2 className={`w-6 h-6 shrink-0 ${ui.iconColor}`} />
              <span>Bagikan Grup</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (hasReported) {
                  showToast('Anda sudah pernah melaporkan grup ini.');
                } else {
                  setReportOpen(true);
                }
              }}
              className={`w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3 text-[18px] font-bold ${ui.secondaryBtn}`}
            >
              <Flag className={`w-6 h-6 shrink-0 ${ui.iconColor}`} />
              <span>{hasReported ? 'Sudah Dilaporkan' : 'Laporkan Grup'}</span>
            </button>

            {isMember && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmLeaveOpen(true);
                }}
                className="w-full min-h-[50px] px-4 rounded-xl bg-red-700 hover:bg-red-600 text-[#FFFFFF] flex items-center gap-3 text-[18px] font-bold"
              >
                <LogOut className="w-6 h-6 shrink-0" />
                <span>Keluar Grup</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Info Grup Modal */}
      {infoOpen && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setInfoOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-2xl p-5 space-y-3 ${ui.surfaceSheet}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className={`text-[20px] font-bold ${ui.textPrimary}`}>Info Grup</h3>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label="Tutup"
                className="w-[44px] h-[44px] rounded-full flex items-center justify-center"
              >
                <X className={`w-6 h-6 ${ui.iconColor}`} />
              </button>
            </div>
            <div className={`space-y-2 text-[17px] ${ui.textPrimary}`}>
              <p>
                <strong>Nama:</strong> {group.name}
              </p>
              <p>
                <strong>Kategori:</strong> {group.category}
              </p>
              <p>
                <strong>Privasi:</strong> {group.privacy === 'private' ? 'Privat' : 'Publik'}
              </p>
              <p>
                <strong>Jumlah Anggota:</strong> {group.memberCount}
              </p>
              <p>
                <strong>Keterangan:</strong> {group.description || 'Belum ada keterangan.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              className={`w-full min-h-[46px] rounded-xl text-[18px] ${ui.joinBtn}`}
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Edit Grup Modal (Admin Only) */}
      {editOpen && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center bg-black/75 p-4"
          onClick={() => !busyAction && setEditOpen(false)}
        >
          <form
            onSubmit={handleSaveEdit}
            className={`w-full max-w-md rounded-2xl p-5 space-y-3.5 max-h-[90vh] overflow-y-auto ${ui.surfaceSheet}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className={`text-[20px] font-bold ${ui.textPrimary}`}>Edit Info Grup</h3>

            <input
              ref={editCoverRef}
              type="file"
              accept="image/*"
              onChange={handlePickEditCover}
              className="hidden"
            />
            <button
              type="button"
              disabled={editCompressing}
              onClick={() => editCoverRef.current?.click()}
              className={`w-full h-32 rounded-xl overflow-hidden flex items-center justify-center ${ui.secondaryBtn}`}
            >
              {editCover ? (
                <img src={editCover} alt="Sampul" className="w-full h-full object-cover" />
              ) : (
                <span className={`text-[16px] font-bold ${ui.textPrimary}`}>
                  {editCompressing ? 'Memproses...' : 'Ubah Foto Sampul'}
                </span>
              )}
            </button>

            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={GROUP_MAX_NAME_LENGTH}
              placeholder="Nama grup"
              className={`w-full min-h-[48px] px-3.5 rounded-xl text-[18px] focus:outline-none ${ui.inputClass}`}
            />
            <textarea
              rows={3}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              maxLength={GROUP_MAX_DESCRIPTION_LENGTH}
              placeholder="Keterangan grup"
              className={`w-full p-3.5 rounded-xl text-[18px] focus:outline-none resize-none ${ui.inputClass}`}
            />
            {editError && (
              <p role="alert" className="p-3 rounded-xl bg-red-700 text-[#FFFFFF] text-[15px] font-semibold">
                {editError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className={`min-h-[46px] rounded-xl text-[17px] font-bold ${ui.secondaryBtn}`}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyAction || editCompressing}
                className={`min-h-[46px] rounded-xl text-[17px] ${ui.joinBtn}`}
              >
                {busyAction ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center bg-black/75 p-4"
          onClick={() => !busyAction && setReportOpen(false)}
        >
          <form
            onSubmit={handleReportSubmit}
            className={`w-full max-w-md rounded-2xl p-5 space-y-3.5 ${ui.surfaceSheet}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className={`text-[20px] font-bold ${ui.textPrimary}`}>Laporkan Grup</h3>
            <p className={`text-[16px] ${ui.textPrimary}`}>
              Setiap pengguna hanya dapat melaporkan grup yang sama satu kali.
            </p>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              maxLength={200}
              placeholder="Alasan laporan (opsional)"
              className={`w-full p-3 rounded-xl text-[17px] focus:outline-none resize-none ${ui.inputClass}`}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className={`min-h-[46px] rounded-xl text-[17px] font-bold ${ui.secondaryBtn}`}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyAction}
                className="min-h-[46px] rounded-xl bg-red-700 hover:bg-red-600 text-[#FFFFFF] text-[17px] font-bold"
              >
                {busyAction ? 'Mengirim...' : 'Laporkan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Leave Modal */}
      {confirmLeaveOpen && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center bg-black/75 p-4"
          onClick={() => !busyAction && setConfirmLeaveOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-2xl p-5 space-y-4 ${ui.surfaceSheet}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className={`text-[20px] font-bold ${ui.textPrimary}`}>Keluar dari Grup?</h3>
            <p className={`text-[17px] ${ui.textPrimary}`}>
              {myRole === 'admin'
                ? 'Jika Anda satu-satunya admin, anggota terlama akan otomatis menjadi admin baru.'
                : 'Anda dapat masuk kembali kapan saja sesuai aturan privasi grup.'}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmLeaveOpen(false)}
                className={`min-h-[46px] rounded-xl text-[17px] font-bold ${ui.secondaryBtn}`}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={handleLeaveConfirm}
                className="min-h-[46px] rounded-xl bg-red-700 hover:bg-red-600 text-[#FFFFFF] text-[17px] font-bold"
              >
                {busyAction ? 'Keluar...' : 'Ya, Keluar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
