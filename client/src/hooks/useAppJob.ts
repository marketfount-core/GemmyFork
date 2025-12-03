import { useState, useEffect, useCallback } from 'react';
import { useUser } from '@/contexts/UserContext';
import { AppsService, ApiError } from '@/api-client';
import { Store } from '@tauri-apps/plugin-store';

interface StartJobResponse {
  job_id: string;
  status: string;
}

interface SavedJobState<T> {
  status: 'idle' | 'running' | 'success' | 'error';
  jobId: string | null;
  result: T | null;
  error: string | null;
}

export function useAppJob<ResultType>(sessionId: string) {
  // 1. GET PROFILE (To use ID for filename)
  const { refreshProfile, profile } = useUser();

  const [status, setStatus] = useState<'idle' | 'running' | 'success' | 'error'>('idle');
  const [jobId, setJobId] = useState<string | null>(null);
  const [result, setResult] = useState<ResultType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRestored, setIsRestored] = useState(false);

  // 2. RESTORE STATE (User Specific)
  useEffect(() => {
    // Wait for profile ID
    if (!profile?.id) return;

    const loadState = async () => {
      try {
        // SEGREGATION FIX: Use User ID
        const filename = `sessions_${profile.id}.dat`;
        const store = await Store.load(filename);
        const savedState = await store.get<SavedJobState<ResultType>>(sessionId);
        
        if (savedState) {
          console.log(`Restoring session ${sessionId}:`, savedState);
          setStatus(savedState.status);
          setJobId(savedState.jobId);
          setResult(savedState.result);
          setError(savedState.error);
        }
      } catch (err) {
        console.error('Failed to load session state:', err);
      } finally {
        setIsRestored(true);
      }
    };
    loadState();
  }, [sessionId, profile?.id]);

  // 3. PERSIST STATE (User Specific)
  useEffect(() => {
    if (!isRestored || !profile?.id) return;

    const saveState = async () => {
      try {
        const filename = `sessions_${profile.id}.dat`;
        const store = await Store.load(filename);
        const stateToSave: SavedJobState<ResultType> = {
          status,
          jobId,
          result,
          error
        };
        await store.set(sessionId, stateToSave);
        await store.save();
      } catch (err) {
        console.error('Failed to save session state:', err);
      }
    };
    
    saveState();
  }, [status, jobId, result, error, sessionId, isRestored, profile?.id]);


  // 4. POLLING ENGINE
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
            await refreshProfile();
            
          } else if (response.status === 'FAILED') {
            const msg = typeof response.result === 'string' ? response.result : 'Job failed.';
            setError(msg);
            setStatus('error');
            clearInterval(pollInterval);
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

  // 5. RUNNER FUNCTION
  const runJob = useCallback(async (apiCall: () => Promise<StartJobResponse>) => {
    setStatus('running');
    setError(null);
    setResult(null);

    try {
      const response = await apiCall();
      setJobId(response.job_id);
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
    jobId,
    isRestored
  };
}