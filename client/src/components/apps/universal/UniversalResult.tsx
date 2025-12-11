import type { AppOutput } from '@/types/universal-app.types';
import { Globe, Link as LinkIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

// --- CUSTOM BRAND ICONS (To replace deprecated Lucide icons) ---
const Icons = {
  LinkedIn: (props: any) => (
    <svg role="img" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
    </svg>
  ),
  Twitter: (props: any) => ( // X Logo
    <svg role="img" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  ),
  Facebook: (props: any) => (
    <svg role="img" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036c-2.148 0-2.797 1.606-2.797 4.16v1.812h3.761l-.641 3.667h-3.12v7.98H9.101Z" />
    </svg>
  ),
  Instagram: (props: any) => (
    <svg role="img" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
    </svg>
  ),
  YouTube: (props: any) => (
    <svg role="img" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  )
};

interface UniversalResultProps {
  outputs: AppOutput[];
  result: any; 
}

const getValue = (obj: any, path: string) => {
  if (!obj) return undefined;
  return path.split('.').reduce((o, i) => (o ? o[i] : undefined), obj);
};

export function UniversalResult({ outputs, result }: UniversalResultProps) {
  if (!result) return <div className="text-muted-foreground italic">No result data.</div>;

  return (
    <div className="space-y-6">
      {outputs.map((output, index) => {
        const value = getValue(result, output.key);
        
        if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
            return null;
        }

        // --- 1. KEY-VALUE ---
        if (output.type === 'key-value') {
          return (
            <div key={index} className="flex flex-col border-b pb-2 last:border-0 last:pb-0">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
                {output.label}
              </span>
              <span className="font-medium text-base text-foreground">
                {String(value)}
              </span>
            </div>
          );
        }

        // --- 2. TEXT BLOCK ---
        if (output.type === 'text-block') {
          return (
            <div key={index} className="space-y-1">
              {output.label && (
                <h4 className="font-semibold text-sm text-primary flex items-center gap-2">
                    {output.label}
                </h4>
              )}
              <div className="text-sm leading-relaxed whitespace-pre-wrap bg-white/50 p-3 rounded-md border text-foreground">
                {String(value)}
              </div>
            </div>
          );
        }

        // --- 3. LIST ---
        if (output.type === 'list' && Array.isArray(value)) {
            return (
                <div key={index} className="space-y-2">
                    {output.label && <h4 className="font-semibold text-sm text-primary">{output.label}</h4>}
                    <ul className="grid gap-2">
                        {value.map((item: any, idx: number) => (
                            <li key={idx} className="text-sm flex items-start gap-2 bg-white/50 p-2 rounded border">
                                <span className="text-primary mt-1">•</span>
                                <span>{String(item)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )
        }

        // --- 4. SOCIAL LINKS (Using custom Icons) ---
        if (output.type === 'social-links') {
            const links = value as any;
            if (typeof links !== 'object') return null;

            return (
                <div key={index} className="p-3 bg-white/60 rounded-lg border flex flex-col gap-2">
                    {output.label && <h4 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">{output.label}</h4>}
                    <div className="flex flex-wrap gap-2">
                        {links.linkedin_url && <SocialButton href={links.linkedin_url} icon={<Icons.LinkedIn className="w-4 h-4"/>} label="LinkedIn" />}
                        {links.twitter_url && <SocialButton href={links.twitter_url} icon={<Icons.Twitter className="w-4 h-4"/>} label="X / Twitter" />}
                        {links.facebook_url && <SocialButton href={links.facebook_url} icon={<Icons.Facebook className="w-4 h-4"/>} label="Facebook" />}
                        {links.instagram_url && <SocialButton href={links.instagram_url} icon={<Icons.Instagram className="w-4 h-4"/>} label="Instagram" />}
                        {links.youtube_url && <SocialButton href={links.youtube_url} icon={<Icons.YouTube className="w-4 h-4"/>} label="YouTube" />}
                        {links.company_url && <SocialButton href={links.company_url} icon={<Globe className="w-4 h-4"/>} label="Website" />}
                    </div>
                </div>
            );
        }

        // --- 5. SIMPLE LINK ---
        if (output.type === 'link') {
             return (
                <div key={index} className="flex flex-col">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
                        {output.label}
                    </span>
                    <a href={String(value)} target="_blank" rel="noreferrer" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                        {String(value)} <LinkIcon className="w-3 h-3" />
                    </a>
                </div>
             );
        }

        return null;
      })}
    </div>
  );
}

function SocialButton({ href, icon, label }: { href: string, icon: React.ReactNode, label: string }) {
    if (!href || href === 'N/A' || href === 'Unknown' || href.toLowerCase().includes('not found')) return null;
    return (
        <a href={href} target="_blank" rel="noopener noreferrer" title={label}>
            <Button variant="outline" size="sm" className="h-8 gap-2 bg-white hover:bg-blue-50 hover:text-blue-600 border-slate-200">
                {icon}
                <span className="hidden sm:inline-block text-xs">{label}</span>
            </Button>
        </a>
    );
}