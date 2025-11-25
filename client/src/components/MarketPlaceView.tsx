import { useContext } from 'react';
import { MarketPlaceContext } from '@/contexts/MarketPlaceContext';
import { AppLibrary } from './AppLibrary';
import { NewApps } from './NewApps';
import { PurchaseCredits } from './PurchaseCredits';

// 1. DEFINE PROPS
interface MarketPlaceViewProps {
  onLaunchApp: (appName: string) => void;
}

export function MarketPlaceView({ onLaunchApp }: MarketPlaceViewProps) {
  const context = useContext(MarketPlaceContext);

  if (!context) {
    return <div>Loading MarketPlace...</div>;
  }

  // --- FIX: DESTRUCTURE CORRECT NAMES ---
  const {
    availableApps, // Was 'newApps'
    downloadApp,   // Was 'handleInstall'
    isLoading,
    // Note: 'installedApps' is used directly by AppLibrary via context, 
    // so we don't strictly need it here, but we can keep it if needed.
  } = context;

  if (isLoading) return <div className="p-4">Loading MarketPlace...</div>;
  
  // We removed the context.error check because the current provider 
  // logs errors to console instead of exposing them.

  return (
    <div className="space-y-12">
      <section>
        <h2 className="text-2xl font-semibold tracking-tight mb-4">
          App Library
        </h2>
        {/* AppLibrary gets its data from Context, but needs the launch handler */}
        <AppLibrary onLaunch={(app) => onLaunchApp(app.name)} />
      </section>

      <section>
        <h2 className="text-2xl font-semibold tracking-tight mb-4">
          New Apps
        </h2>
        {/* Pass the CORRECT variables to NewApps */}
        <NewApps apps={availableApps} onInstall={downloadApp} />
      </section>

      <section>
        <h2 className="text-2xl font-semibold tracking-tight mb-4">
          Manage Credits
        </h2>
        <PurchaseCredits />
      </section>
    </div>
  );
}