/*
 * This is the 'App' object we get from our backend API.
 * It's defined in `server/app/schemas.py` as `AppDetails`.
 */
export type ApiApp = {
  id: string;
  name: string;
  description: string;
  silver_credits_per_run: number;
  version: string;
  min_client_version: string;
};

/* This is the object we will save in our local "Library" manifest file.
 * It represents an app that is downloaded to the user's computer.
 */
export type InstalledApp = {
  id: string;
  version: string;
  name: string;
  description: string; 
  // We can add more fields here later, like `download_path`
};