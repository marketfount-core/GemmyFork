import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { 
  Play, Loader2, CheckCircle2, XCircle, Clock, Trash2, StopCircle 
} from 'lucide-react';
import { AppsService, ApiError } from '../../api-client';
import { useJobManager } from '@/hooks/useJobManager';
import type { Job } from '@/hooks/useJobManager';
import { useSaveData } from '@/contexts/SaveDataContext';

interface ProfilerInput {
  fullName: string;
  company: string;
}

interface ProfilerResult {
  profile: {
    full_name: string;
    company: string;
    role: string;
    summary: string;
    key_insights: string[];
    email_guess: string;
  };
}

export function LeadProfiler({
  sessionId, 
  setActiveView,
}: {
  sessionId: string;
  setActiveView: (view: 'hubs') => void;
}) {
  // GET deleteJob FROM HOOK
  const { jobs, startJob, cancelJob, deleteJob, clearHistory } = useJobManager<ProfilerInput, ProfilerResult>(sessionId);
  const { setDataToSave } = useSaveData();
  
  const [formData, setFormData] = useState<ProfilerInput>({ fullName: '', company: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      await startJob(formData, () => 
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

  const handleSave = (job: Job<ProfilerInput, ProfilerResult>) => {
    if (!job.result) return;
    setDataToSave(job.result, { 
      leadName: job.input.fullName, 
      companyName: job.input.company 
    });
    setActiveView('hubs');
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'queued': return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800"><Clock className="w-3 h-3 mr-1"/> Queued</Badge>;
      case 'running': return <Badge variant="secondary" className="bg-blue-100 text-blue-800"><Loader2 className="w-3 h-3 mr-1 animate-spin"/> Processing</Badge>;
      case 'success': return <Badge variant="secondary" className="bg-green-100 text-green-800"><CheckCircle2 className="w-3 h-3 mr-1"/> Ready</Badge>;
      case 'failed': return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1"/> Failed</Badge>;
      case 'cancelled': return <Badge variant="outline" className="text-muted-foreground"><StopCircle className="w-3 h-3 mr-1"/> Cancelled</Badge>;
      default: return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col gap-6">
      
      {/* 1. INPUT SECTION */}
      <div className="bg-card border rounded-lg p-6 shadow-sm shrink-0">
        <div className="flex items-center justify-between mb-4">
            <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                    <Play className="h-5 w-5 text-primary" /> New Profile Analysis
                </h2>
                <p className="text-sm text-muted-foreground">Cost: 100 Credits</p>
            </div>
        </div>

        <form onSubmit={handleRun} className="flex items-end gap-4">
          <div className="flex-1 space-y-2">
            <Label>Lead Name</Label>
            <Input 
                placeholder="e.g. Satya Nadella" 
                value={formData.fullName}
                onChange={e => setFormData({...formData, fullName: e.target.value})}
                required 
                disabled={isSubmitting}
            />
          </div>
          <div className="flex-1 space-y-2">
            <Label>Company</Label>
            <Input 
                placeholder="e.g. Microsoft" 
                value={formData.company}
                onChange={e => setFormData({...formData, company: e.target.value})}
                required 
                disabled={isSubmitting}
            />
          </div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin"/> : 'Run Analysis'}
          </Button>
        </form>
        {formError && <p className="text-destructive text-sm mt-2">{formError}</p>}
      </div>

      {/* 2. HISTORY SECTION */}
      <div className="flex-1 overflow-hidden flex flex-col bg-card border rounded-lg shadow-sm">
        <div className="p-4 border-b bg-muted/20 flex justify-between items-center">
            <h3 className="font-semibold">Recent Profiles</h3>
            {jobs.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearHistory} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="w-4 h-4 mr-2"/> Clear History
                </Button>
            )}
        </div>
        
        <div className="overflow-auto p-4 space-y-3">
            {jobs.length === 0 && (
                <div className="text-center py-10 text-muted-foreground">
                    No profiles in history.
                </div>
            )}

            {jobs.map(job => (
                <div key={job.id} className="border rounded-md p-4 flex flex-col gap-3 hover:bg-muted/10 transition-colors">
                    {/* Header Row */}
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            {getStatusBadge(job.status)}
                            <span className="font-medium">{job.input.fullName}</span>
                            <span className="text-muted-foreground">@ {job.input.company}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground mr-2">
                                {new Date(job.createdAt).toLocaleTimeString()}
                            </span>
                            
                            {/* NEW: DELETE BUTTON (Only for inactive jobs) */}
                            {(job.status === 'success' || job.status === 'failed' || job.status === 'cancelled') && (
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-8 w-8 text-muted-foreground hover:text-destructive" 
                                    onClick={() => deleteJob(job.id)}
                                    title="Remove from list"
                                >
                                    <Trash2 className="w-4 h-4"/>
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Result Row */}
                    {job.status === 'success' && job.result && (
                        <div className="bg-green-50/50 p-3 rounded text-sm text-green-900 grid grid-cols-2 gap-4">
                            <div><span className="font-semibold">Role:</span> {job.result.profile.role}</div>
                            <div><span className="font-semibold">Email:</span> {job.result.profile.email_guess}</div>
                        </div>
                    )}

                    {/* Error Row */}
                    {job.status === 'failed' && (
                        <div className="bg-destructive/10 p-2 rounded text-sm text-destructive">
                            Error: {job.error}
                        </div>
                    )}

                    {/* Actions Row */}
                    <div className="flex justify-end gap-2">
                        {(job.status === 'queued' || job.status === 'running') && (
                            <Button variant="destructive" size="sm" onClick={() => cancelJob(job.id)}>
                                Cancel Job
                            </Button>
                        )}
                        {job.status === 'success' && (
                            <Button variant="outline" size="sm" onClick={() => handleSave(job)}>
                                Save to Hubs
                            </Button>
                        )}
                    </div>
                </div>
            ))}
        </div>
      </div>
    </div>
  );
}