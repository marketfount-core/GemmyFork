import React, { useState, useEffect } from 'react';
import { hubService } from '../services/HubService';
import type { Project, HubFile } from '../services/HubService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSaveData } from '@/contexts/SaveDataContext';
import { Folder, FileText, ArrowLeft, HardDrive, Trash2 } from 'lucide-react';

export function HubsView() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [newProjectName, setNewProjectName] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // File Explorer State
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectFiles, setProjectFiles] = useState<HubFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);

  const { dataToSave, fileNameSuggestionData, clearDataToSave } = useSaveData();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [finalFileName, setFinalFileName] = useState('');

  // --- DATE HELPER (THE FIX) ---
  const getLocalDate = (dateString: string): Date => {
    if (!dateString) return new Date();
    // SQLite timestamps (UTC) are often returned as "YYYY-MM-DD HH:MM:SS" (missing 'Z')
    // We explicitly append 'Z' to tell JS "This is UTC", so it converts to Local correctly.
    let safeString = dateString.endsWith('Z') ? dateString : `${dateString}Z`;
    // Ensure strict ISO format (T instead of space) for better browser compatibility
    safeString = safeString.replace(' ', 'T');
    return new Date(safeString);
  };

  // --- INITIAL LOAD ---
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

  useEffect(() => {
    loadProjects();
  }, []);

  // --- LOAD FILES (When a project is opened) ---
  useEffect(() => {
    const loadFiles = async () => {
      if (!activeProjectId) return;
      
      setIsLoadingFiles(true);
      try {
        const files = await hubService.getProjectFiles(activeProjectId);
        setProjectFiles(files);
      } catch (err) {
        console.error("Failed to load files:", err);
      } finally {
        setIsLoadingFiles(false);
      }
    };

    loadFiles();
  }, [activeProjectId]);


  // --- SAVE LOGIC (Filename Suggestion) ---
  useEffect(() => {
    const suggestFilename = async () => {
      if (dataToSave && selectedProjectId && fileNameSuggestionData) {
        const selectedProject = projects.find(p => p.id === selectedProjectId);
        if (!selectedProject) return;

        const baseFileNameWithExt = `${fileNameSuggestionData.leadName}_${fileNameSuggestionData.companyName}.json`;
        const subfolder = 'Saved Profiles'; 

        try {
          const uniqueFileName = await hubService.findAvailableFilename(
            selectedProjectId,
            selectedProject.name,
            subfolder,
            baseFileNameWithExt
          );
          setFinalFileName(uniqueFileName);
        } catch (err) {
          console.error("Failed to suggest filename:", err);
          setFinalFileName(baseFileNameWithExt);
        }
      } else {
         setFinalFileName('');
      }
    };

    suggestFilename();
  }, [dataToSave, selectedProjectId, fileNameSuggestionData, projects]);

  // --- SAVE HANDLERS ---
  const handleFinalSave = async () => {
    if (!dataToSave || !selectedProjectId || !finalFileName.trim()) return;

    const selectedProject = projects.find(p => p.id === selectedProjectId);
    if (!selectedProject) {
        setError('Selected project not found.');
        return;
    }

    // Check overwrite
    try {
        const fileExists = await hubService.fileExists(
            selectedProjectId, 
            selectedProject.name, 
            'Saved Profiles',
            finalFileName
        );

        if (fileExists) {
            const confirmOverwrite = window.confirm(
                `A file named "${finalFileName}" already exists in this project.\n\nDo you want to overwrite it?`
            );
            if (!confirmOverwrite) return;
        }
    } catch (err) {
        console.error("Failed to check file existence:", err);
        setError("Could not verify file name.");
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

        // SUCCESS:
        clearDataToSave();
        setActiveProjectId(selectedProjectId);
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
    clearDataToSave();
    setSelectedProjectId(null);
    setFinalFileName('');
    setError(null);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;

    setIsLoading(true);
    setError(null);
    try {
        const createdProject = await hubService.createProject(newProjectName);
        if (createdProject) {
            setProjects([createdProject, ...projects]);
            setNewProjectName('');
        }
    } catch (err: any) { 
       console.error("Failed to create project:", err);
       setError(err.message || 'An error occurred while creating the project.');
    } finally {
      setIsLoading(false);
    }
  };

  // --- DELETE HANDLERS ---

  const handleDeleteProject = async (e: React.MouseEvent, projectId: string) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure? This will delete the project and ALL files inside it.")) {
        return;
    }

    setIsLoading(true);
    try {
        await hubService.deleteProject(projectId);
        setProjects(projects.filter(p => p.id !== projectId));
        if (selectedProjectId === projectId) setSelectedProjectId(null);
    } catch (err) {
        console.error("Delete failed:", err);
        setError("Failed to delete project.");
    } finally {
        setIsLoading(false);
    }
  };

  const handleDeleteFile = async (e: React.MouseEvent, fileId: string) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this file?")) {
        return;
    }

    setIsLoadingFiles(true);
    try {
        await hubService.deleteFile(fileId);
        setProjectFiles(projectFiles.filter(f => f.id !== fileId));
    } catch (err) {
        console.error("Delete failed:", err);
    } finally {
        setIsLoadingFiles(false);
    }
  };

  // --- RENDER HELPERS ---
  const activeProjectName = projects.find(p => p.id === activeProjectId)?.name;

  return (
    <div className="p-4 space-y-6 h-full">
      
      {/* HEADER AREA */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
            {activeProjectId && (
                <Button variant="ghost" size="icon" onClick={() => setActiveProjectId(null)}>
                    <ArrowLeft className="h-5 w-5" />
                </Button>
            )}
            <h2 className="text-2xl font-bold flex items-center gap-2">
                {activeProjectId ? (
                    <>
                        <Folder className="h-6 w-6 text-blue-500" />
                        {activeProjectName}
                    </>
                ) : (
                    <>
                        <HardDrive className="h-6 w-6 text-gray-600" />
                        Hubs
                    </>
                )}
            </h2>
        </div>
      </div>

      {/* CREATE PROJECT */}
      {!activeProjectId && (
          <form onSubmit={handleCreateProject} className="flex items-end space-x-2 p-4 border rounded-lg bg-muted/20">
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
      )}

      {error && <p className="text-destructive">{error}</p>}

      {/* --- SAVE CONFIRMATION (Yellow Box) --- */}
      {dataToSave && (
          <div className="p-4 border rounded-lg bg-yellow-50 border-yellow-300 space-y-3 shadow-sm">
            <h3 className="text-lg font-semibold text-yellow-800">Save File to Hubs</h3>
            
            {!selectedProjectId && (
                <p className="text-sm text-yellow-700 animate-pulse">
                    Select a project below to save your file.
                </p>
            )}

            {selectedProjectId && (
              <div className="space-y-4">
                <p className="text-sm text-yellow-700">
                  Saving to: <strong>{projects.find(p => p.id === selectedProjectId)?.name}</strong>
                </p>
                <div className="space-y-1">
                  <Label htmlFor="finalFileName">Filename</Label>
                  <Input
                    id="finalFileName"
                    value={finalFileName}
                    onChange={(e) => setFinalFileName(e.target.value)}
                    placeholder="Enter filename"
                    required
                    disabled={isLoading} 
                  />
                </div>
                <div className="flex space-x-2 pt-2">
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
              </div>
            )}
          </div>
      )}

      {/* --- VIEW MODE: FILE LIST --- */}
      {activeProjectId ? (
          <div className="space-y-2">
              {isLoadingFiles && <p className="text-muted-foreground">Loading files...</p>}
              {!isLoadingFiles && projectFiles.length === 0 && (
                  <p className="text-muted-foreground italic p-4 text-center border border-dashed rounded-md">
                      This project is empty.
                  </p>
              )}
              
              <div className="grid grid-cols-1 gap-2">
                  {projectFiles.map((file) => (
                      <div key={file.id} className="flex items-center justify-between p-3 border rounded-md hover:bg-muted/50 bg-card group">
                          <div className="flex items-center">
                              <FileText className="h-5 w-5 text-blue-400 mr-3" />
                              <div>
                                  <p className="font-medium text-sm">{file.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                      {/* USE THE FIX HERE */}
                                      {getLocalDate(file.created_at).toLocaleString()}
                                  </p>
                              </div>
                          </div>
                          <Button 
                             variant="ghost" 
                             size="icon" 
                             className="opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive hover:bg-destructive/10"
                             onClick={(e) => handleDeleteFile(e, file.id)}
                          >
                             <Trash2 className="h-4 w-4" />
                          </Button>
                      </div>
                  ))}
              </div>
          </div>
      ) : (
      /* --- VIEW MODE: PROJECT LIST --- */
      <div className="space-y-3">
        {!isLoading && projects.length === 0 && (
            <p className="text-muted-foreground italic text-center p-4">
                {dataToSave 
                    ? "No projects found. Please create a new project above to save your file." 
                    : "No projects yet. Create one to get started!"}
            </p>
        )}

        {projects.map((project) => (
            <div
              key={project.id}
              className={`p-4 border rounded-md shadow-sm cursor-pointer transition-all flex items-center justify-between group
                ${selectedProjectId === project.id
                  ? 'bg-primary/10 border-primary ring-1 ring-primary' 
                  : 'bg-card hover:border-blue-300'
                }
              `}
              onClick={() => {
                  if (dataToSave) {
                      setSelectedProjectId(project.id);
                  } else {
                      setActiveProjectId(project.id);
                  }
              }}
            >
              <div className="flex items-center space-x-3">
                  <Folder className={`h-5 w-5 ${selectedProjectId === project.id ? 'text-primary' : 'text-gray-400 group-hover:text-blue-400'}`} />
                  <div>
                    <h4 className="font-medium">{project.name}</h4>
                    <p className="text-xs text-muted-foreground">
                        {/* USE THE FIX HERE */}
                        {getLocalDate(project.created_at).toLocaleDateString()}
                    </p>
                  </div>
              </div>
              
              {dataToSave && selectedProjectId === project.id ? (
                  <span className="text-xs font-bold text-primary px-2 py-1 bg-white rounded-full">
                      Selected
                  </span>
              ) : (
                  !dataToSave && (
                      <Button 
                        variant="ghost" 
                        size="icon"
                        className="opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={(e) => handleDeleteProject(e, project.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                  )
              )}
            </div>
          ))}
      </div>
      )}
    </div>
  );
}