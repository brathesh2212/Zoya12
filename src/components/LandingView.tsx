import { useState } from 'react';
import {
  ArrowRight,
  Download,
  Loader2,
  Moon,
  Play,
  ShieldCheck,
  Smartphone,
  Square,
  Sun,
  Volume2,
} from 'lucide-react';
import {
  GENERATED_ASSETS,
  OFFICIAL_CREATORS,
  SUPPORTED_LANGUAGES,
  VOICE_LIBRARY,
} from '../shared/catalog.ts';
import { playBase64Wav, stopSpeaking } from '../lib/audio.ts';
import { apiUrl, parseJsonSafe } from '../lib/api.ts';

interface LandingViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

export function LandingView({
  theme,
  onToggleTheme,
  onSignIn,
  signingIn,
  authError,
}: LandingViewProps) {
  const [sampleTab, setSampleTab] = useState<'girl' | 'boy'>('girl');
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [ttsError, setTtsError] = useState<string | null>(null);

  const previewVoices = VOICE_LIBRARY.filter((v) => v.category === sampleTab).slice(0, 4);

  const handlePreview = async (voiceId: string) => {
    if (playingVoiceId === voiceId) {
      stopSpeaking();
      setPlayingVoiceId(null);
      return;
    }
    setTtsError(null);
    setPlayingVoiceId(voiceId);
    try {
      const res = await fetch(apiUrl('/api/tts/public-preview'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voiceId, language: 'en-IN' }),
      });
      const data = await parseJsonSafe<{ data: string; mimeType?: string; error?: string }>(
        res,
        'Voice preview failed.',
      );
      if (!res.ok) {
        throw new Error(data.error || 'Voice preview failed.');
      }
      await playBase64Wav(data.data, data.mimeType || 'audio/wav', 90);
      setPlayingVoiceId(null);
    } catch (err) {
      setPlayingVoiceId(null);
      setTtsError(err instanceof Error ? err.message : 'Could not play voice preview.');
    }
  };

  return (
    <div className="min-h-screen ambient-mesh bg-[#F4F6FA] text-slate-900 dark:bg-[#090C12] dark:text-slate-100 transition-colors duration-200">
      {/* Strict 3-zone top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-900/8 dark:border-white/8 bg-[#F4F6FA]/85 dark:bg-[#090C12]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ZOYA
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#capabilities"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#voices"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Voices
            </a>
            <a
              href="#android"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Android App
            </a>
            <a
              href="#creators"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Creators
            </a>
          </nav>

          <button
            onClick={onSignIn}
            disabled={signingIn}
            className="px-5 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 flex items-center gap-2 cursor-pointer"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing in
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </div>
      </header>

      <main id="top" className="max-w-7xl mx-auto px-6">
        {/* Hero Split */}
        <section className="py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Created by Rathesh B &amp; Palpandian I</span>
              <span aria-hidden="true">·</span>
              <span>Tamil, Tanglish, Malayalam, Hindi &amp; English</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
              Your Phone, Your Commands.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              ZOYA is a multilingual AI mobile assistant with a 16-style Teen Girl and Teen Boy
              voice library, validated Android companion controls, and explicit user authorization
              at every step.
            </p>

            {authError && (
              <p className="text-sm text-rose-600 dark:text-rose-400">{authError}</p>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={onSignIn}
                disabled={signingIn}
                className="px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                Get started — Sign in
              </button>

              <a
                href={apiUrl('/api/android-project/download')}
                className="px-5 py-3 rounded-lg glass-surface text-slate-800 dark:text-slate-100 hover:border-indigo-500/40 font-medium text-sm transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Android Companion (.zip)
              </a>

              <button
                onClick={onToggleTheme}
                aria-label="Toggle theme"
                className="p-3 rounded-lg glass-surface text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden glass-surface">
              <img
                src={theme === 'dark' ? GENERATED_ASSETS.heroDark : GENERATED_ASSETS.heroLight}
                alt="Sculpted liquid glass acoustic wave symbolizing ZOYA"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent flex flex-col justify-end p-6">
                <p className="text-xs text-slate-200/90">
                  Validated Command Registry · 16 Expressive Voice Styles
                </p>
                <p className="text-lg font-medium text-white mt-1">
                  “Hey ZOYA, Instagram open pannu.”
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Full-width 4-column summary strip */}
        <section className="py-8 border-y border-slate-900/8 dark:border-white/8 grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">5</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Languages including Tanglish
            </p>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">16</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Teen Girl &amp; Boy voice styles
            </p>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">11</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Validated Android command actions
            </p>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">2</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Equal creator super admins
            </p>
          </div>
        </section>

        {/* Multilingual Capabilities */}
        <section id="capabilities" className="py-16 lg:py-20 space-y-10">
          <div className="max-w-2xl">
            <p className="text-xs text-slate-500 dark:text-slate-400">Multilingual intelligence</p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2">
              Speak naturally in the language you think in.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
              Every message runs through server-side Gemini AI, converting natural commands into a
              strictly validated command schema before anything ever reaches your Android phone.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {SUPPORTED_LANGUAGES.slice(1).map((lang) => (
              <div key={lang.id} className="glass-surface rounded-xl p-6 space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">{lang.locale}</p>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {lang.label}
                </h3>
                <p className="text-sm font-mono text-slate-700 dark:text-slate-300">
                  “{lang.example}”
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Voice Library Audition Section */}
        <section id="voices" className="py-16 lg:py-20 border-t border-slate-900/8 dark:border-white/8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real Gemini 3.8 TTS audio synthesis
              </p>
              <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2">
                Teen Girl &amp; Teen Boy Voice Library.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-3">
                Audition youthful, expressive voices synthesized on demand. Sign in to unlock all
                16 voices, favourites, speed controls, and multilingual previews.
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/80 dark:bg-white/6 shrink-0 self-start">
              <button
                onClick={() => setSampleTab('girl')}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  sampleTab === 'girl'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Teen Girl Voices
              </button>
              <button
                onClick={() => setSampleTab('boy')}
                className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  sampleTab === 'boy'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Teen Boy Voices
              </button>
            </div>
          </div>

          {ttsError && (
            <p className="text-sm text-rose-600 dark:text-rose-400">{ttsError}</p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 rounded-xl overflow-hidden glass-surface min-h-[260px]">
              <img
                src={sampleTab === 'girl' ? GENERATED_ASSETS.voiceGirl : GENERATED_ASSETS.voiceBoy}
                alt={
                  sampleTab === 'girl'
                    ? 'Translucent pearl glass acoustic ribbons for Teen Girl voices'
                    : 'Smoked glass acoustic flutes for Teen Boy voices'
                }
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {previewVoices.map((voice) => {
                const isPlaying = playingVoiceId === voice.id;
                return (
                  <div
                    key={voice.id}
                    className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {voice.accent} · Speaker: {voice.geminiVoice}
                      </p>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-1">
                        {voice.name}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                        {voice.description}
                      </p>
                    </div>
                    <button
                      onClick={() => handlePreview(voice.id)}
                      className="self-start px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3.5 h-3.5" />
                          Stop preview
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Preview voice
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Android Companion Split */}
        <section id="android" className="py-16 lg:py-20 border-t border-slate-900/8 dark:border-white/8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 rounded-xl overflow-hidden glass-surface min-h-[320px]">
            <img
              src={GENERATED_ASSETS.androidDevice}
              alt="Matte black Android smartphone companion preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kotlin · Jetpack Compose · Official Android APIs
            </p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Dedicated Android Companion with transparent permissions.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Pair your phone using a one-time 6-digit code. ZOYA uses official Intents,
              CameraManager, AudioManager, and AlarmClock APIs first. The Accessibility Service is
              strictly optional and manually enabled by you.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-2">
              <div className="space-y-1.5">
                <Smartphone className="w-5 h-5 text-indigo-500" />
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Paired via 6-digit code
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  SHA-256 hashed bearer tokens with instant revoke support.
                </p>
              </div>
              <div className="space-y-1.5">
                <ShieldCheck className="w-5 h-5 text-indigo-500" />
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Zero arbitrary code
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Strict 11-action command registry with confirmation gates.
                </p>
              </div>
              <div className="space-y-1.5">
                <Volume2 className="w-5 h-5 text-indigo-500" />
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Honest status tracking
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Reports actual queued, delivered, and executed results.
                </p>
              </div>
            </div>

            <div className="pt-2">
              <a
                href={apiUrl('/api/android-project/download')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Download Android Studio Project (.zip)
              </a>
            </div>
          </div>
        </section>

        {/* Creators Section */}
        <section id="creators" className="py-16 lg:py-20 border-t border-slate-900/8 dark:border-white/8 space-y-8">
          <div className="max-w-2xl">
            <p className="text-xs text-slate-500 dark:text-slate-400">Official authorship</p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mt-2">
              Created by Rathesh B &amp; Palpandian I
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-3">
              Both official creators hold independent, equal Super Admin access with server-side
              role verification and full audit logging.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {OFFICIAL_CREATORS.map((creator) => (
              <div key={creator.name} className="glass-surface rounded-xl p-6 flex items-center gap-5">
                <div className="w-14 h-14 rounded-xl bg-slate-900 text-white dark:bg-white/10 dark:text-white flex items-center justify-center text-lg font-semibold shrink-0">
                  {creator.initials}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {creator.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {creator.role}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                    {creator.note}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-900/8 dark:border-white/8 py-8 mt-6">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>ZOYA — Your Phone, Your Commands.</span>
          <span>Created by Rathesh B &amp; Palpandian I</span>
        </div>
      </footer>
    </div>
  );
}
