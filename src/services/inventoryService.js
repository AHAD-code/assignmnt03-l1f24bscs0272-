import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import {
  createIdempotencyKey,
  retryWithBackoff,
  SlidingWindowRateLimiter,
} from '../utils/resilience';
import { sanitizeText, validateAndNormalizeProduct } from '../utils/security';

export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Furniture',
  'Accessories',
  'Office Supplies',
  'Networking',
];

const COLLECTION_NAME = 'products';
const DEMO_STORAGE_KEY = 'stockpulse_demo_products_v1';
const CACHE_STORAGE_KEY = 'stockpulse_products_cache_v1';
const CACHE_TTL_MS = 5 * 60 * 1000;
const IDEMPOTENCY_TTL_MS = 60 * 1000;
const MAX_IDEMPOTENCY_ENTRIES = 100;

const writeRateLimiter = new SlidingWindowRateLimiter({
  maxRequests: 12,
  windowMs: 10000,
});

// Bounded idempotency map prevents duplicate creates on retries/double-clicks without leaking memory
const idempotencyResults = new Map();

function pruneIdempotencyCache() {
  const now = Date.now();
  for (const [key, entry] of idempotencyResults.entries()) {
    if (now - entry.createdAt > IDEMPOTENCY_TTL_MS) {
      idempotencyResults.delete(key);
    }
  }
  while (idempotencyResults.size > MAX_IDEMPOTENCY_ENTRIES) {
    const oldestKey = idempotencyResults.keys().next().value;
    idempotencyResults.delete(oldestKey);
  }
}

const INITIAL_DEMO_PRODUCTS = [
  {
    id: 'prod-101',
    name: 'ProBook 14" Ultrabook',
    sku: 'ELC-101',
    category: 'Electronics',
    price: 1149,
    stock: 18,
    minStock: 6,
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 5,
  },
  {
    id: 'prod-102',
    name: 'ErgoMesh Executive Chair',
    sku: 'FRN-204',
    category: 'Furniture',
    price: 329,
    stock: 5,
    minStock: 8,
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 4,
  },
  {
    id: 'prod-103',
    name: 'USB-C 8-in-1 Dock',
    sku: 'ACC-312',
    category: 'Accessories',
    price: 68,
    stock: 42,
    minStock: 10,
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 3,
  },
  {
    id: 'prod-104',
    name: 'Wi-Fi 6E Mesh Router',
    sku: 'NET-408',
    category: 'Networking',
    price: 215,
    stock: 3,
    minStock: 5,
    createdAt: Date.now() - 1000 * 60 * 60 * 24 * 2,
  },
  {
    id: 'prod-105',
    name: 'Mechanical Tactile Keyboard',
    sku: 'ACC-519',
    category: 'Accessories',
    price: 119,
    stock: 24,
    minStock: 8,
    createdAt: Date.now() - 1000 * 60 * 60 * 18,
  },
  {
    id: 'prod-106',
    name: 'A4 Recycled Paper Box (5 Reams)',
    sku: 'OFF-601',
    category: 'Office Supplies',
    price: 34,
    stock: 0,
    minStock: 12,
    createdAt: Date.now() - 1000 * 60 * 60 * 5,
  },
];

// Listeners used when running in Local Demo Mode so state updates stay reactive
const demoListeners = new Set();

function readDemoProducts() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(INITIAL_DEMO_PRODUCTS));
      return [...INITIAL_DEMO_PRODUCTS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...INITIAL_DEMO_PRODUCTS];
  } catch {
    return [...INITIAL_DEMO_PRODUCTS];
  }
}

function writeDemoProducts(items) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(items));
  demoListeners.forEach((listener) => listener([...items]));
}

/**
 * Read cached Firestore products (Stale-While-Revalidate) within TTL.
 */
export function readCachedProducts() {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return null;
    if (Date.now() - Number(parsed.cachedAt || 0) > CACHE_TTL_MS) {
      localStorage.removeItem(CACHE_STORAGE_KEY);
      return null;
    }
    return parsed.items;
  } catch {
    return null;
  }
}

function writeCachedProducts(items) {
  try {
    localStorage.setItem(
      CACHE_STORAGE_KEY,
      JSON.stringify({ cachedAt: Date.now(), items })
    );
  } catch {
    // Ignore quota errors on cache writes
  }
}

export function clearProductCache() {
  try {
    localStorage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // Ignore storage access issues
  }
}

/**
 * Subscribe to real-time Pub/Sub updates from Firestore (WebChannel + HTTP Long Polling fallback),
 * or Local Demo storage when Firebase credentials are not configured yet.
 */
export function subscribeProducts(onData, onError) {
  if (isFirebaseConfigured && db) {
    // Serve warm cache immediately while real-time listener connects
    const cached = readCachedProducts();
    if (cached) {
      onData(cached, { fromCache: true });
    }

    const productsQuery = query(
      collection(db, COLLECTION_NAME),
      orderBy('createdAt', 'desc')
    );

    return onSnapshot(
      productsQuery,
      (snapshot) => {
        const products = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            name: sanitizeText(data.name ?? 'Unnamed Item', 80),
            sku: sanitizeText(data.sku ?? 'N/A', 24),
            category: PRODUCT_CATEGORIES.includes(data.category)
              ? data.category
              : 'Accessories',
            price: Math.max(0, Number(data.price) || 0),
            stock: Math.max(0, Math.floor(Number(data.stock) || 0)),
            minStock: Math.max(1, Math.floor(Number(data.minStock) || 5)),
            createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        });
        writeCachedProducts(products);
        onData(products, { fromCache: snapshot.metadata.fromCache });
      },
      (error) => {
        if (onError) onError(error);
      }
    );
  }

  demoListeners.add(onData);
  onData(readDemoProducts(), { fromCache: false });

  return () => {
    demoListeners.delete(onData);
  };
}

/**
 * Idempotent product creation with rate limiting, strict validation,
 * and automatic exponential-backoff retries on transient failures.
 */
export async function addProduct(productInput, idempotencyKey = createIdempotencyKey('prod')) {
  pruneIdempotencyCache();

  if (idempotencyResults.has(idempotencyKey)) {
    return idempotencyResults.get(idempotencyKey).item;
  }

  writeRateLimiter.consume();
  const payload = validateAndNormalizeProduct(productInput, PRODUCT_CATEGORIES);

  if (isFirebaseConfigured && db) {
    // Using idempotencyKey as the Firestore document ID guarantees retries never duplicate items
    const docRef = doc(db, COLLECTION_NAME, idempotencyKey);
    await retryWithBackoff(() =>
      setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      })
    );
    const created = { id: idempotencyKey, ...payload, createdAt: Date.now() };
    idempotencyResults.set(idempotencyKey, { createdAt: Date.now(), item: created });
    clearProductCache();
    return created;
  }

  const newItem = {
    id: idempotencyKey,
    ...payload,
    createdAt: Date.now(),
  };

  const current = readDemoProducts();
  writeDemoProducts([newItem, ...current]);
  idempotencyResults.set(idempotencyKey, { createdAt: Date.now(), item: newItem });
  return newItem;
}

/**
 * Update stock quantity with rate limiting and transient-failure retries.
 */
export async function updateProductStock(productId, nextStock) {
  writeRateLimiter.consume();
  const safeStock = Math.max(0, Math.floor(Number(nextStock) || 0));

  if (isFirebaseConfigured && db) {
    await retryWithBackoff(() =>
      updateDoc(doc(db, COLLECTION_NAME, productId), {
        stock: safeStock,
      })
    );
    clearProductCache();
    return safeStock;
  }

  const updated = readDemoProducts().map((item) =>
    item.id === productId ? { ...item, stock: safeStock } : item
  );
  writeDemoProducts(updated);
  return safeStock;
}

/**
 * Delete a product by ID with rate limiting and transient-failure retries.
 */
export async function deleteProduct(productId) {
  writeRateLimiter.consume();

  if (isFirebaseConfigured && db) {
    await retryWithBackoff(() => deleteDoc(doc(db, COLLECTION_NAME, productId)));
    clearProductCache();
    return;
  }

  const remaining = readDemoProducts().filter((item) => item.id !== productId);
  writeDemoProducts(remaining);
}

/**
 * Restore starter demo data in Local Demo Mode.
 */
export function resetDemoProducts() {
  if (!isFirebaseConfigured) {
    writeDemoProducts([...INITIAL_DEMO_PRODUCTS]);
  }
}
