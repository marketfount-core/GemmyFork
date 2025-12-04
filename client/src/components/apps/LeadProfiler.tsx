import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
import { AppsService, ApiError } from '../../api-client';
import { useJobManager } from '@/hooks/useJobManager';
import { useSaveData } from '@/contexts/SaveDataContext';
import { AppWorkspace } from './shared/AppWorkspace'; // Import the new workspace

// --- TYPES ---
interface ProfilerInput { fullName: string; company: string; }
interface ProfilerResult { 
  profile: { 
    full_name: string; company: string; role: string; 
    summary: string; key_insights: string[]; email_guess: string; 
  }; 
}

export function LeadProfiler({ sessionId, setActiveView }: { sessionId: string; setActiveView: (view: 'hubs') => void; }) {
  // 1. USE MANAGER
  const manager = useJobManager<ProfilerInput, ProfilerResult>(sessionId);
  const { setDataToSave } = useSaveData();
  
  // 2. LOCAL FORM STATE
  const [formData, setFormData] = useState<ProfilerInput>({ fullName: '', company: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // 3. HANDLERS
  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);
    try {
      await manager.startJob(formData, () => 
        AppsService.runLeadProfilerAppsLeadProfilerRunPost({
          lead_full_name: formData.fullName,
          company: formData.company,
        })
      );
      setFormData({ fullName: '', company: '' });
    } catch (err) {
      let msg = 'Failed to start.';
      if (err instanceof ApiError) msg = (err.body as any)?.detail || msg;
      setFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveToHubs = (job: any) => {
    if (!job.result) return;
    setDataToSave(job.result, { leadName: job.input.fullName, companyName: job.input.company });
    setActiveView('hubs');
  };

  // 4. RENDER WITH WORKSPACE
  return (
    <AppWorkspace
      title="Lead Profiler"
      cost={100}
      jobs={manager.jobs}
      cancelJob={manager.cancelJob}
      deleteJob={manager.deleteJob}
      clearHistory={manager.clearHistory}
      onSaveToHubs={handleSaveToHubs}
      
      // A. The Input Form
      renderInputForm={() => (
        <>
          <form onSubmit={handleRun} className="flex items-end gap-4">
            <div className="flex-1 space-y-2">
              <Label>Lead Name</Label>
              <Input placeholder="e.g. Satya Nadella" value={formData.fullName} 
                     onChange={e => setFormData({...formData, fullName: e.target.value})} required disabled={isSubmitting}/>
            </div>
            <div className="flex-1 space-y-2">
              <Label>Company</Label>
              <Input placeholder="e.g. Microsoft" value={formData.company} 
                     onChange={e => setFormData({...formData, company: e.target.value})} required disabled={isSubmitting}/>
            </div>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin"/> : 'Run Analysis'}
            </Button>
          </form>
          {formError && <p className="text-destructive text-sm mt-2">{formError}</p>}
        </>
      )}

      // B. The Result Card (Inside history list)
      renderResult={(result) => (
        <div className="grid grid-cols-2 gap-4">
            <div><span className="font-semibold">Role:</span> {result.profile.role}</div>
            <div><span className="font-semibold">Email:</span> {result.profile.email_guess}</div>
        </div>
      )}

      // C. The Summary Line (e.g. "Satya Nadella @ Microsoft")
      renderInputSummary={(input) => (
        <>
          <span className="font-medium">{input.fullName}</span>
          <span className="text-muted-foreground">@ {input.company}</span>
        </>
      )}
    />
  );
}