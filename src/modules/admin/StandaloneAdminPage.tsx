import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Ban,
  CheckCircle2,
  FileText,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../../config/firebase';
import { JivlayLogo } from '../../components/shared/AppUI';
import {
  DEFAULT_SERVICE_RATES,
  ORDERED_SERVICE_PRICING_LIST,
  type PointEventRecord,
  type ServiceRate,
  type ServiceRateKey,
  firestoreTimestampToMs,
  saveOwnerPricingConfig,
  subscribePointEvents,
  subscribePricingConfig,
} from '../../services/firebaseService';
import {
  fetchCompetitionStatus,
  mirrorLockedPeriodsToFirestoreAdmin,
} from '../../services/competitionService';
import {
  type CompetitionStatusResponse,
  aggregatePointsByUser,
  formatLeaderboardPoints,
  formatPartnerCustomerRatio,
  formatWibDateTime,
  shouldWarnTooManyPartners,
} from '../../utils/leaderboard';

const ADMIN_OWNER_EMAIL = 'alibinsukardi72@gmail.com';

interface GenericRow {
  id: string;
  __col: string;
  [key: string]: unknown;
}

type AdminTab = 'users' | 'winners' | 'posts' | 'reports' | 'pricing' | 'wallet';
type PricingInputMap = Record<ServiceRateKey, { perKm: string; minFare: string }>;

function makeDefaultPricingInputs(): PricingInputMap {
  const out = {} as PricingInputMap;
  for (const svc of ORDERED_SERVICE_PRICING_LIST) {
    out[svc.id] = { perKm: String(svc.defaultPerKm), minFare: String(svc.defaultMinFare) };
  }
  return out;
}

export const StandaloneAdminPage: React.FC = () => {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('users');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'user' | 'post';
    id: string;
    col: string;
    label: string;
  } | null>(null);

  const [usersList, setUsersList] = useState<GenericRow[]>([]);
  const [driversList, setDriversList] = useState<GenericRow[]>([]);
  const [phoneByUid, setPhoneByUid] = useState<Record<string, string>>({});
  const [pointEvents, setPointEvents] = useState<PointEventRecord[]>([]);
  const [competitionStatus, setCompetitionStatus] = useState<CompetitionStatusResponse | null>(null);
  const [userCategoryTab, setUserCategoryTab] = useState<'all' | 'customer' | 'partner'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [sortByPoints, setSortByPoints] = useState(true);
  const [postsList, setPostsList] = useState<GenericRow[]>([]);
  const [reportsList, setReportsList] = useState<GenericRow[]>([]);
  const [pricingInputs, setPricingInputs] = useState<PricingInputMap>(() =>
    makeDefaultPricingInputs()
  );
  const [commissionPercentInput, setCommissionPercentInput] = useState('');
  const [savingPricing, setSavingPricing] = useState(false);
  const [adminWallet, setAdminWallet] = useState<{
    balance: number;
    tripCommissionRevenue: number;
    totalTripsSettled: number;
    lastTripId?: string;
    lastCommissionAmount?: number;
  }>({ balance: 0, tripCommissionRevenue: 0, totalTripsSettled: 0 });
  const [commissionHistory, setCommissionHistory] = useState<GenericRow[]>([]);

  const checkAdminRole = useCallback(async (u: FirebaseUser | null) => {
    if (!u || !db) {
      setIsAdmin(false);
      setIsOwner(false);
      return;
    }
    const lowerEmail = (u.email || '').toLowerCase();
    if (lowerEmail === ADMIN_OWNER_EMAIL && u.emailVerified) {
      setAuthError(null);
      setIsAdmin(true);
      setIsOwner(true);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'admin_users', u.uid));
      if (snap.exists()) {
        const d = snap.data() as Record<string, unknown>;
        const status = typeof d.status === 'string' ? d.status : 'suspended';
        const role = typeof d.role === 'string' ? d.role : 'revoked';
        if (status !== 'active' || role === 'revoked') {
          setIsAdmin(false);
          setIsOwner(false);
          setAuthError('Akun dinonaktifkan. Hubungi Super Admin.');
          if (auth) await signOut(auth).catch(() => undefined);
          return;
        }
        setAuthError(null);
        setIsAdmin(true);
        setIsOwner(role === 'super_admin');
        if (role !== 'super_admin') {
          setTab((prev) => (prev === 'wallet' || prev === 'pricing' ? 'users' : prev));
        }
        return;
      }
    } catch {
      // ignore read failure and fall through to deny
    }
    setIsAdmin(false);
    setIsOwner(false);
  }, []);

  // Real-time forced logout when moderator is blocked or deleted by Super Admin
  useEffect(() => {
    if (!user || !db || !isAdmin || isOwner) return;
    const unsub = onSnapshot(
      doc(db, 'admin_users', user.uid),
      (snap) => {
        if (!snap.exists()) {
          setIsAdmin(false);
          setIsOwner(false);
          setAuthError('Akun dinonaktifkan dan telah dihapus oleh Super Admin.');
          if (auth) void signOut(auth).catch(() => undefined);
          return;
        }
        const d = snap.data() as Record<string, unknown>;
        if (d.status !== 'active' || d.role === 'revoked') {
          setIsAdmin(false);
          setIsOwner(false);
          setAuthError('Akun dinonaktifkan. Sesi Anda telah diputus oleh Super Admin.');
          if (auth) void signOut(auth).catch(() => undefined);
        }
      },
      () => {
        setIsAdmin(false);
        setIsOwner(false);
        setAuthError('Akun dinonaktifkan.');
        if (auth) void signOut(auth).catch(() => undefined);
      }
    );
    return unsub;
  }, [isAdmin, isOwner, user]);

  useEffect(() => {
    // STRICT: Only Super Admin subscribes to pricing configuration
    if (!isAdmin || !isOwner) return;
    const unsub = subscribePricingConfig((cfg) => {
      const next = makeDefaultPricingInputs();
      for (const svc of ORDERED_SERVICE_PRICING_LIST) {
        next[svc.id] = {
          perKm: String(cfg.serviceRates[svc.id].perKm),
          minFare: String(cfg.serviceRates[svc.id].minFare),
        };
      }
      setPricingInputs(next);
      setCommissionPercentInput(String(cfg.commissionPercent));
    });
    return unsub;
  }, [isAdmin, isOwner]);

  useEffect(() => {
    // STRICT: Only Super Admin subscribes to wallet & commission ledgers
    if (!isAdmin || !isOwner || !db) return;
    const unsubWallet = onSnapshot(
      doc(db, 'platform_wallets', 'main'),
      (snap) => {
        if (!snap.exists()) {
          setAdminWallet({ balance: 0, tripCommissionRevenue: 0, totalTripsSettled: 0 });
          return;
        }
        const d = snap.data() as Record<string, unknown>;
        setAdminWallet({
          balance: Number(d.balance ?? 0),
          tripCommissionRevenue: Number(d.tripCommissionRevenue ?? d.balance ?? 0),
          totalTripsSettled: Number(d.totalTripsSettled ?? 0),
          lastTripId: typeof d.lastTripId === 'string' ? d.lastTripId : undefined,
          lastCommissionAmount:
            typeof d.lastCommissionAmount === 'number' ? d.lastCommissionAmount : undefined,
        });
      },
      () => {
        // ignore if wallet doc not yet readable/created
      }
    );
    const commQuery = query(
      collection(db, 'commissions'),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const unsubComm = onSnapshot(
      commQuery,
      (snap) => {
        setCommissionHistory(
          snap.docs.map((d) => ({ id: d.id, __col: 'commissions', ...d.data() }))
        );
      },
      () => {
        // fallback handled cleanly
      }
    );
    const unsubPoints = subscribePointEvents(
      (next) => setPointEvents(next),
      () => {
        // non-blocking
      }
    );
    void fetchCompetitionStatus().then((res) => {
      if (!res) return;
      setCompetitionStatus(res);
      if (res.lockedPeriods.length > 0) {
        void mirrorLockedPeriodsToFirestoreAdmin(res.lockedPeriods);
      }
    });
    return () => {
      unsubWallet();
      unsubComm();
      unsubPoints();
    };
  }, [isAdmin, isOwner]);

  const handleSavePricing = async () => {
    if (!isOwner) {
      setDataError('Hanya Owner yang dapat mengubah harga layanan & komisi.');
      return;
    }
    const parsedCommission = Number(commissionPercentInput);
    if (!Number.isFinite(parsedCommission) || parsedCommission < 0 || parsedCommission > 100) {
      setDataError('Persentase komisi harus angka antara 0 sampai 100.');
      return;
    }
    setSavingPricing(true);
    setDataError(null);
    setStatusMsg(null);
    try {
      const parsed = {} as Record<ServiceRateKey, ServiceRate>;
      for (const svc of ORDERED_SERVICE_PRICING_LIST) {
        const rawKm = Number(pricingInputs[svc.id].perKm);
        const rawMin = Number(pricingInputs[svc.id].minFare);
        parsed[svc.id] = {
          perKm: Number.isFinite(rawKm) ? Math.max(0, rawKm) : DEFAULT_SERVICE_RATES[svc.id].perKm,
          minFare: Number.isFinite(rawMin)
            ? Math.max(0, rawMin)
            : DEFAULT_SERVICE_RATES[svc.id].minFare,
        };
      }
      await saveOwnerPricingConfig(
        parsed,
        user?.email || user?.uid || 'owner',
        parsedCommission
      );
      setStatusMsg(
        `Harga 10 layanan & Komisi (${parsedCommission}%) berhasil disimpan dan langsung aktif.`
      );
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal menyimpan harga & komisi.');
    } finally {
      setSavingPricing(false);
    }
  };

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      void checkAdminRole(nextUser).finally(() => setAuthLoading(false));
    });
    return unsub;
  }, [checkAdminRole]);

  const fetchSafe = useCallback(async (colName: string, maxRows = 120): Promise<GenericRow[]> => {
    if (!db) return [];
    try {
      const snap = await getDocs(query(collection(db, colName), limit(maxRows)));
      return snap.docs.map((d) => ({ id: d.id, __col: colName, ...d.data() }));
    } catch {
      return [];
    }
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!isAdmin || !db) return;
    setLoadingData(true);
    setDataError(null);
    try {
      const [pengguna, users, drivers, trips, postingan, posts, videos, laporan, userReports] =
        await Promise.all([
          fetchSafe('pengguna', 250),
          fetchSafe('users', 250),
          fetchSafe('drivers', 250),
          fetchSafe('trips', 300),
          fetchSafe('postingan'),
          fetchSafe('posts'),
          fetchSafe('videos'),
          fetchSafe('laporan'),
          fetchSafe('user_reports'),
        ]);
      setUsersList([...pengguna, ...users]);
      setDriversList(drivers);
      setPostsList([...postingan, ...posts, ...videos]);
      setReportsList([...laporan, ...userReports]);

      // Fetch private phone numbers for Admin search (strictly super_admin/security_admin readable)
      const uniqueUids = Array.from(
        new Set([...pengguna, ...users, ...drivers].map((r) => r.id).filter(Boolean))
      );
      const nextPhones: Record<string, string> = {};
      await Promise.all(
        uniqueUids.slice(0, 150).map(async (uid) => {
          try {
            const pSnap = await getDoc(doc(db!, 'pengguna', uid, 'private', 'kontak'));
            if (pSnap.exists()) {
              const pData = pSnap.data() as Record<string, unknown>;
              if (typeof pData.phone === 'string' && pData.phone.trim()) {
                nextPhones[uid] = pData.phone.trim();
                return;
              }
            }
            const dSnap = await getDoc(doc(db!, 'drivers', uid, 'private', 'dokumen'));
            if (dSnap.exists()) {
              const dData = dSnap.data() as Record<string, unknown>;
              if (typeof dData.phone === 'string' && dData.phone.trim()) {
                nextPhones[uid] = dData.phone.trim();
              }
            }
          } catch {
            // Skip inaccessible private docs gracefully
          }
        })
      );
      setPhoneByUid(nextPhones);

      // Idempotent backfill for any legacy completed trips missing point_events
      for (const trip of trips) {
        const st = String(trip.status || '');
        const stage = String(trip.driverTripStage || '');
        const isCompleted = st === 'completed' || stage === 'TRIP_COMPLETED';
        if (!isCompleted || trip.pointsAwarded === true) continue;
        const tripId = trip.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
        const customerId = typeof trip.customerId === 'string' ? trip.customerId.trim() : '';
        const driverId = typeof trip.driverId === 'string' ? trip.driverId.trim() : '';
        const completedMs =
          firestoreTimestampToMs(trip.completedAt) ??
          firestoreTimestampToMs(trip.settledAt) ??
          firestoreTimestampToMs(trip.updatedAt) ??
          Date.now();
        const completedTs = Timestamp.fromMillis(completedMs);
        const dObj = new Date(completedMs);
        const dateKey = `${dObj.getFullYear()}-${String(dObj.getMonth() + 1).padStart(2, '0')}-${String(dObj.getDate()).padStart(2, '0')}`;
        try {
          if (customerId) {
            const cRef = doc(db, 'point_events', `${tripId}_customer`);
            const cSnap = await getDoc(cRef);
            if (!cSnap.exists()) {
              await setDoc(cRef, {
                tripId,
                userId: customerId,
                role: 'customer',
                points: 1,
                completedAt: completedTs,
                dateKey,
              });
            }
          }
          if (driverId) {
            const pRef = doc(db, 'point_events', `${tripId}_partner`);
            const pSnap = await getDoc(pRef);
            if (!pSnap.exists()) {
              await setDoc(pRef, {
                tripId,
                userId: driverId,
                role: 'partner',
                points: 1,
                completedAt: completedTs,
                dateKey,
              });
            }
          }
          await updateDoc(doc(db, 'trips', trip.id), {
            pointsAwarded: true,
            pointsAwardedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking if a trip record lacks valid customerId/driverId
        }
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal memuat data admin.');
    } finally {
      setLoadingData(false);
    }
  }, [fetchSafe, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadDashboardData();
    }
  }, [isAdmin, loadDashboardData]);

  const pointsByUser = useMemo(
    () => aggregatePointsByUser(pointEvents, new Date(), competitionStatus?.winnerResets),
    [pointEvents, competitionStatus]
  );

  const classifiedUsers = useMemo(() => {
    const verifiedPartnerIds = new Set<string>();
    const driverMap = new Map<string, GenericRow>();
    for (const d of driversList) {
      driverMap.set(d.id, d);
      if (d.verificationStatus === 'approved') {
        verifiedPartnerIds.add(d.id);
      }
    }

    // Deduplicate strictly by UID across pengguna, users, and drivers so no user is lost or doubled
    const byUid = new Map<
      string,
      {
        uid: string;
        name: string;
        username: string;
        email: string;
        phone: string;
        isPartner: boolean;
        points: number;
        lifetimePoints: number;
        joinedAtMs: number;
        isBlocked: boolean;
        __col: string;
        raw: GenericRow;
      }
    >();

    for (const row of usersList) {
      const uid = row.id;
      const existing = byUid.get(uid);
      const isPartner = verifiedPartnerIds.has(uid);
      const rowName = String(row.name || row.displayName || '').trim();
      const rowPhone = String(row.phone || phoneByUid[uid] || '').trim();
      const rowUsername = typeof row.username === 'string' ? row.username : '';
      const rowEmail = typeof row.email === 'string' ? row.email : '';
      const joinedMs =
        firestoreTimestampToMs(row.createdAt) ?? firestoreTimestampToMs(row.updatedAt) ?? Number.MAX_SAFE_INTEGER;
      const isBlocked = row.accountStatus === 'banned' || row.accountStatus === 'suspended';

      if (!existing) {
        byUid.set(uid, {
          uid,
          name: rowName || uid,
          username: rowUsername,
          email: rowEmail,
          phone: rowPhone,
          isPartner,
          points: pointsByUser[uid]?.all ?? 0,
          lifetimePoints: pointsByUser[uid]?.lifetime ?? 0,
          joinedAtMs: joinedMs,
          isBlocked,
          __col: row.__col,
          raw: row,
        });
      } else {
        // Prefer richer fields & /pengguna primary collection without duplicating rows
        byUid.set(uid, {
          ...existing,
          name: existing.name === existing.uid && rowName ? rowName : existing.name,
          username: existing.username || rowUsername,
          email: existing.email || rowEmail,
          phone: existing.phone || rowPhone,
          isPartner: existing.isPartner || isPartner,
          joinedAtMs: Math.min(existing.joinedAtMs, joinedMs),
          isBlocked: existing.isBlocked || isBlocked,
          __col: existing.__col === 'pengguna' ? existing.__col : row.__col,
        });
      }
    }

    // Ensure verified drivers not present in pengguna/users are still counted as Partner
    for (const d of driversList) {
      if (byUid.has(d.id)) continue;
      byUid.set(d.id, {
        uid: d.id,
        name: String(d.fullName || d.id),
        username: '',
        email: '',
        phone: String(phoneByUid[d.id] || ''),
        isPartner: d.verificationStatus === 'approved',
        points: pointsByUser[d.id]?.all ?? 0,
        lifetimePoints: pointsByUser[d.id]?.lifetime ?? 0,
        joinedAtMs:
          firestoreTimestampToMs(d.createdAt) ?? firestoreTimestampToMs(d.updatedAt) ?? Number.MAX_SAFE_INTEGER,
        isBlocked: d.accountStatus === 'banned' || d.accountStatus === 'suspended',
        __col: 'drivers',
        raw: d,
      });
    }

    return Array.from(byUid.values());
  }, [driversList, phoneByUid, pointsByUser, usersList]);

  const customerCount = useMemo(
    () => classifiedUsers.filter((u) => !u.isPartner).length,
    [classifiedUsers]
  );
  const partnerCount = useMemo(
    () => classifiedUsers.filter((u) => u.isPartner).length,
    [classifiedUsers]
  );
  const ratioLabel = useMemo(
    () => formatPartnerCustomerRatio(partnerCount, customerCount),
    [customerCount, partnerCount]
  );
  const showTooManyPartnersWarning = useMemo(
    () => shouldWarnTooManyPartners(partnerCount, customerCount),
    [customerCount, partnerCount]
  );

  const visibleClassifiedUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const digitsOnly = q.replace(/\D/g, '');
    const filtered = classifiedUsers.filter((u) => {
      if (userCategoryTab === 'customer' && u.isPartner) return false;
      if (userCategoryTab === 'partner' && !u.isPartner) return false;
      if (!q) return true;
      const nameMatch = u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q);
      const phoneMatch =
        u.phone.toLowerCase().includes(q) ||
        (digitsOnly.length >= 3 && u.phone.replace(/\D/g, '').includes(digitsOnly));
      return nameMatch || phoneMatch;
    });

    return filtered.sort((a, b) => {
      if (sortByPoints) {
        if (b.points !== a.points) return b.points - a.points;
        if (a.joinedAtMs !== b.joinedAtMs) return a.joinedAtMs - b.joinedAtMs;
      }
      return a.name.localeCompare(b.name, 'id');
    });
  }, [classifiedUsers, sortByPoints, userCategoryTab, userSearch]);

  const logAdminAction = useCallback(
    async (action: string, targetCollection: string, targetId: string) => {
      if (!db || !user) return;
      try {
        await addDoc(collection(db, 'admin_logs'), {
          action,
          actorUid: user.uid,
          actorRole: 'super_admin',
          targetCollection,
          targetId,
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking
      }
    },
    [user]
  );

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) {
      setAuthError('Konfigurasi Firebase belum tersedia.');
      return;
    }
    setAuthError(null);
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Email atau kata sandi tidak valid.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!auth || !googleProvider) {
      setAuthError('Login Google belum tersedia.');
      return;
    }
    setAuthError(null);
    setSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (auth) await signOut(auth);
    setEmail('');
    setPassword('');
    setStatusMsg(null);
  };

  const handleToggleBlock = async (row: GenericRow) => {
    if (!db) return;
    const isBlocked = row.accountStatus === 'banned' || row.accountStatus === 'suspended';
    const nextStatus = isBlocked ? 'active' : 'banned';
    setActingId(row.id);
    setStatusMsg(null);
    try {
      await updateDoc(doc(db, row.__col, row.id), {
        accountStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(nextStatus === 'banned' ? 'USER_BLOCKED' : 'USER_UNBLOCKED', row.__col, row.id);
      setStatusMsg(
        nextStatus === 'banned'
          ? `Pengguna ${String(row.name || row.id)} diblokir.`
          : `Pengguna ${String(row.name || row.id)} diaktifkan kembali.`
      );
      await loadDashboardData();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal mengubah status pengguna.');
    } finally {
      setActingId(null);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!db || !confirmDelete) return;
    setActingId(confirmDelete.id);
    setStatusMsg(null);
    try {
      await deleteDoc(doc(db, confirmDelete.col, confirmDelete.id));
      await logAdminAction(
        confirmDelete.kind === 'user' ? 'USER_DELETED' : 'POST_DELETED',
        confirmDelete.col,
        confirmDelete.id
      );
      setStatusMsg(`${confirmDelete.label} berhasil dihapus.`);
      setConfirmDelete(null);
      await loadDashboardData();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setActingId(null);
    }
  };

  const handleResolveReport = async (row: GenericRow) => {
    if (!db || !user) return;
    setActingId(row.id);
    setStatusMsg(null);
    try {
      await updateDoc(doc(db, row.__col, row.id), {
        status: 'resolved',
        resolvedBy: user.email || user.uid,
        resolvedAt: serverTimestamp(),
      });
      await logAdminAction('REPORT_RESOLVED', row.__col, row.id);
      setStatusMsg(`Laporan ${row.id} ditandai selesai.`);
      await loadDashboardData();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal menyelesaikan laporan.');
    } finally {
      setActingId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen w-full aurora-global-bg text-white flex items-center justify-center p-6">
        <p className="text-sm text-slate-200">Memverifikasi sesi halaman /admin...</p>
      </div>
    );
  }

  // Logged out -> Admin Login page ONLY (no redirect to main app login)
  if (!user) {
    return (
      <div className="min-h-screen w-full aurora-global-bg text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-5">
          <div className="space-y-1.5 pb-4 border-b border-white/[0.12]">
            <JivlayLogo size="md" />
            <p className="text-xs text-slate-400">Halaman login terpisah khusus administrator (/admin)</p>
          </div>

          {!isFirebaseConfigured && (
            <div className="border-l-2 border-amber-400 pl-3 py-1 text-xs text-amber-200">
              Konfigurasi Firebase belum ditemukan.
            </div>
          )}

          {authError && (
            <div className="border-l-2 border-rose-400 pl-3 py-1 text-xs text-rose-200">
              {authError}
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Admin</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alibinsukardi72@gmail.com"
                  className="w-full min-h-[44px] rounded-md border border-white/[0.18] bg-[#080a1c] pl-10 pr-3 text-sm text-white outline-none focus:border-violet-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full min-h-[44px] rounded-md border border-white/[0.18] bg-[#080a1c] pl-10 pr-3 text-sm text-white outline-none focus:border-violet-400"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Memeriksa Akun...' : 'Masuk Admin'}
            </button>
          </form>

          {isFirebaseConfigured && (
            <>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="h-px flex-1 bg-white/[0.12]" />
                <span>atau</span>
                <span className="h-px flex-1 bg-white/[0.12]" />
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleLogin()}
                className="w-full min-h-[44px] rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-violet-300" />
                <span>Masuk dengan Google</span>
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // Logged in but NOT admin -> exact "Akses Ditolak - Hanya Admin" screen, NO redirect
  if (!isAdmin) {
    return (
      <div className="min-h-screen w-full aurora-global-bg text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md py-6 border-y border-white/[0.12] text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-rose-300 mx-auto" />
          <h1 className="text-xl font-bold text-rose-200">Akses Ditolak - Hanya Admin</h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            Akun <span className="font-semibold text-white">{user.email || user.uid}</span> tidak memiliki hak akses administrator untuk membuka halaman <code className="text-violet-300">/admin</code>.
          </p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full min-h-[42px] rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-sm font-semibold text-white cursor-pointer"
          >
            Keluar &amp; Ganti Akun Admin
          </button>
        </div>
      </div>
    );
  }

  // Authenticated as Ali Sukardi / Active Admin -> Isolated Admin Dashboard
  return (
    <div className="min-h-screen w-full aurora-global-bg text-white overflow-x-auto">
      <div className="w-full min-w-[320px]">
        <header className="w-full border-b border-white/[0.12] jivlay-topbar px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <JivlayLogo size="sm" />
            <div className="border-l border-white/[0.12] pl-3 min-w-0">
              <h1 className="text-sm font-bold text-white leading-tight">Dasbor Admin</h1>
              <p className="text-[11px] text-slate-400 break-words">
                <span className="text-violet-300 font-semibold">{user.displayName || user.email}</span> ({user.email})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadDashboardData()}
              className="min-h-[36px] px-3 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[36px] px-3 rounded-md border border-rose-400/40 bg-[#080a1c] hover:bg-rose-500/15 text-xs font-semibold text-rose-200 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Admin</span>
            </button>
          </div>
        </header>

        {dataError && (
          <div className="border-b border-white/[0.10] border-l-2 border-l-rose-400 px-4 sm:px-6 py-3 text-xs text-rose-200">
            {dataError}
          </div>
        )}
        {statusMsg && (
          <div className="border-b border-white/[0.10] border-l-2 border-l-emerald-400 px-4 sm:px-6 py-3 text-xs text-emerald-200">
            {statusMsg}
          </div>
        )}

        <section className="w-full border-b border-white/[0.12]">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-white/[0.10]">
            <div className="px-4 sm:px-6 py-4 space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Users className="w-4 h-4 text-sky-300 shrink-0" />
                <span>Customer</span>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">{customerCount}</p>
              <p className="text-[11px] text-slate-400">{customerCount} orang · tanpa verifikasi dokumen</p>
            </div>
            <div className="px-4 sm:px-6 py-4 space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <ShieldCheck className="w-4 h-4 text-violet-300 shrink-0" />
                <span>Partner</span>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">{partnerCount}</p>
              <p className="text-[11px] text-slate-400">{partnerCount} orang · dokumen terverifikasi</p>
            </div>
            <div className="px-4 sm:px-6 py-4 space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <FileText className="w-4 h-4 text-sky-300 shrink-0" />
                <span>Total Postingan &amp; Konten</span>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">{postsList.length}</p>
              <p className="text-[11px] text-slate-500">Koleksi /postingan, /posts &amp; /videos</p>
            </div>
            <div className="px-4 sm:px-6 py-4 space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Total Laporan</span>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-white tabular-nums">{reportsList.length}</p>
              <p className="text-[11px] text-slate-500">Koleksi /laporan &amp; /user_reports</p>
            </div>
          </div>

          <div className="border-t border-white/[0.10] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-400">Perbandingan Partner &amp; Customer:</span>
            <span className="font-semibold text-white tabular-nums">{ratioLabel}</span>
          </div>

          {showTooManyPartnersWarning && (
            <div className="border-t border-white/[0.10] border-l-2 border-l-amber-400 px-4 sm:px-6 py-3 flex items-center gap-2.5 text-xs text-amber-200 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Partner terlalu banyak dibanding customer, rawan rebutan penumpang</span>
            </div>
          )}
        </section>

        <div className="flex flex-wrap border-b border-white/[0.12] px-2 sm:px-4 overflow-x-auto no-scrollbar">
          {[
            ...(isOwner
              ? [
                  { id: 'wallet' as AdminTab, label: `Wallet Admin & Komisi (${commissionHistory.length})` },
                  { id: 'pricing' as AdminTab, label: 'Harga & Komisi (%)' },
                ]
              : []),
            { id: 'users' as AdminTab, label: `Daftar User (${classifiedUsers.length})` },
            ...(isOwner
              ? [
                  {
                    id: 'winners' as AdminTab,
                    label: `Pemenang Periode (${competitionStatus?.lockedPeriods.length ?? 0})`,
                  },
                ]
              : []),
            { id: 'posts' as AdminTab, label: `Moderasi Konten (${postsList.length})` },
            { id: 'reports' as AdminTab, label: `Laporan (${reportsList.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[44px] px-3.5 text-xs font-semibold border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id
                  ? 'border-violet-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <section className="w-full overflow-hidden">
          {tab === 'users' && (
            <div>
              <div className="px-4 sm:px-6 py-3.5 border-b border-white/[0.10] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 border-b lg:border-b-0 border-white/[0.08] pb-2 lg:pb-0">
                  {[
                    { id: 'all' as const, label: `Semua (${classifiedUsers.length})` },
                    { id: 'customer' as const, label: `Customer (${customerCount})` },
                    { id: 'partner' as const, label: `Partner (${partnerCount})` },
                  ].map((ct) => (
                    <button
                      key={ct.id}
                      type="button"
                      onClick={() => setUserCategoryTab(ct.id)}
                      className={`pb-1 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
                        userCategoryTab === ct.id
                          ? 'border-violet-400 text-white'
                          : 'border-transparent text-slate-400 hover:text-white'
                      }`}
                    >
                      {ct.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Cari nama atau nomor HP..."
                      className="w-full min-h-[36px] pl-8 pr-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSortByPoints((prev) => !prev)}
                    className={`min-h-[36px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
                      sortByPoints
                        ? 'border-amber-400/50 text-amber-200 bg-[#080a1c]'
                        : 'border-white/[0.18] text-slate-300 bg-[#080a1c]'
                    }`}
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    <span>{sortByPoints ? 'Poin Terbanyak' : 'Urut Nama'}</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="p-4">Nama / ID</th>
                      <th className="p-4">Kategori</th>
                      <th className="p-4">No. HP / Username</th>
                      <th className="p-4 text-right">Poin</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {visibleClassifiedUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-400">
                          Tidak ada pengguna sesuai filter atau pencarian.
                        </td>
                      </tr>
                    ) : (
                      visibleClassifiedUsers.map((u) => (
                        <tr key={u.uid}>
                          <td className="p-4">
                            <p className="font-semibold text-white">{u.name}</p>
                            <p className="text-[11px] text-slate-500">{u.uid}</p>
                          </td>
                          <td className="p-4">
                            <span
                              className={`font-semibold ${
                                u.isPartner ? 'text-violet-300' : 'text-sky-300'
                              }`}
                            >
                              {u.isPartner ? 'Partner' : 'Customer'}
                            </span>
                          </td>
                          <td className="p-4 text-slate-300">
                            <span>{u.phone || '-'}</span>
                            {u.username ? (
                              <span className="block text-[11px] text-slate-500">@{u.username}</span>
                            ) : null}
                          </td>
                          <td className="p-4 text-right">
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-300 tabular-nums">
                              <Trophy className="w-3.5 h-3.5" />
                              {formatLeaderboardPoints(u.points)} peringkat
                            </span>
                            <span className="block text-[11px] text-slate-400 tabular-nums mt-0.5">
                              {formatLeaderboardPoints(u.lifetimePoints)} seumur hidup
                            </span>
                          </td>
                          <td className="p-4">
                            <span className={`font-semibold ${u.isBlocked ? 'text-rose-300' : 'text-emerald-300'}`}>
                              {u.isBlocked ? 'DIBLOKIR' : 'AKTIF'}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={actingId === u.uid}
                                onClick={() => void handleToggleBlock(u.raw)}
                                className={`min-h-[32px] px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                  u.isBlocked
                                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                    : 'bg-amber-600 hover:bg-amber-500 text-white'
                                }`}
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>{u.isBlocked ? 'Aktifkan' : 'Blokir'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={actingId === u.uid}
                                onClick={() =>
                                  setConfirmDelete({ kind: 'user', id: u.uid, col: u.__col, label: u.name })
                                }
                                className="min-h-[32px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'winners' && (
            <div className="px-4 sm:px-6 py-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.10] pb-3">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-300" />
                    Arsip Pemenang Periode Terkunci
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Jadwal penguncian otomatis server: setiap tanggal 1 pukul 18.00 WIB (Asia/Jakarta).
                  </p>
                </div>
                {competitionStatus?.nextLockLabel && (
                  <span className="text-xs font-medium text-amber-200 tabular-nums">
                    Penguncian berikutnya: {competitionStatus.nextLockLabel}
                  </span>
                )}
              </div>

              {!competitionStatus || competitionStatus.lockedPeriods.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Belum ada periode yang terkunci. Hasil penguncian pertama akan muncul otomatis di sini.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.10]">
                  {competitionStatus.lockedPeriods.map((period) => (
                    <div key={period.periodKey} className="py-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">Periode {period.label}</h3>
                        <span className="text-[11px] text-amber-200 inline-flex items-center gap-1 tabular-nums">
                          <Lock className="w-3 h-3" />
                          Dikunci: {formatWibDateTime(period.boundaryAtMs)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/[0.10]">
                        <div className="pb-3 md:pb-0 md:pr-4">
                          <p className="text-xs font-semibold text-amber-300 mb-2">
                            Top 3 Customer ({period.topCustomers.length})
                          </p>
                          {period.topCustomers.length === 0 ? (
                            <p className="text-xs text-slate-500">Tidak ada pemenang customer.</p>
                          ) : (
                            <div className="divide-y divide-white/[0.08]">
                              {period.topCustomers.map((w) => (
                                <div key={w.uid} className="flex items-center justify-between gap-2 text-xs py-1.5">
                                  <div className="min-w-0 flex items-center gap-2">
                                    <span className="font-bold text-amber-300 w-5 shrink-0">#{w.rank}</span>
                                    <span className="text-white break-words">{w.name}</span>
                                  </div>
                                  <span className="font-mono-num text-slate-300 tabular-nums shrink-0">
                                    {formatLeaderboardPoints(w.points)} poin
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="pt-3 md:pt-0 md:pl-4">
                          <p className="text-xs font-semibold text-violet-300 mb-2">
                            Top 3 Partner ({period.topPartners.length})
                          </p>
                          {period.topPartners.length === 0 ? (
                            <p className="text-xs text-slate-500">Tidak ada pemenang partner.</p>
                          ) : (
                            <div className="divide-y divide-white/[0.08]">
                              {period.topPartners.map((w) => (
                                <div key={w.uid} className="flex items-center justify-between gap-2 text-xs py-1.5">
                                  <div className="min-w-0 flex items-center gap-2">
                                    <span className="font-bold text-violet-300 w-5 shrink-0">#{w.rank}</span>
                                    <span className="text-white break-words">{w.name}</span>
                                  </div>
                                  <span className="font-mono-num text-slate-300 tabular-nums shrink-0">
                                    {formatLeaderboardPoints(w.points)} poin
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'posts' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-4">Penulis</th>
                  <th className="p-4">Koleksi</th>
                  <th className="p-4">Konten</th>
                  <th className="p-4 text-right">Moderasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {postsList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-400">
                      Belum ada postingan atau video ditemukan.
                    </td>
                  </tr>
                ) : (
                  postsList.map((p) => (
                    <tr key={`${p.__col}-${p.id}`}>
                      <td className="p-4 font-semibold text-white">{String(p.authorName || p.authorId || p.id)}</td>
                      <td className="p-4 text-violet-300">/{p.__col}</td>
                      <td className="p-4 text-slate-300 max-w-lg break-words">
                        {String(p.content || p.caption || p.title || '-')}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          disabled={actingId === p.id}
                          onClick={() =>
                            setConfirmDelete({
                              kind: 'post',
                              id: p.id,
                              col: p.__col,
                              label: String(p.authorName || p.id),
                            })
                          }
                          className="min-h-[32px] px-3 rounded-md bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus Konten</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === 'reports' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-4">ID / Koleksi</th>
                  <th className="p-4">Kategori</th>
                  <th className="p-4">Deskripsi</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {reportsList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      Belum ada laporan masuk.
                    </td>
                  </tr>
                ) : (
                  reportsList.map((r) => {
                    const done = r.status === 'resolved' || r.status === 'closed';
                    return (
                      <tr key={`${r.__col}-${r.id}`}>
                        <td className="p-4">
                          <p className="text-white">{r.id}</p>
                          <p className="text-[11px] text-slate-500">/{r.__col}</p>
                        </td>
                        <td className="p-4 text-violet-300">{String(r.category || r.targetType || 'pelanggaran')}</td>
                        <td className="p-4 text-slate-300 max-w-md break-words">
                          {String(r.description || r.reason || '-')}
                        </td>
                        <td className="p-4">
                          <span className={`font-semibold ${done ? 'text-emerald-300' : 'text-amber-300'}`}>
                            {done ? 'SELESAI' : 'PROSES'}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          {!done ? (
                            <button
                              type="button"
                              disabled={actingId === r.id}
                              onClick={() => void handleResolveReport(r)}
                              className="min-h-[32px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Selesaikan</span>
                            </button>
                          ) : (
                            <span className="text-emerald-300 text-[11px]">Sudah ditangani</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {tab === 'wallet' && (
            <div className="divide-y divide-white/[0.10]">
              <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-emerald-300" />
                    <span>Wallet Admin &amp; Riwayat Komisi Perjalanan</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Komisi otomatis terpotong saat Partner klik Selesaikan Perjalanan dan langsung masuk ke saldo Wallet Admin secara live.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-400">Komisi Aktif Saat Ini</p>
                  <p className="text-sm font-bold text-violet-300 tabular-nums">
                    {commissionPercentInput !== '' ? `${commissionPercentInput}%` : 'Belum diatur'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.10]">
                <div className="px-4 sm:px-6 py-4">
                  <p className="text-[11px] text-emerald-200/80">Saldo Wallet Admin</p>
                  <p className="text-2xl font-bold text-emerald-300 tabular-nums mt-1">
                    Rp {adminWallet.balance.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="px-4 sm:px-6 py-4">
                  <p className="text-[11px] text-violet-200/80">Total Komisi Masuk</p>
                  <p className="text-2xl font-bold text-white tabular-nums mt-1">
                    Rp {adminWallet.tripCommissionRevenue.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="px-4 sm:px-6 py-4">
                  <p className="text-[11px] text-slate-400">Total Perjalanan Diselesaikan</p>
                  <p className="text-2xl font-bold text-white tabular-nums mt-1">
                    {adminWallet.totalTripsSettled}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.10] text-slate-400">
                    <tr>
                      <th className="p-3.5">ID Perjalanan</th>
                      <th className="p-3.5">Partner</th>
                      <th className="p-3.5 text-right">Total Ongkos</th>
                      <th className="p-3.5 text-right">Komisi Terpotong</th>
                      <th className="p-3.5 text-right">Masuk Wallet Admin</th>
                      <th className="p-3.5 text-right">Masuk Wallet Partner</th>
                      <th className="p-3.5 text-right">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.10]">
                    {commissionHistory.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-400">
                          Belum ada riwayat komisi perjalanan. Saat Partner menyelesaikan perjalanan, data langsung tercatat di sini.
                        </td>
                      </tr>
                    ) : (
                      commissionHistory.map((row) => {
                        const ts = row.createdAt as { toDate?: () => Date } | undefined;
                        const timeLabel = ts?.toDate
                          ? ts.toDate().toLocaleString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-';
                        return (
                          <tr key={row.id} className="hover:bg-white/[0.03]">
                            <td className="p-3.5 font-mono text-white">
                              {String(row.tripId || row.orderRef || row.id)}
                            </td>
                            <td className="p-3.5 text-slate-300">
                              {String(row.driverName || row.driverId || '-')}
                            </td>
                            <td className="p-3.5 text-right tabular-nums text-white font-semibold">
                              Rp {Number(row.grossFare ?? 0).toLocaleString('id-ID')}
                            </td>
                            <td className="p-3.5 text-right tabular-nums text-rose-300 font-semibold">
                              Rp {Number(row.commissionAmount ?? 0).toLocaleString('id-ID')}
                              <span className="ml-1 text-[11px] text-slate-400">
                                ({Number(row.commissionPercent ?? 0)}%)
                              </span>
                            </td>
                            <td className="p-3.5 text-right tabular-nums text-emerald-300 font-bold">
                              +Rp {Number(row.adminWalletCredit ?? row.commissionAmount ?? 0).toLocaleString('id-ID')}
                            </td>
                            <td className="p-3.5 text-right tabular-nums text-sky-300 font-semibold">
                              +Rp {Number(row.driverNetAmount ?? 0).toLocaleString('id-ID')}
                            </td>
                            <td className="p-3.5 text-right text-[11px] text-slate-400">
                              {timeLabel}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'pricing' && (
            <div className="divide-y divide-white/[0.10]">
              <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Tag className="w-4 h-4 text-violet-300" />
                    <span>Harga 10 Layanan &amp; Persentase Komisi (Live)</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isOwner
                      ? 'Tidak dikunci. Owner bebas mengubah harga & persentase komisi kapan saja — langsung aktif di aplikasi.'
                      : 'Mode hanya baca. Hanya Owner yang bisa mengubah harga layanan & komisi.'}
                  </p>
                </div>
                {isOwner && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPricingInputs(makeDefaultPricingInputs());
                        setStatusMsg('Standar Gojek / Grab / Lalamove dimuat. Klik Simpan untuk menerapkan.');
                      }}
                      className="min-h-[38px] px-3.5 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Standar Gojek/Grab/Lalamove</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingPricing}
                      onClick={() => void handleSavePricing()}
                      className="min-h-[38px] px-4 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingPricing ? 'Menyimpan...' : 'Simpan Harga & Komisi'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label className="text-xs font-bold text-white block">
                    Persentase Komisi Otomatis ke Wallet Admin (%)
                  </label>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Dipotong otomatis dari ongkos perjalanan saat Driver klik Selesaikan Perjalanan (disimpan di /pengaturan_harga/default).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    disabled={!isOwner}
                    readOnly={!isOwner}
                    value={commissionPercentInput}
                    onChange={(e) => setCommissionPercentInput(e.target.value)}
                    className={`w-28 min-h-[38px] rounded-md border border-white/[0.18] bg-[#080a1c] px-3 text-sm font-bold tabular-nums ${
                      isOwner ? 'text-emerald-300' : 'text-slate-400 opacity-70 cursor-not-allowed'
                    }`}
                  />
                  <span className="text-sm font-bold text-white">%</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.10] text-slate-400">
                    <tr>
                      <th className="p-3.5 w-12">No</th>
                      <th className="p-3.5">Layanan</th>
                      <th className="p-3.5">Tarif / km (Rp)</th>
                      <th className="p-3.5">Tarif Minimal (Rp)</th>
                      <th className="p-3.5 text-right">Standar Awal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.10]">
                    {ORDERED_SERVICE_PRICING_LIST.map((svc, idx) => (
                      <tr key={svc.id} className="hover:bg-white/[0.03]">
                        <td className="p-3.5 text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="p-3.5 font-semibold text-white">{svc.label}</td>
                        <td className="p-3.5">
                          <input
                            type="number"
                            min={0}
                            step={100}
                            disabled={!isOwner}
                            readOnly={!isOwner}
                            value={pricingInputs[svc.id].perKm}
                            onChange={(e) =>
                              setPricingInputs((prev) => ({
                                ...prev,
                                [svc.id]: { ...prev[svc.id], perKm: e.target.value },
                              }))
                            }
                            className={`w-40 min-h-[36px] rounded-md border border-white/[0.18] bg-[#080a1c] px-3 text-xs tabular-nums ${
                              isOwner ? 'text-white' : 'text-slate-400 opacity-70 cursor-not-allowed'
                            }`}
                          />
                        </td>
                        <td className="p-3.5">
                          <input
                            type="number"
                            min={0}
                            step={100}
                            disabled={!isOwner}
                            readOnly={!isOwner}
                            value={pricingInputs[svc.id].minFare}
                            onChange={(e) =>
                              setPricingInputs((prev) => ({
                                ...prev,
                                [svc.id]: { ...prev[svc.id], minFare: e.target.value },
                              }))
                            }
                            className={`w-44 min-h-[36px] rounded-md border border-white/[0.18] bg-[#080a1c] px-3 text-xs tabular-nums ${
                              isOwner ? 'text-white' : 'text-slate-400 opacity-70 cursor-not-allowed'
                            }`}
                          />
                        </td>
                        <td className="p-3.5 text-right text-[11px] text-slate-400 tabular-nums">
                          Rp {svc.defaultPerKm.toLocaleString('id-ID')}/km · min Rp {svc.defaultMinFare.toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md border border-white/[0.18] jivlay-sheet p-6 space-y-4">
            <h2 className="text-base font-bold text-white">
              Konfirmasi Hapus {confirmDelete.kind === 'user' ? 'User' : 'Konten'}
            </h2>
            <p className="text-xs text-slate-300">
              Yakin menghapus permanen <span className="font-semibold text-white">{confirmDelete.label}</span> dari <code className="text-violet-300">/{confirmDelete.col}</code>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[38px] px-4 rounded-md border border-white/[0.18] bg-[#080a1c] text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actingId === confirmDelete.id}
                onClick={() => void handleDeleteConfirmed()}
                className="min-h-[38px] px-4 rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {actingId === confirmDelete.id ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
