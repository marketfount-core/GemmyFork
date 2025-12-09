import { Card, CardHeader, CardTitle, CardDescription, CardContent,
  CardFooter, } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, Lock, Check, Zap } from 'lucide-react';
import type { ApiApp, InstalledApp } from '@/types/app.types';
import { useState } from 'react';

interface AppCardProps {
  app: InstalledApp | ApiApp;
  status: 'installed' | 'available';
  onDownload: (app: ApiApp) => void;
  onUninstall: (app: InstalledApp) => void;
  onLaunch?: (app: InstalledApp) => void;
}

export function AppCard({ app, status, onDownload, onUninstall, onLaunch }: AppCardProps) {
  const [isBusy, setIsBusy] = useState(false);

  // Helper to cast correctly (ApiApp has price_gold, InstalledApp might not if old)
  const priceGold = (app as ApiApp).price_gold || 0;
  const isPremium = priceGold > 0;

  const handleDownload = async () => {
    setIsBusy(true);
    // Future: If isPremium, trigger "Buy" flow here
    await onDownload(app as ApiApp);
  };

  const handleUninstall = async () => {
    setIsBusy(true);
    await onUninstall(app as InstalledApp);
  };
  
  const handleLaunch = () => {
    if (onLaunch) onLaunch(app as InstalledApp);
  };

  return (
    <Card className="flex flex-col h-full relative overflow-hidden">
      {/* Partner Badge (Visual Polish) */}
      {(app as ApiApp).partner_id && (
         <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] px-2 py-1 rounded-bl-md font-bold uppercase tracking-wider">
            Partner App
         </div>
      )}

      <CardHeader>
        <div className="flex justify-between items-start">
            <CardTitle className="leading-tight">{app.name}</CardTitle>
        </div>
        <CardDescription className="line-clamp-3 h-[60px]">
          {app.description}
        </CardDescription>
      </CardHeader>
      
      <CardContent className="flex-grow space-y-2">
        <p className="text-xs text-muted-foreground">Version: {app.version}</p>
        
        {/* Price Tag */}
        {status === 'available' && isPremium && (
            <div className="flex items-center gap-1 text-yellow-600 font-semibold text-sm">
                <Lock className="h-3 w-3" />
                <span>{priceGold} Gold Credits</span>
            </div>
        )}
        {status === 'available' && !isPremium && (
            <div className="flex items-center gap-1 text-green-600 font-semibold text-sm">
                <Zap className="h-3 w-3" />
                <span>Free to Unlock</span>
            </div>
        )}
      </CardContent>

      <CardFooter>
        {status === 'available' ? (
          <Button 
            className={`w-full ${isPremium ? 'bg-yellow-600 hover:bg-yellow-700 text-white' : ''}`} 
            onClick={handleDownload} 
            disabled={isBusy}
          >
            {isBusy ? 'Processing...' : (isPremium ? `Unlock (${priceGold} Gold)` : 'Download')}
          </Button>
        ) : (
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
                <DropdownMenuItem onClick={handleUninstall} className="text-red-600">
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