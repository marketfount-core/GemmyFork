import { Card, CardHeader, CardTitle, CardDescription, CardContent,
  CardFooter, } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, } from '@/components/ui/dropdown-menu';
import { MoreHorizontal } from 'lucide-react'; // Icon for the "..." menu
import type { ApiApp, InstalledApp } from '@/types/app.types';
import { useState } from 'react';

// --- UPDATE PROPS ---
interface AppCardProps {
  app: InstalledApp | ApiApp;
  status: 'installed' | 'available';
  onDownload: (app: ApiApp) => void;
  onUninstall: (app: InstalledApp) => void;
}

export function AppCard({ app, status, onDownload, onUninstall }: AppCardProps) {
  const [isBusy, setIsBusy] = useState(false); // To disable buttons during action

  // --- CREATE HANDLERS ---
  const handleDownload = async () => {
    setIsBusy(true);
    await onDownload(app as ApiApp);
    // No need to setIsBusy(false) as the card will move
  };

  const handleUninstall = async () => {
    setIsBusy(true);
    await onUninstall(app as InstalledApp);
    // No need to setIsBusy(false) as the card will move
  };
  
  const handleLaunch = () => {
    console.log('Launching app (not implemented):', app.name);
    // We will implement this in a future phase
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
        {/* --- ADD CONDITIONAL BUTTON LOGIC --- */}
        {status === 'available' ? (
          // "Available" card has one simple button
          <Button className="w-full" onClick={handleDownload} disabled={isBusy}>
            {isBusy ? 'Downloading...' : 'Download'}
          </Button>
        ) : (
          // "Installed" card has a split-button
          <div className="flex w-full space-x-2">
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