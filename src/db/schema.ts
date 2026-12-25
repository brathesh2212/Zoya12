import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('ZOYA User'),
  preferredLanguage: text('preferred_language').notNull().default('Tanglish'),
  assistantStyle: text('assistant_style').notNull().default('Friendly'),
  theme: text('theme').notNull().default('dark'),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const conversations = pgTable('conversations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull().default('New Conversation'),
  language: text('language').notNull().default('Auto'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id')
    .references(() => conversations.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(), // 'user' | 'assistant' | 'system'
  content: text('content').notNull(),
  language: text('language').notNull().default('English'),
  commandJson: jsonb('command_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const connectedDevices = pgTable('connected_devices', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  deviceName: text('device_name').notNull().default('Android Device'),
  androidVersion: text('android_version').notNull().default('Pending Pairing'),
  manufacturer: text('manufacturer').notNull().default('Android'),
  pairingCode: text('pairing_code').notNull().unique(),
  pairingTokenHash: text('pairing_token_hash'),
  status: text('status').notNull().default('pending'), // 'pending' | 'paired' | 'disconnected'
  lastSeenAt: timestamp('last_seen_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const commandHistory = pgTable('command_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  deviceId: integer('device_id').references(() => connectedDevices.id, {
    onDelete: 'set null',
  }),
  rawInput: text('raw_input').notNull(),
  action: text('action').notNull(),
  paramsJson: jsonb('params_json').notNull().default({}),
  requiresConfirmation: boolean('requires_confirmation').notNull().default(false),
  status: text('status').notNull().default('queued'), // 'queued' | 'awaiting_confirmation' | 'delivered' | 'executed' | 'failed' | 'rejected'
  resultMessage: text('result_message').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  executedAt: timestamp('executed_at'),
});

export const userSettings = pgTable('user_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  wakePhraseEnabled: boolean('wake_phrase_enabled').notNull().default(false),
  autoSpeak: boolean('auto_speak').notNull().default(true),
  confirmSensitiveActions: boolean('confirm_sensitive_actions').notNull().default(true),
  accessibilityGuidanceAccepted: boolean('accessibility_guidance_accepted')
    .notNull()
    .default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const devicePermissions = pgTable(
  'device_permissions',
  {
    id: serial('id').primaryKey(),
    deviceId: integer('device_id')
      .references(() => connectedDevices.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    permissionKey: text('permission_key').notNull(),
    granted: boolean('granted').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('device_permission_unique_idx').on(table.deviceId, table.permissionKey),
  ],
);

export const voicePreferences = pgTable('voice_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  selectedVoiceId: text('selected_voice_id').notNull().default('girl_soft_sweet'),
  language: text('language').notNull().default('en-IN'),
  speakingRate: text('speaking_rate').notNull().default('1.0'),
  volume: integer('volume').notNull().default(85),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const favouriteVoices = pgTable(
  'favourite_voices',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    voiceId: text('voice_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('fav_voice_user_unique_idx').on(table.userId, table.voiceId),
  ],
);

export const adminRoles = pgTable('admin_roles', {
  id: serial('id').primaryKey(),
  creatorName: text('creator_name').notNull(),
  email: text('email').notNull().unique(),
  uid: text('uid').unique(),
  role: text('role').notNull().default('SUPER_ADMIN'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: serial('id').primaryKey(),
  adminUid: text('admin_uid').notNull(),
  adminEmail: text('admin_email').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull().default(''),
  detailsJson: jsonb('details_json').notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authCredentials = pgTable('auth_credentials', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userSessions = pgTable('user_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
