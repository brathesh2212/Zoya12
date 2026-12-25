import { useRef, useState } from 'react';
import { Mic, MicOff, Square, Volume2 } from 'lucide-react';
import type { BootstrapPayload } from '../lib/types.ts';
import {
  SUPPORTED_LANGUAGES,
  VOICE_BY_ID,
  VOICE_LIBRARY,
  type SupportedLanguage,
} from '../shared/catalog.ts';
import { authFetch } from '../lib/firebase.ts';
import { playBase64Wav, stopSpeaking } from '../lib/audio.ts';

interface VoiceAssistantViewProps {
  data: BootstrapPayload;
  onRefreshBootstrap: () => Promise<void>;
}

export function VoiceAssistantView({
  data,
  onRefreshBootstrap,
}: VoiceAssistantViewProps) {
  const [phase, setPhase] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>('idle');
  const [transcript, setTranscript] = useState('');
  const [reply, setReply] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>(
    (data.profile.preferredLanguage as SupportedLanguage) || 'Tanglish',
  );
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const selectedVoice = VOICE_BY_ID.get(data.voicePreferences.selectedVoiceId);
  const isAnimating = phase === 'listening' || phase === 'speaking';

  const handleVoiceSwitch = async (voiceId: string) => {
    try {
      await authFetch('/api/voice/preferences', {
        method: 'POST',
        body: JSON.stringify({ selectedVoiceId: voiceId }),
      });
      await onRefreshBootstrap();
    } catch {
      setError('Could not switch voice.');
    }
  };

  const runCommandAndSpeak = async (spokenText: string) => {
    setPhase('thinking');
    setError(null);
    try {
      const chatRes = await authFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: spokenText,
          language,
          style: data.profile.assistantStyle,
        }),
      });
      const chatJson = await chatRes.json();
      if (!chatRes.ok) throw new Error(chatJson.error || 'Voice command failed.');

      const replyText: string = chatJson.assistantMessage?.content || '';
      setReply(replyText);
      await onRefreshBootstrap();

      if (replyText) {
        setPhase('speaking');
        const ttsRes = await authFetch('/api/tts/preview', {
          method: 'POST',
          body: JSON.stringify({
            voiceId: data.voicePreferences.selectedVoiceId,
            language: data.voicePreferences.language,
            speakingRate: data.voicePreferences.speakingRate,
            text: replyText,
          }),
        });
        const ttsJson = await ttsRes.json();
        if (!ttsRes.ok) throw new Error(ttsJson.error || 'Voice playback failed.');
        await playBase64Wav(
          ttsJson.data,
          ttsJson.mimeType || 'audio/wav',
          data.voicePreferences.volume,
        );
      }
      setPhase('idle');
    } catch (err) {
      setPhase('idle');
      setError(err instanceof Error ? err.message : 'Voice assistant error.');
    }
  };

  const toggleListening = () => {
    if (phase === 'speaking') {
      stopSpeaking();
      setPhase('idle');
      return;
    }
    if (phase === 'listening') {
      recognitionRef.current?.stop();
      setPhase('idle');
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Web Speech Recognition requires a supported browser such as Chrome or Edge.');
      return;
    }

    const rec = new SpeechRec();
    const langMeta = SUPPORTED_LANGUAGES.find((l) => l.id === language);
    rec.lang = langMeta?.locale || data.voicePreferences.language || 'en-IN';
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalSpoken = '';
    rec.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalSpoken += piece;
        } else {
          interim += piece;
        }
      }
      setTranscript((finalSpoken + interim).trim());
    };
    rec.onerror = () => {
      setPhase('idle');
      setError('Microphone permission denied or speech not detected.');
    };
    rec.onend = () => {
      if (finalSpoken.trim()) {
        runCommandAndSpeak(finalSpoken.trim());
      } else {
        setPhase('idle');
      }
    };

    recognitionRef.current = rec;
    setError(null);
    setTranscript('');
    setReply('');
    setPhase('listening');
    rec.start();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
            Voice Assistant
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Explicit push-to-talk only. ZOYA never listens secretly or records in the background.
          </p>
        </div>

        <select
          aria-label="Voice input language"
          value={language}
          onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
          className="px-3.5 py-2 rounded-lg glass-surface text-xs text-slate-800 dark:text-slate-100 cursor-pointer"
        >
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l.id} value={l.id} className="bg-white dark:bg-slate-900">
              {l.label}
            </option>
          ))}
        </select>
      </div>

      {/* Central Studio Card */}
      <div className="glass-surface rounded-2xl p-8 sm:p-12 flex flex-col items-center text-center space-y-8">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selectedVoice?.category === 'boy' ? 'Teen Boy Voice' : 'Teen Girl Voice'} ·{' '}
            {selectedVoice?.geminiVoice}
          </p>
          <p className="text-lg font-semibold text-slate-900 dark:text-white">
            {selectedVoice?.name}
          </p>
        </div>

        {/* Acoustic wave visualizer */}
        <div className="h-20 flex items-center justify-center gap-2">
          {[0.35, 0.65, 1, 0.8, 0.5, 0.9, 0.6, 1, 0.45].map((height, idx) => (
            <span
              key={idx}
              className={`w-1.5 rounded-full transition-colors duration-200 ${
                phase === 'listening'
                  ? 'bg-rose-500 voice-bar'
                  : phase === 'speaking'
                    ? 'bg-indigo-500 voice-bar'
                    : 'bg-slate-300 dark:bg-slate-700'
              }`}
              style={{
                height: `${Math.round(height * 64)}px`,
                animationDelay: isAnimating ? `${idx * 0.08}s` : undefined,
              }}
            />
          ))}
        </div>

        <button
          onClick={toggleListening}
          disabled={phase === 'thinking'}
          className={`w-20 h-20 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 ${
            phase === 'listening'
              ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-500/25'
              : phase === 'speaking'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/25'
          }`}
          aria-label={
            phase === 'listening'
              ? 'Stop listening'
              : phase === 'speaking'
                ? 'Stop speaking'
                : 'Start speaking'
          }
        >
          {phase === 'listening' ? (
            <MicOff className="w-7 h-7" />
          ) : phase === 'speaking' ? (
            <Square className="w-6 h-6" />
          ) : (
            <Mic className="w-7 h-7" />
          )}
        </button>

        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          {phase === 'idle' && 'Tap the microphone and speak your command'}
          {phase === 'listening' && 'Listening… tap again when finished'}
          {phase === 'thinking' && 'Interpreting command and synthesizing reply…'}
          {phase === 'speaking' && 'Speaking response… tap to stop'}
        </p>

        {(transcript || reply) && (
          <div className="w-full max-w-2xl text-left glass-subtle rounded-xl p-5 space-y-3">
            {transcript && (
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">You said</p>
                <p className="text-sm text-slate-900 dark:text-white mt-0.5">{transcript}</p>
              </div>
            )}
            {reply && (
              <div className="pt-2 border-t border-slate-900/6 dark:border-white/6">
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" />
                  ZOYA
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-200 mt-0.5">{reply}</p>
              </div>
            )}
          </div>
        )}

        {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      </div>

      {/* Quick switch voice bar */}
      <div className="glass-surface rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Switch voice mid-conversation
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">16 styles available</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {VOICE_LIBRARY.slice(0, 8).map((v) => {
            const active = v.id === data.voicePreferences.selectedVoiceId;
            return (
              <button
                key={v.id}
                onClick={() => handleVoiceSwitch(v.id)}
                className={`px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer truncate ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'glass-subtle text-slate-700 dark:text-slate-300 hover:border-indigo-500/40'
                }`}
              >
                {v.styleLabel} · {v.category === 'boy' ? 'Boy' : 'Girl'}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
