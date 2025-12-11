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
// FIX 1: Import PaymentsService instead of StoreService
import { PaymentsService, ApiError } from '@/api-client';
import { Loader2, Zap, Lock } from 'lucide-react';

export function PurchaseCredits() {
  const [isLoading, setIsLoading] = useState<string | null>(null); // 'silver' | 'gold' | null
  const [error, setError] = useState<string | null>(null);

  const handlePurchase = async (type: 'silver' | 'gold') => {
    setIsLoading(type);
    setError(null);

    try {
      // FIX: Unwrap the requestBody. Pass the object directly.
      const response = await PaymentsService.createCheckoutSessionPaymentsCreateCheckoutSessionPost({
        product_type: type 
      });

      if (response.session_url) {
        window.location.href = response.session_url;
      }
    } catch (err: any) {
      console.error('Purchase failed:', err);
      let message = 'Failed to start purchase.';
      if (err.body?.detail) message = err.body.detail;
      setError(message);
      setIsLoading(null);
    }
  };

  return (
    <div className="space-y-4">
        {error && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
            {error}
          </div>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* SILVER CARD */}
            <Card className="border-blue-200 bg-blue-50/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-blue-700">
                    <Zap className="h-5 w-5 fill-blue-100" />
                    Silver Credits
                </CardTitle>
                <CardDescription>
                  Use Silver Credits to run powerful, agentic AI.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-blue-900">1000 Credits</div>
                <div className="text-sm text-blue-700 font-medium mt-1">$5.00</div>
              </CardContent>
              <CardFooter>
                <Button 
                    className="w-full bg-blue-600 hover:bg-blue-700" 
                    onClick={() => handlePurchase('silver')}
                    disabled={!!isLoading}
                >
                  {isLoading === 'silver' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Buy Silver'}
                </Button>
              </CardFooter>
            </Card>

            {/* GOLD CARD */}
            <Card className="border-yellow-200 bg-yellow-50/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-yellow-700">
                    <Lock className="h-5 w-5 fill-yellow-100" />
                    Gold Credits
                </CardTitle>
                <CardDescription>
                  Gold Credits unlock our Premium Partner Apps.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-yellow-900">20 Credits</div>
                <div className="text-sm text-yellow-700 font-medium mt-1">$5.00</div>
              </CardContent>
              <CardFooter>
                <Button 
                    className="w-full bg-yellow-600 hover:bg-yellow-700 text-white" 
                    onClick={() => handlePurchase('gold')}
                    disabled={!!isLoading}
                >
                  {isLoading === 'gold' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Buy Gold'}
                </Button>
              </CardFooter>
            </Card>
        </div>
    </div>
  );
}