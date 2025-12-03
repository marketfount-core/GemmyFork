import Database from '@tauri-apps/plugin-sql';
import { 
  BaseDirectory, 
  exists, 
  writeTextFile, 
  mkdir,
  readDir,
  remove
} from '@tauri-apps/plugin-fs';
import { v4 as uuidv4 } from 'uuid';

export interface Project {
  id: string;
  name: string;
  created_at: string;
}

export interface HubFile {
  id: string;
  project_id: string;
  name: string;
  relative_path: string;
  created_at: string;
}

class HubService {
  private dbPromise: Promise<Database> | null = null;
  private readonly ROOT_FOLDER = 'MarketFount Dynamics';

  private async getDb(): Promise<Database> {
    if (!this.dbPromise) {
      this.dbPromise = Database.load('sqlite:marketfount.db');
    }
    return this.dbPromise;
  }

  // --- SELF-HEALING & INITIALIZATION ---

  async ensureRootExists() {
    const rootExists = await exists(this.ROOT_FOLDER, { baseDir: BaseDirectory.Document });
    if (!rootExists) {
      await mkdir(this.ROOT_FOLDER, { baseDir: BaseDirectory.Document, recursive: true });
    }
  }

  // --- PROJECT MANAGEMENT ---

  async getProjects(): Promise<Project[]> {
    await this.ensureRootExists();
    const db = await this.getDb();
    
    // 1. SYNC STEP A: Prune DB (Remove records missing on disk)
    const dbProjects = await db.select<Project[]>('SELECT * FROM projects');
    for (const p of dbProjects) {
      const projectPath = `${this.ROOT_FOLDER}/${p.name}`;
      if (!(await exists(projectPath, { baseDir: BaseDirectory.Document }))) {
        console.warn(`Project "${p.name}" missing on disk. Cleaning up DB...`);
        await db.execute('DELETE FROM files WHERE project_id = $1', [p.id]);
        await db.execute('DELETE FROM projects WHERE id = $1', [p.id]);
      }
    }

    // 2. SYNC STEP B: Discover Disk (Atomic Insert)
    const diskEntries = await readDir(this.ROOT_FOLDER, { baseDir: BaseDirectory.Document });
    for (const entry of diskEntries) {
        if (entry.isDirectory) {
            const id = uuidv4();
            // ATOMIC FIX: Only insert if name doesn't exist.
            // This prevents the "Double-Render" race condition.
            await db.execute(
                `INSERT INTO projects (id, name) 
                 SELECT $1, $2 
                 WHERE NOT EXISTS(SELECT 1 FROM projects WHERE name = $2)`, 
                [id, entry.name]
            );
        }
    }
    
    return await db.select<Project[]>('SELECT * FROM projects ORDER BY created_at DESC');
  }

  async createProject(name: string): Promise<Project> {
    await this.ensureRootExists();
    const db = await this.getDb();
    const projectPath = `${this.ROOT_FOLDER}/${name}`;
    
    if (await exists(projectPath, { baseDir: BaseDirectory.Document })) {
        throw new Error('A project with this name already exists.');
    }

    await mkdir(projectPath, { baseDir: BaseDirectory.Document });
    
    const id = uuidv4();
    // ATOMIC FIX: Safe insert here too
    await db.execute(
        `INSERT INTO projects (id, name) 
         SELECT $1, $2 
         WHERE NOT EXISTS(SELECT 1 FROM projects WHERE name = $2)`, 
        [id, name]
    );

    // Fetch the authoritative record (handles case where race condition happened)
    const result = await db.select<Project[]>('SELECT * FROM projects WHERE name = $1', [name]);
    return result[0];
  }

  // --- FILE MANAGEMENT ---

  async getProjectFiles(projectId: string): Promise<HubFile[]> {
    const db = await this.getDb();
    
    const project = await db.select<Project[]>('SELECT * FROM projects WHERE id = $1', [projectId]);
    if (project.length === 0) return []; 
    const projectName = project[0].name;

    // 1. Prune DB
    const dbFiles = await db.select<HubFile[]>('SELECT * FROM files WHERE project_id = $1', [projectId]);
    for (const f of dbFiles) {
      if (!(await exists(f.relative_path, { baseDir: BaseDirectory.Document }))) {
        await db.execute('DELETE FROM files WHERE id = $1', [f.id]);
      }
    }

    // 2. Discover Disk
    const subfolder = 'Saved Profiles';
    const folderPath = `${this.ROOT_FOLDER}/${projectName}/${subfolder}`;
    
    if (await exists(folderPath, { baseDir: BaseDirectory.Document })) {
        const diskEntries = await readDir(folderPath, { baseDir: BaseDirectory.Document });
        
        for (const entry of diskEntries) {
            if (entry.isFile && entry.name.endsWith('.json')) {
                const relativePath = `${this.ROOT_FOLDER}/${projectName}/${subfolder}/${entry.name}`;
                const id = uuidv4();
                
                // ATOMIC FIX for Files
                await db.execute(
                    `INSERT INTO files (id, project_id, name, relative_path, metadata_json) 
                     SELECT $1, $2, $3, $4, $5 
                     WHERE NOT EXISTS(SELECT 1 FROM files WHERE relative_path = $4)`,
                    [id, projectId, entry.name, relativePath, JSON.stringify({})]
                );
            }
        }
    }

    return await db.select<HubFile[]>(
      'SELECT * FROM files WHERE project_id = $1 ORDER BY created_at DESC', 
      [projectId]
    );
  }

  // --- SAVING DATA ---

  async findAvailableFilename(
    projectId: string, 
    projectName: string, 
    subfolder: string, 
    baseName: string
  ): Promise<string> {
    const db = await this.getDb();
    let fileName = baseName;
    let counter = 1;

    while (true) {
      const relativePath = `${this.ROOT_FOLDER}/${projectName}/${subfolder}/${fileName}`;
      const dbExists = await db.select<HubFile[]>('SELECT id FROM files WHERE relative_path = $1', [relativePath]);
      const diskExists = await exists(relativePath, { baseDir: BaseDirectory.Document });

      if (dbExists.length === 0 && !diskExists) {
        return fileName;
      }

      const nameParts = baseName.split('.');
      const ext = nameParts.pop();
      const name = nameParts.join('.');
      fileName = `${name} (${counter}).${ext}`;
      counter++;
    }
  }

  async saveFile(projectId: string, projectName: string, fileName: string, data: any) {
    await this.ensureRootExists();
    const db = await this.getDb();
    const id = uuidv4();
    const subfolder = 'Saved Profiles';
    
    const relativePath = `${this.ROOT_FOLDER}/${projectName}/${subfolder}/${fileName}`;
    const fullFolderPath = `${this.ROOT_FOLDER}/${projectName}/${subfolder}`;
    const fullFilePath = `${fullFolderPath}/${fileName}`;

    if (!(await exists(fullFolderPath, { baseDir: BaseDirectory.Document }))) {
        await mkdir(fullFolderPath, { baseDir: BaseDirectory.Document, recursive: true });
    }

    const content = JSON.stringify(data, null, 2);
    await writeTextFile(fullFilePath, content, { baseDir: BaseDirectory.Document });

    await db.execute(
        'INSERT OR REPLACE INTO files (id, project_id, name, relative_path, metadata_json) VALUES ($1, $2, $3, $4, $5)',
        [id, projectId, fileName, relativePath, JSON.stringify({})]
    );
  }

  // --- DELETION ---

  async deleteFile(fileId: string) {
    const db = await this.getDb();
    
    // 1. Get file info to find path
    const file = await db.select<HubFile[]>('SELECT * FROM files WHERE id = $1', [fileId]);
    if (file.length === 0) return; // Already gone

    const relativePath = file[0].relative_path;

    // 2. Delete from Disk
    if (await exists(relativePath, { baseDir: BaseDirectory.Document })) {
      await remove(relativePath, { baseDir: BaseDirectory.Document });
    }

    // 3. Delete from DB
    await db.execute('DELETE FROM files WHERE id = $1', [fileId]);
    console.log(`Deleted file: ${relativePath}`);
  }

  async deleteProject(projectId: string) {
    const db = await this.getDb();

    // 1. Get project info to find folder
    const project = await db.select<Project[]>('SELECT * FROM projects WHERE id = $1', [projectId]);
    if (project.length === 0) return;

    const projectPath = `${this.ROOT_FOLDER}/${project[0].name}`;

    // 2. Delete Folder from Disk (Recursive)
    // This removes all files inside it physically
    if (await exists(projectPath, { baseDir: BaseDirectory.Document })) {
      await remove(projectPath, { baseDir: BaseDirectory.Document, recursive: true });
    }

    // 3. Delete from DB (Files first, then Project)
    await db.execute('DELETE FROM files WHERE project_id = $1', [projectId]);
    await db.execute('DELETE FROM projects WHERE id = $1', [projectId]);
    
    console.log(`Deleted project: ${projectPath}`);
  }
  
  // Check if a file exists (for overwrite warning)
  async fileExists(projectId: string, projectName: string, subfolder: string, fileName: string): Promise<boolean> {
    const relativePath = `${this.ROOT_FOLDER}/${projectName}/${subfolder}/${fileName}`;
    
    // Check Disk (Authoritative)
    // We check disk because that's what matters for overwriting data
    return await exists(relativePath, { baseDir: BaseDirectory.Document });
  }
}

export const hubService = new HubService();