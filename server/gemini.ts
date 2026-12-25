import { GoogleGenAI } from '@google/genai';
import {
  COMMAND_REGISTRY,
  VOICE_BY_ID,
  type AllowedCommandAction,
  type AssistantStyle,
  type SupportedLanguage,
} from '../src/shared/catalog.ts';

// Shared standard client for text & structured command reasoning
export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS & Gemini 3.5 Transcribe
export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

export interface ParsedAssistantResult {
  reply: string;
  detectedLanguage: string;
  intentType: 'conversation' | 'command' | 'clarification';
  command: {
    action: AllowedCommandAction;
    parameters: Record<string, string | number | boolean>;
    requiresConfirmation: boolean;
    confirmationReason: string;
  } | null;
}

const VALID_ACTIONS = Object.keys(COMMAND_REGISTRY) as AllowedCommandAction[];

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Natural, helpful conversational reply in the user preferred language.',
    },
    detectedLanguage: {
      type: 'string',
      description: 'One of: English, Tamil, Tanglish, Malayalam, Hindi.',
    },
    intentType: {
      type: 'string',
      enum: ['conversation', 'command', 'clarification'],
    },
    commandAction: {
      type: 'string',
      description:
        'Empty string if not a phone command. Otherwise strictly one of: OPEN_APP, TOGGLE_FLASHLIGHT, SET_VOLUME, OPEN_SETTINGS, SET_ALARM, OPEN_DIALER, NAVIGATE_SCREEN, SCROLL_SCREEN, INPUT_TEXT, PRESS_BACK, GO_HOME.',
    },
    appName: { type: 'string' },
    enabled: { type: 'boolean' },
    volumeLevel: { type: 'integer' },
    hour: { type: 'integer' },
    minute: { type: 'integer' },
    alarmLabel: { type: 'string' },
    settingsSection: { type: 'string' },
    phoneNumber: { type: 'string' },
    scrollDirection: { type: 'string' },
    targetText: { type: 'string' },
    requiresConfirmation: { type: 'boolean' },
    confirmationReason: { type: 'string' },
  },
  required: ['reply', 'detectedLanguage', 'intentType', 'commandAction', 'requiresConfirmation'],
};

export async function processZoyaMessage(params: {
  userMessage: string;
  preferredLanguage: SupportedLanguage;
  assistantStyle: AssistantStyle;
  recentHistory: Array<{ role: string; content: string }>;
  hasPairedDevice: boolean;
  confirmSensitiveActions: boolean;
}): Promise<ParsedAssistantResult> {
  const {
    userMessage,
    preferredLanguage,
    assistantStyle,
    recentHistory,
    hasPairedDevice,
    confirmSensitiveActions,
  } = params;

  const historyText = recentHistory
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'User' : 'ZOYA'}: ${m.content}`)
    .join('\n');

  const systemInstruction = `You are ZOYA, a multilingual AI mobile assistant created by Rathesh B & Palpandian I.
Tagline: "Your Phone, Your Commands."
Assistant style: ${assistantStyle}.
User preferred language: ${preferredLanguage} (if Auto, match the user's message language naturally).
Supported languages: English, Tamil (script), Tanglish (Tamil written in English letters, e.g., "Instagram open pannu", "Flashlight on pannu", "6 AM ku alarm set pannu"), Malayalam, Hindi.

CRITICAL SAFETY & HONESTY RULES:
1. Never claim a phone action has already executed on hardware when you only queue it. ${
    hasPairedDevice
      ? 'A paired Android device is registered, so say the validated command is queued for their Android Companion app to execute and report back.'
      : 'No Android device is currently paired, so clearly tell the user the command is validated and queued, and ask them to pair the Android Companion app under Devices to execute it on their phone.'
  }
2. Only emit a commandAction from this exact validated registry: ${VALID_ACTIONS.join(', ')}. Leave commandAction as "" for general Q&A or clarifications.
3. For unclear commands (e.g., "set alarm" without a time, or "open that app" without a name), set intentType to "clarification", leave commandAction empty, and politely ask for the missing detail.
4. For sensitive actions (OPEN_DIALER, INPUT_TEXT, NAVIGATE_SCREEN) or any action involving personal data, set requiresConfirmation to true and provide a concise confirmationReason. Never bypass security, payments, or authentication.
5. For Tanglish examples: "Instagram open pannu" -> OPEN_APP with appName="Instagram". "Flashlight on pannu" -> TOGGLE_FLASHLIGHT with enabled=true. "Volume 50% ku set pannu" -> SET_VOLUME with volumeLevel=50. "6 AM ku alarm set pannu" -> SET_ALARM with hour=6, minute=0. "Settings open pannu" -> OPEN_SETTINGS.
6. Reply warmly and concisely in the target language.`;

  const prompt = historyText
    ? `Recent conversation:\n${historyText}\n\nNew user message:\n${userMessage}`
    : userMessage;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: RESPONSE_SCHEMA,
    },
    store: false,
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('ZOYA received an empty response from Gemini.');
  }

  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const reply = typeof parsed.reply === 'string' && parsed.reply.trim()
    ? parsed.reply.trim()
    : 'I heard you. Could you rephrase that?';
  const detectedLanguage =
    typeof parsed.detectedLanguage === 'string' ? parsed.detectedLanguage : 'English';
  const rawAction =
    typeof parsed.commandAction === 'string' ? parsed.commandAction.trim().toUpperCase() : '';

  if (rawAction && VALID_ACTIONS.includes(rawAction as AllowedCommandAction)) {
    const action = rawAction as AllowedCommandAction;
    const def = COMMAND_REGISTRY[action];
    const parameters: Record<string, string | number | boolean> = {};

    if (action === 'OPEN_APP') {
      const appName = typeof parsed.appName === 'string' ? parsed.appName.trim() : '';
      if (!appName) {
        return {
          reply,
          detectedLanguage,
          intentType: 'clarification',
          command: null,
        };
      }
      parameters.appName = appName.slice(0, 60);
    } else if (action === 'TOGGLE_FLASHLIGHT') {
      parameters.enabled = Boolean(parsed.enabled);
    } else if (action === 'SET_VOLUME') {
      const lvl = Number(parsed.volumeLevel);
      parameters.level = Number.isFinite(lvl) ? Math.min(100, Math.max(0, Math.round(lvl))) : 50;
    } else if (action === 'SET_ALARM') {
      const h = Number(parsed.hour);
      const m = Number(parsed.minute ?? 0);
      if (!Number.isFinite(h) || h < 0 || h > 23) {
        return { reply, detectedLanguage, intentType: 'clarification', command: null };
      }
      parameters.hour = Math.floor(h);
      parameters.minute = Number.isFinite(m) ? Math.min(59, Math.max(0, Math.floor(m))) : 0;
      if (typeof parsed.alarmLabel === 'string' && parsed.alarmLabel.trim()) {
        parameters.label = parsed.alarmLabel.trim().slice(0, 60);
      }
    } else if (action === 'OPEN_SETTINGS') {
      if (typeof parsed.settingsSection === 'string' && parsed.settingsSection.trim()) {
        parameters.section = parsed.settingsSection.trim().slice(0, 40);
      }
    } else if (action === 'OPEN_DIALER') {
      if (typeof parsed.phoneNumber === 'string' && parsed.phoneNumber.trim()) {
        parameters.phoneNumber = parsed.phoneNumber.replace(/[^0-9+*#]/g, '').slice(0, 20);
      }
    } else if (action === 'SCROLL_SCREEN') {
      parameters.direction = parsed.scrollDirection === 'up' ? 'up' : 'down';
    } else if (action === 'NAVIGATE_SCREEN') {
      const target = typeof parsed.targetText === 'string' ? parsed.targetText.trim() : '';
      if (!target) {
        return { reply, detectedLanguage, intentType: 'clarification', command: null };
      }
      parameters.target = target.slice(0, 80);
    } else if (action === 'INPUT_TEXT') {
      const txt = typeof parsed.targetText === 'string' ? parsed.targetText.trim() : '';
      if (!txt) {
        return { reply, detectedLanguage, intentType: 'clarification', command: null };
      }
      parameters.text = txt.slice(0, 500);
    }

    const requiresConfirmation =
      confirmSensitiveActions && (def.sensitiveByDefault || Boolean(parsed.requiresConfirmation));

    return {
      reply,
      detectedLanguage,
      intentType: 'command',
      command: {
        action,
        parameters,
        requiresConfirmation,
        confirmationReason:
          typeof parsed.confirmationReason === 'string' && parsed.confirmationReason.trim()
            ? parsed.confirmationReason.trim()
            : def.sensitiveByDefault
              ? `${def.label} requires your explicit authorization before sending to Android.`
              : '',
      },
    };
  }

  return {
    reply,
    detectedLanguage,
    intentType: parsed.intentType === 'clarification' ? 'clarification' : 'conversation',
    command: null,
  };
}

// In-memory audio cache (max 40 clips to conserve memory)
const ttsCache = new Map<string, { data: string; mimeType: string }>();

export async function synthesizeVoiceSpeech(params: {
  voiceId: string;
  text: string;
  language: string;
  speakingRate?: string;
}): Promise<{ data: string; mimeType: string; voiceUsed: string; cached: boolean }> {
  const voice = VOICE_BY_ID.get(params.voiceId);
  if (!voice) {
    throw new Error('Selected voice profile was not found in the library.');
  }

  const safeText = params.text.trim().slice(0, 500);
  if (!safeText) {
    throw new Error('Text is required for speech synthesis.');
  }

  const lang = params.language || 'en-IN';
  const rateNote =
    params.speakingRate === '0.85'
      ? ' Speak slightly slower.'
      : params.speakingRate === '1.15'
        ? ' Speak slightly brisker.'
        : params.speakingRate === '1.3'
          ? ' Speak at an energetic fast pace.'
          : '';

  const cacheKey = `${voice.id}|${lang}|${params.speakingRate || '1.0'}|${safeText}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    return {
      data: cached.data,
      mimeType: cached.mimeType,
      voiceUsed: voice.geminiVoice,
      cached: true,
    };
  }

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: safeText,
        annotations: [
          {
            type: 'speech_metadata',
            style: `${voice.styleDirection}${rateNote}`,
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: lang,
          voice: voice.geminiVoice,
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error('Gemini TTS did not return audio data for this request.');
  }

  const entry = {
    data: audio.data,
    mimeType: audio.mime_type || 'audio/wav',
  };

  if (ttsCache.size >= 40) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(cacheKey, entry);

  return {
    data: entry.data,
    mimeType: entry.mimeType,
    voiceUsed: voice.geminiVoice,
    cached: false,
  };
}

export async function transcribeAudioClip(base64Audio: string, mimeType: string): Promise<string> {
  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: base64Audio,
        mime_type: mimeType || 'audio/webm',
      },
      {
        type: 'text',
        text: 'Transcribe this audio accurately. Preserve Tamil, Tanglish, Malayalam, Hindi, or English words naturally.',
      },
    ],
    store: false,
  });

  return interaction.output_text?.trim() || '';
}
