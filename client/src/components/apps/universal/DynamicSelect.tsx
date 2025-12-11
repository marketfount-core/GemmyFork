import { useState, useEffect } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { OpenAPI } from '@/api-client';

interface DynamicSelectProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  dataSource: { endpoint: string; method: string };
  dependencyValue?: string; // e.g. The LinkedIn Cookie
  disabled?: boolean;
}

export function DynamicSelect({ label, value, onChange, dataSource, dependencyValue, disabled }: DynamicSelectProps) {
  const { accessToken } = useAuth();
  const [options, setOptions] = useState<{ label: string; value: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch options when the component mounts OR when the dependency (cookie) changes
  useEffect(() => {
    // If this field depends on another (like a cookie), don't fetch until we have it.
    if (!dependencyValue) return;

    const fetchOptions = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // We use the same Proxy logic: Client -> Your Server -> Partner Helper Webhook
        // But for "Helper" endpoints, we usually hit a dedicated route on your server 
        // to proxy this specific fetch safely.
        // For MVP, we can reuse the generic "Run" endpoint logic or a dedicated "Proxy" endpoint.
        
        // SIMPLIFICATION FOR MVP: 
        // We will assume your server has a generic proxy endpoint for this, 
        // OR we just simulate the fetch if we haven't built the "Helper Proxy" backend yet.
        
        // Let's assume we hit: POST /api/apps/proxy-helper
        const baseUrl = OpenAPI.BASE || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
        
        // Construct the payload for the helper
        const payload = {
            target_url: dataSource.endpoint, // The Partner's URL
            context: dependencyValue // The Cookie/Key
        };

        // Note: We need to build this endpoint on the server if it doesn't exist.
        // For now, let's just log it to prove the UI logic works.
        console.log(`[DynamicSelect] Fetching from ${dataSource.endpoint} using context:`, dependencyValue);
        
        // Simulate Network Delay & Response
        await new Promise(r => setTimeout(r, 1500));
        
        // Mock Response (Doug's server would return this)
        const mockResponse = [
            { label: "Personal Profile", value: "urn:li:person:123" },
            { label: "MarketFount Page", value: "urn:li:company:456" }
        ];
        
        setOptions(mockResponse);

      } catch (err) {
        console.error("Failed to fetch dynamic options:", err);
        setError("Failed to load options.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchOptions();
  }, [dataSource, dependencyValue]);

  return (
    <div className="space-y-2">
      {error ? (
        <div className="text-xs text-destructive flex items-center gap-1">
            <AlertCircle className="h-3 w-3" /> {error}
        </div>
      ) : (
        <Select 
            value={value} 
            onValueChange={onChange} 
            disabled={disabled || isLoading || !dependencyValue}
        >
        <SelectTrigger>
            <SelectValue placeholder={isLoading ? "Loading options..." : `Select ${label}`} />
            {isLoading && <Loader2 className="h-4 w-4 animate-spin opacity-50 ml-2" />}
        </SelectTrigger>
        <SelectContent>
            {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
            </SelectItem>
            ))}
        </SelectContent>
        </Select>
      )}
    </div>
  );
}