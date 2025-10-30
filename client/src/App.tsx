import { useEffect, useState } from 'react';
import { useAuth } from './contexts/AuthContext';
import { LoginForm } from './components/Login';
import { hubService } from './services/HubService';
import { LeadProfiler } from './components/apps/LeadProfiler';
import { HubsView } from './components/HubsView'; // Import HubsView
import { MarketPlaceView } from './components/MarketPlaceView';
import { Button } from '@/components/ui/button'; // Assuming shadcn button for nav

type View = 'marketplace' | 'profiler' | 'hubs'; // Define possible views

function App() {
  const { isAuthenticated, isLoading, logout } = useAuth();
  const [activeView, setActiveView] = useState<View>('marketplace'); // State for active view

  // Initialize HubService when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      hubService.initialize();
    }
  }, [isAuthenticated]);

  if (isLoading) {
    return <div className="p-4">Loading session...</div>;
  }

  return (
    <div className="container mx-auto p-4">
      {isAuthenticated ? (
        <div>
          {/* Header with Navigation and Logout */}
          <header className="flex justify-between items-center mb-6 pb-4 border-b">
            {/* Navigation Buttons */}
            <nav className="space-x-2">
              <Button
                variant={activeView === 'marketplace' ? 'default' : 'outline'}
                onClick={() => setActiveView('marketplace')}
              >
                MarketPlace
              </Button>
              <Button
                variant={activeView === 'profiler' ? 'default' : 'outline'}
                onClick={() => setActiveView('profiler')}
              >
                Lead Profiler
              </Button>
              <Button
                variant={activeView === 'hubs' ? 'default' : 'outline'}
                onClick={() => setActiveView('hubs')}
              >
                Hubs
              </Button>
            </nav>

            {/* Logout Button */}
            <Button
              variant="destructive"
              onClick={() => logout()}
            >
              Logout
            </Button>
          </header>

          {/* Conditionally Rendered View */}
          <main>
            {/* --- Pass setActiveView prop --- */}
            {activeView === 'marketplace' && <MarketPlaceView />}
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