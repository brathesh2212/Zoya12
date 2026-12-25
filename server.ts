import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import express, { type Request, type Response, type NextFunction } from 'express';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  adminAuditLogs,
  adminRoles,
  commandHistory,
  connectedDevices,
  conversations,
  devicePermissions,
  favouriteVoices,
  messages,
  profiles,
  userSettings,
  voicePreferences,
} from './src/db/schema.ts';
import {
  createPairingDevice,
  getAdminOverview,
  getAdminRecordForUser,
  getUserBootstrap,
  hashPairingToken,
  logAdminAction,
  syncProfile,
} from './src/db/repository.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  COMMAND_REGISTRY,
  VOICE_BY_ID,
  VOICE_LIBRARY,
  type AllowedCommandAction,
  type AssistantStyle,
  type SupportedLanguage,
} from './src/shared/catalog.ts';
import {
  processZoyaMessage,
  synthesizeVoiceSpeech,
  transcribeAudioClip,
} from './server/gemini.ts';
import { buildAndroidCompanionZip } from './server/androidZip.ts';
import {
  loginWithEmailPassword,
  revokeSessionToken,
  signupWithEmailPassword,
} from './server/auth.ts';

const app = express();
app.use(express.json({ limit: '10mb' }));

// Allow configured cross-origin frontends (e.g., Vercel frontend pointing to hosted backend)
const extraOrigins = (process.env['ALLOWED_ORIGINS'] || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const allowedOrigins = new Set<string>([
  'https://zoyaaiassistant.vercel.app',
  ...extraOrigins,
]);

app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    (allowedOrigins.has(origin) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Helper to resolve current authenticated user's profile row
async function resolveUserProfile(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email || '';
  const name = typeof req.user!.name === 'string' ? req.user!.name : null;
  const picture = typeof req.user!.picture === 'string' ? req.user!.picture : null;
  const emailVerified = Boolean(req.user!.email_verified);
  return syncProfile(uid, email, name, picture, emailVerified);
}

// Middleware to verify equal Two-Creator Super Admin access server-side
async function requireSuperAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const uid = req.user?.uid;
    const email = req.user?.email || '';
    const emailVerified = Boolean(req.user?.email_verified);
    if (!uid) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const admin = await getAdminRecordForUser(uid, email, emailVerified);
    if (!admin) {
      res.status(403).json({
        error: 'Access restricted to official ZOYA creators (Rathesh B & Palpandian I).',
      });
      return;
    }
    (req as AuthRequest & { adminRecord?: typeof admin }).adminRecord = admin;
    next();
  } catch (error) {
    console.error('Admin verification failed:', error);
    res.status(500).json({ error: 'Unable to verify administrator privileges.' });
  }
}

// Device auth middleware using SHA-256 hashed pairing token
async function requireDeviceAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing device token.' });
    return;
  }
  const rawToken = header.slice('Bearer '.length).trim();
  if (!rawToken) {
    res.status(401).json({ error: 'Empty device token.' });
    return;
  }
  try {
    const hash = hashPairingToken(rawToken);
    const [device] = await db
      .select()
      .from(connectedDevices)
      .where(and(eq(connectedDevices.pairingTokenHash, hash), eq(connectedDevices.status, 'paired')))
      .limit(1);
    if (!device) {
      res.status(401).json({ error: 'Device token is invalid or disconnected.' });
      return;
    }
    await db
      .update(connectedDevices)
      .set({ lastSeenAt: new Date() })
      .where(eq(connectedDevices.id, device.id));
    (req as Request & { device?: typeof device }).device = device;
    next();
  } catch (error) {
    console.error('Device auth error:', error);
    res.status(500).json({ error: 'Device authentication failed.' });
  }
}

// Public health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ZOYA',
    creators: ['Rathesh B', 'Palpandian I'],
    timestamp: new Date().toISOString(),
  });
});

// Public voice catalog metadata
app.get('/api/voices', (_req, res) => {
  res.json({ voices: VOICE_LIBRARY });
});

// Curated voice preview for landing visitors (strictly limited to sampleLine text)
app.post('/api/tts/public-preview', async (req, res) => {
  try {
    const voiceId = String(req.body?.voiceId || '');
    const language = String(req.body?.language || 'en-IN');
    const voice = VOICE_BY_ID.get(voiceId);
    if (!voice) {
      res.status(404).json({ error: 'Voice profile not found.' });
      return;
    }
    const sampleText = voice.sampleLine[language] || voice.sampleLine['en-IN'];
    const result = await synthesizeVoiceSpeech({
      voiceId,
      text: sampleText,
      language,
      speakingRate: '1.0',
    });
    res.json(result);
  } catch (error) {
    console.error('Public TTS preview failed:', error);
    const msg = error instanceof Error ? error.message : 'Unable to generate voice preview.';
    res.status(500).json({ error: msg });
  }
});

function isDbConfigured(): boolean {
  return Boolean(
    process.env['SQL_HOST'] &&
      process.env['SQL_USER'] &&
      process.env['SQL_PASSWORD'] &&
      process.env['SQL_DB_NAME'],
  );
}

// Email / Password Authentication (popup-free, works in every browser & iframe)
app.post('/api/auth/signup', async (req, res) => {
  if (!isDbConfigured()) {
    res.status(503).json({
      error:
        'Database is not configured on this host yet. Open ZOYA via AI Studio Publish (auto-configured) or set SQL_HOST, SQL_USER, SQL_PASSWORD, and SQL_DB_NAME in Vercel Settings.',
    });
    return;
  }
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const displayName = String(req.body?.displayName || '').trim();

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const { token, profile } = await signupWithEmailPassword({
      email,
      password,
      displayName,
    });
    res.json({
      token,
      user: {
        uid: profile.uid,
        email: profile.email,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'ACCOUNT_EXISTS') {
      res.status(409).json({
        error: 'An account with this email already exists. Try signing in instead.',
      });
      return;
    }
    console.error('Email signup failed:', error);
    res.status(500).json({ error: 'Could not create account. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  if (!isDbConfigured()) {
    res.status(503).json({
      error:
        'Database is not configured on this host yet. Open ZOYA via AI Studio Publish (auto-configured) or set SQL_HOST, SQL_USER, SQL_PASSWORD, and SQL_DB_NAME in Vercel Settings.',
    });
    return;
  }
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const { token, profile } = await loginWithEmailPassword({ email, password });
    res.json({
      token,
      user: {
        uid: profile.uid,
        email: profile.email,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'INVALID_CREDENTIALS') {
      res.status(401).json({ error: 'Incorrect email or password.' });
      return;
    }
    console.error('Email login failed:', error);
    res.status(500).json({ error: 'Unable to sign in. Please try again.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    res.json({
      user: {
        uid: profile.uid,
        email: profile.email,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
      },
    });
  } catch {
    res.status(401).json({ error: 'Session is not valid.' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      await revokeSessionToken(header.slice('Bearer '.length).trim());
    }
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

// Authenticated bootstrap
app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const data = await getUserBootstrap(
      profile.id,
      req.user!.uid,
      req.user!.email || '',
      Boolean(req.user!.email_verified),
    );
    res.json(data);
  } catch (error) {
    console.error('Bootstrap failed:', error);
    res.status(500).json({ error: 'Failed to load ZOYA workspace.' });
  }
});

// Profile updates
app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const updates: Partial<typeof profiles.$inferInsert> = { updatedAt: new Date() };
    if (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) {
      updates.displayName = req.body.displayName.trim().slice(0, 60);
    }
    if (typeof req.body?.preferredLanguage === 'string') {
      updates.preferredLanguage = req.body.preferredLanguage.slice(0, 30);
    }
    if (typeof req.body?.assistantStyle === 'string') {
      updates.assistantStyle = req.body.assistantStyle.slice(0, 30);
    }
    if (req.body?.theme === 'light' || req.body?.theme === 'dark') {
      updates.theme = req.body.theme;
    }
    const [updated] = await db
      .update(profiles)
      .set(updates)
      .where(eq(profiles.id, profile.id))
      .returning();
    res.json({ profile: updated });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// User settings updates
app.patch('/api/settings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const updates: Partial<typeof userSettings.$inferInsert> = { updatedAt: new Date() };
    if (typeof req.body?.wakePhraseEnabled === 'boolean') {
      updates.wakePhraseEnabled = req.body.wakePhraseEnabled;
    }
    if (typeof req.body?.autoSpeak === 'boolean') {
      updates.autoSpeak = req.body.autoSpeak;
    }
    if (typeof req.body?.confirmSensitiveActions === 'boolean') {
      updates.confirmSensitiveActions = req.body.confirmSensitiveActions;
    }
    if (typeof req.body?.accessibilityGuidanceAccepted === 'boolean') {
      updates.accessibilityGuidanceAccepted = req.body.accessibilityGuidanceAccepted;
    }
    const [updated] = await db
      .update(userSettings)
      .set(updates)
      .where(eq(userSettings.userId, profile.id))
      .returning();
    res.json({ settings: updated });
  } catch (error) {
    console.error('Settings update failed:', error);
    res.status(500).json({ error: 'Failed to save settings.' });
  }
});

// Account deletion (cascades user data from PostgreSQL)
app.delete('/api/account', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    await db.delete(profiles).where(eq(profiles.id, profile.id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Account deletion failed:', error);
    res.status(500).json({ error: 'Failed to delete account data.' });
  }
});

// Conversation routes
app.post('/api/conversations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 80)
        : 'New Conversation';
    const language = typeof req.body?.language === 'string' ? req.body.language : profile.preferredLanguage;
    const [conv] = await db
      .insert(conversations)
      .values({ userId: profile.id, title, language })
      .returning();
    res.json({ conversation: conv });
  } catch (error) {
    console.error('Create conversation failed:', error);
    res.status(500).json({ error: 'Failed to create conversation.' });
  }
});

app.get('/api/conversations/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const convId = Number(req.params.id);
    if (!Number.isFinite(convId)) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, convId), eq(conversations.userId, profile.id)))
      .limit(1);
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const rows = await db
      .select()
      .from(messages)
      .where(and(eq(messages.conversationId, convId), eq(messages.userId, profile.id)))
      .orderBy(asc(messages.createdAt));
    res.json({ messages: rows });
  } catch (error) {
    console.error('Fetch messages failed:', error);
    res.status(500).json({ error: 'Failed to load messages.' });
  }
});

app.delete('/api/conversations/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const convId = Number(req.params.id);
    await db
      .delete(conversations)
      .where(and(eq(conversations.id, convId), eq(conversations.userId, profile.id)));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete conversation failed:', error);
    res.status(500).json({ error: 'Failed to delete conversation.' });
  }
});

// Core multilingual AI chat + validated command extraction
app.post('/api/chat', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const rawText = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, profile.id));

    const preferredLanguage = (
      typeof req.body?.language === 'string' ? req.body.language : profile.preferredLanguage
    ) as SupportedLanguage;
    const assistantStyle = (
      typeof req.body?.style === 'string' ? req.body.style : profile.assistantStyle
    ) as AssistantStyle;

    // Ensure conversation exists
    let convId = Number(req.body?.conversationId);
    let conversationRow;
    if (Number.isFinite(convId) && convId > 0) {
      const [found] = await db
        .select()
        .from(conversations)
        .where(and(eq(conversations.id, convId), eq(conversations.userId, profile.id)))
        .limit(1);
      conversationRow = found;
    }
    if (!conversationRow) {
      const [created] = await db
        .insert(conversations)
        .values({
          userId: profile.id,
          title: rawText.slice(0, 48),
          language: preferredLanguage,
        })
        .returning();
      conversationRow = created;
      convId = created.id;
    }

    // Fetch recent history for context
    const recentRows = await db
      .select({ role: messages.role, content: messages.content })
      .from(messages)
      .where(and(eq(messages.conversationId, convId), eq(messages.userId, profile.id)))
      .orderBy(desc(messages.createdAt))
      .limit(10);
    const recentHistory = recentRows.reverse();

    // Check paired devices
    const pairedDevices = await db
      .select()
      .from(connectedDevices)
      .where(and(eq(connectedDevices.userId, profile.id), eq(connectedDevices.status, 'paired')));

    const parsed = await processZoyaMessage({
      userMessage: rawText,
      preferredLanguage,
      assistantStyle,
      recentHistory,
      hasPairedDevice: pairedDevices.length > 0,
      confirmSensitiveActions: settings?.confirmSensitiveActions ?? true,
    });

    // Save user message
    const [userMsg] = await db
      .insert(messages)
      .values({
        conversationId: convId,
        userId: profile.id,
        role: 'user',
        content: rawText,
        language: parsed.detectedLanguage,
      })
      .returning();

    // If validated command detected, persist to command_history
    let createdCommand = null;
    if (parsed.command) {
      const targetDeviceId = pairedDevices[0]?.id ?? null;
      const status = parsed.command.requiresConfirmation ? 'awaiting_confirmation' : 'queued';
      const resultMsg = parsed.command.requiresConfirmation
        ? 'Waiting for your explicit confirmation.'
        : targetDeviceId
          ? 'Queued for paired Android Companion app.'
          : 'Validated and queued. Pair your Android Companion app to execute.';

      const [cmd] = await db
        .insert(commandHistory)
        .values({
          userId: profile.id,
          deviceId: targetDeviceId,
          rawInput: rawText,
          action: parsed.command.action,
          paramsJson: parsed.command.parameters,
          requiresConfirmation: parsed.command.requiresConfirmation,
          status,
          resultMessage: resultMsg,
        })
        .returning();
      createdCommand = cmd;
    }

    const [assistantMsg] = await db
      .insert(messages)
      .values({
        conversationId: convId,
        userId: profile.id,
        role: 'assistant',
        content: parsed.reply,
        language: parsed.detectedLanguage,
        commandJson: createdCommand
          ? {
              commandId: createdCommand.id,
              action: createdCommand.action,
              parameters: createdCommand.paramsJson,
              status: createdCommand.status,
              requiresConfirmation: createdCommand.requiresConfirmation,
              confirmationReason: parsed.command?.confirmationReason || '',
            }
          : null,
      })
      .returning();

    await db
      .update(conversations)
      .set({ updatedAt: new Date(), language: parsed.detectedLanguage })
      .where(eq(conversations.id, convId));

    res.json({
      conversation: conversationRow,
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      command: createdCommand,
      intentType: parsed.intentType,
      detectedLanguage: parsed.detectedLanguage,
    });
  } catch (error) {
    console.error('Chat processing failed:', error);
    const msg = error instanceof Error ? error.message : 'Unable to process command right now.';
    res.status(500).json({ error: msg });
  }
});

// Direct validated command dispatch from Phone Control Console
app.post('/api/commands', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const action = String(req.body?.action || '').trim().toUpperCase() as AllowedCommandAction;
    const def = COMMAND_REGISTRY[action];
    if (!def) {
      res.status(400).json({ error: 'Command rejected: not in the validated command registry.' });
      return;
    }

    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, profile.id));

    const pairedDevices = await db
      .select()
      .from(connectedDevices)
      .where(and(eq(connectedDevices.userId, profile.id), eq(connectedDevices.status, 'paired')));

    const rawParams = (req.body?.parameters || {}) as Record<string, unknown>;
    const sanitizedParams: Record<string, string | number | boolean> = {};

    if (action === 'OPEN_APP') {
      const appName = String(rawParams.appName || '').trim().slice(0, 60);
      if (!appName) {
        res.status(400).json({ error: 'App name is required.' });
        return;
      }
      sanitizedParams.appName = appName;
    } else if (action === 'TOGGLE_FLASHLIGHT') {
      sanitizedParams.enabled = Boolean(rawParams.enabled);
    } else if (action === 'SET_VOLUME') {
      const level = Number(rawParams.level);
      sanitizedParams.level = Number.isFinite(level) ? Math.min(100, Math.max(0, Math.round(level))) : 50;
    } else if (action === 'SET_ALARM') {
      const hour = Number(rawParams.hour);
      const minute = Number(rawParams.minute);
      if (!Number.isFinite(hour) || hour < 0 || hour > 23 || !Number.isFinite(minute) || minute < 0 || minute > 59) {
        res.status(400).json({ error: 'Valid alarm hour (0–23) and minute (0–59) are required.' });
        return;
      }
      sanitizedParams.hour = Math.floor(hour);
      sanitizedParams.minute = Math.floor(minute);
      if (rawParams.label) sanitizedParams.label = String(rawParams.label).trim().slice(0, 60);
    } else if (action === 'OPEN_SETTINGS') {
      if (rawParams.section) sanitizedParams.section = String(rawParams.section).trim().slice(0, 40);
    } else if (action === 'OPEN_DIALER') {
      if (rawParams.phoneNumber) {
        sanitizedParams.phoneNumber = String(rawParams.phoneNumber).replace(/[^0-9+*#]/g, '').slice(0, 20);
      }
    } else if (action === 'SCROLL_SCREEN') {
      sanitizedParams.direction = rawParams.direction === 'up' ? 'up' : 'down';
    } else if (action === 'NAVIGATE_SCREEN') {
      const target = String(rawParams.target || '').trim().slice(0, 80);
      if (!target) {
        res.status(400).json({ error: 'Target screen label is required.' });
        return;
      }
      sanitizedParams.target = target;
    } else if (action === 'INPUT_TEXT') {
      const text = String(rawParams.text || '').trim().slice(0, 500);
      if (!text) {
        res.status(400).json({ error: 'Text value is required.' });
        return;
      }
      sanitizedParams.text = text;
    }

    const explicitConfirmed = Boolean(req.body?.confirmed);
    const requiresConfirmation =
      !explicitConfirmed && (settings?.confirmSensitiveActions ?? true) && def.sensitiveByDefault;
    const status = requiresConfirmation ? 'awaiting_confirmation' : 'queued';
    const deviceId = pairedDevices[0]?.id ?? null;

    const [cmd] = await db
      .insert(commandHistory)
      .values({
        userId: profile.id,
        deviceId,
        rawInput: String(req.body?.rawInput || `${def.label} control`).slice(0, 200),
        action,
        paramsJson: sanitizedParams,
        requiresConfirmation,
        status,
        resultMessage: requiresConfirmation
          ? 'Authorization required before queuing to Android.'
          : deviceId
            ? 'Queued for paired Android Companion app.'
            : 'Validated and queued. Pair your Android Companion app to execute.',
      })
      .returning();

    res.json({ command: cmd });
  } catch (error) {
    console.error('Direct command failed:', error);
    res.status(500).json({ error: 'Failed to queue command.' });
  }
});

// Confirm or reject a sensitive command
app.post('/api/commands/:id/confirm', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const id = Number(req.params.id);
    const approve = Boolean(req.body?.approve);

    const [existing] = await db
      .select()
      .from(commandHistory)
      .where(and(eq(commandHistory.id, id), eq(commandHistory.userId, profile.id)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Command not found.' });
      return;
    }

    const nextStatus = approve ? 'queued' : 'rejected';
    const nextMsg = approve
      ? existing.deviceId
        ? 'Authorized by user and queued for Android.'
        : 'Authorized and queued. Pair your Android Companion app to execute.'
      : 'Cancelled by user before execution.';

    const [updated] = await db
      .update(commandHistory)
      .set({ status: nextStatus, resultMessage: nextMsg })
      .where(eq(commandHistory.id, id))
      .returning();
    res.json({ command: updated });
  } catch (error) {
    console.error('Confirm command failed:', error);
    res.status(500).json({ error: 'Failed to update command status.' });
  }
});

// Retry command
app.post('/api/commands/:id/retry', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const id = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(commandHistory)
      .where(and(eq(commandHistory.id, id), eq(commandHistory.userId, profile.id)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Command not found.' });
      return;
    }
    const [updated] = await db
      .update(commandHistory)
      .set({
        status: 'queued',
        resultMessage: existing.deviceId
          ? 'Re-queued for paired Android Companion app.'
          : 'Re-queued. Pair your Android Companion app to execute.',
      })
      .where(eq(commandHistory.id, id))
      .returning();
    res.json({ command: updated });
  } catch (error) {
    console.error('Retry command failed:', error);
    res.status(500).json({ error: 'Failed to retry command.' });
  }
});

// Voice Preferences & Favourites
app.post('/api/voice/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const selectedVoiceId = String(req.body?.selectedVoiceId || '');
    if (selectedVoiceId && !VOICE_BY_ID.has(selectedVoiceId)) {
      res.status(400).json({ error: 'Invalid voice selection.' });
      return;
    }
    const updates: Partial<typeof voicePreferences.$inferInsert> = { updatedAt: new Date() };
    if (selectedVoiceId) updates.selectedVoiceId = selectedVoiceId;
    if (typeof req.body?.language === 'string') updates.language = req.body.language.slice(0, 16);
    if (typeof req.body?.speakingRate === 'string') updates.speakingRate = req.body.speakingRate.slice(0, 8);
    if (typeof req.body?.volume === 'number') {
      updates.volume = Math.min(100, Math.max(0, Math.round(req.body.volume)));
    }
    const [updated] = await db
      .update(voicePreferences)
      .set(updates)
      .where(eq(voicePreferences.userId, profile.id))
      .returning();
    res.json({ voicePreferences: updated });
  } catch (error) {
    console.error('Save voice preferences failed:', error);
    res.status(500).json({ error: 'Failed to save voice preferences.' });
  }
});

app.post('/api/voice/preferences/reset', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const [updated] = await db
      .update(voicePreferences)
      .set({
        selectedVoiceId: 'girl_soft_sweet',
        language: 'en-IN',
        speakingRate: '1.0',
        volume: 85,
        updatedAt: new Date(),
      })
      .where(eq(voicePreferences.userId, profile.id))
      .returning();
    res.json({ voicePreferences: updated });
  } catch (error) {
    console.error('Reset voice preferences failed:', error);
    res.status(500).json({ error: 'Failed to reset voice settings.' });
  }
});

app.post('/api/voice/favourites/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const voiceId = String(req.body?.voiceId || '');
    if (!VOICE_BY_ID.has(voiceId)) {
      res.status(400).json({ error: 'Unknown voice ID.' });
      return;
    }
    const [existing] = await db
      .select()
      .from(favouriteVoices)
      .where(and(eq(favouriteVoices.userId, profile.id), eq(favouriteVoices.voiceId, voiceId)))
      .limit(1);
    if (existing) {
      await db.delete(favouriteVoices).where(eq(favouriteVoices.id, existing.id));
    } else {
      await db.insert(favouriteVoices).values({ userId: profile.id, voiceId });
    }
    const rows = await db
      .select({ voiceId: favouriteVoices.voiceId })
      .from(favouriteVoices)
      .where(eq(favouriteVoices.userId, profile.id));
    res.json({ favouriteVoiceIds: rows.map((r) => r.voiceId) });
  } catch (error) {
    console.error('Toggle favourite failed:', error);
    res.status(500).json({ error: 'Failed to update favourites.' });
  }
});

// Authenticated Gemini TTS synthesis
app.post('/api/tts/preview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const voiceId = String(req.body?.voiceId || 'girl_soft_sweet');
    const language = String(req.body?.language || 'en-IN');
    const speakingRate = String(req.body?.speakingRate || '1.0');
    const voice = VOICE_BY_ID.get(voiceId);
    if (!voice) {
      res.status(404).json({ error: 'Voice profile not found.' });
      return;
    }
    const text =
      typeof req.body?.text === 'string' && req.body.text.trim()
        ? req.body.text.trim()
        : voice.sampleLine[language] || voice.sampleLine['en-IN'];

    const audio = await synthesizeVoiceSpeech({ voiceId, text, language, speakingRate });
    res.json(audio);
  } catch (error) {
    console.error('TTS synthesis failed:', error);
    const msg = error instanceof Error ? error.message : 'Speech synthesis failed.';
    res.status(500).json({ error: msg });
  }
});

// Authenticated audio transcription
app.post('/api/transcribe', requireAuth, async (req: AuthRequest, res) => {
  try {
    const audioBase64 = String(req.body?.audioBase64 || '');
    const mimeType = String(req.body?.mimeType || 'audio/webm');
    if (!audioBase64) {
      res.status(400).json({ error: 'Audio data is required.' });
      return;
    }
    const transcript = await transcribeAudioClip(audioBase64, mimeType);
    res.json({ transcript });
  } catch (error) {
    console.error('Transcription failed:', error);
    const msg = error instanceof Error ? error.message : 'Transcription failed.';
    res.status(500).json({ error: msg });
  }
});

// Device Management Routes
app.post('/api/devices/pair/init', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const deviceName = String(req.body?.deviceName || 'Android Device').slice(0, 60);
    const device = await createPairingDevice(profile.id, deviceName);
    const permissions = await db
      .select()
      .from(devicePermissions)
      .where(and(eq(devicePermissions.deviceId, device.id), eq(devicePermissions.userId, profile.id)));
    res.json({ device, permissions });
  } catch (error) {
    console.error('Init pairing failed:', error);
    res.status(500).json({ error: 'Failed to create device pairing code.' });
  }
});

app.delete('/api/devices/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const id = Number(req.params.id);
    await db
      .delete(connectedDevices)
      .where(and(eq(connectedDevices.id, id), eq(connectedDevices.userId, profile.id)));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Disconnect device failed:', error);
    res.status(500).json({ error: 'Failed to disconnect device.' });
  }
});

app.patch('/api/devices/:id/permissions', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await resolveUserProfile(req);
    const deviceId = Number(req.params.id);
    const permissionKey = String(req.body?.permissionKey || '');
    const granted = Boolean(req.body?.granted);
    const [updated] = await db
      .update(devicePermissions)
      .set({ granted, updatedAt: new Date() })
      .where(
        and(
          eq(devicePermissions.deviceId, deviceId),
          eq(devicePermissions.userId, profile.id),
          eq(devicePermissions.permissionKey, permissionKey),
        ),
      )
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Permission entry not found.' });
      return;
    }
    res.json({ permission: updated });
  } catch (error) {
    console.error('Update permission failed:', error);
    res.status(500).json({ error: 'Failed to update permission.' });
  }
});

// Android Companion API (secure bearer token auth)
app.post('/api/device/register', async (req, res) => {
  try {
    const pairingCode = String(req.body?.pairingCode || '').trim();
    if (!/^\d{6}$/.test(pairingCode)) {
      res.status(400).json({ error: 'Valid 6-digit pairing code is required.' });
      return;
    }
    const [device] = await db
      .select()
      .from(connectedDevices)
      .where(and(eq(connectedDevices.pairingCode, pairingCode), eq(connectedDevices.status, 'pending')))
      .limit(1);
    if (!device) {
      res.status(404).json({ error: 'Pairing code not found or already used.' });
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashPairingToken(rawToken);
    const [updated] = await db
      .update(connectedDevices)
      .set({
        deviceName: String(req.body?.deviceName || device.deviceName).slice(0, 60),
        androidVersion: String(req.body?.androidVersion || 'Android').slice(0, 40),
        manufacturer: String(req.body?.manufacturer || 'Android').slice(0, 40),
        pairingTokenHash: tokenHash,
        status: 'paired',
        lastSeenAt: new Date(),
      })
      .where(eq(connectedDevices.id, device.id))
      .returning();

    res.json({
      deviceId: updated.id,
      deviceToken: rawToken,
      status: updated.status,
    });
  } catch (error) {
    console.error('Device register failed:', error);
    res.status(500).json({ error: 'Device registration failed.' });
  }
});

app.get('/api/device/commands', requireDeviceAuth, async (req, res) => {
  try {
    const device = (req as Request & { device?: typeof connectedDevices.$inferSelect }).device!;
    const queued = await db
      .select()
      .from(commandHistory)
      .where(
        and(
          eq(commandHistory.userId, device.userId),
          eq(commandHistory.status, 'queued'),
        ),
      )
      .orderBy(asc(commandHistory.createdAt))
      .limit(10);

    for (const cmd of queued) {
      await db
        .update(commandHistory)
        .set({ status: 'delivered', deviceId: device.id })
        .where(eq(commandHistory.id, cmd.id));
    }

    res.json({ commands: queued });
  } catch (error) {
    console.error('Fetch device commands failed:', error);
    res.status(500).json({ error: 'Failed to retrieve commands.' });
  }
});

app.post('/api/device/commands/:id/result', requireDeviceAuth, async (req, res) => {
  try {
    const device = (req as Request & { device?: typeof connectedDevices.$inferSelect }).device!;
    const id = Number(req.params.id);
    const status = req.body?.status === 'executed' ? 'executed' : 'failed';
    const resultMessage = String(req.body?.resultMessage || '').slice(0, 300);

    const [updated] = await db
      .update(commandHistory)
      .set({
        status,
        resultMessage,
        executedAt: new Date(),
        deviceId: device.id,
      })
      .where(and(eq(commandHistory.id, id), eq(commandHistory.userId, device.userId)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Command not found for this device.' });
      return;
    }
    res.json({ ok: true, command: updated });
  } catch (error) {
    console.error('Report command result failed:', error);
    res.status(500).json({ error: 'Failed to record command result.' });
  }
});

// Download real Android Companion Kotlin/Compose project zip
app.get('/api/android-project/download', async (req, res) => {
  try {
    const configuredUrl = process.env['APP_URL'];
    const fallbackUrl = `${req.protocol}://${req.get('host')}`;
    const serverUrl = configuredUrl || fallbackUrl;
    const buffer = await buildAndroidCompanionZip(serverUrl);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="ZOYA-Android-Companion.zip"');
    res.send(buffer);
  } catch (error) {
    console.error('Android ZIP build failed:', error);
    res.status(500).json({ error: 'Failed to generate Android Studio project archive.' });
  }
});

// Equal Two-Creator Super Admin routes
app.get('/api/admin/overview', requireAuth, requireSuperAdmin, async (req: AuthRequest, res) => {
  try {
    const overview = await getAdminOverview();
    res.json(overview);
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Failed to load creator admin overview.' });
  }
});

app.patch('/api/admin/creator-email', requireAuth, requireSuperAdmin, async (req: AuthRequest, res) => {
  try {
    const creatorId = Number(req.body?.creatorId);
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!Number.isFinite(creatorId) || !email.includes('@')) {
      res.status(400).json({ error: 'Valid creator ID and email address are required.' });
      return;
    }
    const [updated] = await db
      .update(adminRoles)
      .set({ email, uid: null })
      .where(eq(adminRoles.id, creatorId))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Creator record not found.' });
      return;
    }
    await logAdminAction(
      req.user!.uid,
      req.user!.email || '',
      'UPDATE_CREATOR_EMAIL',
      updated.creatorName,
      { updatedEmail: email },
    );
    res.json({ creator: updated });
  } catch (error) {
    console.error('Update creator email failed:', error);
    res.status(500).json({ error: 'Failed to update creator email.' });
  }
});

app.post('/api/admin/devices/:id/revoke', requireAuth, requireSuperAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(connectedDevices)
      .set({ status: 'disconnected', pairingTokenHash: null })
      .where(eq(connectedDevices.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Device not found.' });
      return;
    }
    await logAdminAction(
      req.user!.uid,
      req.user!.email || '',
      'REVOKE_DEVICE',
      updated.deviceName,
      { deviceId: updated.id },
    );
    res.json({ device: updated });
  } catch (error) {
    console.error('Admin revoke device failed:', error);
    res.status(500).json({ error: 'Failed to revoke device.' });
  }
});

// Mount Vite in dev or static dist in production
async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ZOYA server running on http://0.0.0.0:${port}`);
  });
}

export default app;

if (!process.env['VERCEL']) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
