import { documentDir, join } from '@tauri-apps/api/path';
import { mkdir, writeTextFile } from '@tauri-apps/plugin-fs';
import Database from '@tauri-apps/plugin-sql';
import { v4 as uuidv4 } from 'uuid';

const APP_DIR_NAME = 'MarketFount Dynamics';
const DB_NAME = 'sqlite:marketfount.db';

// --- Define Hubs Project Type ---
export interface Project {
  id: string;
  name: string;
  created_at: string;
}

class HubService {
  private db: Database | null = null;
  private appDirPath: string | null = null; // Store the app dir path

  public async initialize(): Promise<void> {
    try {
      // 1. Get the path to the user's Documents folder
      const docDir = await documentDir();
      this.appDirPath = await join(docDir, APP_DIR_NAME);

      // 2. Create our root "Hubs" directory
      await mkdir(this.appDirPath, { recursive: true });
      console.log(`Hubs directory ensured at: ${this.appDirPath}`);

      // 3. Load the database.
      // The plugin knows to look for this file inside the app's
      // private data directory, where it was preloaded.
      // On first launch, the plugin will run our v1 migration.
      this.db = await Database.load(DB_NAME);
      console.log('Local SQLite database loaded.');

      // We can run a quick test query
      const result = await this.db.select(
        "SELECT * FROM schema_migrations WHERE version = 1"
      );
      console.log('Migration check:', result);

    } catch (e) {
      console.error('Failed to initialize HubService:', e);
      // Optionally re-throw or handle initialization failure
      throw new Error('Failed to initialize local Hubs system.');
    }
  }
// --- Get App Directory Path ---
  public getAppDirPath(): string | null {
    return this.appDirPath;
  }

  // --- Get Projects ---
  public async getProjects(): Promise<Project[]> {
    if (!this.db) {
      console.warn('Database not initialized. Call initialize() first.');
      await this.initialize(); // Attempt to initialize if not already
    }
    if (!this.db) { // Check again after initialization attempt
      throw new Error('Database connection failed.');
    }

    try {
      const projects = await this.db.select<Project[]>("SELECT id, name, created_at FROM projects ORDER BY created_at DESC");
      return projects;
    } catch (e) {
      console.error('Failed to fetch projects:', e);
      return []; // Return empty array on error
    }
  }

  // --- Create Project ---
  public async createProject(name: string): Promise<Project | null> {
    if (!this.db || !this.appDirPath) {
      console.error('HubService not initialized.');
      throw new Error('HubService not initialized.'); // Throw error instead of returning null
    }

    const newProjectId = uuidv4();
    const projectName = name.trim();
    if (!projectName) {
      throw new Error('Project name cannot be empty.'); // Throw error
    }

try {
      // --- Check for duplicate project name ---
      const existingProject = await this.db.select<Project[]>(
        "SELECT id FROM projects WHERE name = $1 COLLATE NOCASE", // COLLATE NOCASE for case-insensitive check
        [projectName]
      );

      if (existingProject.length > 0) {
        // Project name already exists
        throw new Error(`A project named "${projectName}" already exists.`);
      }

      // Create the project directory on the file system
      const projectPath = await join(this.appDirPath, projectName);
      // Use recursive: false to ensure it fails if the directory somehow exists
      // but wasn't in the DB (though the check above should prevent this).
      await mkdir(projectPath, { recursive: false });

      // Insert into the database
      await this.db.execute(
        "INSERT INTO projects (id, name) VALUES ($1, $2)",
        [newProjectId, projectName]
      );

      // Fetch the newly created project to return it
      const newProject = await this.db.select<Project[]>(
        "SELECT id, name, created_at FROM projects WHERE id = $1",
        [newProjectId]
      );
      return newProject[0] || null; // Should always find the project

    } catch (e: any) { // Catch 'any' to access e.message
      console.error('Failed to create project:', e);
      // Re-throw the specific error (like duplicate name) or a generic one
      throw new Error(e.message || 'Failed to create project.');
       // Attempt to clean up directory if DB insert failed after creation? (Optional)
       return null;
     }
   }
// --- Save File Method ---
  public async saveFile(
    projectId: string,
    projectName: string, // Pass project name for path construction
    fileNameWithExt: string,
    jsonData: any
  ): Promise<void> { // Return void or details about the saved file
    if (!this.db || !this.appDirPath) {
      throw new Error('HubService not initialized.');
    }
    const finalFileName = fileNameWithExt; // Use the provided name directly
    const fileId = uuidv4();
    // Define a subfolder for profiles (optional but good practice)
    const subfolder = 'Saved Profiles';
    const relativePath = `${projectName}/${subfolder}/${finalFileName}`; // Path relative to Hubs Root
    const fullPath = await join(this.appDirPath, relativePath);
    const fileContent = JSON.stringify(jsonData, null, 2); // Pretty print JSON

    try {
      // 1. Ensure the subfolder exists
      const subfolderPath = await join(this.appDirPath, projectName, subfolder);
      await mkdir(subfolderPath, { recursive: true });

      // 2. Write the file to disk
      await writeTextFile(fullPath, fileContent);
      console.log(`File written to: ${fullPath}`);

      // 3. Insert record into the database
      await this.db.execute(
        `INSERT INTO files (id, project_id, name, relative_path, metadata_json)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          fileId,
          projectId,
          finalFileName,
          relativePath, // Store the path relative to Hubs root
          JSON.stringify({ type: 'Lead Profile', originalExtension: fileNameWithExt.split('.').pop() || null }) // Example metadata
        ]
      );
      console.log(`Database record created for file: ${finalFileName}`);

    } catch (e) {
      console.error(`Failed to save file '${finalFileName}' for project ID ${projectId}:`, e);
      // Consider cleanup if DB insert fails after file write?
      throw new Error(`Failed to save file: ${e}`);
    }
  }

  // --- Find Available Filename ---
  public async findAvailableFilename(
    projectId: string,
    projectName: string,
    subfolder: string,
    suggestedFileNameWithExt: string // e.g., 'lead_company.json', 'image.png'
  ): Promise<string> {
    if (!this.db || !this.appDirPath) {
      throw new Error('HubService not initialized.');
    }

    // Separate the base name and the extension
    const lastDotIndex = suggestedFileNameWithExt.lastIndexOf('.');
    let baseName = suggestedFileNameWithExt;
    let extension = ''; // Assume no extension if no dot found

    if (lastDotIndex > 0 && lastDotIndex < suggestedFileNameWithExt.length - 1) {
      // Ensure dot is not the first or last character
      baseName = suggestedFileNameWithExt.substring(0, lastDotIndex);
      extension = suggestedFileNameWithExt.substring(lastDotIndex); // Includes the dot (e.g., '.json')
    } else if (lastDotIndex === 0) {
      // Handle filenames starting with a dot (like .env)
      baseName = '';
      extension = suggestedFileNameWithExt;
    }
    // If lastDotIndex is -1 or at the end, treat the whole thing as baseName

    // Check if the original suggested name is available
    const originalRelativePath = `${projectName}/${subfolder}/${baseName}${extension}`;
    const existingOriginal = await this.db.select<{ count: number }[]>(
      "SELECT COUNT(*) as count FROM files WHERE project_id = $1 AND relative_path = $2",
      [projectId, originalRelativePath]
    );

    if (existingOriginal[0]?.count === 0) {
      return `${baseName}${extension}`; // Original name is free
    }

    // If original name is taken, find the highest number suffix
    let counter = 2;
    while (true) {
      // Append suffix before the extension
      const numberedName = `${baseName}_${counter}${extension}`;
      const numberedRelativePath = `${projectName}/${subfolder}/${numberedName}`;
      const existingNumbered = await this.db.select<{ count: number }[]>(
        "SELECT COUNT(*) as count FROM files WHERE project_id = $1 AND relative_path = $2",
        [projectId, numberedRelativePath]
      );

      if (existingNumbered[0]?.count === 0) {
        return numberedName; // Found an available numbered name
      }
      counter++;
      // Safety break
      if (counter > 1000) {
         console.error("Exceeded maximum filename suffix attempts. Returning original name.");
         return `${baseName}${extension}`; // Fallback
      }
    }
  }
}

// Export a singleton instance
export const hubService = new HubService();