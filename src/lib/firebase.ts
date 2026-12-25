import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { apiUrl } from './api.ts';

const SESSION_KEY = 'zoya_session_token';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export async function logOut() {
  try {
    const token = localStorage.getItem(SESSION_KEY);
    if (token) {
      fetch(apiUrl('/api/auth/logout'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage issues
  }
  try {
    await signOut(auth);
  } catch {
    // Ignore if signed in only with email/password
  }
  window.dispatchEvent(new Event('zoya-auth-changed'));
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  let token: string | null = null;
  try {
    token = localStorage.getItem(SESSION_KEY);
  } catch {
    token = null;
  }

  if (!token) {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Please sign in to continue.');
    }
    token = await user.getIdToken();
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(apiUrl(input), { ...init, headers });
}
