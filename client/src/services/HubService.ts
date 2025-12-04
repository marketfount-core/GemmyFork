// client/src/services/HubService.ts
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

  // --- HELPER: Recursive Directory Scan ---
  // Returns a flat list of ALL files in the directory tree
  private async scanDirectoryRecursively(
    basePath: string, 
    projectId: string
  ): Promise<{ name: string; relativePath: string }[]> {
    let results: { name: string; relativePath: string }[] = [];
    
    // Safety check
    if (!(await exists(basePath, { baseDir: BaseDirectory.Document }))) {
        return [];
    }

    const entries = await readDir(basePath, { baseDir: BaseDirectory.Document });
    
    for (const entry of entries) {
        const fullRelativePath = `${basePath}/${entry.name}`;
        
        if (entry.isDirectory) {
            // Recurse into subdirectory
            const subResults = await this.scanDirectoryRecursively(fullRelativePath, projectId);
            results = results.concat(subResults);
        } else if (entry.isFile && entry.name.endsWith('.json')) { // Filter for supported types
            // Store the full path relative to Document root, but we usually want relative to Project?
            // Actually our DB stores relative to Document root (MarketFount Dynamics/Project/...)
            results.push({
                name: entry.name,
                relativePath: fullRelativePath
            });
        }
    }
    return results;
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
    
    // 1. SYNC STEP A: Prune DB
    const dbProjects = await db.select<Project[]>('SELECT * FROM projects');
    for (const p of dbProjects) {
      const projectPath = `${this.ROOT_FOLDER}/${p.name}`;
      if (!(await exists(projectPath, { baseDir: BaseDirectory.Document }))) {
        await db.execute('DELETE FROM files WHERE project_id = $1', [p.id]);
        await db.execute('DELETE FROM projects WHERE id = $1', [p.id]);
      }
    }

    // 2. SYNC STEP B: Discover Disk
    const diskEntries = await readDir(this.ROOT_FOLDER, { baseDir: BaseDirectory.Document });
    for (const entry of diskEntries) {
        if (entry.isDirectory) {
            const id = uuidv4();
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
    await db.execute(
        `INSERT INTO projects (id, name) 
         SELECT $1, $2 
         WHERE NOT EXISTS(SELECT 1 FROM projects WHERE name = $2)`, 
        [id, name]
    );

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

    // 2. Discover Disk (RECURSIVE NOW)
    const projectRootPath = `${this.ROOT_FOLDER}/${projectName}`;
    
    if (await exists(projectRootPath, { baseDir: BaseDirectory.Document })) {
        // Use our new recursive scanner
        const allFiles = await this.scanDirectoryRecursively(projectRootPath, projectId);
        
        for (const file of allFiles) {
            const id = uuidv4();
            await db.execute(
                `INSERT INTO files (id, project_id, name, relative_path, metadata_json) 
                 SELECT $1, $2, $3, $4, $5 
                 WHERE NOT EXISTS(SELECT 1 FROM files WHERE relative_path = $4)`,
                [id, projectId, file.name, file.relativePath, JSON.stringify({})]
            );
        }
    }

    return await db.select<HubFile[]>(
      'SELECT * FROM files WHERE project_id = $1 ORDER BY created_at DESC', 
      [projectId]
    );
  }

  // --- SAVING DATA ---

  // Check if a file exists (for overwrite warning)
  async fileExists(projectId: string, projectName: string, subfolder: string, fileName: string): Promise<boolean> {
    const relativePath = `${this.ROOT_FOLDER}/${projectName}/${subfolder}/${fileName}`;
    return await exists(relativePath, { baseDir: BaseDirectory.Document });
  }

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
    const file = await db.select<HubFile[]>('SELECT * FROM files WHERE id = $1', [fileId]);
    if (file.length === 0) return;

    const relativePath = file[0].relative_path;

    if (await exists(relativePath, { baseDir: BaseDirectory.Document })) {
      await remove(relativePath, { baseDir: BaseDirectory.Document });
    }

    await db.execute('DELETE FROM files WHERE id = $1', [fileId]);
  }

  async deleteProject(projectId: string) {
    const db = await this.getDb();
    const project = await db.select<Project[]>('SELECT * FROM projects WHERE id = $1', [projectId]);
    if (project.length === 0) return;

    const projectPath = `${this.ROOT_FOLDER}/${project[0].name}`;

    if (await exists(projectPath, { baseDir: BaseDirectory.Document })) {
      await remove(projectPath, { baseDir: BaseDirectory.Document, recursive: true });
    }

    await db.execute('DELETE FROM files WHERE project_id = $1', [projectId]);
    await db.execute('DELETE FROM projects WHERE id = $1', [projectId]);
  }
}

export const hubService = new HubService();