import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import type { AppInput } from '@/types/universal-app.types';

interface UniversalFormProps {
  inputs: AppInput[];
  values: Record<string, any>;
  onChange: (key: string, value: any) => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  submitLabel?: string;
}

export function UniversalForm({
  inputs,
  values,
  onChange,
  onSubmit,
  isSubmitting,
  submitLabel = 'Run Analysis',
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
            {input.type === 'text' || input.type === 'email' || input.type === 'number' ? (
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
              // Fallback for types we haven't built yet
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