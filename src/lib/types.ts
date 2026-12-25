export interface Profile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  preferredLanguage: string;
  assistantStyle: string;
  theme: 'dark' | 'light';
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettings {
  id: number;
  userId: number;
  wakePhraseEnabled: boolean;
  autoSpeak: boolean;
  confirmSensitiveActions: boolean;
  accessibilityGuidanceAccepted: boolean;
  updatedAt: string;
}

export interface VoicePreferences {
  id: number;
  userId: number;
  selectedVoiceId: string;
  language: string;
  speakingRate: string;
  volume: number;
  updatedAt: string;
}

export interface ConnectedDevice {
  id: number;
  deviceName: string;
  androidVersion: string;
  manufacturer: string;
  pairingCode: string;
  status: 'pending' | 'paired' | 'disconnected';
  lastSeenAt: string | null;
  createdAt: string;
}

export interface DevicePermission {
  id: number;
  deviceId: number;
  userId: number;
  permissionKey: string;
  granted: boolean;
  updatedAt: string;
}

export interface CommandRecord {
  id: number;
  userId: number;
  deviceId: number | null;
  rawInput: string;
  action: string;
  paramsJson: Record<string, string | number | boolean>;
  requiresConfirmation: boolean;
  status: 'queued' | 'awaiting_confirmation' | 'delivered' | 'executed' | 'failed' | 'rejected';
  resultMessage: string;
  createdAt: string;
  executedAt: string | null;
}

export interface Conversation {
  id: number;
  userId: number;
  title: string;
  language: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  userId: number;
  role: 'user' | 'assistant' | 'system';
  content: string;
  language: string;
  commandJson: {
    commandId: number;
    action: string;
    parameters: Record<string, string | number | boolean>;
    status: string;
    requiresConfirmation: boolean;
    confirmationReason?: string;
  } | null;
  createdAt: string;
}

export interface AdminStatus {
  isSuperAdmin: boolean;
  creatorName: string | null;
  role: string | null;
}

export interface BootstrapPayload {
  profile: Profile;
  settings: UserSettings;
  voicePreferences: VoicePreferences;
  favouriteVoiceIds: string[];
  devices: ConnectedDevice[];
  devicePermissions: DevicePermission[];
  commands: CommandRecord[];
  conversations: Conversation[];
  admin: AdminStatus;
}

export interface AdminOverviewPayload {
  stats: {
    users: number;
    devices: number;
    pairedDevices: number;
    commands: number;
    messages: number;
  };
  creators: Array<{
    id: number;
    creatorName: string;
    email: string;
    role: string;
    isActive: boolean;
    verified: boolean;
    createdAt: string;
  }>;
  users: Array<{
    id: number;
    email: string;
    displayName: string;
    preferredLanguage: string;
    assistantStyle: string;
    createdAt: string;
  }>;
  devices: Array<{
    id: number;
    userId: number;
    deviceName: string;
    androidVersion: string;
    manufacturer: string;
    status: string;
    lastSeenAt: string | null;
    createdAt: string;
  }>;
  commands: CommandRecord[];
  auditLogs: Array<{
    id: number;
    adminUid: string;
    adminEmail: string;
    action: string;
    target: string;
    detailsJson: Record<string, unknown>;
    createdAt: string;
  }>;
}

export type AppRoute =
  | 'overview'
  | 'chat'
  | 'voice'
  | 'library'
  | 'control'
  | 'devices'
  | 'history'
  | 'admin'
  | 'settings'
  | 'about';
