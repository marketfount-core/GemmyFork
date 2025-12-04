import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Loader2, CheckCircle2, XCircle, Clock, Trash2, StopCircle 
} from 'lucide-react';
import type { Job } from '@/hooks/useJobManager';

// --- PROPS INTERFACE ---
// This defines what you need to provide to use this workspace
interface AppWorkspaceProps<InputType, ResultType> {
  // 1. The Title/Header Info
  title: string;
  cost: number;
  
  // 2. The Logic (from useJobManager)
  jobs: Job<InputType, ResultType>[];
  cancelJob: (id: string) => void;
  deleteJob: (id: string) => void;
  clearHistory: () => void;
  onSaveToHubs: (job: Job<InputType, ResultType>) => void;

  // 3. The Custom Parts (Render Props)
  renderInputForm: () => ReactNode; // Your custom form goes here
  renderResult: (result: ResultType) => ReactNode; // Your custom result view
  renderInputSummary: (input: InputType) => ReactNode; // Small text to show in history list
}

export function AppWorkspace<InputType, ResultType>({
  title,
  cost,
  jobs,
  cancelJob,
  deleteJob,
  clearHistory,
  onSaveToHubs,
  renderInputForm,
  renderResult,
  renderInputSummary,
}: AppWorkspaceProps<InputType, ResultType>) {

  // Standard Badge Helper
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
      
      {/* 1. INPUT SECTION (Standardized Wrapper) */}
      <div className="bg-card border rounded-lg p-6 shadow-sm shrink-0">
        <div className="flex items-center justify-between mb-4">
            <div>
                <h2 className="text-lg font-semibold">{title}</h2>
                <p className="text-sm text-muted-foreground">Cost: {cost} Credits</p>
            </div>
        </div>
        {/* Render the Custom Form here */}
        {renderInputForm()}
      </div>

      {/* 2. HISTORY SECTION (Standardized List) */}
      <div className="flex-1 overflow-hidden flex flex-col bg-card border rounded-lg shadow-sm">
        <div className="p-4 border-b bg-muted/20 flex justify-between items-center">
            <h3 className="font-semibold">Recent Activity</h3>
            {jobs.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearHistory} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="w-4 h-4 mr-2"/> Clear History
                </Button>
            )}
        </div>
        
        <div className="overflow-auto p-4 space-y-3">
            {jobs.length === 0 && (
                <div className="text-center py-10 text-muted-foreground">
                    No activity yet. Run your first job above!
                </div>
            )}

            {jobs.map(job => (
                <div key={job.id} className="border rounded-md p-4 flex flex-col gap-3 hover:bg-muted/10 transition-colors">
                    {/* Header Row */}
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            {getStatusBadge(job.status)}
                            {/* Render Custom Summary (e.g. "Bill Gates @ Microsoft") */}
                            {renderInputSummary(job.input)}
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground mr-2">
                                {new Date(job.createdAt).toLocaleTimeString()}
                            </span>
                            {/* Standard Delete Button */}
                            {(job.status === 'success' || job.status === 'failed' || job.status === 'cancelled') && (
                                <Button 
                                    variant="ghost" size="icon" 
                                    className="h-8 w-8 text-muted-foreground hover:text-destructive" 
                                    onClick={() => deleteJob(job.id)}
                                >
                                    <Trash2 className="w-4 h-4"/>
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Result Row (Custom Render) */}
                    {job.status === 'success' && job.result && (
                        <div className="bg-green-50/50 p-3 rounded text-sm text-green-900">
                            {renderResult(job.result)}
                        </div>
                    )}

                    {/* Error Row (Standard) */}
                    {job.status === 'failed' && (
                        <div className="bg-destructive/10 p-2 rounded text-sm text-destructive">
                            Error: {job.error}
                        </div>
                    )}

                    {/* Actions Row (Standard) */}
                    <div className="flex justify-end gap-2">
                        {(job.status === 'queued' || job.status === 'running') && (
                            <Button variant="destructive" size="sm" onClick={() => cancelJob(job.id)}>
                                Cancel Job
                            </Button>
                        )}
                        {job.status === 'success' && (
                            <Button variant="outline" size="sm" onClick={() => onSaveToHubs(job)}>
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