import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import {
  Firestore,
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import { Functions, getFunctions } from 'firebase/functions';
import firebaseAppletConfig from '../../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  };
}

const appletProjectId = (firebaseAppletConfig.projectId ?? '').trim();
const appletApiKey = (firebaseAppletConfig.apiKey ?? '').trim();
const appletAuthDomain = (firebaseAppletConfig.authDomain ?? '').trim();
const appletStorageBucket = (firebaseAppletConfig.storageBucket ?? '').trim();
const appletMessagingSenderId = (firebaseAppletConfig.messagingSenderId ?? '').trim();
const appletAppId = (firebaseAppletConfig.appId ?? '').trim();
const appletMeasurementId = (firebaseAppletConfig.measurementId ?? '').trim();
const appletDatabaseId = (firebaseAppletConfig.firestoreDatabaseId ?? '').trim();
const envMeasurementId = (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ?? '').trim();

export const firebaseConfig = {
  apiKey: appletApiKey || (import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim(),
  authDomain: appletAuthDomain || (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim(),
  projectId: appletProjectId || (import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
  storageBucket:
    appletStorageBucket || (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim(),
  messagingSenderId:
    appletMessagingSenderId || (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim(),
  appId: appletAppId || (import.meta.env.VITE_FIREBASE_APP_ID ?? '').trim(),
  measurementId:
    appletMeasurementId || (/^G-[A-Z0-9]+$/i.test(envMeasurementId) ? envMeasurementId : ''),
};

const databaseId =
  appletDatabaseId || (import.meta.env.VITE_FIREBASE_DATABASE_ID ?? '').trim();
const functionsRegion = (import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION ?? 'asia-southeast1').trim();

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let functionsInstance: Functions | null = null;

if (isFirebaseConfigured) {
  appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(appInstance);
  try {
    dbInstance = initializeFirestore(
      appInstance,
      { experimentalAutoDetectLongPolling: true },
      databaseId || undefined
    );
  } catch {
    dbInstance = databaseId ? getFirestore(appInstance, databaseId) : getFirestore(appInstance);
  }
  functionsInstance = getFunctions(appInstance, functionsRegion);
}

export const firebaseApp = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const functions = functionsInstance;

export async function testFirestoreConnection(): Promise<{ ok: boolean; message?: string }> {
  if (!dbInstance) {
    return { ok: false, message: 'Variabel VITE_FIREBASE_* belum diisi.' };
  }
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      return { ok: false, message: 'Koneksi Firestore offline. Periksa konfigurasi Firebase.' };
    }
    return { ok: true, message: msg };
  }
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: authInstance?.currentUser?.uid ?? null,
      email: authInstance?.currentUser?.email ?? null,
      emailVerified: authInstance?.currentUser?.emailVerified ?? null,
    },
  };
}
