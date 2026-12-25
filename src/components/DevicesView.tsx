import { useState } from 'react';
import {
  Copy,
  Download,
  Loader2,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type { BootstrapPayload } from '../lib/types.ts';
import { DEFAULT_DEVICE_PERMISSIONS, GENERATED_ASSETS } from '../shared/catalog.ts';
import { authFetch } from '../lib/firebase.ts';
import { formatRelativeTime } from '../lib/audio.ts';

interface DevicesViewProps {
  data: BootstrapPayload;
  onRefreshBootstrap: () => Promise<void>;
}

export function DevicesView({ data, onRefreshBootstrap }: DevicesViewProps) {
  const [deviceName, setDeviceName] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleInitPairing = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await authFetch('/api/devices/pair/init', {
        method: 'POST',
        body: JSON.stringify({ deviceName: deviceName.trim() || 'My Android Phone' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not generate pairing code.');
      setDeviceName('');
      await onRefreshBootstrap();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pairing code error.');
    } finally {
      setCreating(false);
    }
  };

  const handleDisconnect = async (id: number) => {
    try {
      await authFetch(`/api/devices/${id}`, { method: 'DELETE' });
      await onRefreshBootstrap();
    } catch {
      setError('Failed to disconnect device.');
    }
  };

  const handleTogglePermission = async (
    deviceId: number,
    permissionKey: string,
    nextGranted: boolean,
  ) => {
    try {
      const res = await authFetch(`/api/devices/${deviceId}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ permissionKey, granted: nextGranted }),
      });
      if (!res.ok) throw new Error('Could not update permission.');
      await onRefreshBootstrap();
    } catch {
      setError('Failed to update permission record.');
    }
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
            Device Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pair the Kotlin + Jetpack Compose Android Companion app and manage transparent
            permissions.
          </p>
        </div>

        <a
          href="/api/android-project/download"
          className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-2 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Download Android Studio Project (.zip)
        </a>
      </div>

      {/* Pair new Android device */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <form
          onSubmit={handleInitPairing}
          className="lg:col-span-7 glass-surface rounded-2xl p-6 flex flex-col justify-between gap-5"
        >
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Link a new Android phone
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Generate a one-time 6-digit pairing code and enter it inside the ZOYA Companion app
              to receive a SHA-256 verified device session token.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="Device name (e.g., Pixel 9 Pro, OnePlus 13)"
              className="flex-1 px-3.5 py-2.5 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Generate code
            </button>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </form>

        <div className="lg:col-span-5 glass-surface rounded-2xl overflow-hidden min-h-[200px] relative">
          <img
            src={GENERATED_ASSETS.androidDevice}
            alt="ZOYA Android companion smartphone"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent flex flex-col justify-end p-5">
            <p className="text-xs text-slate-200/90">Android 8.0+ (API 26+) · Kotlin + Compose</p>
            <p className="text-sm font-medium text-white mt-0.5">
              Pre-configured with this server&apos;s URL on download
            </p>
          </div>
        </div>
      </div>

      {/* Device List */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Paired &amp; Pending Devices ({data.devices.length})
        </h2>

        {data.devices.length === 0 ? (
          <div className="glass-surface rounded-xl p-10 text-center space-y-2">
            <Smartphone className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No devices added yet. Generate a 6-digit pairing code above to connect your Android
              phone.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {data.devices.map((device) => {
              const perms = data.devicePermissions.filter((p) => p.deviceId === device.id);
              return (
                <div key={device.id} className="glass-surface rounded-2xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="capitalize">{device.status}</span>
                        <span aria-hidden="true">·</span>
                        <span>{device.androidVersion}</span>
                        <span aria-hidden="true">·</span>
                        <span>Last seen {formatRelativeTime(device.lastSeenAt)}</span>
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
                        {device.deviceName}
                      </h3>
                    </div>

                    <div className="flex items-center gap-3">
                      {device.status === 'pending' && (
                        <button
                          onClick={() => handleCopy(device.pairingCode)}
                          className="px-4 py-2 rounded-lg glass-subtle font-mono text-sm font-semibold tabular-nums text-indigo-600 dark:text-indigo-400 flex items-center gap-2 cursor-pointer"
                        >
                          {device.pairingCode}
                          <Copy className="w-3.5 h-3.5" />
                          {copiedCode === device.pairingCode ? 'Copied' : 'Copy'}
                        </button>
                      )}
                      <button
                        onClick={() => handleDisconnect(device.id)}
                        className="px-3.5 py-2 rounded-lg glass-subtle text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Disconnect
                      </button>
                    </div>
                  </div>

                  {/* Transparent Permission Checklist */}
                  <div className="pt-4 border-t border-slate-900/8 dark:border-white/8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {DEFAULT_DEVICE_PERMISSIONS.map((meta) => {
                      const row = perms.find((p) => p.permissionKey === meta.key);
                      const granted = row?.granted ?? meta.required;
                      return (
                        <label
                          key={meta.key}
                          className="flex items-start gap-3 glass-subtle rounded-xl p-3.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={granted}
                            onChange={(e) =>
                              handleTogglePermission(device.id, meta.key, e.target.checked)
                            }
                            className="mt-0.5 accent-indigo-600 cursor-pointer"
                          />
                          <div className="space-y-0.5">
                            <p className="text-xs font-medium text-slate-900 dark:text-white">
                              {meta.label}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                              {meta.description}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Build Instructions */}
      <div className="glass-surface rounded-2xl p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Android Studio APK / AAB Build Guide
        </h2>
        <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
          <li>Download and extract ZOYA-Android-Companion.zip using the button above.</li>
          <li>Open the folder in Android Studio Ladybug or newer and complete Gradle sync.</li>
          <li>Run on an Android 8.0+ (API 26+) device or export via Build &rarr; Build Bundle(s) / APK(s).</li>
          <li>Enter the 6-digit pairing code shown here inside the companion app.</li>
          <li>Enable Accessibility Service manually inside Android Settings only if you want scroll, back, home, or confirmed text entry controls.</li>
        </ol>
      </div>
    </div>
  );
}
