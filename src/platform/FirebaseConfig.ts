import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';

export interface FirebaseClientConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly storageBucket: string;
  readonly messagingSenderId: string;
  readonly appId: string;
}

export interface FirebaseHandles {
  readonly app: FirebaseApp;
  readonly auth: Auth;
  readonly db: Firestore;
}

/**
 * IMPORTANT: Vite ONLY substitutes `import.meta.env.VITE_*` when accessed as
 * STATIC literal properties. Dynamic bracket access (`env[key]`) breaks in
 * production builds and always returns empty strings!
 */
function cleanEnv(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

export function getFirebaseClientConfig(): FirebaseClientConfig | null {
  const apiKey = cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY);
  const authDomain = cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN);
  const projectId = cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID) || 'deadloop-c4f5c';
  const storageBucket = cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET);
  const messagingSenderId = cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);
  const appId = cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID);

  // Never initialize with missing/empty required credentials.
  if (!apiKey || !authDomain || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
  };
}

let cachedHandles: FirebaseHandles | null = null;

export function getFirebaseConfigStatus(): {
  configured: boolean;
  hasApiKey: boolean;
  hasAuthDomain: boolean;
  hasAppId: boolean;
  projectId: string;
} {
  const hasApiKey = cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY).length > 0;
  const hasAuthDomain = cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN).length > 0;
  const hasAppId = cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID).length > 0;
  const projectId = cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID) || 'deadloop-c4f5c';
  return {
    configured: hasApiKey && hasAuthDomain && hasAppId,
    hasApiKey,
    hasAuthDomain,
    hasAppId,
    projectId,
  };
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseClientConfig() !== null;
}

export function getFirebaseHandles(): FirebaseHandles | null {
  if (cachedHandles) return cachedHandles;
  if (typeof window === 'undefined') return null;

  const cfg = getFirebaseClientConfig();
  if (!cfg) {
    console.warn('[DEADLOOP AUTH] Firebase config missing', getFirebaseConfigStatus());
    return null;
  }

  try {
    const app = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
    const auth = getAuth(app);
    const db = getFirestore(app);
    cachedHandles = { app, auth, db };
    console.info('[DEADLOOP AUTH] Firebase initialized', {
      projectId: cfg.projectId,
      authDomain: cfg.authDomain,
    });
    return cachedHandles;
  } catch (err) {
    console.error('[DEADLOOP AUTH] Authentication failed (init error)', err);
    return null;
  }
}
