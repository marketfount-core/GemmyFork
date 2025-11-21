import { createContext, useState, useEffect, useContext, } from 'react';
import type { ReactNode } from 'react';
import { Store } from '@tauri-apps/plugin-store';
import { AppsService } from '../api-client';
import type { ApiApp, InstalledApp, } from '../types/app.types';
import { useAuth } from './AuthContext';

// 1. Define the name of our local "Library" manifest file
const MANIFEST_KEY = 'installed_apps';

// 2. Define the shape of the data our Context will provide
type MarketPlaceContextType = {
  installedApps: InstalledApp[];
  availableApps: ApiApp[];
  isLoading: boolean;
  downloadApp: (appToDownload: ApiApp) => Promise<void>;
  uninstallApp: (appToUninstall: InstalledApp) => Promise<void>;
};

// 3. Create the actual Context object
export const MarketPlaceContext = createContext<MarketPlaceContextType | undefined>(
  undefined,
);

// 4. Create the "Provider" component that will wrap our entire app
export function MarketPlaceProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const [availableApps, setAvailableApps] = useState<ApiApp[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [allServerApps, setAllServerApps] = useState<ApiApp[]>([]); // Store this

  // 5. This effect runs when the app loads and the user is logged in
  useEffect(() => {
    // Don't run if the user isn't logged in
    if (!isAuthenticated) {
      setIsLoading(false);
      return;
    }

    const initializeAppLibrary = async () => {
      setIsLoading(true);
      try {
        const manifestStore = await Store.load('app-library.manifest');

        // --- A: Load Local Data ---
        // Get our list of already-installed apps from the local file
        let localManifest =
          (await manifestStore.get<InstalledApp[]>(MANIFEST_KEY)) || [];

        // --- B: Load Server Data ---
        // Fetch the master lists from the backend API
        const response = await AppsService.getMarketplaceAppsMarketPlaceGet();
        const allApps: ApiApp[] = response.all_apps;
        const userEntitlements: string[] = response.user_entitlements;

        setAllServerApps(allApps); // <-- Store all apps for later

        // --- C: Handle "First Run" Lead Profiler Auto-Install ---
        // This is the "Pre-populate the Manifest" logic
        if (localManifest.length === 0) {
          console.log('First run detected: Auto-installing Lead Profiler...');

          const leadProfilerApp = allApps.find(
            (app) => app.name === 'Lead Profiler',
          );
          
          const userIsEntitled = userEntitlements.some(
            (appId) => appId === leadProfilerApp?.id,
          );

          if (leadProfilerApp && userIsEntitled) {
            // Add it to our local manifest as if it's already installed
            const profilerToInstall: InstalledApp = {
              id: leadProfilerApp.id,
              name: leadProfilerApp.name,
              description: leadProfilerApp.description,
              version: leadProfilerApp.version,
            };
            localManifest.push(profilerToInstall);
            // Save the manifest immediately
            await manifestStore.set(MANIFEST_KEY, localManifest);
            await manifestStore.save();
          }
        }

        // --- D: Core Comparison Logic ---
        // Now we figure out what's "Installed" vs. "Available"

        // 1. Get a simple list of all installed app IDs for easy lookup
        const installedAppIds = new Set(
          localManifest.map((app: InstalledApp) => app.id),
        );

        // 2. Get a simple list of all app IDs the user is *allowed* to have
        const entitledAppIds = new Set(userEntitlements);

        // "Available Apps" are apps that are:
        // - In the master `allApps` list
        // - The user is entitled to
        // - NOT in the `installedAppIds` list
        const finalAvailableApps = allApps.filter(
          (app) =>
            entitledAppIds.has(app.id) && !installedAppIds.has(app.id),
        );

        // --- E: Set State ---
        // The UI will now receive these two clean lists
        setInstalledApps(localManifest); // This is our source of truth
        setAvailableApps(finalAvailableApps);
        
      } catch (error) {
        console.error('Failed to load MarketPlace:', error);
        // Handle error state appropriately, e.g., show a toast
      } finally {
        setIsLoading(false);
      }
    };

    initializeAppLibrary();
  }, [isAuthenticated]); // This whole function re-runs if the user logs in/out

// --- CREATE THE DOWNLOAD FUNCTION ---
  const downloadApp = async (appToDownload: ApiApp) => {
    console.log('Downloading app:', appToDownload.name);
    // This is the "Download Workflow" 
    
    // a. Create the new "InstalledApp" object
    const newInstalledApp: InstalledApp = {
      id: appToDownload.id,
      name: appToDownload.name,
      description: appToDownload.description,
      version: appToDownload.version,
    };

    // b. Update the local manifest file
    const manifestStore = await Store.load('app-library.manifest');
    const localManifest =
      (await manifestStore.get<InstalledApp[]>(MANIFEST_KEY)) || [];
    
    localManifest.push(newInstalledApp);
    await manifestStore.set(MANIFEST_KEY, localManifest);
    await manifestStore.save();

    // c. Update the React state to dynamically move the card
    setInstalledApps((current) => [...current, newInstalledApp]);
    setAvailableApps((current) =>
      current.filter((app) => app.id !== appToDownload.id),
    );
    console.log('App installed:', newInstalledApp.name);
  };

  // --- CREATE THE UNINSTALL FUNCTION ---
  const uninstallApp = async (appToUninstall: InstalledApp) => {
    console.log('Uninstalling app:', appToUninstall.name);
    // This is the "Uninstallation" logic 

    // a. Update the local manifest file
    const manifestStore = await Store.load('app-library.manifest');
    let localManifest =
      (await manifestStore.get<InstalledApp[]>(MANIFEST_KEY)) || [];

    // Remove the app from the manifest
    localManifest = localManifest.filter((app) => app.id !== appToUninstall.id);
    await manifestStore.set(MANIFEST_KEY, localManifest);
    await manifestStore.save();

    // b. Update the React state to dynamically move the card
    setInstalledApps((current) =>
      current.filter((app) => app.id !== appToUninstall.id),
    );
    
    // Find the full app details from our saved server list
    const appToAddBack = allServerApps.find(app => app.id === appToUninstall.id);
    if (appToAddBack) {
      setAvailableApps((current) => [...current, appToAddBack]);
    }
    console.log('App uninstalled:', appToUninstall.name);
  };

  // 6. Provide the values to all child components
  const value = {
    installedApps,
    availableApps,
    isLoading,
    downloadApp,
    uninstallApp,
  };

  return (
    <MarketPlaceContext.Provider value={value}>
      {children}
    </MarketPlaceContext.Provider>
  );
}

// 7. Create a simple "hook" to make it easy to use this context
// We will use this in our UI components later
export const useMarketPlace = () => {
  const context = useContext(MarketPlaceContext);
  if (context === undefined) {
    throw new Error('useMarketPlace must be used within a MarketPlaceProvider');
  }
  return context;
};