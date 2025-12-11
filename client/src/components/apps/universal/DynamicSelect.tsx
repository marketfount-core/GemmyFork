import { useState, useEffect } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { AppsService, OpenAPI } from '@/api-client';

interface DynamicSelectProps {
  appId: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  dataSource: { endpoint: string; method: string };
  dependencyValue?: string; // e.g. The LinkedIn Cookie
  disabled?: boolean;
}

export function DynamicSelect({ appId, label, value, onChange, dataSource, dependencyValue, disabled }: DynamicSelectProps) {
  const { accessToken } = useAuth();
  const [options, setOptions] = useState<{ label: string; value: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch options when the component mounts OR when the dependency (cookie) changes
  useEffect(() => {
    // If dependency is required but missing, wait.
    if (dependencyValue === undefined && dataSource.endpoint.includes('{{')) return; // Basic check, or just rely on parent

    const fetchOptions = async () => {
      setIsLoading(true);
      setError(null);

      try {
        
        // We use the generated service (once synced)
        const response = await AppsService.proxyAppHelperAppsProxyHelperPost({
            app_id: appId,
            target_url: dataSource.endpoint,
            context: { cookie: dependencyValue }
        });
        
        // Validate response format
        if (Array.isArray(response)) {
            setOptions(response);
        } else {
            throw new Error("Invalid response from partner");
        }

      } catch (err) {
        console.error("Failed to fetch dynamic options:", err);
        setError("Failed to load options.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchOptions();
  }, [appId, dataSource, dependencyValue]);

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
            disabled={disabled || isLoading}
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