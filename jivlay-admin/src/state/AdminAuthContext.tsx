import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, testFirestoreConnection } from '../config/firebase';
import { AdminFunctions } from '../services/functionsClient';
import {
  AdminModuleId,
  AdminRole,
  AdminUserRecord,
  ROLE_MODULE_MATRIX,
} from '../types/admin';

interface AdminAuthContextValue {
  firebaseReady: boolean;
  firestoreConnected: boolean;
  authLoading: boolean;
  firebaseUser: User | null;
  adminProfile: AdminUserRecord | null;
  customClaimRole: AdminRole | null;
  mfaVerified: boolean;
  sessionId: string | null;
  authDisabledMessage: string | null;
  failedAttempts: number;
  lockUntilMs: number;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  clearAuthDisabledMessage: () => void;
  signInOfficer: (email: string, password: string) => Promise<void>;
  signInOfficerGoogle: () => Promise<void>;
  verifySecondFactor: (passcode: string, otpCode?: string) => Promise<void>;
  bootstrapSuperAdmin: (bootstrapKey: string, displayName: string) => Promise<void>;
  sendAdminPasswordReset: (email: string) => Promise<void>;
  logoutOfficer: () => Promise<void>;
  forceLockCurrentSession: (message: string) => Promise<void>;
  canAccessModule: (moduleId: AdminModuleId) => boolean;
}

const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'alibinsukardi72@gmail.com';
const VALID_ACTIVE_ROLES: AdminRole[] = [
  'super_admin',
  'security_admin',
  'operational_admin',
  'finance_admin',
  'moderator',
];

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firestoreConnected, setFirestoreConnected] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminUserRecord | null>(null);
  const [customClaimRole, setCustomClaimRole] = useState<AdminRole | null>(null);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [authDisabledMessage, setAuthDisabledMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntilMs, setLockUntilMs] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const profileWatchUnsubRef = useRef<(() => void) | null>(null);
  const sessionWatchUnsubRef = useRef<(() => void) | null>(null);
  const lockWatchUnsubRef = useRef<(() => void) | null>(null);

  const clearWatchers = useCallback(() => {
    if (profileWatchUnsubRef.current) {
      profileWatchUnsubRef.current();
      profileWatchUnsubRef.current = null;
    }
    if (sessionWatchUnsubRef.current) {
      sessionWatchUnsubRef.current();
      sessionWatchUnsubRef.current = null;
    }
    if (lockWatchUnsubRef.current) {
      lockWatchUnsubRef.current();
      lockWatchUnsubRef.current = null;
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  const clearAuthDisabledMessage = useCallback(() => {
    setAuthDisabledMessage(null);
  }, []);

  useEffect(() => {
    void testFirestoreConnection().then((res) => setFirestoreConnected(res.ok));
  }, []);

  useEffect(() => {
    return () => clearWatchers();
  }, [clearWatchers]);

  const forceTerminateDisabledAccount = useCallback(
    async (message: string) => {
      clearWatchers();
      setAdminProfile(null);
      setCustomClaimRole(null);
      setMfaVerified(false);
      setSessionId(null);
      setAuthDisabledMessage(message);
      if (auth?.currentUser) {
        await signOut(auth).catch(() => undefined);
      }
    },
    [clearWatchers]
  );

  const forceLockCurrentSession = useCallback(
    async (message: string) => {
      if (sessionId && db && firebaseUser && !sessionId.startsWith('owner-session-')) {
        await updateDoc(doc(db, 'admin_sessions', sessionId), {
          status: 'revoked',
          lastActiveAt: serverTimestamp(),
        }).catch(() => undefined);
      }
      await forceTerminateDisabledAccount(message);
    },
    [firebaseUser, forceTerminateDisabledAccount, sessionId]
  );

  const appendSecurityAuditLog = useCallback(
    async (action: string, actorUid: string, actorEmail: string, actorRole: string, detail: string) => {
      if (!db || !auth?.currentUser) return;
      try {
        await addDoc(collection(db, 'admin_logs'), {
          action,
          actorUid,
          actorEmail,
          actorRole,
          targetCollection: 'admin_sessions',
          targetId: detail.slice(0, 120),
          reason: detail.slice(0, 200),
          deviceLabel: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Browser',
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking audit write
      }
    },
    []
  );

  const loadOfficerAuthorization = useCallback(
    async (user: User | null) => {
      clearWatchers();
      if (!user || !db) {
        setAdminProfile(null);
        setCustomClaimRole(null);
        setMfaVerified(false);
        setSessionId(null);
        return;
      }

      const firestore = db;
      const isBootstrappedOwner =
        user.emailVerified &&
        (user.email || '').toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL;

      try {
        const tokenRes = await user.getIdTokenResult(true);
        const claimRole = (tokenRes.claims.adminRole as AdminRole | undefined) ?? null;
        setCustomClaimRole(claimRole || (isBootstrappedOwner ? 'super_admin' : null));

        // Check automatic security lockout FIRST (even for bootstrapped owner)
        const lockDocRef = doc(firestore, 'admin_security_locks', user.uid);
        const lockSnap = await getDoc(lockDocRef).catch(() => null);
        if (lockSnap?.exists() && lockSnap.data()?.locked === true) {
          await forceTerminateDisabledAccount(
            'Akun dikunci otomatis karena percobaan penarikan ke rekening di luar whitelist. Percobaan telah dicatat permanen di Audit Log.'
          );
          return;
        }

        // Attach real-time lock listener so any lockout immediately cuts off active session
        lockWatchUnsubRef.current = onSnapshot(
          lockDocRef,
          (liveLockSnap) => {
            if (liveLockSnap.exists() && liveLockSnap.data()?.locked === true) {
              void forceTerminateDisabledAccount(
                'Akun dikunci otomatis karena percobaan penarikan ke rekening di luar whitelist. Sesi aktif telah diputus.'
              );
            }
          },
          () => undefined
        );

        const adminDocRef = doc(firestore, 'admin_users', user.uid);
        const snap = await getDoc(adminDocRef);

        if (!snap.exists()) {
          if (isBootstrappedOwner) {
            setAuthDisabledMessage(null);
            setAdminProfile({
              id: user.uid,
              uid: user.uid,
              email: user.email || BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
              displayName: user.displayName || 'Super Admin JIVLAY',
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
          setMfaVerified(false);
          setSessionId(null);
          return;
        }

        const raw = snap.data() as Record<string, unknown>;
        const rawStatus = typeof raw.status === 'string' ? raw.status : 'suspended';
        const rawRole = typeof raw.role === 'string' ? raw.role : 'revoked';
        const isRoleValid = VALID_ACTIVE_ROLES.includes(rawRole as AdminRole);

        // Immediately reject and sign out blocked/revoked/disabled accounts
        if (!isBootstrappedOwner && (rawStatus !== 'active' || !isRoleValid)) {
          await forceTerminateDisabledAccount(
            'Akun dinonaktifkan. Akses Anda telah dicabut oleh Super Admin.'
          );
          return;
        }

        const resolvedRole = (
          isRoleValid ? rawRole : isBootstrappedOwner ? 'super_admin' : 'revoked'
        ) as AdminRole;
        const totpEnabled = typeof raw.totpEnabled === 'boolean' ? raw.totpEnabled : false;
        const isSuperOrFinance =
          isBootstrappedOwner || resolvedRole === 'super_admin' || resolvedRole === 'finance_admin';

        setAuthDisabledMessage(null);
        setAdminProfile({
          id: snap.id,
          uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : snap.id,
          email: typeof raw.email === 'string' && raw.email ? raw.email : user.email || '',
          displayName:
            typeof raw.displayName === 'string' && raw.displayName
              ? raw.displayName
              : user.displayName || 'Officer',
          role: resolvedRole,
          status: isBootstrappedOwner ? 'active' : 'active',
          // STRICT: never honor canReadPlatformWallet override for moderator
          canReadPlatformWallet: isSuperOrFinance,
          totpEnabled,
          lastDevice: typeof raw.lastDevice === 'string' ? raw.lastDevice : undefined,
          lastLoginAt: raw.lastLoginAt,
        });

        // Update lastLoginAt timestamp (permitted by Firestore rules for own active admin doc)
        void updateDoc(adminDocRef, {
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);

        // Track active session in Firestore so Super Admin can forcibly terminate it in real time
        const nextSessionId = isBootstrappedOwner
          ? `owner-session-${user.uid.slice(0, 8)}`
          : `sess_${user.uid.slice(0, 8)}_${Date.now().toString(36)}`;
        setSessionId(nextSessionId);

        if (!isBootstrappedOwner) {
          const sessionRef = doc(firestore, 'admin_sessions', nextSessionId);
          void setDoc(sessionRef, {
            sessionId: nextSessionId,
            uid: user.uid,
            email: user.email || '',
            role: resolvedRole,
            deviceLabel: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Browser',
            status: 'active',
            createdAt: serverTimestamp(),
            lastActiveAt: serverTimestamp(),
          }).catch(() => undefined);

          // Real-time forced logout listener on admin_users/{uid}
          profileWatchUnsubRef.current = onSnapshot(
            adminDocRef,
            (liveSnap) => {
              if (!liveSnap.exists()) {
                void forceTerminateDisabledAccount(
                  'Akun dinonaktifkan dan telah dihapus oleh Super Admin.'
                );
                return;
              }
              const liveData = liveSnap.data() as Record<string, unknown>;
              const liveStatus = typeof liveData.status === 'string' ? liveData.status : 'suspended';
              const liveRole = typeof liveData.role === 'string' ? liveData.role : 'revoked';
              if (liveStatus !== 'active' || !VALID_ACTIVE_ROLES.includes(liveRole as AdminRole)) {
                void forceTerminateDisabledAccount(
                  'Akun dinonaktifkan. Sesi Anda diputus paksa oleh Super Admin.'
                );
              }
            },
            () => {
              // Permission denied means account was revoked or deleted
              void forceTerminateDisabledAccount(
                'Akun dinonaktifkan. Akses Anda tidak lagi aktif.'
              );
            }
          );

          // Real-time forced logout listener on admin_sessions/{sessionId}
          sessionWatchUnsubRef.current = onSnapshot(
            sessionRef,
            (sessSnap) => {
              if (!sessSnap.exists()) return;
              const sData = sessSnap.data() as Record<string, unknown>;
              if (sData.status === 'revoked') {
                void forceTerminateDisabledAccount(
                  'Akun dinonaktifkan. Sesi aktif Anda telah diputus oleh Super Admin.'
                );
              }
            },
            () => undefined
          );
        }

        if (!totpEnabled) {
          setMfaVerified(true);
          void appendSecurityAuditLog(
            'ADMIN_LOGIN_VERIFIED_ROLE',
            user.uid,
            user.email || '',
            resolvedRole,
            `email=${user.email || ''} · role=${resolvedRole}`
          );
        }
      } catch {
        if (isBootstrappedOwner) {
          setAuthDisabledMessage(null);
          setCustomClaimRole('super_admin');
          setAdminProfile({
            id: user.uid,
            uid: user.uid,
            email: user.email || BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
            displayName: user.displayName || 'Super Admin JIVLAY',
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
          setMfaVerified(false);
        }
      }
    },
    [appendSecurityAuditLog, clearWatchers, forceTerminateDisabledAccount]
  );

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

  const signInOfficer = useCallback(
    async (email: string, password: string) => {
      if (!auth) {
        throw new Error('Firebase Auth belum terhubung. Periksa konfigurasi project Firebase JIVLAY.');
      }
      setAuthDisabledMessage(null);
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
    [failedAttempts, loadOfficerAuthorization, lockUntilMs]
  );

  const signInOfficerGoogle = useCallback(async () => {
    if (!auth) {
      throw new Error('Firebase Auth belum terhubung. Periksa konfigurasi project Firebase JIVLAY.');
    }
    setAuthDisabledMessage(null);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    if (!cred.user.emailVerified) {
      await signOut(auth);
      throw new Error('Email Google belum terverifikasi.');
    }
    setFailedAttempts(0);
    await loadOfficerAuthorization(cred.user);
  }, [loadOfficerAuthorization]);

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
    if (!auth) throw new Error('Firebase Auth belum terhubung.');
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logoutOfficer = useCallback(async () => {
    clearWatchers();
    if (sessionId && db && firebaseUser && !sessionId.startsWith('owner-session-')) {
      void updateDoc(doc(db, 'admin_sessions', sessionId), {
        status: 'revoked',
        lastActiveAt: serverTimestamp(),
      }).catch(() => undefined);
    }
    if (sessionId) {
      await AdminFunctions.revokeAdminSession({ sessionId }).catch(() => undefined);
    }
    if (auth && firebaseUser) {
      await signOut(auth);
    }
    setMfaVerified(false);
    setSessionId(null);
    setAdminProfile(null);
    setCustomClaimRole(null);
  }, [clearWatchers, firebaseUser, sessionId]);

  const canAccessModule = useCallback(
    (moduleId: AdminModuleId): boolean => {
      if (!adminProfile || adminProfile.status !== 'active') return false;
      const effectiveRole = (customClaimRole || adminProfile.role) as AdminRole;
      if (!VALID_ACTIVE_ROLES.includes(effectiveRole)) return false;
      // STRICT: zero override flags — only explicit ROLE_MODULE_MATRIX allowed
      const baseAllowed = ROLE_MODULE_MATRIX[effectiveRole] ?? [];
      return baseAllowed.includes(moduleId);
    },
    [adminProfile, customClaimRole]
  );

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      firebaseReady: isFirebaseConfigured,
      firestoreConnected,
      authLoading,
      firebaseUser,
      adminProfile,
      customClaimRole,
      mfaVerified,
      sessionId,
      authDisabledMessage,
      failedAttempts,
      lockUntilMs,
      toastMessage,
      showToast,
      clearAuthDisabledMessage,
      signInOfficer,
      signInOfficerGoogle,
      verifySecondFactor,
      bootstrapSuperAdmin,
      sendAdminPasswordReset,
      logoutOfficer,
      forceLockCurrentSession,
      canAccessModule,
    }),
    [
      adminProfile,
      authDisabledMessage,
      authLoading,
      bootstrapSuperAdmin,
      canAccessModule,
      clearAuthDisabledMessage,
      customClaimRole,
      failedAttempts,
      firebaseUser,
      firestoreConnected,
      forceLockCurrentSession,
      lockUntilMs,
      logoutOfficer,
      mfaVerified,
      sendAdminPasswordReset,
      sessionId,
      showToast,
      signInOfficer,
      signInOfficerGoogle,
      toastMessage,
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
