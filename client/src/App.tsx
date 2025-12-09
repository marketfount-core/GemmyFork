import { useState, useEffect } from 'react';
import { useAuth } from './contexts/AuthContext';
import { useUser } from './contexts/UserContext';
import { LoginForm } from './components/Login';
import { HubsView } from './components/HubsView';
import { MarketPlaceView } from './components/MarketPlaceView';
import { AppHost } from './apps/AppHost';
import { Button } from '@/components/ui/button';
import { Coins, X, LayoutGrid, HardDrive, AppWindow } from 'lucide-react';
import { Store } from '@tauri-apps/plugin-store';
import { SessionTimeout } from './components/SessionTimeout';

interface AppSession {
  sessionId: string;
  appId: string;
  appName: string;
}

type ActiveView = 'marketplace' | 'hubs' | string;

function App() {
  const { isAuthenticated, isLoading: isAuthLoading, logout } = useAuth();
  const { profile, isLoading: isProfileLoading } = useUser();
  
  const [activeView, setActiveView] = useState<ActiveView>('marketplace');
  const [sessions, setSessions] = useState<AppSession[]>([]);
  const [isWorkspaceRestored, setIsWorkspaceRestored] = useState(false);

  // 1. RESTORE TABS ON LOGIN (User Specific)
  useEffect(() => {
    // We wait for profile to be loaded so we have the ID
    if (!isAuthenticated || !profile?.id) return;

    const restoreWorkspace = async () => {
      try {
        // SEGREGATION FIX: Use the User ID in the filename
        const filename = `workspace_${profile.id}.dat`;
        const store = await Store.load(filename);
        
        const savedSessions = await store.get<AppSession[]>('open_sessions');
        const savedView = await store.get<ActiveView>('active_view');

        if (savedSessions) {
          setSessions(savedSessions);
        }
        if (savedView) {
          setActiveView(savedView);
        }
      } catch (err) {
        console.error('Failed to restore workspace:', err);
      } finally {
        setIsWorkspaceRestored(true);
      }
    };

    restoreWorkspace();
  }, [isAuthenticated, profile?.id]); // Re-run if user changes

  // 2. PERSIST TABS ON CHANGE (User Specific)
  useEffect(() => {
    if (!isAuthenticated || !isWorkspaceRestored || !profile?.id) return;

    const saveWorkspace = async () => {
      try {
        const filename = `workspace_${profile.id}.dat`;
        const store = await Store.load(filename);
        
        await store.set('open_sessions', sessions);
        await store.set('active_view', activeView);
        await store.save();
      } catch (err) {
        console.error('Failed to save workspace:', err);
      }
    };

    const timeout = setTimeout(saveWorkspace, 500);
    return () => clearTimeout(timeout);
  }, [sessions, activeView, isAuthenticated, isWorkspaceRestored, profile?.id]);


// --- HANDLERS ---

  // LAUNCH HANDLER (Singleton Pattern)
  const handleLaunchApp = (app: { id: string; name: string }) => {
    // Check if this app is already running
    const existingSession = sessions.find(s => s.appId === app.id);

    if (existingSession) {
      // If it exists, just switch to it!
      setActiveView(existingSession.sessionId);
    } else {
      // If not, create a new session
      // For "Singleton" apps, we can use the app.id as the sessionId
      // This ensures 1:1 mapping and makes persistence easier to track.
      const newSession: AppSession = {
        sessionId: app.id, // Use App ID as Session ID
        appId: app.id,
        appName: app.name,
      };

      setSessions(prev => [...prev, newSession]);
      setActiveView(app.id);
    }
  };

  const handleCloseSession = (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    
    const newSessions = sessions.filter(s => s.sessionId !== sessionId);
    setSessions(newSessions);

    if (activeView === sessionId) {
      setActiveView('marketplace');
    }
  };

  const handleAppNavigation = (view: 'hubs' | 'marketplace') => {
    setActiveView(view);
  };

  if (isAuthLoading || (isAuthenticated && isProfileLoading)) {
    return <div className="p-4">Loading session...</div>;
  }

  return (
    <div className="container mx-auto p-4 flex flex-col h-screen">
      {isAuthenticated ? (
        <>
          {/* Session Manager */}
          <SessionTimeout />
          {/* HEADER & TABS */}
          <header className="mb-6 pb-4 border-b shrink-0">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center space-x-4 ml-auto">
                {/* GOLD CREDITS (NEW) */}
                <div className="flex items-center space-x-2 border rounded-md p-2 bg-yellow-50 border-yellow-200">
                  <Coins className="h-5 w-5 text-yellow-600" />
                  <div className="text-sm">
                    <span className="font-bold text-yellow-800">
                      {profile?.gold_credits ?? 0}
                    </span>
                    <span className="text-yellow-700/80 ml-1">Gold</span>
                  </div>
                </div>

              {/* SILVER CREDITS (Existing) */}
              <div className="flex items-center space-x-2 border rounded-md p-2 bg-muted/50">
                <div className="h-4 w-4 rounded-full border-2 border-slate-400 bg-slate-200" /> {/* Silver Coin Icon */}
                <div className="text-sm">
                  <span className="font-semibold text-foreground">
                    {profile?.silver_credits_available ?? 0}
                  </span>
                  <span className="text-muted-foreground"> Silver</span>
                </div>
                {(profile?.silver_credits_pending ?? 0) > 0 && (
                  <>
                    <div className="border-l h-5 mx-2" />
                    <div className="text-sm">
                      <span className="font-semibold text-foreground">
                        {profile?.silver_credits_pending}
                      </span>
                      <span className="text-muted-foreground"> In Use</span>
                    </div>
                  </>
                )}
              </div></div>

              <Button variant="destructive" onClick={() => logout()}>
                Logout
              </Button>
            </div>

            <nav className="flex items-center space-x-2 overflow-x-auto pb-1">
              <Button
                variant={activeView === 'marketplace' ? 'default' : 'outline'}
                onClick={() => setActiveView('marketplace')}
                className="gap-2"
              >
                <LayoutGrid className="h-4 w-4" />
                MarketPlace
              </Button>

              <Button
                variant={activeView === 'hubs' ? 'default' : 'outline'}
                onClick={() => setActiveView('hubs')}
                className="gap-2"
              >
                <HardDrive className="h-4 w-4" />
                Hubs
              </Button>

              {sessions.length > 0 && <div className="w-px h-6 bg-border mx-2" />}

              {sessions.map((session) => (
                <div
                  key={session.sessionId}
                  onClick={() => setActiveView(session.sessionId)}
                  className={`
                    group flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium cursor-pointer transition-colors border
                    ${activeView === session.sessionId 
                      ? 'bg-primary text-primary-foreground border-primary' 
                      : 'bg-background hover:bg-muted text-foreground border-input'}
                  `}
                >
                  <AppWindow className="h-4 w-4" />
                  {session.appName}
                  <div
                    role="button"
                    onClick={(e) => handleCloseSession(e, session.sessionId)}
                    className={`
                      ml-1 rounded-full p-0.5 hover:bg-destructive hover:text-destructive-foreground
                      ${activeView === session.sessionId ? 'text-primary-foreground/80' : 'text-muted-foreground'}
                    `}
                  >
                    <X className="h-3 w-3" />
                  </div>
                </div>
              ))}
            </nav>
          </header>

          <main className="flex-grow overflow-auto">
            {activeView === 'marketplace' && (
              <MarketPlaceView onLaunchApp={handleLaunchApp} />
            )}

            {activeView === 'hubs' && <HubsView />}

            {sessions.map((session) => (
              <div 
                key={session.sessionId} 
                className={activeView === session.sessionId ? 'block h-full' : 'hidden'}
              >
                <AppHost 
                  appId={session.appId} 
                  sessionId={session.sessionId}
                  onExit={() => {
                    const newSessions = sessions.filter(s => s.sessionId !== session.sessionId);
                    setSessions(newSessions);
                    setActiveView('marketplace');
                  }}
                  setActiveView={handleAppNavigation} 
                />
              </div>
            ))}
          </main>
        </>
      ) : (
        <LoginForm />
      )}
    </div>
  );
}

export default App;