import { Suspense, useMemo } from 'react';
import { getAppComponent } from './registry';
import { Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMarketPlace } from '@/contexts/MarketPlaceContext';
import { UniversalApp } from '@/components/apps/universal/UniversalApp';
import type { AppRecipe } from '@/types/universal-app.types';

interface AppHostProps {
  appId: string;
  sessionId: string;
  onExit: () => void;
  setActiveView: (view: 'hubs' | 'marketplace') => void;
}

export function AppHost({ appId, sessionId, onExit, setActiveView }: AppHostProps) {
  // 1. Try Legacy/Hardcoded Registry first
  const LegacyComponent = getAppComponent(appId);

  // 2. Try to find the App Definition in our MarketPlace data
  const { availableApps, installedApps } = useMarketPlace();
  
  // Look in both lists
  const appData = useMemo(() => 
    [...installedApps, ...availableApps].find(a => a.id === appId), 
  [appId, installedApps, availableApps]);

  // 3. Logic Branch
  if (LegacyComponent) {
    // --- PATH A: Hardcoded App ---
    return (
      <div className="animate-in fade-in duration-300">
        <Suspense fallback={<LoadingState />}>
          <LegacyComponent sessionId={sessionId} setActiveView={setActiveView} />
        </Suspense>
      </div>
    );
  } 
  
  if (appData && appData.ui_definition) {
    // --- PATH B: Universal App (Server-Driven) ---
    // Cast the generic JSON to our specific Recipe type
    const recipe = appData.ui_definition as unknown as AppRecipe;
    
    return (
      <div className="animate-in fade-in duration-300">
        <UniversalApp 
            sessionId={sessionId} 
            setActiveView={setActiveView} 
            recipe={recipe} 
        />
      </div>
    );
  }

  // --- PATH C: 404 Not Found ---
  return (
    <div className="flex flex-col items-center justify-center h-[50vh] space-y-4">
      <div className="p-4 bg-yellow-50 rounded-full">
        <AlertTriangle className="h-8 w-8 text-yellow-500" />
      </div>
      <h2 className="text-xl font-semibold text-gray-700">App Not Found</h2>
      <p className="text-muted-foreground text-center max-w-md">
        The application with ID <code className="bg-gray-100 px-1 rounded">{appId}</code> 
        could not be loaded. It may not have a valid UI definition.
      </p>
      <Button onClick={onExit} variant="outline">
        Return to MarketPlace
      </Button>
    </div>
  );
}

function LoadingState() {
    return (
        <div className="flex flex-col items-center justify-center h-[50vh] space-y-4">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
            <p className="text-muted-foreground">Loading Application...</p>
        </div>
    );
}