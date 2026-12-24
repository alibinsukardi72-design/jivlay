import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, GoogleAuthProvider, getAuth } from 'firebase/auth';
import { Database, getDatabase } from 'firebase/database';
import {
  Firestore,
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import { Functions, getFunctions } from 'firebase/functions';
import { FirebaseStorage, getStorage } from 'firebase/storage';
import firebaseAppletConfig from '../../firebase-applet-config.json';

const rawDatabaseUrl = (import.meta.env.VITE_FIREBASE_DATABASE_URL ?? '').trim();
const optionalDatabaseUrl = /^https:\/\/[a-z0-9-]+\.[a-z0-9.-]+$/i.test(rawDatabaseUrl)
  ? rawDatabaseUrl
  : '';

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
  ...(optionalDatabaseUrl ? { databaseURL: optionalDatabaseUrl } : {}),
};

const firestoreDatabaseId =
  appletDatabaseId || (import.meta.env.VITE_FIREBASE_DATABASE_ID ?? '').trim();

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

export const isRealtimeDatabaseConfigured = Boolean(
  isFirebaseConfigured && optionalDatabaseUrl
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let rtdbInstance: Database | null = null;
let functionsInstance: Functions | null = null;
let storageInstance: FirebaseStorage | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  authInstance = getAuth(appInstance);
  try {
    dbInstance = initializeFirestore(
      appInstance,
      { experimentalAutoDetectLongPolling: true },
      firestoreDatabaseId || undefined
    );
  } catch {
    dbInstance = firestoreDatabaseId
      ? getFirestore(appInstance, firestoreDatabaseId)
      : getFirestore(appInstance);
  }
  if (optionalDatabaseUrl) {
    try {
      rtdbInstance = getDatabase(appInstance, optionalDatabaseUrl);
    } catch {
      rtdbInstance = null;
    }
  }
  const functionsRegion = (import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION ?? 'asia-southeast1').trim();
  functionsInstance = getFunctions(appInstance, functionsRegion);
  try {
    storageInstance = firebaseConfig.storageBucket
      ? getStorage(appInstance, `gs://${firebaseConfig.storageBucket}`)
      : getStorage(appInstance);
  } catch {
    storageInstance = null;
  }
  googleProviderInstance = new GoogleAuthProvider();
  googleProviderInstance.setCustomParameters({ prompt: 'select_account' });
}

export const firebaseApp = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const rtdb = rtdbInstance;
export const functions = functionsInstance;
export const storage = storageInstance;
export const googleProvider = googleProviderInstance;

export async function testFirestoreConnection(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  if (!dbInstance) {
    return { ok: false, reason: 'not_configured' };
  }
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (Firestore client is offline).');
      return { ok: false, reason: 'client_offline' };
    }
    return { ok: true, reason: message };
  }
}

if (typeof window !== 'undefined' && isFirebaseConfigured) {
  void testFirestoreConnection();
}
