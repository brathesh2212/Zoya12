import { auth } from './firebase.ts';
import { apiUrl, parseJsonSafe } from './api.ts';

const SESSION_KEY = 'zoya_session_token';

export interface LocalSessionUser {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
}

export function getStoredSessionToken(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(SESSION_KEY, token);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage quota issues
  }
}

export async function emailSignup(params: {
  displayName: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: LocalSessionUser }> {
  const res = await fetch(apiUrl('/api/auth/signup'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonSafe<{ token: string; user: LocalSessionUser; error?: string }>(
    res,
    'Could not create account.',
  );
  if (!res.ok) {
    throw new Error(data.error || 'Could not create account.');
  }
  setStoredSessionToken(data.token);
  return data;
}

export async function emailLogin(params: {
  email: string;
  password: string;
}): Promise<{ token: string; user: LocalSessionUser }> {
  const res = await fetch(apiUrl('/api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonSafe<{ token: string; user: LocalSessionUser; error?: string }>(
    res,
    'Could not sign in.',
  );
  if (!res.ok) {
    throw new Error(data.error || 'Could not sign in.');
  }
  setStoredSessionToken(data.token);
  return data;
}

export async function fetchSessionUser(): Promise<LocalSessionUser | null> {
  const token = getStoredSessionToken();
  if (!token) return null;
  try {
    const res = await fetch(apiUrl('/api/auth/me'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      setStoredSessionToken(null);
      return null;
    }
    const data = await parseJsonSafe<{ user?: LocalSessionUser }>(res, 'Session check failed.');
    return data.user ?? null;
  } catch {
    return null;
  }
}

export async function clearAllAuth(): Promise<void> {
  const token = getStoredSessionToken();
  if (token) {
    fetch(apiUrl('/api/auth/logout'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }
  setStoredSessionToken(null);
  try {
    await auth.signOut();
  } catch {
    // Ignore if no Firebase session
  }
}

export async function getActiveBearerToken(): Promise<string | null> {
  const localToken = getStoredSessionToken();
  if (localToken) return localToken;
  await auth.authStateReady();
  const firebaseUser = auth.currentUser;
  if (!firebaseUser) return null;
  return firebaseUser.getIdToken();
}
