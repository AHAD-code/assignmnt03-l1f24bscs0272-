import { onIdTokenChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../firebase/config';

const DEMO_USER = {
  uid: 'demo-admin',
  displayName: 'Demo Admin',
  email: 'demo@stockpulse.local',
  isDemo: true,
};

/**
 * Subscribe to authentication and JWT ID token rotation events.
 * Firebase Auth automatically issues short-lived JWTs (1 hour) and rotates them
 * via refresh tokens; `onIdTokenChanged` fires on login, logout, and token refresh.
 */
export function subscribeAuthState(onChange) {
  if (isFirebaseConfigured && auth) {
    return onIdTokenChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        onChange({ user: null, tokenMeta: null });
        return;
      }

      try {
        const tokenResult = await firebaseUser.getIdTokenResult();
        onChange({
          user: {
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName || 'Authenticated User',
            email: firebaseUser.email || '',
            isDemo: false,
          },
          tokenMeta: {
            issuedAt: tokenResult.issuedAtTime,
            expiresAt: tokenResult.expirationTime,
            signInProvider: tokenResult.signInProvider || 'google.com',
          },
        });
      } catch {
        onChange({
          user: {
            uid: firebaseUser.uid,
            displayName: firebaseUser.displayName || 'Authenticated User',
            email: firebaseUser.email || '',
            isDemo: false,
          },
          tokenMeta: null,
        });
      }
    });
  }

  onChange({
    user: DEMO_USER,
    tokenMeta: {
      issuedAt: new Date().toISOString(),
      expiresAt: 'Local Demo Session',
      signInProvider: 'local-demo',
    },
  });

  return () => {};
}

/**
 * Sign in via Google OAuth 2.0 popup when Firebase is configured.
 */
export async function signInWithGoogle() {
  if (!isFirebaseConfigured || !auth || !googleProvider) {
    return DEMO_USER;
  }
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

/**
 * Force-rotate the current Firebase JWT ID token on demand.
 */
export async function rotateJwtToken() {
  if (!isFirebaseConfigured || !auth?.currentUser) {
    return null;
  }
  await auth.currentUser.getIdToken(true);
  const refreshed = await auth.currentUser.getIdTokenResult();
  return {
    issuedAt: refreshed.issuedAtTime,
    expiresAt: refreshed.expirationTime,
    signInProvider: refreshed.signInProvider || 'google.com',
  };
}

/**
 * Sign out cleanly.
 */
export async function signOutUser() {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
  }
}
