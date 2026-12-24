# System Architecture & Security Checklist Audit (Assignment 3)

This document audits all 19 reliability, real-time transport, scalability, and security topics for **StockPulse** (React + Vite + Firebase Firestore).

---

## 1. Reliability & State Management

| Topic | Status in This Project | Implementation / Architectural Notes |
| --- | --- | --- |
| **Idempotency** | **Implemented** | `AddProductModal.jsx` generates a unique `idempotencyKey` (`createIdempotencyKey('prod')`) per submission attempt. `inventoryService.js` tracks processed keys in a bounded cache and writes to Firestore via `setDoc(doc(db, 'products', idempotencyKey), ...)` so retries or double-clicks never create duplicate items. |
| **Retries** | **Implemented** | `retryWithBackoff` in `src/utils/resilience.js` wraps Firestore writes (`addProduct`, `updateProductStock`, `deleteProduct`) with up to 3 attempts, exponential backoff + jitter, and skips non-retryable errors (`permission-denied`, `invalid-argument`, `rate-limited`). |
| **Rollback** | **Implemented** | `handleUpdateStock` and `handleDeleteProduct` in `src/App.jsx` snapshot `productsRef.current` before applying optimistic UI updates; if the Firestore write fails after retries, state rolls back to the previous snapshot and notifies the user. |
| **Memory Leaks** | **Audited & Guarded** | Every `subscribeAuthState`, `subscribeProducts`, `setTimeout`, and `keydown` listener returns a cleanup function in `useEffect`. Async handlers check `isMountedRef.current`. The idempotency map (`MAX_IDEMPOTENCY_ENTRIES = 100`) and activity feed (capped at 8 items) are bounded. |
| **Rate Limiting** | **Implemented (Client) + Rules** | `SlidingWindowRateLimiter` in `src/utils/resilience.js` limits client write bursts (12 writes per 10s). `useDeferredValue` throttles search filtering. Server-side rate limiting is enforced via Firebase App Check / Cloud Functions if a backend API is added. |
| **Caching** | **Implemented** | `inventoryService.js` implements a Stale-While-Revalidate `localStorage` cache (`stockpulse_products_cache_v1`, 5-minute TTL) for instant initial rendering while Firestore `onSnapshot` syncs fresh data; invalidated on writes and sign-out. |

---

## 2. Real-Time Transport & Infrastructure

| Topic | Status in This Project | Implementation / Architectural Notes |
| --- | --- | --- |
| **Pub/Sub** | **Managed via Firestore** | `subscribeProducts` uses Firestore `onSnapshot`, which acts as a managed Pub/Sub stream pushing document changes to all connected clients. |
| **Long Polling** | **Automatic Fallback (SDK)** | Firebase Firestore's **WebChannel** transport streams over HTTP/2 and automatically falls back to **HTTP Long Polling** when streaming is blocked by a proxy or firewall. |
| **WebSockets** | **Not Needed (WebChannel used)** | Firestore uses Google's WebChannel instead of raw WebSockets, so no custom `ws` server is needed. (A custom WebSocket server would only be added if building a custom Node.js backend.) |
| **SSE (Server-Sent Events)** | **Not Used (Backend Pattern)** | SSE requires a custom HTTP backend streaming `text/event-stream`. Here, Firestore `onSnapshot` provides bidirectional real-time sync without a custom server. |
| **Webhooks** | **Backend-Only (N/A on Browser)** | Webhooks require a public server endpoint (e.g., Cloud Functions for Firebase) to receive third-party POST callbacks and verify HMAC signatures. A browser SPA cannot safely receive webhooks directly. |
| **Load Balancing** | **Managed by Firebase / CDN** | Google Cloud / Firebase Firestore and static hosting (Vercel / Firebase Hosting) handle horizontal scaling and load balancing automatically. |
| **Connection Pooling** | **Managed by Firestore (No SQL Pool)** | Connection pooling applies to backend SQL/TCP servers (`pg.Pool`, `mysql2`). A browser React SPA talks to Firestore's managed multi-tenant backend over a multiplexed SDK channel. |

---

## 3. Security Checklist

| Topic | Status in This Project | Implementation / Architectural Notes |
| --- | --- | --- |
| **XSS (Cross-Site Scripting)** | **Mitigated (Defense-in-Depth)** | React JSX escapes all rendered text (`{product.name}`, `{product.sku}`), `dangerouslySetInnerHTML` is never used, `sanitizeText` / `sanitizeSku` strip `<`, `>`, control chars, and `javascript:` schemes, and `index.html` sets a **Content-Security-Policy (CSP)** meta tag. |
| **SQL Injection** | **N/A + Schema Validated** | No SQL database or raw query strings exist; Firestore uses structured SDK methods (`doc()`, `query()`, `setDoc()`). All inputs are strictly type- and range-checked in `src/utils/security.js` and `firestore.rules`. |
| **CSRF** | **Mitigated by Architecture** | Authentication uses Firebase Bearer JWT ID tokens sent explicitly by the SDK—never ambient session cookies—so cross-site forms cannot forge authenticated writes. |
| **CORS** | **Configured for Dev/Preview** | `vite.config.js` disables permissive CORS (`cors: { origin: false }`) and sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy`. |
| **OAuth** | **Implemented** | `src/services/authService.js` integrates **Google OAuth 2.0** (`GoogleAuthProvider` + `signInWithPopup`) when Firebase `.env` keys are configured, paired with `firestore.rules` requiring `request.auth != null`. |
| **JWT Rotation** | **Implemented** | Firebase Auth issues short-lived JWT ID tokens (1-hour expiry) and rotates them automatically via refresh tokens. `subscribeAuthState` listens to `onIdTokenChanged`, and `rotateJwtToken()` allows manual token rotation from the sidebar. |
