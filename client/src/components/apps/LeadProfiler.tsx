import React, { useState, useEffect, useRef } from 'react';
import { DefaultService } from '../../api-client';
import type { LeadProfilerRequest } from '../../api-client';
// --- IMPORT SHADCN/UI COMPONENTS ---
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSaveData } from '@/contexts/SaveDataContext';

// We need a way to tell App.tsx to change views. We'll pass setActiveView as a prop.
interface LeadProfilerProps {
  setActiveView: (view: 'profiler' | 'hubs') => void;
}

// --- Update component signature ---
export function LeadProfiler({ setActiveView }: LeadProfilerProps) {
  const [leadFullName, setLeadFullName] = useState('');
  const [company, setCompany] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollingIntervalRef = useRef<number | null>(null); // Ref to hold interval ID
  const { setDataToSave } = useSaveData(); // Get the context function

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    setJobId(null);
    setResult(null);
// Clear any previous polling interval
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }

    try {
      const requestData: LeadProfilerRequest = {
        lead_full_name: leadFullName,
        company: company,
      };

      // Call the API endpoint using our generated client
      const response = await DefaultService.runLeadProfilerAppsLeadProfilerRunPost(requestData);

      // Store the job ID and start polling
      setJobId(response.job_id);
      startPolling(response.job_id);

    } catch (err: any) {
      console.error('Failed to start Lead Profiler job:', err);
      // Handle potential API errors (e.g., insufficient credits from backend)
      setError(err.body?.detail || 'Failed to start job. Please try again.');
      setIsLoading(false); // Make sure loading stops on error
    } finally {
        // We set isLoading=false *after* polling starts, or on error
        // setIsLoading(false); //isLoading is now managed by polling status
    }
  };

  const checkJobStatus = async (currentJobId: string) => {
  try {
    const statusResponse = await DefaultService.getJobStatusApiJobStatusJobIdGet(currentJobId);
    console.log('Polling status:', statusResponse);

    if (statusResponse.status === 'SUCCESS') {
      setResult(statusResponse.result);
      setError(null);
      setIsLoading(false); // Job finished
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current); // Stop polling
        pollingIntervalRef.current = null;
      }
    } else if (statusResponse.status === 'FAILED') {
      setError(statusResponse.result || 'Job failed for an unknown reason.');
      setResult(null);
      setIsLoading(false); // Job finished
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current); // Stop polling
        pollingIntervalRef.current = null;
      }
    } else {
      // Still "Queued" or "In Progress", continue polling
      setIsLoading(true); // Keep loading state active
    }
  } catch (err) {
    console.error('Polling failed:', err);
    setError('Failed to get job status.');
    setIsLoading(false); // Stop loading on polling error
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current); // Stop polling on error
      pollingIntervalRef.current = null;
    }
  }
};

const startPolling = (currentJobId: string) => {
  // Clear any existing interval first
  if (pollingIntervalRef.current) {
    clearInterval(pollingIntervalRef.current);
  }

  // Check immediately
  checkJobStatus(currentJobId);

  // Then check every 3 seconds
  pollingIntervalRef.current = window.setInterval(() => {
    checkJobStatus(currentJobId);
  }, 3000); // Poll every 3 seconds
};

  useEffect(() => {
    // Cleanup function: clear interval when component unmounts
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []); // Empty dependency array ensures this runs only on mount and unmount

// --- Save Handler ---
  const handleSaveToHubs = () => {
    if (result) {
      // Let HubsView figure out the filename based on project selection
      setDataToSave(
        result,
        // Pass components needed for suggestion
        { leadName: leadFullName || 'profile', companyName: company || 'company' }
      );
      setActiveView('hubs');
    }
  };

  return (
    <div className="p-4 max-w-md mx-auto">
      <h2 className="text-2xl font-bold mb-4">Lead Profiler</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="leadName">Lead Full Name</Label>
          <Input
            id="leadName"
            type="text"
            value={leadFullName}
            onChange={(e) => setLeadFullName(e.target.value)}
            required
            placeholder="e.g., Jane Doe"
            disabled={isLoading}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="companyName">Company</Label>
          <Input
            id="companyName"
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            required
            placeholder="e.g., Example Inc."
            disabled={isLoading}
          />
        </div>
        <Button
          type="submit"
          disabled={isLoading}
          className="w-full" // shadcn Button takes full width easily
        >
          {isLoading ? 'Running...' : `Run Profiler (Cost: 100 Credits)`}
        </Button>
      </form>

    {/* Status/Result Display Area */}
      {isLoading && jobId && (
        <div className="mt-4 p-3 bg-blue-100 border border-blue-400 text-blue-700 rounded">
          Job submitted (ID: {jobId}). Processing...
        </div>
      )}
      {error && (
        <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          Error: {error}
        </div>
      )}
      {result && !isLoading && (
        <div className="mt-4 p-4 bg-green-100 border border-green-400 rounded">
          <h3 className="text-lg font-semibold text-green-800 mb-2">Profile Result</h3>
          <pre className="text-sm bg-white p-3 rounded overflow-x-auto">
            {JSON.stringify(result, null, 2)}
          </pre>
          {/* --- "Save to Hubs" button --- */}
          <Button onClick={handleSaveToHubs} className="mt-4 w-full">
            Save to Hubs
          </Button>
        </div>
      )}
    </div>
  );
}