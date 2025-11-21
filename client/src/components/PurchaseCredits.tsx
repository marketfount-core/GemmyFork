import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Coins, Loader2 } from 'lucide-react';

// This import will now work correctly
import { PaymentsService } from '@/api-client';

// This import is also correct
import { ApiError } from '@/api-client/core/ApiError';

export function PurchaseCredits() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePurchase = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Auth is handled globally by our AuthContext,
      // so we just call the service directly.
      
      // This function will now be found
      const response = await PaymentsService.createCheckoutSession({});

      // On success, redirect the user to Stripe
      if (response.session_url) {
        window.location.href = response.session_url;
      }
    } catch (err) {
      console.error('Purchase initiation failed:', err);
      let message = 'Failed to start purchase. Please try again.';

      if (err instanceof ApiError) {
        message = (err.body as any)?.detail || message;
      } else if (err instanceof Error) {
        message = err.message;
      }

      setError(message);
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Buy Silver Credits</CardTitle>
        <CardDescription>
          Purchase credits to use on MarketFount Dynamics apps.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-4 border rounded-md">
          <div>
            <p className="font-semibold">100 Silver Credits</p>
            <p className="text-sm text-muted-foreground">$5.00</p>
          </div>
          <Coins className="h-8 w-8 text-yellow-500" />
        </div>
        {error && (
          <p className="text-sm text-destructive font-medium">{error}</p>
        )}
      </CardContent>
      <CardFooter>
        <Button
          className="w-full"
          onClick={handlePurchase}
          disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            'Purchase for $5.00'
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}