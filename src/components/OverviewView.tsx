import {
  ArrowUpRight,
  Flashlight,
  MessageSquare,
  Mic,
  Settings,
  Smartphone,
  Volume2,
  AlarmClock,
} from 'lucide-react';
import type {
  AppRoute,
  BootstrapPayload,
  CommandRecord,
} from '../lib/types.ts';
import {
  COMMAND_REGISTRY,
  GENERATED_ASSETS,
  VOICE_BY_ID,
} from '../shared/catalog.ts';
import { commandStatusLabel, formatRelativeTime } from '../lib/audio.ts';

interface OverviewViewProps {
  data: BootstrapPayload;
  theme: 'dark' | 'light';
  onNavigate: (route: AppRoute) => void;
  onQuickCommand: (
    action: string,
    parameters: Record<string, string | number | boolean>,
    rawInput: string,
  ) => Promise<void>;
  busyCommand: boolean;
}

export function OverviewView({
  data,
  theme,
  onNavigate,
  onQuickCommand,
  busyCommand,
}: OverviewViewProps) {
  const activeVoice = VOICE_BY_ID.get(data.voicePreferences.selectedVoiceId);
  const pairedDevice = data.devices.find((d) => d.status === 'paired');
  const recentCommands = data.commands.slice(0, 6);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden glass-surface min-h-[220px] flex flex-col justify-between p-6 sm:p-8">
        <img
          src={theme === 'dark' ? GENERATED_ASSETS.heroDark : GENERATED_ASSETS.heroLight}
          alt="ZOYA liquid glass wave"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55 dark:opacity-65 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#F4F6FA]/95 via-[#F4F6FA]/75 to-transparent dark:from-[#090C12]/92 dark:via-[#090C12]/72 dark:to-transparent pointer-events-none" />

        <div className="relative z-10 max-w-xl space-y-2">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Created by Rathesh B &amp; Palpandian I · {data.profile.preferredLanguage} ·{' '}
            {data.profile.assistantStyle} style
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {greeting}, {data.profile.displayName}.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Your Phone, Your Commands. Ready to converse in Tamil, Tanglish, Malayalam, Hindi, or
            English.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3 pt-6">
          <button
            onClick={() => onNavigate('chat')}
            className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="w-4 h-4" />
            Open AI Chat
          </button>
          <button
            onClick={() => onNavigate('voice')}
            className="px-5 py-2.5 rounded-lg glass-surface text-slate-900 dark:text-white text-sm font-medium hover:border-indigo-500/40 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Mic className="w-4 h-4" />
            Voice Assistant
          </button>
        </div>
      </section>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Android Companion</span>
            <Smartphone className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <p className="text-lg font-semibold text-slate-900 dark:text-white">
              {pairedDevice ? pairedDevice.deviceName : 'No device paired'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {pairedDevice
                ? `${pairedDevice.androidVersion} · Seen ${formatRelativeTime(pairedDevice.lastSeenAt)}`
                : 'Generate a 6-digit code in Devices to link your phone'}
            </p>
          </div>
          <button
            onClick={() => onNavigate('devices')}
            className="self-start text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            {pairedDevice ? 'Manage device' : 'Pair Android phone'}
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Active Voice</span>
            <Volume2 className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <p className="text-lg font-semibold text-slate-900 dark:text-white truncate">
              {activeVoice?.name || 'Soft & Sweet Girl Voice'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {activeVoice?.category === 'boy' ? 'Teen Boy' : 'Teen Girl'} ·{' '}
              {data.voicePreferences.language} · {data.voicePreferences.speakingRate}x
            </p>
          </div>
          <button
            onClick={() => onNavigate('library')}
            className="self-start text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            Browse 16 voices
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Command Activity</span>
            <MessageSquare className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {data.commands.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {data.conversations.length} conversations ·{' '}
              {data.commands.filter((c) => c.status === 'awaiting_confirmation').length} awaiting
              approval
            </p>
          </div>
          <button
            onClick={() => onNavigate('history')}
            className="self-start text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            View full history
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Quick Phone Controls */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Quick Phone Controls
          </h2>
          <button
            onClick={() => onNavigate('control')}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            All 11 controls
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            disabled={busyCommand}
            onClick={() => onQuickCommand('TOGGLE_FLASHLIGHT', { enabled: true }, 'Flashlight on pannu')}
            className="glass-surface rounded-xl p-4 text-left hover:border-indigo-500/40 transition-colors space-y-2 cursor-pointer disabled:opacity-60"
          >
            <Flashlight className="w-5 h-5 text-indigo-500" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">Flashlight On</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Camera torch intent</p>
          </button>

          <button
            disabled={busyCommand}
            onClick={() => onQuickCommand('SET_VOLUME', { level: 50 }, 'Volume 50% ku set pannu')}
            className="glass-surface rounded-xl p-4 text-left hover:border-indigo-500/40 transition-colors space-y-2 cursor-pointer disabled:opacity-60"
          >
            <Volume2 className="w-5 h-5 text-indigo-500" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">Volume 50%</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Media stream level</p>
          </button>

          <button
            disabled={busyCommand}
            onClick={() =>
              onQuickCommand('SET_ALARM', { hour: 6, minute: 0, label: 'Morning Alarm' }, '6 AM ku alarm set pannu')
            }
            className="glass-surface rounded-xl p-4 text-left hover:border-indigo-500/40 transition-colors space-y-2 cursor-pointer disabled:opacity-60"
          >
            <AlarmClock className="w-5 h-5 text-indigo-500" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">6:00 AM Alarm</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">AlarmClock API</p>
          </button>

          <button
            disabled={busyCommand}
            onClick={() => onQuickCommand('OPEN_SETTINGS', {}, 'Settings open pannu')}
            className="glass-surface rounded-xl p-4 text-left hover:border-indigo-500/40 transition-colors space-y-2 cursor-pointer disabled:opacity-60"
          >
            <Settings className="w-5 h-5 text-indigo-500" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">Open Settings</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Android system screen</p>
          </button>
        </div>
      </section>

      {/* Recent Commands Table */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Recent Commands</h2>
        {recentCommands.length === 0 ? (
          <div className="glass-surface rounded-xl p-8 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No commands queued yet. Try saying or typing &ldquo;Instagram open pannu&rdquo; in AI
              Chat or tap a quick control above.
            </p>
            <button
              onClick={() => onNavigate('chat')}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
            >
              Start first command
            </button>
          </div>
        ) : (
          <div className="glass-surface rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-900/8 dark:border-white/8 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Command</th>
                  <th className="py-3 px-4 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/6 dark:divide-white/6">
                {recentCommands.map((cmd: CommandRecord) => (
                  <tr key={cmd.id} className="hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-4 text-slate-900 dark:text-slate-100 max-w-xs truncate">
                      {cmd.rawInput}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {COMMAND_REGISTRY[cmd.action as keyof typeof COMMAND_REGISTRY]?.label ||
                        cmd.action}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {commandStatusLabel(cmd.status)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 text-right tabular-nums whitespace-nowrap">
                      {formatRelativeTime(cmd.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
