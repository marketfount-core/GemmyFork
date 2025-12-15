import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import type { AppInput } from '@/types/universal-app.types';
import { AuthBridge } from './AuthBridge';
import { DynamicSelect } from './DynamicSelect';

interface UniversalFormProps {
  appId: string;
  inputs: AppInput[];
  values: Record<string, any>;
  onChange: (key: string, value: any) => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  submitLabel?: string;
}

export function UniversalForm({
  appId,
  inputs,
  values,
  onChange,
  onSubmit,
  isSubmitting,
  submitLabel = 'Run AI',
}: UniversalFormProps) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex items-end gap-4 flex-wrap">
        {inputs.map((input) => (
          <div key={input.key} className="flex-1 min-w-[200px] space-y-2">
            <Label htmlFor={input.key}>
              {input.label}
              {input.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
            
            {/* Render different input types based on definition */}
            {/* Case A: Auth Bridge */}
            {input.type === 'auth_bridge' ? (
              <AuthBridge
                label={input.label}
                // We pass the config object now
                providerConfig={input.provider_config!} 
                isConnected={!!values[input.key]}
                onConnect={(token) => onChange(input.key, token)}
              />
            ) : 
            /* Case B: Dynamic Select */
            input.type === 'dynamic_select' ? (
              <DynamicSelect
                appId={appId}
                label={input.label}
                value={values[input.key] || ''}
                onChange={(val) => onChange(input.key, val)}
                dataSource={input.data_source!}
                // Look up the value of the dependency field (e.g. the cookie)
                dependencyValue={input.dependency ? values[input.dependency] : undefined}
                disabled={isSubmitting}
              />
            ) :
            /* Case C: Standard Text Inputs */
            input.type === 'text' || input.type === 'email' || input.type === 'number' ? (
              <Input
                id={input.key}
                type={input.type}
                placeholder={input.placeholder}
                required={input.required}
                value={values[input.key] || ''}
                onChange={(e) => onChange(input.key, e.target.value)}
                disabled={isSubmitting}
              />
            ) : (
              /* Case D: Fallback */
              <div className="text-red-500 text-xs">Unsupported input type: {input.type}</div>
            )}
          </div>
        ))}
        
        <Button type="submit" disabled={isSubmitting} className="mb-0.5">
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : submitLabel}
        </Button>
      </div>
    </form>
  );
}