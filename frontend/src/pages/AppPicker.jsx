import { useNavigate } from 'react-router-dom';
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppTile } from '@/components/apps/AppTile';
import { useApps } from '@/hooks/useApps';
import { clearAppState, setLastApp } from '@/utils/apps';

function readUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

export default function AppPickerPage() {
  const navigate = useNavigate();
  // Always fetch: grants may have changed since login.
  const { apps, loading, error, refresh } = useApps({ fresh: true });
  const user = readUser();

  const noneAccessible = apps && !apps.some((a) => a.accessible);

  const openApp = (app) => {
    setLastApp(app.code);
    navigate(app.base_path);
  };

  const handleLogout = () => {
    ['token', 'user', 'role', 'permissions', 'userData'].forEach((k) => localStorage.removeItem(k));
    clearAppState();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="flex items-center justify-between px-6 py-4">
        <img
          src={`${import.meta.env.BASE_URL}Myralix_Logo_Dark.png`}
          className="h-8 w-auto object-contain"
          alt="Myralix"
        />
        <div className="flex items-center gap-3">
          {user?.email && <span className="text-xs text-muted-foreground hidden sm:inline">{user.email}</span>}
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="h-3.5 w-3.5" />
            Log out
          </Button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center px-6 pt-10 pb-16">
        <div className="w-full max-w-4xl">
          <div className="mb-8">
            <h1 className="text-2xl font-bold tracking-tight font-display">
              Welcome{user?.username ? `, ${user.username}` : ''}
            </h1>
            <p className="text-sm text-muted-foreground mt-1.5">Choose an app to continue.</p>
          </div>

          {error ? (
            <div className="flex flex-col items-center gap-3 py-16 text-destructive">
              <AlertTriangle className="h-8 w-8" />
              <p className="text-sm font-medium">{error}</p>
              <Button variant="outline" size="sm" onClick={refresh}>
                <RefreshCw className="h-3.5 w-3.5" />
                Try again
              </Button>
            </div>
          ) : loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-48 rounded-xl border border-border bg-card animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {noneAccessible && (
                <div
                  className="mb-6 rounded-lg border px-4 py-3 text-sm"
                  style={{ background: 'var(--paper-2)', borderColor: 'var(--hairline-2)' }}
                >
                  Your account doesn&apos;t have access to any app yet. Contact your company admin
                  to get access.
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {apps.map((app) => (
                  <AppTile key={app.id} app={app} onOpen={openApp} />
                ))}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
