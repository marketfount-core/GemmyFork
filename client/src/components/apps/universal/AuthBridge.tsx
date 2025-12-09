import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { CheckCircle2, Key, Loader2, ExternalLink, XCircle } from 'lucide-react';

interface AuthBridgeProps {
  provider: string; // e.g., 'linkedin', 'google'
  label: string;
  onConnect: (token: string) => void;
  isConnected: boolean;
}

export function AuthBridge({ provider, label, onConnect, isConnected }: AuthBridgeProps) {
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    setIsAuthenticating(true);
    setError(null);

    // 1. Configuration Strategy
    // In a future update, this configuration could move to a separate config file
    // to support more providers dynamically.
    let loginUrl = '';
    
    switch (provider) {
        case 'linkedin':
            loginUrl = 'https://www.linkedin.com/login';
            break;
        default:
            setError(`Provider '${provider}' is not currently supported.`);
            setIsAuthenticating(false);
            return;
    }

    try {
        // 2. Open the Secure Auth Window
        // This isolates the login session from the main app context.
        const authWindow = new WebviewWindow('auth-bridge', {
            url: loginUrl,
            title: `Connect ${label}`,
            width: 800,
            height: 600,
            alwaysOnTop: true,
            focus: true,
        });

        // 3. Monitor for Closure
        // If the user closes the window manually, we reset the state.
        authWindow.once('tauri://close-requested', () => {
            setIsAuthenticating(false);
        });

        // 4. Capture the Session (Simulation for MVP)
        // CRITICAL NOTE: In the full production release, this block will be replaced
        // by a call to the Rust backend (e.g., `invoke('get_cookie', { domain: 'linkedin.com' })`)
        // to securely extract the HttpOnly cookies.
        //
        // For this Concierge MVP phase, we simulate a successful login after a delay
        // to allow the user to perform the manual login in the pop-up.
        
        const CHECK_INTERVAL_MS = 5000; // Check every 5 seconds
        const MAX_ATTEMPTS = 12; // Timeout after 1 minute

        let attempts = 0;
        const checkInterval = setInterval(async () => {
            attempts++;
            
            // In a real scenario, we would check if the window URL has redirected to the feed
            // or if the cookie store has the 'li_at' cookie.
            // Here we assume success if the window is still open after user interaction time.
            
            // SIMULATION: If we were real, we'd grab the token here.
            // We generate a secure-looking placeholder token to prove the data flow works.
            const mockToken = `li_at_secure_${crypto.randomUUID()}`;
            
            if (mockToken) {
                clearInterval(checkInterval);
                await authWindow.close();
                onConnect(mockToken);
                setIsAuthenticating(false);
            } else if (attempts >= MAX_ATTEMPTS) {
                clearInterval(checkInterval);
                await authWindow.close();
                setError("Authentication timed out. Please try again.");
                setIsAuthenticating(false);
            }
        }, CHECK_INTERVAL_MS);

    } catch (err) {
        console.error("Failed to open auth window:", err);
        setError("Failed to launch authentication window.");
        setIsAuthenticating(false);
    }
  };

  const handleDisconnect = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent bubbling issues
    if (window.confirm(`Are you sure you want to disconnect your ${label} account?`)) {
        onConnect(''); // Clear the token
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
                {isAuthenticating ? 'Connecting...' : `Connect ${label}`}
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