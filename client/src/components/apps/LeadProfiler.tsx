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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Play, CheckCircle2, AlertCircle } from 'lucide-react';
import { AppsService } from '../../api-client';
import { useAppJob } from '@/hooks/useAppJob';
import { useSaveData } from '@/contexts/SaveDataContext';

// Define the result shape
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
  sessionId, // <-- ACCEPT PROP
  setActiveView,
}: {
  sessionId: string; // <-- TYPE PROP
  setActiveView: (view: 'hubs') => void;
}) {
  // PASS SESSION ID TO HOOK
  const { runJob, status, result, error } = useAppJob<ProfilerResult>(sessionId);
  
  // 2. GET THE SAVE FUNCTION
  const { setDataToSave } = useSaveData();
  
  const [formData, setFormData] = useState({
    fullName: '',
    company: '',
  });

  const handleRun = async () => {
    await runJob(() => 
      AppsService.runLeadProfilerAppsLeadProfilerRunPost({
        lead_full_name: formData.fullName,
        company: formData.company,
      })
    );
  };

  // 3. RESTORE THE HAND-OFF LOGIC
  const handleSaveToHubs = async () => {
    if (result) {
      // Pack the data into the context so HubsView can see it
      setDataToSave(
        result,
        { 
          leadName: formData.fullName || 'profile', 
          companyName: formData.company || 'company' 
        }
      );
      // Now switch views
      setActiveView('hubs');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Play className="h-5 w-5 text-primary" />
            Lead Profiler
          </CardTitle>
          <CardDescription>
            Generate a comprehensive profile for any B2B lead.
            <br />
            <span className="font-medium text-yellow-600">
              Cost: 100 Silver Credits
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Lead Full Name</Label>
              <Input
                id="fullName"
                placeholder="e.g. Satya Nadella"
                value={formData.fullName}
                onChange={(e) =>
                  setFormData({ ...formData, fullName: e.target.value })
                }
                disabled={status === 'running'}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company">Company</Label>
              <Input
                id="company"
                placeholder="e.g. Microsoft"
                value={formData.company}
                onChange={(e) =>
                  setFormData({ ...formData, company: e.target.value })
                }
                disabled={status === 'running'}
              />
            </div>
          </div>

          {/* Error State */}
          {status === 'error' && (
            <div className="p-3 bg-destructive/10 text-destructive rounded-md flex items-center gap-2 text-sm">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          {/* Success State */}
          {status === 'success' && result && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-md space-y-2">
              <div className="flex items-center gap-2 text-green-700 font-semibold">
                <CheckCircle2 className="h-5 w-5" />
                Profile Generated
              </div>
              <div className="text-sm text-green-800">
                <p><strong>Role:</strong> {result.profile.role}</p>
                <p><strong>Email Guess:</strong> {result.profile.email_guess}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-2"
                onClick={handleSaveToHubs}
              >
                Save to Hubs
              </Button>
            </div>
          )}
        </CardContent>
        <CardFooter>
          <Button
            className="w-full"
            onClick={handleRun}
            disabled={
              status === 'running' || !formData.fullName || !formData.company
            }
          >
            {status === 'running' ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              'Run Analysis'
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}