import React, { useState, useEffect } from 'react';
import { hubService } from '../services/HubService';
import type { Project, HubFile } from '../services/HubService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSaveData } from '@/contexts/SaveDataContext';
import { Folder, FileText, ArrowLeft, HardDrive, Trash2, FolderOpen } from 'lucide-react';

export function HubsView() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [newProjectName, setNewProjectName] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // File Explorer State
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectFiles, setProjectFiles] = useState<HubFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [currentPath, setCurrentPath] = useState<string>(''); // For folder navigation

  const { dataToSave, fileNameSuggestionData, clearDataToSave } = useSaveData();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [finalFileName, setFinalFileName] = useState('');

  // --- DATE HELPER ---
  const getLocalDate = (dateString: string): Date => {
    if (!dateString) return new Date();
    let safeString = dateString.endsWith('Z') ? dateString : `${dateString}Z`;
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
      setCurrentPath(''); // Reset path when opening project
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


  // --- VIEW LOGIC: Compute Display Items (Files vs Folders) ---
  const getDisplayItems = () => {
    if (!activeProjectId) return [];
    const activeProject = projects.find(p => p.id === activeProjectId);
    if (!activeProject) return [];

    // The root path prefix for this project in the DB relative_path
    // e.g., "MarketFount Dynamics/MyProject"
    const rootPrefix = `MarketFount Dynamics/${activeProject.name}`;
    
    // The current full path we are looking at
    // e.g. "MarketFount Dynamics/MyProject/Saved Profiles"
    const currentFullPath = currentPath 
      ? `${rootPrefix}/${currentPath}`
      : rootPrefix;

    const items: { type: 'file' | 'folder', name: string, id?: string, date: string }[] = [];
    const processedFolders = new Set<string>();

    projectFiles.forEach(file => {
        // Only look at files that are inside the current path
        if (file.relative_path.startsWith(currentFullPath)) {
            // Get the part of the path *after* the current path
            // e.g. if current is root, and file is "Saved Profiles/doc.json", remainder is "/Saved Profiles/doc.json"
            const remainder = file.relative_path.slice(currentFullPath.length);
            
            // Remove leading slash if present
            const cleanRemainder = remainder.startsWith('/') ? remainder.slice(1) : remainder;

            if (cleanRemainder.includes('/')) {
                // It's in a subfolder relative to here
                const folderName = cleanRemainder.split('/')[0];
                if (!processedFolders.has(folderName)) {
                    items.push({ 
                        type: 'folder', 
                        name: folderName, 
                        date: file.created_at // Use date of first file as proxy
                    });
                    processedFolders.add(folderName);
                }
            } else {
                // It's a file directly in this folder
                items.push({ 
                    type: 'file', 
                    name: file.name, 
                    id: file.id, 
                    date: file.created_at 
                });
            }
        }
    });

    return items;
  };

  const displayItems = getDisplayItems();

  // --- SAVE LOGIC ---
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

  // --- HANDLERS ---
  
  const handleFinalSave = async () => {
    if (!dataToSave || !selectedProjectId || !finalFileName.trim()) return;
    const selectedProject = projects.find(p => p.id === selectedProjectId);
    if (!selectedProject) return;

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
        clearDataToSave();
        setActiveProjectId(selectedProjectId);
        setSelectedProjectId(null);
        setFinalFileName('');
    } catch (err) {
        console.error("Failed to save file:", err);
        setError("Could not save the file.");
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
       setError(err.message || 'An error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteProject = async (e: React.MouseEvent, projectId: string) => {
    e.stopPropagation();
    if (!window.confirm("Delete project and ALL files?")) return;
    setIsLoading(true);
    try {
        await hubService.deleteProject(projectId);
        setProjects(projects.filter(p => p.id !== projectId));
        if (selectedProjectId === projectId) setSelectedProjectId(null);
    } catch (err) {
        setError("Failed to delete project.");
    } finally {
        setIsLoading(false);
    }
  };

  const handleDeleteFile = async (e: React.MouseEvent, fileId: string) => {
    e.stopPropagation();
    if (!window.confirm("Delete this file?")) return;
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
            {/* BACK BUTTON */}
            {activeProjectId && (
                <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => {
                        if (currentPath) {
                            // Go Up one level
                            const parts = currentPath.split('/');
                            parts.pop();
                            setCurrentPath(parts.join('/'));
                        } else {
                            // Go back to Project List
                            setActiveProjectId(null);
                        }
                    }}
                >
                    <ArrowLeft className="h-5 w-5" />
                </Button>
            )}
            
            <h2 className="text-2xl font-bold flex items-center gap-2">
                {activeProjectId ? (
                    <>
                        <Folder className="h-6 w-6 text-blue-500" />
                        {activeProjectName}
                        {/* BREADCRUMBS */}
                        {currentPath && (
                            <span className="text-muted-foreground font-normal text-lg">
                                / {currentPath}
                            </span>
                        )}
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

      {/* CREATE PROJECT FORM (Root only) */}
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

      {/* SAVE CONFIRMATION */}
      {dataToSave && (
          <div className="p-4 border rounded-lg bg-yellow-50 border-yellow-300 space-y-3 shadow-sm">
            <h3 className="text-lg font-semibold text-yellow-800">Save File to Hubs</h3>
            {!selectedProjectId && <p className="text-sm text-yellow-700 animate-pulse">Select a project below.</p>}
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
                    required
                    disabled={isLoading} 
                  />
                </div>
                <div className="flex space-x-2 pt-2">
                   <Button onClick={handleFinalSave} disabled={isLoading || !finalFileName.trim()} className="flex-grow">
                     {isLoading ? 'Saving...' : 'Confirm Save'}
                   </Button>
                   <Button variant="outline" onClick={handleCancelSave} disabled={isLoading}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
      )}

      {/* --- FILE EXPLORER VIEW --- */}
      {activeProjectId ? (
          <div className="space-y-2">
              {isLoadingFiles && <p className="text-muted-foreground">Loading files...</p>}
              {!isLoadingFiles && displayItems.length === 0 && (
                  <p className="text-muted-foreground italic p-4 text-center border border-dashed rounded-md">
                      This folder is empty.
                  </p>
              )}
              
              <div className="grid grid-cols-1 gap-2">
                  {displayItems.map((item) => (
                      <div 
                        key={item.name} 
                        className={`flex items-center justify-between p-3 border rounded-md bg-card group ${item.type === 'folder' ? 'cursor-pointer hover:bg-blue-50 border-blue-200' : 'hover:bg-muted/50'}`}
                        onClick={() => {
                            if (item.type === 'folder') {
                                // Navigate Down
                                setCurrentPath(currentPath ? `${currentPath}/${item.name}` : item.name);
                            }
                        }}
                      >
                          <div className="flex items-center">
                              {item.type === 'folder' ? (
                                  <FolderOpen className="h-5 w-5 text-yellow-500 mr-3 fill-yellow-100" />
                              ) : (
                                  <FileText className="h-5 w-5 text-blue-400 mr-3" />
                              )}
                              
                              <div>
                                  <p className="font-medium text-sm">{item.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                      {getLocalDate(item.date).toLocaleString()}
                                  </p>
                              </div>
                          </div>
                          
                          {/* Only show delete for files currently */}
                          {item.type === 'file' && item.id && (
                              <Button 
                                 variant="ghost" 
                                 size="icon" 
                                 className="opacity-0 group-hover:opacity-100 text-destructive hover:bg-destructive/10"
                                 onClick={(e) => handleDeleteFile(e, item.id!)}
                              >
                                 <Trash2 className="h-4 w-4" />
                              </Button>
                          )}
                      </div>
                  ))}
              </div>
          </div>
      ) : (
      /* --- PROJECT LIST VIEW --- */
      <div className="space-y-3">
        {projects.map((project) => (
            <div
              key={project.id}
              className={`p-4 border rounded-md shadow-sm cursor-pointer transition-all flex items-center justify-between group
                ${selectedProjectId === project.id ? 'bg-primary/10 border-primary ring-1 ring-primary' : 'bg-card hover:border-blue-300'}`}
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
                        {getLocalDate(project.created_at).toLocaleDateString()}
                    </p>
                  </div>
              </div>
              
              {dataToSave && selectedProjectId === project.id ? (
                  <span className="text-xs font-bold text-primary px-2 py-1 bg-white rounded-full">Selected</span>
              ) : (
                  !dataToSave && (
                      <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 text-destructive hover:bg-destructive/10" onClick={(e) => handleDeleteProject(e, project.id)}>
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