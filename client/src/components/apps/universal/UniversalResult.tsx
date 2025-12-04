import type { AppOutput } from '@/types/universal-app.types';

interface UniversalResultProps {
  outputs: AppOutput[];
  result: any; // The raw JSON result from the backend
}

// Helper to safely dig into nested objects (e.g. "profile.role")
const getValue = (obj: any, path: string) => {
  return path.split('.').reduce((o, i) => (o ? o[i] : undefined), obj);
};

export function UniversalResult({ outputs, result }: UniversalResultProps) {
  if (!result) return null;

  return (
    <div className="space-y-4">
      {outputs.map((output) => {
        const value = getValue(result, output.key);
        if (!value) return null;

        // --- RENDER BLOCK: Key-Value ---
        if (output.type === 'key-value') {
          return (
            <div key={output.key} className="flex flex-col">
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                {output.label}
              </span>
              <span className="font-medium text-green-900">{String(value)}</span>
            </div>
          );
        }

        // --- RENDER BLOCK: Text Block ---
        if (output.type === 'text-block') {
          return (
            <div key={output.key} className="mt-2">
              {output.label && (
                <h4 className="font-semibold text-sm mb-1">{output.label}</h4>
              )}
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{String(value)}</p>
            </div>
          );
        }

        // --- RENDER BLOCK: List ---
        if (output.type === 'list' && Array.isArray(value)) {
            return (
                <div key={output.key} className="mt-2">
                    {output.label && <h4 className="font-semibold text-sm mb-1">{output.label}</h4>}
                    <ul className="list-disc list-inside text-sm space-y-1">
                        {value.map((item: any, idx: number) => (
                            <li key={idx}>{String(item)}</li>
                        ))}
                    </ul>
                </div>
            )
        }

        return null;
      })}
    </div>
  );
}