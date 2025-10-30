import { useMarketPlace } from '@/contexts/MarketPlaceContext';
import { AppCard } from './AppCard';

export function AppLibrary() {
  // --- GET THE unistallApp FUNCTION ---
  const { installedApps, uninstallApp } = useMarketPlace();

  if (installedApps.length === 0) {
    return (
      <p className="text-muted-foreground">
        You have no apps installed.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {installedApps.map((app) => (
        <AppCard
          key={app.id}
          app={app}
          status="installed"
          onUninstall={uninstallApp} // --- PASS UNINSTALL TO THE CARD ---
          onDownload={() => {}} // Not needed for installed apps
        />
      ))}
    </div>
  );
}