import { useState } from 'react';
import { AppWorkspace } from '../shared/AppWorkspace';
import { useJobManager } from '@/hooks/useJobManager';
import { useSaveData } from '@/contexts/SaveDataContext';
import { UniversalForm } from './UniversalForm';
import { UniversalResult } from './UniversalResult';
import type { AppRecipe } from '@/types/universal-app.types';
import { useAuth } from '@/contexts/AuthContext';
import { OpenAPI, AppsService } from '@/api-client';

interface UniversalAppProps {
  sessionId: string;
  setActiveView: (view: 'hubs') => void;
  recipe: AppRecipe; // We pass the JSON definition here
}

export function UniversalApp({ sessionId, setActiveView, recipe }: UniversalAppProps) {
  // 1. Manager (uses App ID from recipe)
  const manager = useJobManager(sessionId);
  const { setDataToSave } = useSaveData();
  const { accessToken } = useAuth(); // Need raw token for dynamic fetch

  // 2. Dynamic Form State
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // 3. Dynamic Runner
  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      // Use the generated client (Robust)
      const runDynamicJob = async () => {
        // We know the endpoint is /apps/dispatch/{id}, so we can use the specific service method
        // instead of a raw fetch.
        
        // CASE A: If the recipe endpoint matches our dispatch route
        if (recipe.action.endpoint.includes('/apps/dispatch/')) {
            // Extract App ID from the endpoint URL
            const targetAppId = recipe.action.endpoint.split('/').pop() || recipe.id;
            
            // Call the generated method
            return await AppsService.dispatchPartnerAppAppsDispatchAppIdPost(
                targetAppId, 
                formData // Pass the raw JSON object
            );
        }
        
        // CASE B: Fallback to raw fetch for legacy/custom endpoints
        // (Keep your existing manual fetch code here as a fallback)
        const baseUrl = OpenAPI.BASE || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
        const url = `${baseUrl}${recipe.action.endpoint}`;

        const response = await fetch(url, {
          method: recipe.action.method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${OpenAPI.TOKEN || accessToken}`,
          },
          body: JSON.stringify(formData),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.detail || 'Failed to start job');
        }

        return await response.json(); // Returns { job_id: "..." }
      };

      await manager.startJob(formData, runDynamicJob);
      setFormData({}); // Clear form on success

    } catch (err: any) {
      setFormError(err.message || 'Failed to run app.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppWorkspace
      title={recipe.name}
      cost={recipe.cost}
      jobs={manager.jobs}
      cancelJob={manager.cancelJob}
      deleteJob={manager.deleteJob}
      clearHistory={manager.clearHistory}
      onSaveToHubs={(job) => {
        if (!job.result) return;
        
        // SAFE CAST: We know input is a Record<string, any>
        const inputData = job.input as Record<string, any>;
        const keys = Object.keys(inputData);
        
        const name1 = keys[0] ? inputData[keys[0]] : 'Result';
        const name2 = keys[1] ? inputData[keys[1]] : 'Data';
        
        setDataToSave(job.result, { leadName: name1, companyName: name2 });
        setActiveView('hubs');
      }}
      
      // A. Render Dynamic Form
      renderInputForm={() => (
        <>
          <UniversalForm
            appId={recipe.id}
            inputs={recipe.inputs}
            values={formData}
            onChange={(key, val) => setFormData(prev => ({ ...prev, [key]: val }))}
            onSubmit={handleRun}
            isSubmitting={isSubmitting}
          />
          {formError && <p className="text-destructive text-sm mt-2">{formError}</p>}
        </>
      )}

      // B. Render Dynamic Result
      renderResult={(result) => (
        <UniversalResult outputs={recipe.outputs} result={result} />
      )}

      // C. Render Dynamic Summary (Just show the first input value)
      renderInputSummary={(input: any) => {
        const firstKey = Object.keys(input)[0];
        return <span className="font-medium">{input[firstKey]}</span>;
      }}
    />
  );
}