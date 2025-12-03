import { Suspense } from 'react';
import { getAppComponent } from './registry';
import { Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AppHostProps {
  appId: string;
  sessionId: string; // <-- NEW PROP
  onExit: () => void;
  setActiveView: (view: 'hubs' | 'marketplace') => void;
}

export function AppHost({ appId, sessionId, onExit, setActiveView }: AppHostProps) {
  const AppComponent = getAppComponent(appId);

  if (!AppComponent) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] space-y-4">
        <div className="p-4 bg-yellow-50 rounded-full">
          <AlertTriangle className="h-8 w-8 text-yellow-500" />
        </div>
        <h2 className="text-xl font-semibold text-gray-700">App Not Found</h2>
        <p className="text-muted-foreground text-center max-w-md">
          The application with ID <code className="bg-gray-100 px-1 rounded">{appId}</code> 
          is not registered in this version of the Dashboard.
        </p>
        <Button onClick={onExit} variant="outline">
          Return to MarketPlace
        </Button>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-300">
      <Suspense 
        fallback={
          <div className="flex flex-col items-center justify-center h-[50vh] space-y-4">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
            <p className="text-muted-foreground">Loading Application...</p>
          </div>
        }
      >
        {/* PASS THE SESSION ID DOWN */}
        <AppComponent sessionId={sessionId} setActiveView={setActiveView} />
      </Suspense>
    </div>
  );
}