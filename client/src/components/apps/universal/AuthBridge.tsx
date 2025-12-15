import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { CheckCircle2, Key, Loader2, ExternalLink, XCircle } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';

// 1. UPDATE INTERFACE to accept the new configuration object
interface AuthBridgeProps {
  label: string;
  providerConfig: {
      target_url: string;
      cookie_name: string;
      validation_url: string;
  };
  onConnect: (token: string) => void;
  isConnected: boolean;
}

export function AuthBridge({ label, providerConfig, onConnect, isConnected }: AuthBridgeProps) {
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    setIsAuthenticating(true);
    setError(null);

    try {
        // 2. DYNAMIC WINDOW CREATION
        // We use the URL from the config (e.g., https://www.linkedin.com/feed/)
        const authWindow = new WebviewWindow('auth-login', {
            url: providerConfig.target_url,
            title: `Log in to ${label}`,
            width: 500,
            height: 700,
            alwaysOnTop: true,
            focus: true,
        });

        // 3. POLL FOR SPECIFIC COOKIE
        const checkInterval = setInterval(async () => {
            try {
                // Call Rust with our specific parameters
                const cookie = await invoke<string>('extract_cookie', {
                    targetUrl: providerConfig.target_url,
                    cookieName: providerConfig.cookie_name
                });
                
                if (cookie) {
                    clearInterval(checkInterval);
                    await authWindow.close();
                    onConnect(cookie);
                    setIsAuthenticating(false);
                }
            } catch (err) {
                // "Not found yet" is normal, just keep waiting
            }
        }, 2000);

        // Handle Closure (User gave up)
        authWindow.once('tauri://close-requested', () => {
            clearInterval(checkInterval);
            setIsAuthenticating(false);
        });

    } catch (err) {
        console.error("Failed to launch auth window:", err);
        setError("Could not open login window.");
        setIsAuthenticating(false);
    }
  };

  const handleDisconnect = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`Are you sure you want to disconnect your ${label} account?`)) {
        onConnect('');
    }
  };

  // --- RENDER: CONNECTED STATE ---
  if (isConnected) {
    return (
      <div className="flex items-center gap-3 p-3 border border-green-200 bg-green-50/50 rounded-md text-green-900 transition-all animate-in fade-in">
        <div className="bg-green-100 p-1.5 rounded-full">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
        </div>
        <div className="flex-grow">
            <p className="font-semibold text-sm">Connected to {label}</p>
            <p className="text-xs text-green-700/80">Ready to automate</p>
        </div>
        <Button 
            variant="ghost" 
            size="sm" 
            className="text-xs h-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10" 
            onClick={handleDisconnect}
        >
            Disconnect
        </Button>
      </div>
    );
  }

  // --- RENDER: DISCONNECTED STATE ---
  return (
    <div className="space-y-2">
        <Button 
            variant="outline" 
            className="w-full justify-start gap-3 h-12 border-dashed border-2 hover:border-solid hover:border-primary/50 transition-all" 
            onClick={handleConnect}
            disabled={isAuthenticating}
        >
        {isAuthenticating ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : (
            <div className="bg-muted p-1 rounded-md">
                <Key className="h-4 w-4 text-muted-foreground" />
            </div>
        )}
        
        <div className="flex flex-col items-start">
            <span className="font-medium text-sm">
                {isAuthenticating ? 'Waiting for login...' : `Connect ${label}`}
            </span>
        </div>
        
        {!isAuthenticating && <ExternalLink className="h-4 w-4 ml-auto text-muted-foreground/50" />}
        </Button>

        {error && (
            <div className="flex items-center gap-2 text-xs text-destructive bg-destructive/5 p-2 rounded animate-in slide-in-from-top-1">
                <XCircle className="h-3 w-3" />
                {error}
            </div>
        )}
    </div>
  );
}