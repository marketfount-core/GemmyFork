import { useContext } from 'react';
import { MarketPlaceContext } from '@/contexts/MarketPlaceContext';
import { AppLibrary } from './AppLibrary';
import { NewApps } from './NewApps';
import { PurchaseCredits } from './PurchaseCredits';

// 1. UPDATE INTERFACE
interface MarketPlaceViewProps {
  onLaunchApp: (app: { id: string; name: string }) => void;
}

export function MarketPlaceView({ onLaunchApp }: MarketPlaceViewProps) {
  const context = useContext(MarketPlaceContext);

  if (!context) {
    return <div>Loading MarketPlace...</div>;
  }

  const {
    availableApps, 
    downloadApp,   
    isLoading,
  } = context;

  if (isLoading) return <div className="p-4">Loading MarketPlace...</div>;
  
  return (
    <div className="space-y-12">
      <section>
        <h2 className="text-2xl font-semibold tracking-tight mb-4">
          App Library
        </h2>
        {/* 2. PASS OBJECT INSTEAD OF STRING */}
        <AppLibrary onLaunch={(app) => onLaunchApp({ id: app.id, name: app.name })} />
      </section>

      <section>
        <h2 className="text-2xl font-semibold tracking-tight mb-4">
          New Apps
        </h2>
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