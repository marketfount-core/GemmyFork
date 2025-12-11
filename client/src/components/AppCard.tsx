import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { MoreHorizontal, Lock, Zap, AlertCircle } from 'lucide-react';
import type { ApiApp, InstalledApp } from '@/types/app.types';
import { useUser } from '@/contexts/UserContext';

interface AppCardProps {
  app: InstalledApp | ApiApp;
  status: 'installed' | 'available';
  onDownload: (app: ApiApp) => Promise<void>; // Ensure this returns a promise for async handling
  onUninstall: (app: InstalledApp) => void;
  onLaunch?: (app: InstalledApp) => void;
}

export function AppCard({ app, status, onDownload, onUninstall, onLaunch }: AppCardProps) {
  const { profile } = useUser();
  const [isBusy, setIsBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const priceGold = (app as ApiApp).price_gold || 0;
  const isPremium = priceGold > 0;
  const userBalance = profile?.gold_credits || 0;
  const canAfford = userBalance >= priceGold;

  // Triggered when "Download/Unlock" is clicked
  const handleDownloadClick = () => {
    setError(null);
    if (isPremium) {
      // Show confirmation if it costs money
      setShowConfirm(true);
    } else {
      // Just download if free
      performDownload();
    }
  };

  // The actual action
  const performDownload = async () => {
    setIsBusy(true);
    setError(null);
    setShowConfirm(false); // Close modal if open

    try {
      await onDownload(app as ApiApp);
    } catch (err: any) {
      console.error("Download failed:", err);
      // Extract nice error message
      const msg = err.body?.detail || err.message || "Failed to download app.";
      setError(msg);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUninstall = async () => {
    setIsBusy(true);
    await onUninstall(app as InstalledApp);
    setIsBusy(false);
  };
  
  const handleLaunch = () => {
    if (onLaunch) onLaunch(app as InstalledApp);
  };

  return (
    <>
      <Card className="flex flex-col h-full relative overflow-hidden">
        {/* Partner Badge */}
        {(app as ApiApp).partner_id && (
           <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] px-2 py-1 rounded-bl-md font-bold uppercase tracking-wider shadow-sm">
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

          {/* Inline Error Message */}
          {error && (
            <div className="text-xs text-destructive flex items-center gap-1 bg-destructive/10 p-1 rounded">
                <AlertCircle className="h-3 w-3" />
                {error}
            </div>
          )}
        </CardContent>

        <CardFooter>
          {status === 'available' ? (
            <Button 
              className={`w-full ${isPremium ? 'bg-yellow-600 hover:bg-yellow-700 text-white' : ''}`} 
              onClick={handleDownloadClick} 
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

      {/* Confirmation Modal */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unlock {app.name}?</AlertDialogTitle>
            {/* ADD asChild HERE */}
            <AlertDialogDescription asChild>
              {/* WRAP CONTENT IN A DIV */}
              <div className="space-y-3 text-sm text-muted-foreground">
                  <p>
                    This is a Premium Partner App. Unlocking it will deduct <strong>{priceGold} Gold Credits</strong> from your account.
                  </p>
                  <div className="flex items-center justify-between bg-muted/50 p-3 rounded-md">
                    <span>Your Balance:</span>
                    <span className={`font-bold ${canAfford ? 'text-green-600' : 'text-destructive'}`}>
                        {userBalance} Gold
                    </span>
                  </div>
                  {!canAfford && (
                      <p className="text-destructive font-medium">
                          You do not have enough credits to unlock this app.
                      </p>
                  )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBusy}>Cancel</AlertDialogCancel>
            
            {canAfford ? (
                // OPTION A: If they have money -> Confirm Button
                <AlertDialogAction 
                    onClick={(e) => {
                        e.preventDefault(); 
                        performDownload();
                    }} 
                    disabled={isBusy}
                    className="bg-yellow-600 hover:bg-yellow-700 text-white"
                >
                  {isBusy ? 'Unlocking...' : 'Confirm Purchase'}
                </AlertDialogAction>
            ) : (
                // OPTION B: If they are broke -> "Buy Gold" Button
                <AlertDialogAction
                    className="bg-green-600 hover:bg-green-700 text-white"
                    onClick={() => {
                        // Scroll to the bottom of the page where "Manage Credits" is
                        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                        setShowConfirm(false);
                    }}
                >
                    Buy Gold Credits
                </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}