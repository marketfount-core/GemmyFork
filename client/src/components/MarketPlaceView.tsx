// client/src/components/MarketPlaceView.tsx
import { useContext } from 'react';
import { MarketPlaceContext } from '@/contexts/MarketPlaceContext';
import { AppLibrary } from './AppLibrary';
import { NewApps } from './NewApps';
import { PurchaseCredits } from './PurchaseCredits'; // <-- NEW IMPORT

export function MarketPlaceView() {
  const context = useContext(MarketPlaceContext);

  if (!context) {
    return <div>Loading MarketPlace...</div>;
  }

  const {
    libraryApps,
    newApps,
    handleInstall,
    handleUninstall,
    handleLaunch,
  } = context;

  // Show loading state
  if (context.isLoading) {
    return <div className="p-4">Loading MarketPlace...</div>;
  }

  // Show error state
  if (context.error) {
    return (
      <div className="p-4 text-destructive">
        Error loading MarketPlace: {context.error}
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {/* --- SECTION 1: APP LIBRARY --- */}
      <section>
        <h2 className="text-2xl font-semibold tracking-tight mb-4">
          App Library
        </h2>
        <AppLibrary
          apps={libraryApps}
          onLaunch={handleLaunch}
          onUninstall={handleUninstall}
        />
      </section>

      {/* --- SECTION 2: NEW APPS --- */}
      <section>
        <h2 className="text-2xl font-semibold tracking-tight mb-4">
          New Apps
        </h2>
        <NewApps apps={newApps} onInstall={handleInstall} />
      </section>

      {/* --- SECTION 3: PURCHASE CREDITS (NEW) --- */}
      <section>
        <h2 className="text-2xl font-semibold tracking-tight mb-4">
          Manage Credits
        </h2>
        <PurchaseCredits />
      </section>
    </div>
  );
}