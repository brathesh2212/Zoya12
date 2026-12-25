import crypto from 'node:crypto';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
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
} from './schema.ts';
import {
  DEFAULT_DEVICE_PERMISSIONS,
  OFFICIAL_CREATORS,
} from '../shared/catalog.ts';

function dbError(label: string, error: unknown): Error {
  console.error(`${label}:`, error);
  return new Error('Database request failed. Please try again shortly.', {
    cause: error,
  });
}

export function hashPairingToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function ensureCreatorRolesSeeded() {
  try {
    for (const creator of OFFICIAL_CREATORS) {
      const email =
        creator.name === 'Palpandian I' && process.env['CREATOR_PALPANDIAN_EMAIL']
          ? process.env['CREATOR_PALPANDIAN_EMAIL'].trim().toLowerCase()
          : creator.defaultEmail.toLowerCase();

      await db
        .insert(adminRoles)
        .values({
          creatorName: creator.name,
          email,
          role: 'SUPER_ADMIN',
          isActive: true,
        })
        .onConflictDoNothing({ target: adminRoles.email });
    }
  } catch (error) {
    throw dbError('Creator seed failed', error);
  }
}

export async function syncProfile(
  uid: string,
  email: string,
  displayName?: string | null,
  avatarUrl?: string | null,
  emailVerified = false,
) {
  try {
    const safeEmail = (email || '').trim().toLowerCase();
    const inserted = await db
      .insert(profiles)
      .values({
        uid,
        email: safeEmail,
        displayName: displayName || safeEmail.split('@')[0] || 'ZOYA User',
        avatarUrl: avatarUrl || null,
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: {
          email: safeEmail,
          avatarUrl: avatarUrl ?? undefined,
          updatedAt: new Date(),
        },
      })
      .returning();

    const profile = inserted[0];

    await db
      .insert(userSettings)
      .values({ userId: profile.id })
      .onConflictDoNothing({ target: userSettings.userId });

    await db
      .insert(voicePreferences)
      .values({ userId: profile.id })
      .onConflictDoNothing({ target: voicePreferences.userId });

    // Only bind creator Super Admin UID when authenticated via verified Google/Firebase email
    await ensureCreatorRolesSeeded();
    if (emailVerified && safeEmail) {
      await db
        .update(adminRoles)
        .set({ uid })
        .where(and(eq(adminRoles.email, safeEmail), eq(adminRoles.isActive, true)));
    }

    return profile;
  } catch (error) {
    throw dbError('syncProfile failed', error);
  }
}

export async function getAdminRecordForUser(
  uid: string,
  email: string,
  emailVerified = false,
) {
  try {
    await ensureCreatorRolesSeeded();
    const safeEmail = (email || '').trim().toLowerCase();

    if (emailVerified && safeEmail) {
      const rows = await db
        .select()
        .from(adminRoles)
        .where(and(eq(adminRoles.isActive, true), eq(adminRoles.email, safeEmail)))
        .limit(1);
      if (rows[0]) return rows[0];
    }

    const byUid = await db
      .select()
      .from(adminRoles)
      .where(and(eq(adminRoles.isActive, true), eq(adminRoles.uid, uid)))
      .limit(1);

    return byUid[0] ?? null;
  } catch (error) {
    throw dbError('getAdminRecordForUser failed', error);
  }
}

export async function logAdminAction(
  adminUid: string,
  adminEmail: string,
  action: string,
  target: string,
  detailsJson: Record<string, unknown> = {},
) {
  try {
    await db.insert(adminAuditLogs).values({
      adminUid,
      adminEmail,
      action,
      target,
      detailsJson,
    });
  } catch (error) {
    console.error('Failed to write admin audit log:', error);
  }
}

export async function getUserBootstrap(
  profileId: number,
  uid: string,
  email: string,
  emailVerified = false,
) {
  try {
    const [profile] = await db.select().from(profiles).where(eq(profiles.id, profileId));
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, profileId));
    const [voicePref] = await db
      .select()
      .from(voicePreferences)
      .where(eq(voicePreferences.userId, profileId));
    const favs = await db
      .select({ voiceId: favouriteVoices.voiceId })
      .from(favouriteVoices)
      .where(eq(favouriteVoices.userId, profileId));
    const devices = await db
      .select({
        id: connectedDevices.id,
        deviceName: connectedDevices.deviceName,
        androidVersion: connectedDevices.androidVersion,
        manufacturer: connectedDevices.manufacturer,
        pairingCode: connectedDevices.pairingCode,
        status: connectedDevices.status,
        lastSeenAt: connectedDevices.lastSeenAt,
        createdAt: connectedDevices.createdAt,
      })
      .from(connectedDevices)
      .where(eq(connectedDevices.userId, profileId))
      .orderBy(desc(connectedDevices.createdAt));

    const deviceIds = devices.map((d) => d.id);
    const permissions =
      deviceIds.length > 0
        ? await db
            .select()
            .from(devicePermissions)
            .where(
              and(
                eq(devicePermissions.userId, profileId),
                inArray(devicePermissions.deviceId, deviceIds),
              ),
            )
        : [];

    const recentCommands = await db
      .select()
      .from(commandHistory)
      .where(eq(commandHistory.userId, profileId))
      .orderBy(desc(commandHistory.createdAt))
      .limit(50);

    const convs = await db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, profileId))
      .orderBy(desc(conversations.updatedAt))
      .limit(30);

    const adminRecord = await getAdminRecordForUser(uid, email, emailVerified);

    return {
      profile,
      settings,
      voicePreferences: voicePref,
      favouriteVoiceIds: favs.map((f) => f.voiceId),
      devices,
      devicePermissions: permissions,
      commands: recentCommands,
      conversations: convs,
      admin: adminRecord
        ? {
            isSuperAdmin: true,
            creatorName: adminRecord.creatorName,
            role: adminRecord.role,
          }
        : { isSuperAdmin: false, creatorName: null, role: null },
    };
  } catch (error) {
    throw dbError('getUserBootstrap failed', error);
  }
}

export async function createPairingDevice(profileId: number, deviceName: string) {
  try {
    const code = String(crypto.randomInt(100000, 999999));
    const [device] = await db
      .insert(connectedDevices)
      .values({
        userId: profileId,
        deviceName: deviceName.trim() || 'Android Device',
        pairingCode: code,
        status: 'pending',
        androidVersion: 'Awaiting connection',
        manufacturer: 'Android',
      })
      .returning({
        id: connectedDevices.id,
        deviceName: connectedDevices.deviceName,
        androidVersion: connectedDevices.androidVersion,
        manufacturer: connectedDevices.manufacturer,
        pairingCode: connectedDevices.pairingCode,
        status: connectedDevices.status,
        lastSeenAt: connectedDevices.lastSeenAt,
        createdAt: connectedDevices.createdAt,
      });

    for (const perm of DEFAULT_DEVICE_PERMISSIONS) {
      await db
        .insert(devicePermissions)
        .values({
          deviceId: device.id,
          userId: profileId,
          permissionKey: perm.key,
          granted: perm.required,
        })
        .onConflictDoNothing();
    }

    return device;
  } catch (error) {
    throw dbError('createPairingDevice failed', error);
  }
}

export async function getAdminOverview() {
  try {
    const [userCountRow] = await db.select({ value: count() }).from(profiles);
    const [deviceCountRow] = await db.select({ value: count() }).from(connectedDevices);
    const [pairedDeviceCountRow] = await db
      .select({ value: count() })
      .from(connectedDevices)
      .where(eq(connectedDevices.status, 'paired'));
    const [commandCountRow] = await db.select({ value: count() }).from(commandHistory);
    const [messageCountRow] = await db.select({ value: count() }).from(messages);

    const allUsers = await db
      .select({
        id: profiles.id,
        email: profiles.email,
        displayName: profiles.displayName,
        preferredLanguage: profiles.preferredLanguage,
        assistantStyle: profiles.assistantStyle,
        createdAt: profiles.createdAt,
      })
      .from(profiles)
      .orderBy(desc(profiles.createdAt))
      .limit(100);

    const allDevices = await db
      .select({
        id: connectedDevices.id,
        userId: connectedDevices.userId,
        deviceName: connectedDevices.deviceName,
        androidVersion: connectedDevices.androidVersion,
        manufacturer: connectedDevices.manufacturer,
        status: connectedDevices.status,
        lastSeenAt: connectedDevices.lastSeenAt,
        createdAt: connectedDevices.createdAt,
      })
      .from(connectedDevices)
      .orderBy(desc(connectedDevices.createdAt))
      .limit(100);

    const recentCommands = await db
      .select()
      .from(commandHistory)
      .orderBy(desc(commandHistory.createdAt))
      .limit(100);

    const creators = await db
      .select({
        id: adminRoles.id,
        creatorName: adminRoles.creatorName,
        email: adminRoles.email,
        role: adminRoles.role,
        isActive: adminRoles.isActive,
        uidLinked: adminRoles.uid,
        createdAt: adminRoles.createdAt,
      })
      .from(adminRoles)
      .orderBy(adminRoles.id);

    const auditLogs = await db
      .select()
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(60);

    return {
      stats: {
        users: userCountRow?.value ?? 0,
        devices: deviceCountRow?.value ?? 0,
        pairedDevices: pairedDeviceCountRow?.value ?? 0,
        commands: commandCountRow?.value ?? 0,
        messages: messageCountRow?.value ?? 0,
      },
      creators: creators.map((c) => ({
        id: c.id,
        creatorName: c.creatorName,
        email: c.email,
        role: c.role,
        isActive: c.isActive,
        verified: Boolean(c.uidLinked),
        createdAt: c.createdAt,
      })),
      users: allUsers,
      devices: allDevices,
      commands: recentCommands,
      auditLogs,
    };
  } catch (error) {
    throw dbError('getAdminOverview failed', error);
  }
}
