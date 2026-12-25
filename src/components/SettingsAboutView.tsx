import { useState } from 'react';
import { Loader2, Moon, Sun, Trash2 } from 'lucide-react';
import type { BootstrapPayload } from '../lib/types.ts';
import { OFFICIAL_CREATORS, SUPPORTED_LANGUAGES } from '../shared/catalog.ts';
import { authFetch, logOut } from '../lib/firebase.ts';

interface SettingsAboutViewProps {
  mode: 'settings' | 'about';
  data: BootstrapPayload;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onRefreshBootstrap: () => Promise<void>;
}

export function SettingsAboutView({
  mode,
  data,
  theme,
  onToggleTheme,
  onRefreshBootstrap,
}: SettingsAboutViewProps) {
  const [displayName, setDisplayName] = useState(data.profile.displayName);
  const [preferredLanguage, setPreferredLanguage] = useState(data.profile.preferredLanguage);
  const [assistantStyle, setAssistantStyle] = useState(data.profile.assistantStyle);
  const [autoSpeak, setAutoSpeak] = useState(data.settings.autoSpeak);
  const [confirmSensitive, setConfirmSensitive] = useState(
    data.settings.confirmSensitiveActions,
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await authFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: displayName.trim() || data.profile.displayName,
          preferredLanguage,
          assistantStyle,
          theme,
        }),
      });
      await authFetch('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          autoSpeak,
          confirmSensitiveActions: confirmSensitive,
        }),
      });
      await onRefreshBootstrap();
      setFeedback('Profile and preferences saved.');
    } catch {
      setFeedback('Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await authFetch('/api/account', { method: 'DELETE' });
      await logOut();
    } catch {
      setFeedback('Could not delete account data.');
    }
  };

  if (mode === 'about') {
    return (
      <div className="space-y-8 max-w-4xl">
        <div className="space-y-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">About ZOYA</p>
          <h1 className="text-3xl font-semibold text-slate-900 dark:text-white">
            Your Phone, Your Commands.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            ZOYA is a multilingual AI mobile assistant and Android companion controller designed to
            listen only when invited, validate every command against a strict allowlist, and respect
            user privacy across Tamil, Tanglish, Malayalam, Hindi, and English.
          </p>
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Created by Rathesh B &amp; Palpandian I
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {OFFICIAL_CREATORS.map((c) => (
              <div key={c.name} className="glass-surface rounded-2xl p-6 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-slate-900 text-white dark:bg-white/10 flex items-center justify-center font-semibold shrink-0">
                  {c.initials}
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {c.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{c.role}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{c.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-6 space-y-3 text-sm text-slate-600 dark:text-slate-300">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Privacy &amp; Safety Principles
          </h3>
          <ul className="list-disc list-inside space-y-1.5">
            <li>Official Android APIs used first; Accessibility Service is strictly optional.</li>
            <li>Never bypasses lock screens, biometrics, payments, or banking apps.</li>
            <li>Zero arbitrary AI-generated code execution on your phone.</li>
            <li>Microphone activates strictly via explicit user press with visible indicators.</li>
            <li>Each user accesses only their own isolated records stored in PostgreSQL.</li>
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
          Profile &amp; Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Customize your identity, language preferences, theme, and command safeguards.
        </p>
      </div>

      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>Display name</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>Signed-in email</span>
            <input
              type="text"
              disabled
              value={data.profile.email}
              className="w-full px-3.5 py-2.5 rounded-lg glass-subtle text-sm text-slate-500 cursor-not-allowed"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>Preferred language</span>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id} className="bg-white dark:bg-slate-900">
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>Assistant personality</span>
            <select
              value={assistantStyle}
              onChange={(e) => setAssistantStyle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white cursor-pointer"
            >
              {['Friendly', 'Playful', 'Calm', 'Concise', 'Respectful'].map((s) => (
                <option key={s} value={s} className="bg-white dark:bg-slate-900">
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="pt-2 space-y-3 border-t border-slate-900/8 dark:border-white/8">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Appearance</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between Liquid Glass dark and light themes.
              </p>
            </div>
            <button
              onClick={onToggleTheme}
              className="px-3.5 py-2 rounded-lg glass-subtle text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center gap-2 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
            </button>
          </div>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Auto-speak AI replies
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automatically synthesize voice replies after each message in AI Chat.
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => setAutoSpeak(e.target.checked)}
              className="w-4 h-4 accent-indigo-600 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Confirm sensitive actions
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Require explicit approval for Dialer, UI navigation, and text entry.
              </p>
            </div>
            <input
              type="checkbox"
              checked={confirmSensitive}
              onChange={(e) => setConfirmSensitive(e.target.checked)}
              className="w-4 h-4 accent-indigo-600 cursor-pointer"
            />
          </label>
        </div>

        <div className="flex items-center gap-4 pt-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save changes
          </button>
          {feedback && <span className="text-xs text-emerald-600 dark:text-emerald-400">{feedback}</span>}
        </div>
      </div>

      {/* Danger Zone */}
      <div className="glass-surface rounded-2xl p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Delete account data
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Permanently removes your profile, conversations, devices, command history, and voice
            preferences from ZOYA.
          </p>
        </div>

        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 rounded-lg glass-subtle text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete my account data
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              onClick={handleDeleteAccount}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium cursor-pointer"
            >
              Confirm permanent deletion
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-4 py-2 rounded-lg glass-subtle text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
