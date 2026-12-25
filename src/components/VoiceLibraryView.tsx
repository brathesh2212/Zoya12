import { useState } from 'react';
import {
  Check,
  Heart,
  Loader2,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import type { BootstrapPayload } from '../lib/types.ts';
import { GENERATED_ASSETS, VOICE_LIBRARY } from '../shared/catalog.ts';
import { authFetch } from '../lib/firebase.ts';
import { playBase64Wav, stopSpeaking } from '../lib/audio.ts';

interface VoiceLibraryViewProps {
  data: BootstrapPayload;
  onRefreshBootstrap: () => Promise<void>;
}

const VOICE_LOCALES = [
  { id: 'en-IN', label: 'English (India)' },
  { id: 'en-US', label: 'English (US)' },
  { id: 'ta-IN', label: 'தமிழ் / Tanglish' },
  { id: 'ml-IN', label: 'മലയാളം (Malayalam)' },
  { id: 'hi-IN', label: 'हिन्दी (Hindi)' },
];

export function VoiceLibraryView({ data, onRefreshBootstrap }: VoiceLibraryViewProps) {
  const [tab, setTab] = useState<'girl' | 'boy' | 'favourites'>('girl');
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [language, setLanguage] = useState(data.voicePreferences.language || 'en-IN');
  const [rate, setRate] = useState(data.voicePreferences.speakingRate || '1.0');
  const [volume, setVolume] = useState(data.voicePreferences.volume ?? 85);
  const [sampleText, setSampleText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const favSet = new Set(data.favouriteVoiceIds);
  const filteredVoices =
    tab === 'favourites'
      ? VOICE_LIBRARY.filter((v) => favSet.has(v.id))
      : VOICE_LIBRARY.filter((v) => v.category === tab);

  const selectedVoice = VOICE_LIBRARY.find(
    (v) => v.id === data.voicePreferences.selectedVoiceId,
  );

  const savePrefs = async (patch: Record<string, string | number>) => {
    setError(null);
    try {
      const res = await authFetch('/api/voice/preferences', {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Could not save voice settings.');
      await onRefreshBootstrap();
      setFeedback('Voice settings saved.');
      setTimeout(() => setFeedback(null), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const handleSelectVoice = async (voiceId: string) => {
    setSavingId(voiceId);
    await savePrefs({ selectedVoiceId: voiceId, language, speakingRate: rate, volume });
    setSavingId(null);
  };

  const handleToggleFav = async (voiceId: string) => {
    setError(null);
    try {
      const res = await authFetch('/api/voice/favourites/toggle', {
        method: 'POST',
        body: JSON.stringify({ voiceId }),
      });
      if (!res.ok) throw new Error('Could not update favourites.');
      await onRefreshBootstrap();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Favourite update failed.');
    }
  };

  const handlePreview = async (voiceId: string) => {
    if (previewingId === voiceId) {
      stopSpeaking();
      setPreviewingId(null);
      return;
    }
    setPreviewingId(voiceId);
    setError(null);
    try {
      const res = await authFetch('/api/tts/preview', {
        method: 'POST',
        body: JSON.stringify({
          voiceId,
          language,
          speakingRate: rate,
          text: sampleText.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Voice synthesis failed.');
      await playBase64Wav(json.data, json.mimeType || 'audio/wav', volume);
      setPreviewingId(null);
    } catch (err) {
      setPreviewingId(null);
      setError(err instanceof Error ? err.message : 'Preview playback failed.');
    }
  };

  const handleReset = async () => {
    setError(null);
    try {
      const res = await authFetch('/api/voice/preferences/reset', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to reset voice settings.');
      setLanguage('en-IN');
      setRate('1.0');
      setVolume(85);
      setSampleText('');
      await onRefreshBootstrap();
      setFeedback('Voice settings reset to defaults.');
      setTimeout(() => setFeedback(null), 2200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
            Voice Library
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            8 Teen Girl voices and 8 Teen Boy voices powered by Gemini 3.8 Flash Lite TTS.
          </p>
        </div>

        <button
          onClick={handleReset}
          className="px-3.5 py-2 rounded-lg glass-surface text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-500/40 flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset settings
        </button>
      </div>

      {/* Currently Selected Voice + Customization Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 glass-surface rounded-2xl overflow-hidden flex flex-col">
          <div className="h-40 overflow-hidden relative">
            <img
              src={
                tab === 'boy' ? GENERATED_ASSETS.voiceBoy : GENERATED_ASSETS.voiceGirl
              }
              alt="Voice studio acoustic motif"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex flex-col justify-end p-5">
              <p className="text-xs text-slate-200/90">Currently selected voice</p>
              <p className="text-lg font-semibold text-white">
                {selectedVoice?.name || 'Soft & Sweet Girl Voice'}
              </p>
            </div>
          </div>

          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedVoice?.description} Underlying real Gemini TTS speaker:{' '}
              <span className="font-mono">{selectedVoice?.geminiVoice}</span>.
            </p>
            <button
              onClick={() =>
                handlePreview(selectedVoice?.id || 'girl_soft_sweet')
              }
              className="self-start px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-2 cursor-pointer"
            >
              {previewingId === selectedVoice?.id ? (
                <>
                  <Square className="w-3.5 h-3.5" />
                  Stop active voice
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Test active voice
                </>
              )}
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 glass-surface rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <span>Voice language</span>
              <select
                value={language}
                onChange={(e) => {
                  const val = e.target.value;
                  setLanguage(val);
                  savePrefs({ language: val });
                }}
                className="w-full px-3 py-2 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white cursor-pointer"
              >
                {VOICE_LOCALES.map((loc) => (
                  <option key={loc.id} value={loc.id} className="bg-white dark:bg-slate-900">
                    {loc.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <span>Speaking speed ({rate}x)</span>
              <select
                value={rate}
                onChange={(e) => {
                  const val = e.target.value;
                  setRate(val);
                  savePrefs({ speakingRate: val });
                }}
                className="w-full px-3 py-2 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white cursor-pointer"
              >
                <option value="0.85" className="bg-white dark:bg-slate-900">0.85x (Relaxed)</option>
                <option value="1.0" className="bg-white dark:bg-slate-900">1.0x (Natural)</option>
                <option value="1.15" className="bg-white dark:bg-slate-900">1.15x (Brisk)</option>
                <option value="1.3" className="bg-white dark:bg-slate-900">1.3x (Fast)</option>
              </select>
            </label>
          </div>

          <label className="block space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" />
                Playback volume
              </span>
              <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {volume}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              onMouseUp={() => savePrefs({ volume })}
              onTouchEnd={() => savePrefs({ volume })}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>Sample conversation line (optional — leave blank for default preview)</span>
            <input
              type="text"
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              placeholder="e.g., Hey ZOYA, Instagram open panniten!"
              className="w-full px-3.5 py-2.5 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </label>

          {feedback && <p className="text-xs text-emerald-600 dark:text-emerald-400">{feedback}</p>}
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/80 dark:bg-white/6">
        <button
          onClick={() => setTab('girl')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'girl'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Teen Girl Voices (8)
        </button>
        <button
          onClick={() => setTab('boy')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'boy'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Teen Boy Voices (8)
        </button>
        <button
          onClick={() => setTab('favourites')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'favourites'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Favourites ({data.favouriteVoiceIds.length})
        </button>
      </div>

      {/* Voice Grid */}
      {filteredVoices.length === 0 ? (
        <div className="glass-surface rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No favourite voices saved yet. Tap the heart icon on any Girl or Boy voice to pin it
          here.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {filteredVoices.map((voice) => {
            const isSelected = data.voicePreferences.selectedVoiceId === voice.id;
            const isFav = favSet.has(voice.id);
            const isPlaying = previewingId === voice.id;
            return (
              <div
                key={voice.id}
                className={`glass-surface rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isSelected ? 'ring-1 ring-indigo-500' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {voice.accent} · {voice.geminiVoice}
                    </span>
                    <button
                      onClick={() => handleToggleFav(voice.id)}
                      aria-label={isFav ? 'Remove from favourites' : 'Add to favourites'}
                      className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer shrink-0"
                    >
                      <Heart
                        className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`}
                      />
                    </button>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    {voice.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {voice.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => handlePreview(voice.id)}
                    className="flex-1 py-2 px-3 rounded-lg glass-subtle text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-indigo-500/40 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isPlaying ? (
                      <>
                        <Square className="w-3 h-3" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        Preview
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => handleSelectVoice(voice.id)}
                    disabled={savingId === voice.id || isSelected}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 cursor-default'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    }`}
                  >
                    {savingId === voice.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : isSelected ? (
                      <>
                        <Check className="w-3 h-3" />
                        Active
                      </>
                    ) : (
                      'Select'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
