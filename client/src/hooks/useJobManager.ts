import { useState, useEffect, useCallback } from 'react';
import { useUser } from '@/contexts/UserContext';
import { AppsService, ApiError } from '@/api-client';
import { Store } from '@tauri-apps/plugin-store';

// 1. Define the Shape of a Job
export interface Job<InputType, ResultType> {
  id: string; // The Celery Job ID
  status: 'queued' | 'running' | 'success' | 'failed' | 'cancelled';
  input: InputType; // What we sent (e.g. Name/Company)
  result: ResultType | null;
  error: string | null;
  createdAt: string;
}

export function useJobManager<InputType, ResultType>(appId: string) {
  const { refreshProfile, profile } = useUser();
  const [jobs, setJobs] = useState<Job<InputType, ResultType>[]>([]);
  const [isRestored, setIsRestored] = useState(false);

  // Helper to get store filename: jobs_USERID_APPID.dat
  const getStoreName = () => `jobs_${profile?.id}_${appId}.dat`;

  // 2. RESTORE HISTORY ON MOUNT
  useEffect(() => {
    if (!profile?.id) return;

    const loadHistory = async () => {
      try {
        const store = await Store.load(getStoreName());
        const savedJobs = await store.get<Job<InputType, ResultType>[]>('history');
        if (savedJobs) {
          setJobs(savedJobs);
        }
      } catch (err) {
        console.error('Failed to load job history:', err);
      } finally {
        setIsRestored(true);
      }
    };
    loadHistory();
  }, [profile?.id, appId]);

  // 3. PERSIST HISTORY ON CHANGE
  useEffect(() => {
    if (!isRestored || !profile?.id) return;

    const saveHistory = async () => {
      try {
        const store = await Store.load(getStoreName());
        await store.set('history', jobs);
        await store.save();
      } catch (err) {
        console.error('Failed to save job history:', err);
      }
    };
    
    saveHistory();
  }, [jobs, isRestored, profile?.id, appId]);

  // 4. THE POLLING ENGINE (Network Aware)
  useEffect(() => {
    const activeJobs = jobs.filter(j => j.status === 'queued' || j.status === 'running');
    if (activeJobs.length === 0) return;

    const poll = async () => {
      // 1. NETWORK CHECK: Don't poll if we are offline
      if (!navigator.onLine) {
        console.log('Offline: Pausing poll...');
        return;
      }

      let jobsChanged = false;
      const updatedJobs = [...jobs];

      for (const job of activeJobs) {
        try {
          const response = await AppsService.getJobStatusApiJobStatusJobIdGet(job.id);
          
          const index = updatedJobs.findIndex(j => j.id === job.id);
          if (index === -1) continue;

          // If status changed to a final state
          if (response.status === 'SUCCESS') {
            updatedJobs[index] = { 
              ...updatedJobs[index], 
              status: 'success', 
              result: response.result as ResultType 
            };
            jobsChanged = true;
            await refreshProfile(); 
          } 
          else if (response.status === 'FAILED') {
            updatedJobs[index] = { 
              ...updatedJobs[index], 
              status: 'failed', 
              error: typeof response.result === 'string' ? response.result : 'Unknown error' 
            };
            jobsChanged = true;
            await refreshProfile(); 
          }
          else if (response.status === 'CANCELLED') {
             updatedJobs[index] = { ...updatedJobs[index], status: 'cancelled' };
             jobsChanged = true;
             await refreshProfile();
          }

        } catch (err) {
          // 2. ERROR HANDLING: If the server is unreachable, we just skip this tick.
          // We don't mark the job as failed; we just wait for the connection to come back.
          console.warn(`Polling skipped for ${job.id} (Network issue?)`);
        }
      }

      if (jobsChanged) {
        setJobs(updatedJobs);
      }
    };

    const intervalId = setInterval(poll, 2000);
    return () => clearInterval(intervalId);
  }, [jobs, refreshProfile]);

  // 5. ACTIONS

  const startJob = async (input: InputType, apiCall: () => Promise<{ job_id: string }>) => {
    try {
      const response = await apiCall();
      
      const newJob: Job<InputType, ResultType> = {
        id: response.job_id,
        status: 'queued',
        input,
        result: null,
        error: null,
        createdAt: new Date().toISOString()
      };

      setJobs(prev => [newJob, ...prev]); 
      await refreshProfile();

    } catch (err) {
      console.error('Failed to start job:', err);
      throw err;
    }
  };

  const cancelJob = async (jobId: string) => {
    try {
      setJobs(prev => prev.map(j => 
        j.id === jobId ? { ...j, status: 'cancelled' } : j
      ));

      await AppsService.cancelJobApiJobsJobIdCancelPost(jobId);
      await refreshProfile();

    } catch (err) {
      console.error('Failed to cancel job:', err);
    }
  };

  const deleteJob = (jobId: string) => {
    setJobs(prev => prev.filter(j => j.id !== jobId));
  };

  // --- THE FIX: SAFE CLEAR HISTORY ---
  const clearHistory = async () => {
    // Only ask if there is actually something to clear
    const hasHistory = jobs.some(j => j.status === 'success' || j.status === 'failed' || j.status === 'cancelled');
    if (!hasHistory) return;

    if (window.confirm('Clear completed history? Any running jobs will remain active.')) {
        // FILTER: Keep only Active jobs. Remove everything else.
        setJobs(prev => prev.filter(job => 
            job.status === 'queued' || job.status === 'running'
        ));
    }
  };

  return {
    jobs,
    startJob,
    cancelJob,
    deleteJob,
    clearHistory
  };
}