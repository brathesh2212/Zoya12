import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  BootstrapPayload,
  ChatMessage,
  CommandRecord,
  Conversation,
} from '../lib/types.ts';
import {
  SUPPORTED_LANGUAGES,
  VOICE_BY_ID,
  type AssistantStyle,
  type SupportedLanguage,
} from '../shared/catalog.ts';
import { authFetch } from '../lib/firebase.ts';
import { commandStatusLabel, playBase64Wav, stopSpeaking } from '../lib/audio.ts';

interface ChatViewProps {
  data: BootstrapPayload;
  onRefreshBootstrap: () => Promise<void>;
}

const STYLES: AssistantStyle[] = ['Friendly', 'Playful', 'Calm', 'Concise', 'Respectful'];

const QUICK_PROMPTS = [
  'Hey ZOYA, Instagram open pannu.',
  'Flashlight on pannu.',
  'Volume 50% ku set pannu.',
  '6 AM ku alarm set pannu.',
  'സെറ്റിംഗ്സ് തുറക്കൂ.',
  'यूट्यूब खोलो।',
];

export function ChatView({ data, onRefreshBootstrap }: ChatViewProps) {
  const [activeConvId, setActiveConvId] = useState<number | null>(
    data.conversations[0]?.id ?? null,
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [language, setLanguage] = useState<SupportedLanguage>(
    (data.profile.preferredLanguage as SupportedLanguage) || 'Auto',
  );
  const [style, setStyle] = useState<AssistantStyle>(
    (data.profile.assistantStyle as AssistantStyle) || 'Friendly',
  );
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeVoice = VOICE_BY_ID.get(data.voicePreferences.selectedVoiceId);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingMsgs(true);
    setError(null);
    authFetch(`/api/conversations/${activeConvId}/messages`)
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled) {
          setMessages(json.messages || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load conversation.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMsgs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeConvId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setError(null);
  };

  const handleDeleteConv = async (id: number) => {
    try {
      await authFetch(`/api/conversations/${id}`, { method: 'DELETE' });
      if (activeConvId === id) {
        setActiveConvId(null);
        setMessages([]);
      }
      await onRefreshBootstrap();
    } catch {
      setError('Failed to delete conversation.');
    }
  };

  const handleSpeakMessage = async (msg: ChatMessage) => {
    if (speakingMsgId === msg.id) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    setSpeakingMsgId(msg.id);
    setError(null);
    try {
      const res = await authFetch('/api/tts/preview', {
        method: 'POST',
        body: JSON.stringify({
          voiceId: data.voicePreferences.selectedVoiceId,
          language: data.voicePreferences.language,
          speakingRate: data.voicePreferences.speakingRate,
          text: msg.content,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Voice synthesis failed.');
      await playBase64Wav(json.data, json.mimeType || 'audio/wav', data.voicePreferences.volume);
      setSpeakingMsgId(null);
    } catch (err) {
      setSpeakingMsgId(null);
      setError(err instanceof Error ? err.message : 'Unable to play spoken response.');
    }
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    if (!customText) setInput('');

    try {
      const res = await authFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId,
          message: text,
          language,
          style,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to get response from ZOYA.');
      }

      if (!activeConvId && json.conversation?.id) {
        setActiveConvId(json.conversation.id);
      }
      setMessages((prev) => [...prev, json.userMessage, json.assistantMessage]);
      await onRefreshBootstrap();

      if (data.settings.autoSpeak && json.assistantMessage) {
        handleSpeakMessage(json.assistantMessage).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleConfirmCommand = async (commandId: number, approve: boolean) => {
    try {
      const res = await authFetch(`/api/commands/${commandId}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ approve }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not update command.');
      const updatedCmd: CommandRecord = json.command;
      setMessages((prev) =>
        prev.map((m) =>
          m.commandJson?.commandId === commandId
            ? {
                ...m,
                commandJson: {
                  ...m.commandJson,
                  status: updatedCmd.status,
                },
              }
            : m,
        ),
      );
      await onRefreshBootstrap();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Confirmation failed.');
    }
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Speech recognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    const rec = new SpeechRec();
    const langObj = SUPPORTED_LANGUAGES.find((l) => l.id === language);
    rec.lang = langObj?.locale || data.voicePreferences.language || 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setListening(false);
      setError('Microphone permission denied or no speech detected.');
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setError(null);
    setListening(true);
    rec.start();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-140px)] min-h-[540px]">
      {/* Threads column */}
      <aside className="lg:col-span-3 glass-surface rounded-2xl p-4 flex flex-col gap-4 overflow-hidden">
        <button
          onClick={handleNewChat}
          className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New chat
        </button>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          {data.conversations.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 px-2 py-4">
              Your saved conversations will appear here.
            </p>
          ) : (
            data.conversations.map((conv: Conversation) => (
              <div
                key={conv.id}
                className={`group flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer ${
                  activeConvId === conv.id
                    ? 'bg-slate-900/8 dark:bg-white/10 text-slate-900 dark:text-white font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-900/4 dark:hover:bg-white/5'
                }`}
                onClick={() => setActiveConvId(conv.id)}
              >
                <span className="truncate flex-1">{conv.title}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteConv(conv.id);
                  }}
                  aria-label="Delete conversation"
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="pt-3 border-t border-slate-900/8 dark:border-white/8 text-xs text-slate-500 dark:text-slate-400">
          Voice: <span className="text-slate-800 dark:text-slate-200">{activeVoice?.styleLabel}</span>
        </div>
      </aside>

      {/* Main chat canvas */}
      <div className="lg:col-span-9 glass-surface rounded-2xl flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="px-5 py-3.5 border-b border-slate-900/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              ZOYA AI Chat
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Natural multilingual conversation &amp; validated phone commands
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Language preference"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="px-3 py-1.5 rounded-lg text-xs glass-subtle text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id} className="bg-white dark:bg-slate-900">
                  {l.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Assistant personality style"
              value={style}
              onChange={(e) => setStyle(e.target.value as AssistantStyle)}
              className="px-3 py-1.5 rounded-lg text-xs glass-subtle text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              {STYLES.map((s) => (
                <option key={s} value={s} className="bg-white dark:bg-slate-900">
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-5">
          {loadingMsgs ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
              Loading messages
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-5">
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Ask ZOYA anything or control your phone
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Try speaking or typing in Tamil, English, Tanglish, Malayalam, or Hindi.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {QUICK_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    onClick={() => handleSend(sample)}
                    className="px-3 py-2 rounded-lg glass-subtle text-xs text-slate-700 dark:text-slate-300 hover:border-indigo-500/40 transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-2`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-indigo-600 text-white'
                        : 'glass-subtle text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {!isUser && (
                      <div className="flex items-center gap-3 mt-2 pt-2 border-t border-slate-900/6 dark:border-white/6 text-xs text-slate-500 dark:text-slate-400">
                        <span>{msg.language}</span>
                        <span aria-hidden="true">·</span>
                        <button
                          onClick={() => handleSpeakMessage(msg)}
                          className="flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          {speakingMsgId === msg.id ? (
                            <>
                              <Square className="w-3 h-3" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              Listen
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Validated Command Card */}
                  {msg.commandJson && (
                    <div className="max-w-[82%] w-full sm:w-96 glass-surface rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400">
                          {msg.commandJson.action}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {commandStatusLabel(msg.commandJson.status)}
                        </span>
                      </div>
                      <pre className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-900/4 dark:bg-white/4 rounded-lg p-2.5 overflow-x-auto">
                        {JSON.stringify(msg.commandJson.parameters, null, 2)}
                      </pre>
                      {msg.commandJson.confirmationReason && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {msg.commandJson.confirmationReason}
                        </p>
                      )}
                      {msg.commandJson.status === 'awaiting_confirmation' && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() =>
                              handleConfirmCommand(msg.commandJson!.commandId, true)
                            }
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Authorize &amp; queue
                          </button>
                          <button
                            onClick={() =>
                              handleConfirmCommand(msg.commandJson!.commandId, false)
                            }
                            className="px-3 py-1.5 rounded-lg glass-subtle text-slate-700 dark:text-slate-300 text-xs font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ZOYA is interpreting your message
            </div>
          )}
        </div>

        {/* Error strip */}
        {error && (
          <div className="px-5 py-2 border-t border-rose-500/20 bg-rose-500/8 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-slate-900/8 dark:border-white/8 flex items-center gap-3"
        >
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? 'Stop listening' : 'Start voice input'}
            className={`p-3 rounded-xl transition-colors cursor-pointer shrink-0 ${
              listening
                ? 'bg-rose-600 text-white'
                : 'glass-subtle text-slate-700 dark:text-slate-200 hover:border-indigo-500/40'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              listening
                ? 'Listening — speak your command now...'
                : 'Type a command (e.g., "Flashlight on pannu") or ask anything'
            }
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 px-2 py-2.5 focus:outline-none"
          />

          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors disabled:opacity-40 flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
