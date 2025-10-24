import React, { useState, useEffect } from 'react';
import { hubService } from '../services/HubService';
import type { Project } from '../services/HubService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSaveData } from '@/contexts/SaveDataContext';

export function HubsView() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [newProjectName, setNewProjectName] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { dataToSave, fileNameSuggestionData, clearDataToSave } = useSaveData();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [finalFileName, setFinalFileName] = useState('');

  // Function to load projects
  const loadProjects = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetchedProjects = await hubService.getProjects();
      setProjects(fetchedProjects);
    } catch (err) {
      console.error("Failed to load projects:", err);
      setError("Could not load projects.");
    } finally {
      setIsLoading(false);
    }
  };

  // Load projects on component mount
  useEffect(() => {
    loadProjects();
  }, []);

  // DataSave and File Naming
  useEffect(() => {
    const suggestFilename = async () => {
      if (dataToSave && selectedProjectId && fileNameSuggestionData) {
        const selectedProject = projects.find(p => p.id === selectedProjectId);
        if (!selectedProject) return; // Project not found yet

        // Construct the base filename
        const baseFileNameWithExt = `${fileNameSuggestionData.leadName}_${fileNameSuggestionData.companyName}.json`;
        const subfolder = 'Saved Profiles'; // Consistent with saveFile logic

        try {
          // Call the service to get a unique name
          const uniqueFileName = await hubService.findAvailableFilename(
            selectedProjectId,
            selectedProject.name,
            subfolder,
            baseFileNameWithExt
          );
          setFinalFileName(uniqueFileName);
        } catch (err) {
          console.error("Failed to suggest filename:", err);
          // Fallback to base name on error
          setFinalFileName(baseFileNameWithExt);
        }
      } else {
         // Clear filename if no project selected or no data to save
         setFinalFileName('');
      }
    };

    suggestFilename();
  // Depend on selected project ID and the suggestion data
  }, [dataToSave, selectedProjectId, fileNameSuggestionData, projects]);

  // FinalSave and Project Selection

      const handleFinalSave = async () => {
        if (!dataToSave || !selectedProjectId || !finalFileName.trim()) return;

        const selectedProject = projects.find(p => p.id === selectedProjectId);
        if (!selectedProject) {
            setError('Selected project not found.');
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
        await hubService.saveFile(
            selectedProjectId,
            selectedProject.name,
            finalFileName,
            dataToSave
      );
      console.log('File saved successfully.');

          // Clear the data from context after successful save
          clearDataToSave();
          // Reset local state
          setSelectedProjectId(null);
          setFinalFileName('');

        } catch (err) {
          console.error("Failed to save file:", err);
          setError("Could not save the file. Please check the console.");
        } finally {
          setIsLoading(false);
        }
      };

      const handleCancelSave = () => {
        clearDataToSave(); // Clear data from context
        setSelectedProjectId(null); // Reset local state
        setFinalFileName('');
        setError(null);
      };

  // Handle creating a new project
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;

    setIsLoading(true); // Indicate loading during creation
    setError(null); // Clear previous errors
    try {
        const createdProject = await hubService.createProject(newProjectName);
        if (createdProject) { // createProject now returns Project or throws
            setProjects([createdProject, ...projects]);
            setNewProjectName('');
        }
      // If no error but project is null (shouldn't happen now), set a generic error
      else if (!createdProject) {
         setError('Failed to create project for an unknown reason.');
      }
    } catch (err: any) { // Catch 'any' to access err.message
       console.error("Failed to create project:", err);
       // Display the specific error message from the service
       setError(err.message || 'An error occurred while creating the project.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-4 space-y-6">
      <h2 className="text-2xl font-bold">Hubs - Projects</h2>

      {/* Create New Project Form */}
      <form onSubmit={handleCreateProject} className="flex items-end space-x-2 p-4 border rounded-lg">
        <div className="flex-grow space-y-1">
          <Label htmlFor="newProjectName">New Project Name</Label>
          <Input
            id="newProjectName"
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            placeholder="Enter project name..."
            disabled={isLoading}
          />
        </div>
        <Button type="submit" disabled={isLoading || !newProjectName.trim()}>
          {isLoading ? 'Creating...' : 'Create Project'}
        </Button>
      </form>

      {error && <p className="text-red-500">{error}</p>}

{/* --- Save Confirmation Section --- */}
        {dataToSave && (
          <div className="p-4 border rounded-lg bg-yellow-50 border-yellow-300 space-y-3">
            <h3 className="text-lg font-semibold text-yellow-800">Save Lead Profile</h3>
            {!selectedProjectId && <p className="text-sm text-yellow-700">Please select a project below to save the file.</p>}
            {selectedProjectId && (
              <>
                <p className="text-sm text-yellow-700">
                  Saving to project: <strong>{projects.find(p => p.id === selectedProjectId)?.name || 'Unknown'}</strong>
                </p>
                <div className="space-y-1">
                  <Label htmlFor="finalFileName">Filename</Label>
                  <Input
                    id="finalFileName"
                    value={finalFileName}
                    onChange={(e) => setFinalFileName(e.target.value)}
                    placeholder="Enter filename (.json)"
                    required
                    disabled={isLoading} // Reuse isLoading state
                  />
                </div>
                <div className="flex space-x-2">
                   <Button
                     onClick={handleFinalSave}
                     disabled={isLoading || !finalFileName.trim()}
                     className="flex-grow"
                   >
                     {isLoading ? 'Saving...' : 'Confirm Save'}
                   </Button>
                   <Button
                     variant="outline"
                     onClick={handleCancelSave}
                     disabled={isLoading}
                   >
                     Cancel
                   </Button>
                </div>
              </>
            )}
          </div>
        )}

      {/* Project List */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold">Existing Projects</h3>
        {isLoading && projects.length === 0 && <p>Loading projects...</p>}
        {!isLoading && projects.length === 0 && <p>No projects found. Create one above!</p>}

        {projects.map((project) => (
            <div
              key={project.id}
              className={`p-3 border rounded-md shadow-sm cursor-pointer transition-colors ${
                selectedProjectId === project.id
                  ? 'bg-primary text-primary-foreground border-primary' // Highlight selected
                  : 'bg-card text-card-foreground hover:bg-muted'
              }`}
              onClick={() => dataToSave ? setSelectedProjectId(project.id) : null} // Only allow selection when saving
            >
              <h4 className="font-medium">{project.name}</h4>
              <p className="text-sm text-muted-foreground">
                Created: {new Date(project.created_at).toLocaleString()}
              </p>
              {selectedProjectId === project.id && dataToSave && (
                <p className="text-xs mt-1 font-semibold">Selected for saving</p>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}