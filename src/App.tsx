import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AudioLines,
  History,
  Info,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Settings,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import { fetchSessionUser, getStoredSessionToken } from './lib/authClient.ts';
import { parseJsonSafe } from './lib/api.ts';
import type { AppRoute, BootstrapPayload } from './lib/types.ts';
import { LandingView } from './components/LandingView.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { ChatView } from './components/ChatView.tsx';
import { VoiceAssistantView } from './components/VoiceAssistantView.tsx';
import { VoiceLibraryView } from './components/VoiceLibraryView.tsx';
import { PhoneControlView } from './components/PhoneControlView.tsx';
import { DevicesView } from './components/DevicesView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { AdminView } from './components/AdminView.tsx';
import { SettingsAboutView } from './components/SettingsAboutView.tsx';

function friendlyGoogleAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  if (code === 'auth/popup-blocked') {
    return 'Google popup was blocked by the browser. Please use Email & Password above for instant login.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Google Sign-In is not enabled for this preview domain. Please use Email & Password above — it works right away.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in window closed. Use Email & Password above for quick login without popups.';
  }
  return 'Google sign-in could not complete in this window. Please use Email & Password above.';
}

export default function App() {
  const [hasSession, setHasSession] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [route, setRoute] = useState<AppRoute>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [busyCommand, setBusyCommand] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('zoya-theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('zoya-theme', theme);
  }, [theme]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadBootstrap = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const res = await authFetch('/api/bootstrap');
      const json = await parseJsonSafe<BootstrapPayload & { error?: string }>(
        res,
        'Could not load ZOYA workspace.',
      );
      if (!res.ok) {
        if (res.status === 401) {
          await logOut();
          return;
        }
        throw new Error(json.error || 'Could not load ZOYA workspace.');
      }
      setBootstrap(json);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Workspace failed to load.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  const resolveAuthState = useCallback(async () => {
    const localToken = getStoredSessionToken();
    if (localToken) {
      const sessionUser = await fetchSessionUser();
      if (sessionUser) {
        setHasSession(true);
        setAuthReady(true);
        setAuthModalOpen(false);
        loadBootstrap();
        return;
      }
    }

    const fbUser = auth.currentUser;
    if (fbUser) {
      setHasSession(true);
      setAuthReady(true);
      setAuthModalOpen(false);
      loadBootstrap();
    } else {
      setHasSession(false);
      setBootstrap(null);
      setAuthReady(true);
    }
  }, [loadBootstrap]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      resolveAuthState();
    });
    const onLocalChange = () => {
      resolveAuthState();
    };
    window.addEventListener('zoya-auth-changed', onLocalChange);
    return () => {
      unsubscribe();
      window.removeEventListener('zoya-auth-changed', onLocalChange);
    };
  }, [resolveAuthState]);

  const handleOpenAuth = async () => {
    setGoogleError(null);
    setAuthModalOpen(true);
  };

  const handleGoogleSignIn = async () => {
    setGoogleBusy(true);
    setGoogleError(null);
    try {
      await signInWithGoogle();
      setAuthModalOpen(false);
    } catch (err) {
      setGoogleError(friendlyGoogleAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleDispatchCommand = async (
    action: string,
    parameters: Record<string, string | number | boolean>,
    rawInput: string,
    confirmed = false,
  ) => {
    setBusyCommand(true);
    try {
      const res = await authFetch('/api/commands', {
        method: 'POST',
        body: JSON.stringify({ action, parameters, rawInput, confirmed }),
      });
      const json = await parseJsonSafe<{ command?: { resultMessage?: string }; error?: string }>(
        res,
        'Failed to queue command.',
      );
      if (!res.ok) throw new Error(json.error || 'Failed to queue command.');
      await loadBootstrap();
      showToast(json.command?.resultMessage || 'Command queued.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Command error.');
    } finally {
      setBusyCommand(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] dark:bg-[#090C12] text-slate-600 dark:text-slate-300 text-sm">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        Loading ZOYA
      </div>
    );
  }

  if (!hasSession) {
    return (
      <>
        <LandingView
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onSignIn={handleOpenAuth}
          signingIn={false}
          authError={null}
        />
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={() => {
            setAuthModalOpen(false);
            resolveAuthState();
          }}
          onGoogleSignIn={handleGoogleSignIn}
          googleBusy={googleBusy}
          googleError={googleError}
        />
      </>
    );
  }

  if (loadingData && !bootstrap) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] dark:bg-[#090C12] text-slate-600 dark:text-slate-300 text-sm">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        Preparing your ZOYA workspace
      </div>
    );
  }

  if (dataError && !bootstrap) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] dark:bg-[#090C12] p-6">
        <div className="glass-surface rounded-2xl max-w-md w-full p-8 text-center space-y-4">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Unable to connect
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{dataError}</p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={loadBootstrap}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium cursor-pointer"
            >
              Retry
            </button>
            <button
              onClick={() => logOut()}
              className="px-4 py-2 rounded-lg glass-subtle text-xs font-medium cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!bootstrap) return null;

  const navItems: Array<{ id: AppRoute; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'chat', label: 'AI Chat', icon: MessageSquare },
    { id: 'voice', label: 'Voice Assistant', icon: Mic },
    { id: 'library', label: 'Voice Library', icon: AudioLines },
    { id: 'control', label: 'Phone Control', icon: SlidersHorizontal },
    { id: 'devices', label: 'Devices', icon: Smartphone },
    { id: 'history', label: 'History', icon: History },
    ...(bootstrap.admin.isSuperAdmin
      ? [{ id: 'admin' as AppRoute, label: 'Creators Admin', icon: Shield }]
      : []),
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'about', label: 'About ZOYA', icon: Info },
  ];

  const handleNavSelect = (next: AppRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen ambient-mesh bg-[#F4F6FA] text-slate-900 dark:bg-[#090C12] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-900/8 dark:border-white/8 bg-white/55 dark:bg-[#0B0F17]/75 backdrop-blur-xl sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-900/6 dark:border-white/6">
          <span
            className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ZOYA
          </span>
          <button
            onClick={handleToggleTheme}
            aria-label="Toggle theme"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-indigo-600/12 text-indigo-700 dark:bg-indigo-500/18 dark:text-indigo-300 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-900/4 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-900/6 dark:border-white/6 space-y-3">
          <div className="text-xs">
            <p className="font-medium text-slate-900 dark:text-white truncate">
              {bootstrap.profile.displayName}
            </p>
            <p className="text-slate-500 dark:text-slate-400 truncate">
              {bootstrap.admin.isSuperAdmin
                ? `${bootstrap.admin.creatorName} · Super Admin`
                : bootstrap.profile.email}
            </p>
          </div>
          <button
            onClick={() => logOut()}
            className="w-full py-2 px-3 rounded-lg glass-subtle text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center leading-tight">
            Created by Rathesh B &amp; Palpandian I
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white dark:bg-[#0B0F17] h-full flex flex-col border-r border-slate-900/10 dark:border-white/10 z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-900/6 dark:border-white/6">
              <span
                className="text-lg font-semibold text-slate-900 dark:text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                ZOYA
              </span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-2 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavSelect(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm cursor-pointer ${
                      active
                        ? 'bg-indigo-600/12 text-indigo-700 dark:bg-indigo-500/18 dark:text-indigo-300 font-medium'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-900/6 dark:border-white/6 space-y-2">
              <button
                onClick={handleToggleTheme}
                className="w-full py-2 px-3 rounded-lg glass-subtle text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {theme === 'dark' ? 'Light theme' : 'Dark theme'}
              </button>
              <button
                onClick={() => logOut()}
                className="w-full py-2 px-3 rounded-lg glass-subtle text-xs font-medium text-rose-500 flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between border-b border-slate-900/8 dark:border-white/8 bg-[#F4F6FA]/85 dark:bg-[#090C12]/85 backdrop-blur-xl">
          <button
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="p-2 -ml-2 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span
            className="text-base font-semibold text-slate-900 dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ZOYA
          </span>
          <button
            onClick={handleToggleTheme}
            aria-label="Toggle theme"
            className="p-2 -mr-2 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
          {route === 'overview' && (
            <OverviewView
              data={bootstrap}
              theme={theme}
              onNavigate={setRoute}
              onQuickCommand={handleDispatchCommand}
              busyCommand={busyCommand}
            />
          )}
          {route === 'chat' && (
            <ChatView data={bootstrap} onRefreshBootstrap={loadBootstrap} />
          )}
          {route === 'voice' && (
            <VoiceAssistantView data={bootstrap} onRefreshBootstrap={loadBootstrap} />
          )}
          {route === 'library' && (
            <VoiceLibraryView data={bootstrap} onRefreshBootstrap={loadBootstrap} />
          )}
          {route === 'control' && (
            <PhoneControlView
              data={bootstrap}
              onDispatchCommand={handleDispatchCommand}
              busy={busyCommand}
            />
          )}
          {route === 'devices' && (
            <DevicesView data={bootstrap} onRefreshBootstrap={loadBootstrap} />
          )}
          {route === 'history' && (
            <HistoryView data={bootstrap} onRefreshBootstrap={loadBootstrap} />
          )}
          {route === 'admin' && bootstrap.admin.isSuperAdmin && <AdminView />}
          {route === 'settings' && (
            <SettingsAboutView
              mode="settings"
              data={bootstrap}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onRefreshBootstrap={loadBootstrap}
            />
          )}
          {route === 'about' && (
            <SettingsAboutView
              mode="about"
              data={bootstrap}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onRefreshBootstrap={loadBootstrap}
            />
          )}
        </main>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 glass-surface rounded-xl px-4 py-3 text-xs font-medium text-slate-900 dark:text-white shadow-lg max-w-sm">
          {toast}
        </div>
      )}
    </div>
  );
}
