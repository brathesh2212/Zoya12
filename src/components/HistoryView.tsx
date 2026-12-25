import { useState } from 'react';
import { Check, RotateCw, Search, X } from 'lucide-react';
import type { BootstrapPayload } from '../lib/types.ts';
import { authFetch } from '../lib/firebase.ts';
import { commandStatusLabel, formatRelativeTime } from '../lib/audio.ts';

interface HistoryViewProps {
  data: BootstrapPayload;
  onRefreshBootstrap: () => Promise<void>;
}

export function HistoryView({ data, onRefreshBootstrap }: HistoryViewProps) {
  const [tab, setTab] = useState<'commands' | 'chats'>('commands');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [error, setError] = useState<string | null>(null);

  const filteredCommands = data.commands.filter((cmd) => {
    const matchesStatus = statusFilter === 'all' || cmd.status === statusFilter;
    const matchesQuery =
      !query.trim() ||
      cmd.rawInput.toLowerCase().includes(query.toLowerCase()) ||
      cmd.action.toLowerCase().includes(query.toLowerCase());
    return matchesStatus && matchesQuery;
  });

  const filteredChats = data.conversations.filter(
    (c) =>
      !query.trim() ||
      c.title.toLowerCase().includes(query.toLowerCase()) ||
      c.language.toLowerCase().includes(query.toLowerCase()),
  );

  const handleConfirm = async (id: number, approve: boolean) => {
    setError(null);
    try {
      const res = await authFetch(`/api/commands/${id}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ approve }),
      });
      if (!res.ok) throw new Error('Unable to update command.');
      await onRefreshBootstrap();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleRetry = async (id: number) => {
    setError(null);
    try {
      const res = await authFetch(`/api/commands/${id}/retry`, { method: 'POST' });
      if (!res.ok) throw new Error('Unable to retry command.');
      await onRefreshBootstrap();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
          History &amp; Activity
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Transparent audit of your commands, authorizations, and saved conversations.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/80 dark:bg-white/6">
          <button
            onClick={() => setTab('commands')}
            className={`px-4 py-2 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'commands'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Commands ({data.commands.length})
          </button>
          <button
            onClick={() => setTab('chats')}
            className={`px-4 py-2 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'chats'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Chats ({data.conversations.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search history"
              className="pl-9 pr-3 py-2 rounded-lg glass-surface text-xs text-slate-900 dark:text-white focus:outline-none"
            />
          </div>

          {tab === 'commands' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg glass-surface text-xs text-slate-900 dark:text-white cursor-pointer"
            >
              <option value="all" className="bg-white dark:bg-slate-900">All statuses</option>
              <option value="queued" className="bg-white dark:bg-slate-900">Queued</option>
              <option value="awaiting_confirmation" className="bg-white dark:bg-slate-900">Awaiting approval</option>
              <option value="delivered" className="bg-white dark:bg-slate-900">Sent to device</option>
              <option value="executed" className="bg-white dark:bg-slate-900">Executed</option>
              <option value="failed" className="bg-white dark:bg-slate-900">Failed</option>
              <option value="rejected" className="bg-white dark:bg-slate-900">Cancelled</option>
            </select>
          )}
        </div>
      </div>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      {tab === 'commands' ? (
        filteredCommands.length === 0 ? (
          <div className="glass-surface rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No matching commands found.
          </div>
        ) : (
          <div className="glass-surface rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-900/8 dark:border-white/8 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Input</th>
                  <th className="py-3 px-4 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Result</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/6 dark:divide-white/6">
                {filteredCommands.map((cmd) => (
                  <tr key={cmd.id}>
                    <td className="py-3 px-4 text-slate-900 dark:text-slate-100 max-w-xs truncate">
                      {cmd.rawInput}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {cmd.action}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {commandStatusLabel(cmd.status)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {cmd.resultMessage || formatRelativeTime(cmd.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {cmd.status === 'awaiting_confirmation' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleConfirm(cmd.id, true)}
                            className="p-1.5 rounded-md bg-indigo-600 text-white cursor-pointer"
                            title="Authorize"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleConfirm(cmd.id, false)}
                            className="p-1.5 rounded-md glass-subtle text-slate-600 dark:text-slate-300 cursor-pointer"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : cmd.status === 'failed' || cmd.status === 'rejected' ? (
                        <button
                          onClick={() => handleRetry(cmd.id)}
                          className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 tabular-nums">
                          {formatRelativeTime(cmd.createdAt)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : filteredChats.length === 0 ? (
        <div className="glass-surface rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No saved chat threads match your filter.
        </div>
      ) : (
        <div className="glass-surface rounded-xl divide-y divide-slate-900/6 dark:divide-white/6">
          {filteredChats.map((c) => (
            <div key={c.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{c.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{c.language}</p>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatRelativeTime(c.updatedAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
