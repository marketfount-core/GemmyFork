import { AppCard } from './AppCard';
import type { ApiApp } from '@/types/app.types';

// 1. DEFINE THE PROPS INTERFACE
interface NewAppsProps {
  apps: ApiApp[];
  onInstall: (app: ApiApp) => Promise<void>;
}

// 2. ACCEPT THE PROPS
export function NewApps({ apps, onInstall }: NewAppsProps) {
  // Handle empty state gracefully
  if (apps.length === 0) {
    return (
      <div className="p-8 border border-dashed rounded-md text-center">
        <p className="text-muted-foreground">
          No new apps available at the moment.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {apps.map((app) => (
        <AppCard
          key={app.id}
          app={app}
          status="available"
          onDownload={onInstall}
          onUninstall={() => {}} // Not needed for available apps
          // No onLaunch needed here
        />
      ))}
    </div>
  );
}