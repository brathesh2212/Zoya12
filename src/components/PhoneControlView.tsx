import { useState } from 'react';
import {
  AlarmClock,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Flashlight,
  Home,
  Phone,
  Settings,
  Smartphone,
  Type,
  Volume2,
} from 'lucide-react';
import type { BootstrapPayload } from '../lib/types.ts';
import { commandStatusLabel, formatRelativeTime } from '../lib/audio.ts';

interface PhoneControlViewProps {
  data: BootstrapPayload;
  onDispatchCommand: (
    action: string,
    parameters: Record<string, string | number | boolean>,
    rawInput: string,
    confirmed?: boolean,
  ) => Promise<void>;
  busy: boolean;
}

const POPULAR_APPS = [
  'Instagram',
  'YouTube',
  'WhatsApp',
  'Chrome',
  'Camera',
  'Spotify',
  'Maps',
];

export function PhoneControlView({
  data,
  onDispatchCommand,
  busy,
}: PhoneControlViewProps) {
  const [appInput, setAppInput] = useState('Instagram');
  const [volumeLevel, setVolumeLevel] = useState(50);
  const [alarmTime, setAlarmTime] = useState('06:00');
  const [alarmLabel, setAlarmLabel] = useState('Morning Alarm');
  const [settingsSection, setSettingsSection] = useState('general');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [navTarget, setNavTarget] = useState('');
  const [textToInput, setTextToInput] = useState('');
  const [pendingSensitive, setPendingSensitive] = useState<{
    action: string;
    params: Record<string, string | number | boolean>;
    rawInput: string;
    reason: string;
  } | null>(null);

  const pairedDevice = data.devices.find((d) => d.status === 'paired');

  const submitSensitive = (
    action: string,
    params: Record<string, string | number | boolean>,
    rawInput: string,
    reason: string,
  ) => {
    setPendingSensitive({ action, params, rawInput, reason });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
          Phone Control Console
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {pairedDevice
            ? `Commands queue directly to ${pairedDevice.deviceName} (${pairedDevice.androidVersion}).`
            : 'No Android device is currently paired. Commands will be validated and queued until you link your phone in Devices.'}
        </p>
      </div>

      {/* Basic Official Android API Controls */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          01. Basic Android Controls (Official APIs)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Open App */}
          <div className="glass-surface rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Smartphone className="w-4 h-4 text-indigo-500" />
              Open Installed App
            </div>
            <input
              type="text"
              value={appInput}
              onChange={(e) => setAppInput(e.target.value)}
              placeholder="App name"
              className="w-full px-3 py-2 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_APPS.map((app) => (
                <button
                  key={app}
                  onClick={() => setAppInput(app)}
                  className="px-2.5 py-1 rounded-md text-xs glass-subtle text-slate-600 dark:text-slate-300 hover:border-indigo-500/40 cursor-pointer"
                >
                  {app}
                </button>
              ))}
            </div>
            <button
              disabled={busy || !appInput.trim()}
              onClick={() =>
                onDispatchCommand(
                  'OPEN_APP',
                  { appName: appInput.trim() },
                  `${appInput.trim()} open pannu`,
                )
              }
              className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Queue open app
            </button>
          </div>

          {/* Flashlight */}
          <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Flashlight className="w-4 h-4 text-indigo-500" />
                Flashlight / Torch
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Uses CameraManager.setTorchMode without launching camera preview.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                disabled={busy}
                onClick={() =>
                  onDispatchCommand('TOGGLE_FLASHLIGHT', { enabled: true }, 'Flashlight on pannu')
                }
                className="py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                Turn on
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  onDispatchCommand('TOGGLE_FLASHLIGHT', { enabled: false }, 'Flashlight off pannu')
                }
                className="py-2.5 rounded-lg glass-subtle text-slate-800 dark:text-slate-200 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                Turn off
              </button>
            </div>
          </div>

          {/* Media Volume */}
          <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-white">
                <span className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-indigo-500" />
                  Media Volume
                </span>
                <span className="font-mono tabular-nums text-xs">{volumeLevel}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={volumeLevel}
                onChange={(e) => setVolumeLevel(Number(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>
            <button
              disabled={busy}
              onClick={() =>
                onDispatchCommand(
                  'SET_VOLUME',
                  { level: volumeLevel },
                  `Volume ${volumeLevel}% ku set pannu`,
                )
              }
              className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Set volume to {volumeLevel}%
            </button>
          </div>

          {/* Set Alarm */}
          <div className="glass-surface rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <AlarmClock className="w-4 h-4 text-indigo-500" />
              Set Alarm
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={alarmTime}
                onChange={(e) => setAlarmTime(e.target.value)}
                className="px-3 py-2 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white tabular-nums"
              />
              <input
                type="text"
                value={alarmLabel}
                onChange={(e) => setAlarmLabel(e.target.value)}
                placeholder="Label"
                className="px-3 py-2 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              disabled={busy}
              onClick={() => {
                const [h, m] = alarmTime.split(':').map(Number);
                onDispatchCommand(
                  'SET_ALARM',
                  { hour: h || 0, minute: m || 0, label: alarmLabel },
                  `Set alarm for ${alarmTime}`,
                );
              }}
              className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Queue alarm intent
            </button>
          </div>

          {/* Open Settings */}
          <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Settings className="w-4 h-4 text-indigo-500" />
                Open Android Settings
              </div>
              <select
                value={settingsSection}
                onChange={(e) => setSettingsSection(e.target.value)}
                className="w-full px-3 py-2 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white cursor-pointer"
              >
                <option value="general" className="bg-white dark:bg-slate-900">Main Settings</option>
                <option value="wifi" className="bg-white dark:bg-slate-900">Wi-Fi</option>
                <option value="bluetooth" className="bg-white dark:bg-slate-900">Bluetooth</option>
                <option value="sound" className="bg-white dark:bg-slate-900">Sound</option>
                <option value="display" className="bg-white dark:bg-slate-900">Display</option>
                <option value="accessibility" className="bg-white dark:bg-slate-900">Accessibility</option>
              </select>
            </div>
            <button
              disabled={busy}
              onClick={() =>
                onDispatchCommand(
                  'OPEN_SETTINGS',
                  { section: settingsSection },
                  `Open ${settingsSection} settings`,
                )
              }
              className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Open settings screen
            </button>
          </div>

          {/* Open Dialer (Requires Confirmation) */}
          <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Phone className="w-4 h-4 text-indigo-500" />
                Open Dialer
              </div>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Optional number (never calls silently)"
                className="w-full px-3 py-2 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              disabled={busy}
              onClick={() =>
                submitSensitive(
                  'OPEN_DIALER',
                  { phoneNumber },
                  `Open dialer ${phoneNumber}`.trim(),
                  'Opening the phone dialer requires explicit confirmation. ZOYA never places calls automatically.',
                )
              }
              className="w-full py-2 rounded-lg glass-subtle text-slate-900 dark:text-white hover:border-indigo-500/40 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Request dialer launch
            </button>
          </div>
        </div>
      </section>

      {/* Optional Accessibility Controls */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            02. Accessibility Controls (Optional — Manual Enablement Required)
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Never bypasses lock screens, biometrics, or payments
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="glass-surface rounded-xl p-5 space-y-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Navigation &amp; Scroll
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={busy}
                onClick={() => onDispatchCommand('SCROLL_SCREEN', { direction: 'up' }, 'Scroll up')}
                className="py-2 rounded-lg glass-subtle text-xs text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                Scroll up
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  onDispatchCommand('SCROLL_SCREEN', { direction: 'down' }, 'Scroll down')
                }
                className="py-2 rounded-lg glass-subtle text-xs text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                Scroll down
              </button>
              <button
                disabled={busy}
                onClick={() => onDispatchCommand('PRESS_BACK', {}, 'Go back')}
                className="py-2 rounded-lg glass-subtle text-xs text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                disabled={busy}
                onClick={() => onDispatchCommand('GO_HOME', {}, 'Go home')}
                className="py-2 rounded-lg glass-subtle text-xs text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                Home
              </button>
            </div>
          </div>

          <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Navigate UI Label
              </p>
              <input
                type="text"
                value={navTarget}
                onChange={(e) => setNavTarget(e.target.value)}
                placeholder="e.g., Search or Messages"
                className="w-full px-3 py-2 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              disabled={busy || !navTarget.trim()}
              onClick={() =>
                submitSensitive(
                  'NAVIGATE_SCREEN',
                  { target: navTarget.trim() },
                  `Tap ${navTarget.trim()}`,
                  'Interacting with a screen element via Accessibility Service requires explicit confirmation.',
                )
              }
              className="w-full py-2 rounded-lg glass-subtle text-xs font-medium text-slate-900 dark:text-white hover:border-indigo-500/40 cursor-pointer disabled:opacity-50"
            >
              Confirm UI tap
            </button>
          </div>

          <div className="glass-surface rounded-xl p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Type className="w-4 h-4 text-indigo-500" />
                Insert Text
              </p>
              <input
                type="text"
                value={textToInput}
                onChange={(e) => setTextToInput(e.target.value)}
                placeholder="Text for active focused field"
                className="w-full px-3 py-2 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              disabled={busy || !textToInput.trim()}
              onClick={() =>
                submitSensitive(
                  'INPUT_TEXT',
                  { text: textToInput.trim() },
                  `Enter text: ${textToInput.trim()}`,
                  'Inserting text into an active app field requires your explicit authorization.',
                )
              }
              className="w-full py-2 rounded-lg glass-subtle text-xs font-medium text-slate-900 dark:text-white hover:border-indigo-500/40 cursor-pointer disabled:opacity-50"
            >
              Authorize text entry
            </button>
          </div>
        </div>
      </section>

      {/* Latest Status Strip */}
      {data.commands[0] && (
        <div className="glass-surface rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Latest command:</span>{' '}
            <span className="font-medium text-slate-900 dark:text-white">
              {data.commands[0].rawInput}
            </span>{' '}
            <span className="text-slate-400">·</span>{' '}
            <span className="text-slate-600 dark:text-slate-300">
              {data.commands[0].resultMessage}
            </span>
          </div>
          <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {commandStatusLabel(data.commands[0].status)} ·{' '}
            {formatRelativeTime(data.commands[0].createdAt)}
          </span>
        </div>
      )}

      {/* Confirmation Modal */}
      {pendingSensitive && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-surface rounded-2xl max-w-md w-full p-6 space-y-5 bg-white dark:bg-[#101520]">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Confirm sensitive action
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {pendingSensitive.reason}
            </p>
            <div className="glass-subtle rounded-lg p-3 text-xs font-mono text-slate-700 dark:text-slate-200">
              {pendingSensitive.action} · {JSON.stringify(pendingSensitive.params)}
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setPendingSensitive(null)}
                className="px-4 py-2 rounded-lg glass-subtle text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const item = pendingSensitive;
                  setPendingSensitive(null);
                  await onDispatchCommand(item.action, item.params, item.rawInput, true);
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
              >
                Authorize &amp; queue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
