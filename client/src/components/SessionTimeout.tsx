import { useState, useEffect } from 'react';
import { useIdle } from '@/hooks/useIdle';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Clock } from 'lucide-react';

const WARNING_TIMEOUT = 40 * 60 * 1000; // 40 Minutes
const LOGOUT_BUFFER = 5 * 60 * 1000;    // 5 Minutes

export function SessionTimeout() {
  const { logout } = useAuth();
  
  // Destructure the 'reset' function
  const { isIdle, reset } = useIdle(WARNING_TIMEOUT);
  
  const [countdown, setCountdown] = useState(LOGOUT_BUFFER / 1000);

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isIdle) {
      interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            logout();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      // Reset countdown if user comes back
      setCountdown(LOGOUT_BUFFER / 1000);
    }

    return () => clearInterval(interval);
  }, [isIdle, logout]);

  if (!isIdle) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-300">
      <Card className="w-full max-w-md shadow-2xl border-yellow-500 border-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-yellow-600">
            <Clock className="h-6 w-6" />
            Session Expiring
          </CardTitle>
          <CardDescription className="text-base">
            You have been idle for a while. For your security, you will be logged out in:
          </CardDescription>
        </CardHeader>
        
        <div className="p-6 text-center">
          <span className="text-4xl font-bold font-mono text-foreground">
            {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, '0')}
          </span>
        </div>

        <CardFooter className="flex justify-end gap-2">
          <Button variant="destructive" onClick={() => logout()}>
            Log Out Now
          </Button>
          <Button 
            onClick={() => {
                // Call explicit reset here
                // This is the ONLY thing that will dismiss the modal now
                reset(); 
            }}
          >
            I'm Still Here
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}