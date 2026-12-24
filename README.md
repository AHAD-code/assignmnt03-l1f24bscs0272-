# StockPulse — Inventory Dashboard (Assignment 3)

A complete **React (JavaScript / `.jsx`)** Inventory & Product Dashboard built with **Firebase Firestore & Auth**, demonstrating **React Lists & Keys**, **Add/Delete CRUD**, **Resilience** (idempotency, retries, optimistic rollback, rate limiting, caching, memory-leak guards), and **Security** (Google OAuth, JWT rotation, XSS sanitization + CSP, strict `firestore.rules`, CORS/security headers).

See [SYSTEM_AND_SECURITY_AUDIT.md](./SYSTEM_AND_SECURITY_AUDIT.md) for the full 19-point architecture and security breakdown.

## Quick Start (Local Demo Mode)
```bash
npm install
npm run dev
```

## Connecting Real Firebase (Firestore + Google OAuth)
1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication > Sign-in method > Google**.
3. Create a **Firestore Database** and deploy the rules from `firestore.rules`.
4. Copy `.env.example` to `.env`, paste your `VITE_FIREBASE_*` keys, and restart `npm run dev`.
