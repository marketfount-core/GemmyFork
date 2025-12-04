// client/src/types/app.types.ts
import type { AppDetails } from '../api-client';

// Re-export AppDetails as ApiApp for convenience
export type ApiApp = AppDetails;

// Define what we store locally in "app-library.manifest"
export interface InstalledApp {
  id: string;
  name: string;
  description: string;
  version: string;
  // NEW: Store the UI Recipe locally so apps work offline/instantly
  ui_definition?: any; 
}