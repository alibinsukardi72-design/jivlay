import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { addDoc, collection, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, testFirestoreConnection } from '../config/firebase';
import {
  createDemoProfileForRole,
  createInitialDemoState,
  DemoStoreState,
} from '../data/demoStore';
import { AdminFunctions } from '../services/functionsClient';
import {
  AdminModuleId,
  AdminRole,
  AdminUserRecord,
  ROLE_LABELS,
  ROLE_MODULE_MATRIX,
} from '../types/admin';

interface AdminAuthContextValue {
  firebaseReady: boolean;
  firestoreConnected: boolean;
  isDemoMode: boolean;
  demoData: DemoStoreState;
  updateDemoData: (updater: (prev: DemoStoreState) => DemoStoreState) => void;
  authLoading: boolean;
  firebaseUser: User | null;
  adminProfile: AdminUserRecord | null;
  customClaimRole: AdminRole | null;
  mfaVerified: boolean;
  sessionId: string | null;
  failedAttempts: number;
  lockUntilMs: number;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  enterDemoPreview: (role?: AdminRole) => void;
  switchDemoRole: (role: AdminRole) => void;
  signInOfficer: (email: string, password: string) => Promise<void>;
  signInOfficerGoogle: () => Promise<void>;
  verifySecondFactor: (passcode: string, otpCode?: string) => Promise<void>;
  bootstrapSuperAdmin: (bootstrapKey: string, displayName: string) => Promise<void>;
  sendAdminPasswordReset: (email: string) => Promise<void>;
  logoutOfficer: () => Promise<void>;
  canAccessModule: (moduleId: AdminModuleId) => boolean;
}

const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'alibinsukardi72@gmail.com';

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firestoreConnected, setFirestoreConnected] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoData, setDemoData] = useState<DemoStoreState>(() => createInitialDemoState());
  const [authLoading, setAuthLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminUserRecord | null>(null);
  const [customClaimRole, setCustomClaimRole] = useState<AdminRole | null>(null);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntilMs, setLockUntilMs] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  const updateDemoData = useCallback((updater: (prev: DemoStoreState) => DemoStoreState) => {
    setDemoData((prev) => updater(prev));
  }, []);

  useEffect(() => {
    void testFirestoreConnection().then((res) => setFirestoreConnected(res.ok));
  }, []);

  const appendSecurityAuditLog = useCallback(
    async (action: string, actorUid: string, actorRole: string, detail: string) => {
      if (isDemoMode) {
        updateDemoData((prev) => ({
          ...prev,
          adminLogs: [
            {
              id: `log-sec-${Date.now()}`,
              action,
              actorUid,
              actorRole,
              targetCollection: 'admin_sessions',
              targetId: detail.slice(0, 120),
              createdAt: new Date().toISOString(),
            },
            ...prev.adminLogs,
          ],
        }));
        return;
      }
      if (!db || !auth?.currentUser) return;
      try {
        await addDoc(collection(db, 'admin_logs'), {
          action,
          actorUid,
          actorRole,
          targetCollection: 'admin_sessions',
          targetId: detail.slice(0, 120),
          deviceLabel: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Browser',
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking audit write
      }
    },
    [isDemoMode, updateDemoData]
  );

  const loadOfficerAuthorization = useCallback(async (user: User | null) => {
    if (!user || !db) {
      setAdminProfile(null);
      setCustomClaimRole(null);
      setMfaVerified(false);
      setSessionId(null);
      return;
    }

    const isBootstrappedOwner =
      user.emailVerified &&
      (user.email || '').toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL;

    try {
      const tokenRes = await user.getIdTokenResult(true);
      const claimRole = (tokenRes.claims.adminRole as AdminRole | undefined) ?? null;
      setCustomClaimRole(claimRole || (isBootstrappedOwner ? 'super_admin' : null));

      const snap = await getDoc(doc(db, 'admin_users', user.uid));
      if (!snap.exists()) {
        if (isBootstrappedOwner) {
          setAdminProfile({
            id: user.uid,
            uid: user.uid,
            email: user.email || BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
            displayName: user.displayName || 'Super Admin GFly',
            role: 'super_admin',
            status: 'active',
            canReadPlatformWallet: true,
            totpEnabled: false,
            lastDevice: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Browser',
          });
          setMfaVerified(true);
          setSessionId(`owner-session-${user.uid.slice(0, 8)}`);
          return;
        }
        setAdminProfile(null);
        return;
      }
      const raw = snap.data() as Record<string, unknown>;
      const resolvedRole = (
        typeof raw.role === 'string' ? raw.role : isBootstrappedOwner ? 'super_admin' : 'moderator'
      ) as AdminRole;
      const totpEnabled = typeof raw.totpEnabled === 'boolean' ? raw.totpEnabled : false;
      setAdminProfile({
        id: snap.id,
        uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : snap.id,
        email: typeof raw.email === 'string' && raw.email ? raw.email : user.email || '',
        displayName:
          typeof raw.displayName === 'string' && raw.displayName ? raw.displayName : user.displayName || 'Officer',
        role: resolvedRole,
        status: raw.status === 'suspended' ? 'suspended' : 'active',
        canReadPlatformWallet:
          typeof raw.canReadPlatformWallet === 'boolean'
            ? raw.canReadPlatformWallet
            : isBootstrappedOwner || resolvedRole === 'super_admin' || resolvedRole === 'finance_admin',
        totpEnabled,
        lastDevice: typeof raw.lastDevice === 'string' ? raw.lastDevice : undefined,
        lastLoginAt: raw.lastLoginAt,
      });
      if (isBootstrappedOwner && !totpEnabled) {
        setMfaVerified(true);
        setSessionId(`owner-session-${user.uid.slice(0, 8)}`);
        void appendSecurityAuditLog(
          'ADMIN_LOGIN_VERIFIED_ROLE',
          user.uid,
          resolvedRole,
          `email=${user.email || ''} · 3-layer-gate=ok`
        );
      }
    } catch {
      if (isBootstrappedOwner) {
        setCustomClaimRole('super_admin');
        setAdminProfile({
          id: user.uid,
          uid: user.uid,
          email: user.email || BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
          displayName: user.displayName || 'Super Admin GFly',
          role: 'super_admin',
          status: 'active',
          canReadPlatformWallet: true,
          totpEnabled: false,
        });
        setMfaVerified(true);
        setSessionId(`owner-session-${user.uid.slice(0, 8)}`);
      } else {
        setAdminProfile(null);
        setCustomClaimRole(null);
      }
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      void loadOfficerAuthorization(user).finally(() => setAuthLoading(false));
    });
    return unsub;
  }, [loadOfficerAuthorization]);

  const enterDemoPreview = useCallback(
    (role: AdminRole = 'super_admin') => {
      const profile = createDemoProfileForRole(role);
      setIsDemoMode(true);
      setAdminProfile(profile);
      setCustomClaimRole(role);
      setMfaVerified(true);
      setSessionId(`demo-session-${role}`);
      showToast(`Masuk Mode Preview DEMO sebagai ${ROLE_LABELS[role]} (Data Simulasi).`);
    },
    [showToast]
  );

  const switchDemoRole = useCallback(
    (role: AdminRole) => {
      if (!isDemoMode) return;
      const fromDemoList = demoData.adminUsers.find((u) => u.role === role);
      const profile = fromDemoList ?? createDemoProfileForRole(role);
      setAdminProfile(profile);
      setCustomClaimRole(role);
      showToast(`Peran Preview DEMO diganti ke ${ROLE_LABELS[role]}.`);
    },
    [demoData.adminUsers, isDemoMode, showToast]
  );

  const signInOfficer = useCallback(
    async (email: string, password: string) => {
      if (!auth) {
        enterDemoPreview('super_admin');
        return;
      }
      const now = Date.now();
      if (lockUntilMs > now) {
        const secs = Math.ceil((lockUntilMs - now) / 1000);
        throw new Error(`Percobaan login dibatasi. Coba lagi dalam ${secs} detik.`);
      }

      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!cred.user.emailVerified) {
          await signOut(auth);
          throw new Error('Email administrator belum terverifikasi. Verifikasi email terlebih dahulu.');
        }
        setIsDemoMode(false);
        setFailedAttempts(0);
        await loadOfficerAuthorization(cred.user);
      } catch (err) {
        const next = failedAttempts + 1;
        setFailedAttempts(next);
        if (next >= 5) {
          setLockUntilMs(Date.now() + 15 * 60 * 1000);
          setFailedAttempts(0);
        }
        throw err;
      }
    },
    [enterDemoPreview, failedAttempts, loadOfficerAuthorization, lockUntilMs]
  );

  const signInOfficerGoogle = useCallback(async () => {
    if (!auth) {
      enterDemoPreview('super_admin');
      return;
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    if (!cred.user.emailVerified) {
      await signOut(auth);
      throw new Error('Email Google belum terverifikasi.');
    }
    setIsDemoMode(false);
    setFailedAttempts(0);
    await loadOfficerAuthorization(cred.user);
    showToast(`Login Google berhasil: ${cred.user.email}`);
  }, [enterDemoPreview, loadOfficerAuthorization, showToast]);

  const verifySecondFactor = useCallback(
    async (passcode: string, otpCode?: string) => {
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 100) : 'Browser';
      const res = await AdminFunctions.verifyPasscodeAndOtp({
        passcode,
        otpCode,
        deviceLabel: ua,
      });
      setSessionId(res.sessionId);
      setMfaVerified(true);
      showToast('Sesi Administrator terverifikasi penuh.');
    },
    [showToast]
  );

  const bootstrapSuperAdmin = useCallback(
    async (bootstrapKey: string, displayName: string) => {
      await AdminFunctions.bootstrapFirstSuperAdmin({ bootstrapKey, displayName });
      if (auth?.currentUser) {
        await auth.currentUser.getIdToken(true);
        await loadOfficerAuthorization(auth.currentUser);
      }
      showToast('Custom Claim Super Admin aktif. Lanjutkan verifikasi Security Passcode.');
    },
    [loadOfficerAuthorization, showToast]
  );

  const sendAdminPasswordReset = useCallback(async (email: string) => {
    if (!auth) throw new Error('Firebase Auth belum dikonfigurasi. Gunakan Mode Preview DEMO.');
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logoutOfficer = useCallback(async () => {
    if (!isDemoMode && sessionId) {
      await AdminFunctions.revokeAdminSession({ sessionId }).catch(() => undefined);
    }
    if (auth && firebaseUser) {
      await signOut(auth);
    }
    setIsDemoMode(false);
    setMfaVerified(false);
    setSessionId(null);
    setAdminProfile(null);
    setCustomClaimRole(null);
  }, [firebaseUser, isDemoMode, sessionId]);

  const canAccessModule = useCallback(
    (moduleId: AdminModuleId): boolean => {
      if (!adminProfile || adminProfile.status !== 'active') return false;
      const effectiveRole = customClaimRole || adminProfile.role;
      const baseAllowed = ROLE_MODULE_MATRIX[effectiveRole] ?? [];
      if (baseAllowed.includes(moduleId)) return true;
      if (moduleId === 'platform_wallet' && adminProfile.canReadPlatformWallet === true) {
        return true;
      }
      return false;
    },
    [adminProfile, customClaimRole]
  );

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      firebaseReady: isFirebaseConfigured,
      firestoreConnected,
      isDemoMode,
      demoData,
      updateDemoData,
      authLoading,
      firebaseUser,
      adminProfile,
      customClaimRole,
      mfaVerified,
      sessionId,
      failedAttempts,
      lockUntilMs,
      toastMessage,
      showToast,
      enterDemoPreview,
      switchDemoRole,
      signInOfficer,
      signInOfficerGoogle,
      verifySecondFactor,
      bootstrapSuperAdmin,
      sendAdminPasswordReset,
      logoutOfficer,
      canAccessModule,
    }),
    [
      adminProfile,
      authLoading,
      bootstrapSuperAdmin,
      canAccessModule,
      customClaimRole,
      demoData,
      enterDemoPreview,
      failedAttempts,
      firebaseUser,
      firestoreConnected,
      isDemoMode,
      lockUntilMs,
      logoutOfficer,
      mfaVerified,
      sendAdminPasswordReset,
      sessionId,
      showToast,
      signInOfficer,
      signInOfficerGoogle,
      switchDemoRole,
      toastMessage,
      updateDemoData,
      verifySecondFactor,
    ]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
};

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth harus digunakan di dalam AdminAuthProvider');
  return ctx;
}
