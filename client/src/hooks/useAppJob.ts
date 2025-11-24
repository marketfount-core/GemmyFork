import { useState, useEffect, useCallback } from 'react';
import { useUser } from '@/contexts/UserContext';
import { AppsService, ApiError } from '@/api-client';

// Define what we expect the "Start" function to return
interface StartJobResponse {
  job_id: string;
  status: string;
}

// The Hook
export function useAppJob<ResultType>() {
  // Access the global user profile refresher
  const { refreshProfile } = useUser();

  // State for the UI
  const [status, setStatus] = useState<'idle' | 'running' | 'success' | 'error'>('idle');
  const [jobId, setJobId] = useState<string | null>(null);
  const [result, setResult] = useState<ResultType | null>(null);
  const [error, setError] = useState<string | null>(null);

  // THE POLLING ENGINE
  useEffect(() => {
    let pollInterval: NodeJS.Timeout;

    if (status === 'running' && jobId) {
      pollInterval = setInterval(async () => {
        try {
          const response = await AppsService.getJobStatusApiJobStatusJobIdGet(jobId);

          if (response.status === 'SUCCESS') {
            setResult(response.result as ResultType);
            setStatus('success');
            clearInterval(pollInterval);
            
            // AUTOMATICALLY REFRESH CREDITS (Job Done)
            await refreshProfile();
            
          } else if (response.status === 'FAILED') {
            const msg = typeof response.result === 'string' ? response.result : 'Job failed.';
            setError(msg);
            setStatus('error');
            clearInterval(pollInterval);

            // AUTOMATICALLY REFRESH CREDITS (Job Failed/Refunded)
            await refreshProfile();
          }
        } catch (err) {
          console.error('Polling error:', err);
        }
      }, 2000);
    }

    return () => {
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [status, jobId, refreshProfile]);

  // THE RUNNER FUNCTION
  // You pass in the specific API call for the app (e.g., AppsService.runLeadProfiler)
  const runJob = useCallback(async (apiCall: () => Promise<StartJobResponse>) => {
    setStatus('running');
    setError(null);
    setResult(null);

    try {
      const response = await apiCall();
      setJobId(response.job_id);

      // AUTOMATICALLY REFRESH CREDITS (Job Started/Credits Reserved)
      await refreshProfile();

    } catch (err) {
      console.error('Failed to run app:', err);
      let msg = 'Failed to start the app.';
      if (err instanceof ApiError) {
        msg = (err.body as any)?.detail || msg;
      }
      setError(msg);
      setStatus('error');
    }
  }, [refreshProfile]);

  return {
    runJob,
    status,
    result,
    error,
    jobId
  };
}