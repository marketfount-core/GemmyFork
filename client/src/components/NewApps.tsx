import { useMarketPlace } from '@/contexts/MarketPlaceContext';
import { AppCard } from './AppCard';

export function NewApps() {
  // --- GET THE downloadApp FUNCTION ---
  const { availableApps, downloadApp } = useMarketPlace();

  if (availableApps.length === 0) {
    return (
      <p className="text-muted-foreground">
        There are no new apps available for you at this time.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {availableApps.map((app) => (
        <AppCard
          key={app.id}
          app={app}
          status="available"
          onDownload={downloadApp} // --- PASS downloadApp TO THE CARD ---
          onUninstall={() => {}} // Not needed for available apps
        />
      ))}
    </div>
  );
}