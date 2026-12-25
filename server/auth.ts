import crypto from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../src/db/index.ts';
import {
  authCredentials,
  profiles,
  userSessions,
  userSettings,
  voicePreferences,
} from '../src/db/schema.ts';

const SESSION_PREFIX = 'zoya_sess_';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isZoyaSessionToken(token: string): boolean {
  return token.startsWith(SESSION_PREFIX);
}

export async function createSessionToken(userId: number): Promise<string> {
  const raw = `${SESSION_PREFIX}${crypto.randomBytes(32).toString('hex')}`;
  const tokenHash = hashSessionToken(raw);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(userSessions).values({
    userId,
    tokenHash,
    expiresAt,
  });
  return raw;
}

export async function verifySessionToken(rawToken: string) {
  if (!isZoyaSessionToken(rawToken)) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const rows = await db
    .select({
      sessionId: userSessions.id,
      userId: profiles.id,
      uid: profiles.uid,
      email: profiles.email,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(userSessions)
    .innerJoin(profiles, eq(userSessions.userId, profiles.id))
    .where(and(eq(userSessions.tokenHash, tokenHash), gt(userSessions.expiresAt, now)))
    .limit(1);

  return rows[0] ?? null;
}

export async function revokeSessionToken(rawToken: string): Promise<void> {
  if (!isZoyaSessionToken(rawToken)) return;
  const tokenHash = hashSessionToken(rawToken);
  await db.delete(userSessions).where(eq(userSessions.tokenHash, tokenHash));
}

export async function signupWithEmailPassword(params: {
  email: string;
  password: string;
  displayName?: string;
}) {
  const safeEmail = params.email.trim().toLowerCase();
  const safeName =
    (params.displayName || '').trim().slice(0, 60) ||
    safeEmail.split('@')[0] ||
    'ZOYA User';

  const existingCred = await db
    .select({ id: authCredentials.id })
    .from(authCredentials)
    .where(eq(authCredentials.email, safeEmail))
    .limit(1);

  if (existingCred[0]) {
    throw new Error('ACCOUNT_EXISTS');
  }

  // Create fresh isolated profile using local UID namespace (never collides with Google UIDs)
  const localUid = `local:${crypto.randomUUID()}`;
  const [profile] = await db
    .insert(profiles)
    .values({
      uid: localUid,
      email: safeEmail,
      displayName: safeName,
    })
    .returning();

  await db.insert(authCredentials).values({
    userId: profile.id,
    email: safeEmail,
    passwordHash: hashPassword(params.password),
  });

  await db
    .insert(userSettings)
    .values({ userId: profile.id })
    .onConflictDoNothing({ target: userSettings.userId });

  await db
    .insert(voicePreferences)
    .values({ userId: profile.id })
    .onConflictDoNothing({ target: voicePreferences.userId });

  const token = await createSessionToken(profile.id);
  return { token, profile };
}

export async function loginWithEmailPassword(params: {
  email: string;
  password: string;
}) {
  const safeEmail = params.email.trim().toLowerCase();
  const rows = await db
    .select({
      profile: profiles,
      passwordHash: authCredentials.passwordHash,
    })
    .from(authCredentials)
    .innerJoin(profiles, eq(authCredentials.userId, profiles.id))
    .where(eq(authCredentials.email, safeEmail))
    .limit(1);

  const row = rows[0];
  if (!row || !verifyPassword(params.password, row.passwordHash)) {
    throw new Error('INVALID_CREDENTIALS');
  }

  const token = await createSessionToken(row.profile.id);
  return { token, profile: row.profile };
}
