import { Card, CardHeader, CardTitle, CardDescription, CardContent,
  CardFooter, } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, } from '@/components/ui/dropdown-menu';
import { MoreHorizontal } from 'lucide-react';
import type { ApiApp, InstalledApp } from '@/types/app.types';
import { useState } from 'react';

interface AppCardProps {
  app: InstalledApp | ApiApp;
  status: 'installed' | 'available';
  onDownload: (app: ApiApp) => void;
  onUninstall: (app: InstalledApp) => void;
  // 1. NEW PROP
  onLaunch?: (app: InstalledApp) => void;
}

export function AppCard({ app, status, onDownload, onUninstall, onLaunch }: AppCardProps) {
  const [isBusy, setIsBusy] = useState(false);

  const handleDownload = async () => {
    setIsBusy(true);
    await onDownload(app as ApiApp);
  };

  const handleUninstall = async () => {
    setIsBusy(true);
    await onUninstall(app as InstalledApp);
  };
  
  const handleLaunch = () => {
    // 2. CALL THE PROP
    if (onLaunch) {
        onLaunch(app as InstalledApp);
    }
  };

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle>{app.name}</CardTitle>
        <CardDescription className="line-clamp-3 h-[60px]">
          {app.description}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-grow">
        <p className="text-sm text-muted-foreground">Version: {app.version}</p>
      </CardContent>
      <CardFooter>
        {status === 'available' ? (
          <Button className="w-full" onClick={handleDownload} disabled={isBusy}>
            {isBusy ? 'Downloading...' : 'Download'}
          </Button>
        ) : (
          <div className="flex w-full space-x-2">
            {/* 3. ATTACH HANDLER */}
            <Button className="flex-grow" onClick={handleLaunch} disabled={isBusy}>
              Launch
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" disabled={isBusy}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={handleUninstall}
                  className="text-red-600"
                >
                  Uninstall
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}