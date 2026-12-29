import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';

/**
 * Firebase Auth when VITE_FIREBASE_* variables are set (production).
 * Without them the app runs in local development mode: no sign-in, the server uses one local user.
 */
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const authEnabled = Boolean(config.apiKey && config.projectId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
if (authEnabled) {
  app = initializeApp(config);
  auth = getAuth(app);
}

export async function getIdToken(): Promise<string | null> {
  return auth?.currentUser ? auth.currentUser.getIdToken() : null;
}

interface AuthState {
  ready: boolean;
  user: User | null;
  /** True when signed in, or always true in local development mode. */
  signedIn: boolean;
  signInEmail(email: string, password: string): Promise<void>;
  signUpEmail(name: string, email: string, password: string): Promise<void>;
  signInGoogle(): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!authEnabled);
  const [user, setUser] = useState<User | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => {
      if (!u) queryClient.clear(); // the next account must not see this one's workouts
      setUser(u);
      setReady(true);
    });
  }, [queryClient]);

  const value: AuthState = {
    ready,
    user,
    signedIn: !authEnabled || user != null,
    async signInEmail(email, password) {
      await signInWithEmailAndPassword(auth!, email, password);
    },
    async signUpEmail(name, email, password) {
      const cred = await createUserWithEmailAndPassword(auth!, email, password);
      await updateProfile(cred.user, { displayName: name });
      await cred.user.getIdToken(true);
    },
    async signInGoogle() {
      const provider = new GoogleAuthProvider();
      try {
        await signInWithPopup(auth!, provider);
      } catch (e) {
        // Installed iOS web apps block pop-ups: fall back to a full-page redirect.
        if ((e as { code?: string }).code === 'auth/popup-blocked') await signInWithRedirect(auth!, provider);
        else throw e;
      }
    },
    async signOut() {
      if (auth) await fbSignOut(auth);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}

/** Firebase error codes → short messages a user understands. */
export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string }).code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Email or password is incorrect.';
  if (code.includes('email-already-in-use')) return 'An account with this email already exists. Sign in instead.';
  if (code.includes('weak-password')) return 'Use a password of at least 6 characters.';
  if (code.includes('invalid-email')) return 'Enter a valid email address.';
  if (code.includes('popup-closed')) return 'Sign-in was cancelled.';
  if (code.includes('network')) return 'No connection. Check your internet and try again.';
  return 'Sign-in failed. Please try again.';
}
