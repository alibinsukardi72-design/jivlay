import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  Unsubscribe,
} from 'firebase/firestore';
import { buildFirestoreErrorInfo, db, OperationType } from '../config/firebase';
import { CollectionFetchResult, GenericFirestoreDoc } from '../types/admin';

/**
 * Service & Repository Layer terpisah untuk seluruh 32 koleksi Firestore.
 * Menangani koleksi yang belum tersedia / kosong secara aman (empty state)
 * tanpa menyuntikkan data transaksi palsu.
 */
export async function fetchCollectionSafe<T extends GenericFirestoreDoc>(
  collectionName: string,
  options?: { maxLimit?: number; orderByField?: string; constraints?: QueryConstraint[] }
): Promise<CollectionFetchResult<T>> {
  if (!db) {
    return {
      items: [],
      collectionExists: false,
      isEmpty: true,
      error: 'Firebase belum dikonfigurasi (.env VITE_FIREBASE_*).',
    };
  }

  try {
    const colRef = collection(db, collectionName);
    const maxLimit = options?.maxLimit ?? 100;
    const constraints: QueryConstraint[] = [...(options?.constraints ?? [])];

    if (options?.orderByField) {
      constraints.push(orderBy(options.orderByField, 'desc'));
    }
    constraints.push(limit(maxLimit));

    const snap = await getDocs(query(colRef, ...constraints));
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Record<string, unknown>),
    })) as T[];

    return {
      items,
      collectionExists: !snap.empty,
      isEmpty: snap.empty,
    };
  } catch (error) {
    // Fallback jika field orderBy belum ada index atau dokumen belum memiliki field createdAt
    if (options?.orderByField) {
      try {
        const snap = await getDocs(query(collection(db, collectionName), limit(options?.maxLimit ?? 100)));
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Record<string, unknown>),
        })) as T[];
        return {
          items,
          collectionExists: !snap.empty,
          isEmpty: snap.empty,
        };
      } catch (fallbackErr) {
        const info = buildFirestoreErrorInfo(fallbackErr, OperationType.LIST, collectionName);
        return {
          items: [],
          collectionExists: false,
          isEmpty: true,
          error: info.error,
        };
      }
    }

    const info = buildFirestoreErrorInfo(error, OperationType.LIST, collectionName);
    return {
      items: [],
      collectionExists: false,
      isEmpty: true,
      error: info.error,
    };
  }
}

export async function fetchDocSafe<T extends GenericFirestoreDoc>(
  collectionName: string,
  docId: string
): Promise<{ data: T | null; exists: boolean; error?: string }> {
  if (!db) {
    return { data: null, exists: false, error: 'Firebase belum dikonfigurasi.' };
  }
  try {
    const snap = await getDoc(doc(db, collectionName, docId));
    if (!snap.exists()) {
      return { data: null, exists: false };
    }
    return {
      data: { id: snap.id, ...(snap.data() as Record<string, unknown>) } as T,
      exists: true,
    };
  } catch (error) {
    const info = buildFirestoreErrorInfo(error, OperationType.GET, `${collectionName}/${docId}`);
    return { data: null, exists: false, error: info.error };
  }
}

export async function fetchCollectionCountSafe(collectionName: string): Promise<number> {
  if (!db) return 0;
  try {
    const snap = await getCountFromServer(collection(db, collectionName));
    return snap.data().count;
  } catch {
    return 0;
  }
}

export function subscribeCollectionSafe<T extends GenericFirestoreDoc>(
  collectionName: string,
  maxLimit: number,
  onData: (items: T[]) => void,
  onError?: (message: string) => void
): Unsubscribe {
  if (!db) {
    onData([]);
    return () => undefined;
  }
  const q = query(collection(db, collectionName), limit(maxLimit));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Record<string, unknown>),
      })) as T[];
      onData(items);
    },
    (error) => {
      const info = buildFirestoreErrorInfo(error, OperationType.LIST, collectionName);
      onError?.(info.error);
    }
  );
}
