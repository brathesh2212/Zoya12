import { useState } from 'react';
import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import { emailLogin, emailSignup } from '../lib/authClient.ts';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'signup';
  onClose: () => void;
  onSuccess: () => void;
  onGoogleSignIn: () => Promise<void>;
  googleBusy: boolean;
  googleError: string | null;
}

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onSuccess,
  onGoogleSignIn,
  googleBusy,
  googleError,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        await emailSignup({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
        });
      } else {
        await emailLogin({
          email: email.trim(),
          password,
        });
      }
      window.dispatchEvent(new Event('zoya-auth-changed'));
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="glass-surface bg-white dark:bg-[#101520] rounded-2xl max-w-md w-full p-6 sm:p-7 space-y-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              {mode === 'login' ? 'Sign in to ZOYA' : 'Create your ZOYA account'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Quick, popup-free access to your chats, voices, and Android controls.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode toggle */}
        <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-200/80 dark:bg-white/6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <label className="block space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <span>Full name</span>
              <input
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g., Rathesh B"
                className="w-full px-3.5 py-2.5 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </label>
          )}

          <label className="block space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>Email address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </label>

          <label className="block space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span>Password</span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-lg glass-subtle text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          {(error || googleError) && (
            <div className="space-y-1.5 text-xs text-rose-600 dark:text-rose-400 leading-relaxed">
              <p>{error || googleError}</p>
              {mode === 'login' && error?.includes('Incorrect email or password') && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium cursor-pointer"
                >
                  New user? Tap here to create your account first
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || googleBusy}
            className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
          <span>or</span>
          <span className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
        </div>

        <button
          type="button"
          onClick={onGoogleSignIn}
          disabled={googleBusy || busy}
          className="w-full py-2.5 rounded-lg glass-subtle text-slate-800 dark:text-slate-100 hover:border-indigo-500/40 text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {googleBusy && <Loader2 className="w-4 h-4 animate-spin" />}
          Continue with Google
        </button>
      </div>
    </div>
  );
}
