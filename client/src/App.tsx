import { useEffect, useState } from 'react';
import { useAuth } from './contexts/AuthContext';
import { useUser } from './contexts/UserContext';
import { LoginForm } from './components/Login';
// Remove hubService import (it auto-initializes now)
import { LeadProfiler } from './components/apps/LeadProfiler';
import { HubsView } from './components/HubsView';
import { MarketPlaceView } from './components/MarketPlaceView';
import { Button } from '@/components/ui/button';
import { Coins } from 'lucide-react';

type View = 'marketplace' | 'profiler' | 'hubs';

function App() {
  const { isAuthenticated, isLoading: isAuthLoading, logout } = useAuth();
  const { profile, isLoading: isProfileLoading } = useUser(); 
  const [activeView, setActiveView] = useState<View>('marketplace');

  // 1. DEFINE THE LAUNCH HANDLER
  const handleLaunchApp = (appName: string) => {
    console.log('Launching:', appName);
    if (appName === 'Lead Profiler') {
      setActiveView('profiler');
    } else {
      console.warn('Unknown app:', appName);
      // Future: Add a toast notification here
    }
  };

  if (isAuthLoading || (isAuthenticated && isProfileLoading)) {
    return <div className="p-4">Loading session...</div>;
  }

  return (
    <div className="container mx-auto p-4">
      {isAuthenticated ? (
        <div>
          <header className="flex justify-between items-center mb-6 pb-4 border-b">
            <nav className="space-x-2">
              <Button variant={activeView === 'marketplace' ? 'default' : 'outline'} onClick={() => setActiveView('marketplace')}>
                MarketPlace
              </Button>
              <Button variant={activeView === 'profiler' ? 'default' : 'outline'} onClick={() => setActiveView('profiler')}>
                Lead Profiler
              </Button>
              <Button variant={activeView === 'hubs' ? 'default' : 'outline'} onClick={() => setActiveView('hubs')}>
                Hubs
              </Button>
            </nav>

            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 border rounded-md p-2 bg-muted/50">
                <Coins className="h-5 w-5 text-yellow-500" />
                <div className="text-sm">
                  <span className="font-semibold text-foreground">
                    {profile?.silver_credits_available ?? 0}
                  </span>
                  <span className="text-muted-foreground"> Available</span>
                </div>
                {(profile?.silver_credits_pending ?? 0) > 0 && (
                  <>
                    <div className="border-l h-5" />
                    <div className="text-sm">
                      <span className="font-semibold text-foreground">
                        {profile?.silver_credits_pending}
                      </span>
                      <span className="text-muted-foreground"> In Use</span>
                    </div>
                  </>
                )}
              </div>
              <Button variant="destructive" onClick={() => logout()}>
                Logout
              </Button>
            </div>
          </header>

          <main>
            {/* 2. PASS THE HANDLER TO MARKETPLACE */}
            {activeView === 'marketplace' && <MarketPlaceView onLaunchApp={handleLaunchApp} />}
            {activeView === 'profiler' && <LeadProfiler setActiveView={setActiveView as (view: 'hubs') => void} />}
            {activeView === 'hubs' && <HubsView />}
          </main>
        </div>
      ) : (
        <LoginForm />
      )}
    </div>
  );
}

export default App;