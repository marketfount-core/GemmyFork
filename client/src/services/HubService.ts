import { documentDir, join } from '@tauri-apps/api/path';
import { mkdir } from '@tauri-apps/plugin-fs';
import Database from '@tauri-apps/plugin-sql';

const APP_DIR_NAME = 'MarketFount Dynamics';
const DB_NAME = 'sqlite:marketfount.db';

class HubService {
  private db: Database | null = null;

  public async initialize(): Promise<void> {
    try {
      // 1. Get the path to the user's Documents folder
      const docDir = await documentDir();

      // 2. Create our root "Hubs" directory
      const appDirPath = await join(docDir, APP_DIR_NAME);
      await mkdir(appDirPath, { recursive: true });

      console.log(`Hubs directory ensured at: ${appDirPath}`);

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
    }
  }
}

// Export a singleton instance
export const hubService = new HubService();