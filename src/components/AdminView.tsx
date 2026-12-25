import { useEffect, useState } from 'react';
import { Loader2, Shield, Trash2 } from 'lucide-react';
import type { AdminOverviewPayload } from '../lib/types.ts';
import { authFetch } from '../lib/firebase.ts';
import { VOICE_LIBRARY } from '../shared/catalog.ts';
import { commandStatusLabel, formatRelativeTime } from '../lib/audio.ts';

export function AdminView() {
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [emailDraft, setEmailDraft] = useState('');
  const [tab, setTab] = useState<'users' | 'devices' | 'commands' | 'audit'>('users');

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin/overview');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Access denied.');
      setOverview(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load creator dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleSaveCreatorEmail = async (creatorId: number) => {
    try {
      const res = await authFetch('/api/admin/creator-email', {
        method: 'PATCH',
        body: JSON.stringify({ creatorId, email: emailDraft.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Update failed.');
      setEditingId(null);
      setEmailDraft('');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email update failed.');
    }
  };

  const handleRevokeDevice = async (deviceId: number) => {
    try {
      const res = await authFetch(`/api/admin/devices/${deviceId}/revoke`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Could not revoke device.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Revoke failed.');
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex items-center justify-center text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
        Verifying creator permissions
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="glass-surface rounded-2xl p-8 space-y-2 text-center">
        <Shield className="w-6 h-6 text-rose-500 mx-auto" />
        <p className="text-sm font-medium text-slate-900 dark:text-white">
          Creator access restricted
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {error || 'Only Rathesh B and Palpandian I may access this dashboard.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Server-verified RBAC · Equal Super Admin authority
        </p>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white mt-1">
          Two-Creator Super Admin Dashboard
        </h1>
      </div>

      {/* Equal Creator Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {overview.creators.map((creator) => (
          <div key={creator.id} className="glass-surface rounded-2xl p-6 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {creator.role} · {creator.verified ? 'UID linked' : 'Awaiting first sign-in'}
                </p>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                  {creator.creatorName}
                </h2>
              </div>
              <button
                onClick={() => {
                  setEditingId(creator.id);
                  setEmailDraft(creator.email);
                }}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Edit email
              </button>
            </div>

            {editingId === creator.id ? (
              <div className="flex gap-2">
                <input
                  type="email"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg glass-subtle text-xs text-slate-900 dark:text-white"
                />
                <button
                  onClick={() => handleSaveCreatorEmail(creator.id)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium cursor-pointer"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditingId(null)}
                  className="px-3 py-1.5 rounded-lg glass-subtle text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                {creator.email}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* System Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="glass-surface rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Users</p>
          <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
            {overview.stats.users}
          </p>
        </div>
        <div className="glass-surface rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Paired devices</p>
          <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
            {overview.stats.pairedDevices}
          </p>
        </div>
        <div className="glass-surface rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total commands</p>
          <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
            {overview.stats.commands}
          </p>
        </div>
        <div className="glass-surface rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">AI messages</p>
          <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
            {overview.stats.messages}
          </p>
        </div>
        <div className="glass-surface rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Voices active</p>
          <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
            {VOICE_LIBRARY.length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/80 dark:bg-white/6">
        {(['users', 'devices', 'commands', 'audit'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-medium rounded-md capitalize cursor-pointer ${
              tab === t
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tables */}
      <div className="glass-surface rounded-xl overflow-x-auto">
        {tab === 'users' && (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-900/8 dark:border-white/8 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Language</th>
                <th className="py-3 px-4 font-medium text-right">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/6 dark:divide-white/6">
              {overview.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4 text-slate-900 dark:text-white">{u.displayName}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {u.email}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                    {u.preferredLanguage}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 text-right tabular-nums">
                    {formatRelativeTime(u.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'devices' && (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-900/8 dark:border-white/8 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Device</th>
                <th className="py-3 px-4 font-medium">Android</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/6 dark:divide-white/6">
              {overview.devices.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                    No devices registered yet.
                  </td>
                </tr>
              ) : (
                overview.devices.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-4 text-slate-900 dark:text-white">{d.deviceName}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {d.androidVersion}
                    </td>
                    <td className="py-3 px-4 text-xs capitalize text-slate-600 dark:text-slate-300">
                      {d.status}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {d.status === 'paired' && (
                        <button
                          onClick={() => handleRevokeDevice(d.id)}
                          className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {tab === 'commands' && (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-900/8 dark:border-white/8 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Input</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/6 dark:divide-white/6">
              {overview.commands.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                    No commands recorded yet.
                  </td>
                </tr>
              ) : (
                overview.commands.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 text-slate-900 dark:text-white max-w-xs truncate">
                      {c.rawInput}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {c.action}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {commandStatusLabel(c.status)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 text-right tabular-nums">
                      {formatRelativeTime(c.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {tab === 'audit' && (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-900/8 dark:border-white/8 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Admin</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Target</th>
                <th className="py-3 px-4 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/6 dark:divide-white/6">
              {overview.auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                    No administrative actions logged yet.
                  </td>
                </tr>
              ) : (
                overview.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {log.adminEmail}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-900 dark:text-white">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {log.target}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 text-right tabular-nums">
                      {formatRelativeTime(log.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
