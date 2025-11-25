import { useMarketPlace } from '@/contexts/MarketPlaceContext';
import { AppCard } from './AppCard';
import type { InstalledApp } from '@/types/app.types';

// 1. DEFINE PROPS
interface AppLibraryProps {
  onLaunch: (app: InstalledApp) => void;
}

export function AppLibrary({ onLaunch }: AppLibraryProps) {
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
          onUninstall={uninstallApp}
          onDownload={() => {}}
          // 2. PASS THE PROP
          onLaunch={onLaunch}
        />
      ))}
    </div>
  );
}