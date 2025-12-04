import { createContext, useState, useEffect, useContext, useCallback } from 'react';
import type { ReactNode } from 'react';
import { Store } from '@tauri-apps/plugin-store';
import { AppsService } from '../api-client';
import type { ApiApp, InstalledApp } from '../types/app.types';
import { useAuth } from './AuthContext';

const MANIFEST_KEY = 'installed_apps';

type MarketPlaceContextType = {
  installedApps: InstalledApp[];
  availableApps: ApiApp[];
  isLoading: boolean;
  downloadApp: (appToDownload: ApiApp) => Promise<void>;
  uninstallApp: (appToUninstall: InstalledApp) => Promise<void>;
};

export const MarketPlaceContext = createContext<MarketPlaceContextType | undefined>(
  undefined,
);

export function MarketPlaceProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const [availableApps, setAvailableApps] = useState<ApiApp[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [allServerApps, setAllServerApps] = useState<ApiApp[]>([]); 

  // 1. Define the Fetch Logic (Reusable)
  const initializeAppLibrary = useCallback(async (isBackground = false) => {
      // Only block UI if this is the FIRST load (not background)
      if (!isBackground) setIsLoading(true);
      
      try {
        const manifestStore = await Store.load('app-library.manifest');

        // --- A: Load Local Data ---
        let localManifest =
          (await manifestStore.get<InstalledApp[]>(MANIFEST_KEY)) || [];

        // --- B: Load Server Data ---
        const response = await AppsService.getMarketplaceAppsMarketPlaceGet();
        const allApps: ApiApp[] = response.all_apps;
        
        // Note: Entitlements are useful for "Owned" vs "Available" logic, 
        // but for MVP "Open Market", we just filter by installation status.
        // const userEntitlements: string[] = response.user_entitlements;

        setAllServerApps(allApps);

        // --- AUTO-UPDATE INSTALLED APPS (Silent Sync) ---
        let manifestChanged = false;
        
        localManifest = localManifest.map(localApp => {
            const serverVersion = allApps.find(a => a.id === localApp.id);
            if (serverVersion) {
                // Check if Server has newer info (Price, Version, or Recipe)
                if (localApp.version !== serverVersion.version || 
                    JSON.stringify(localApp.ui_definition) !== JSON.stringify(serverVersion.ui_definition)) {
                    
                    console.log(`[Heartbeat] Auto-updating definition for ${localApp.name}`);
                    manifestChanged = true;
                    return {
                        ...localApp,
                        name: serverVersion.name,
                        description: serverVersion.description,
                        silver_credits_per_run: serverVersion.silver_credits_per_run,
                        version: serverVersion.version,
                        ui_definition: serverVersion.ui_definition 
                    };
                }
            }
            return localApp;
        });

        if (manifestChanged) {
            await manifestStore.set(MANIFEST_KEY, localManifest);
            await manifestStore.save();
        }

        // --- C: Handle "First Run" Lead Profiler Auto-Install ---
        if (localManifest.length === 0) {
          console.log('First run detected: Auto-installing Lead Profiler...');
          const leadProfilerApp = allApps.find((app) => app.name === 'Lead Profiler');
          
          if (leadProfilerApp) {
            const profilerToInstall: InstalledApp = {
              id: leadProfilerApp.id,
              name: leadProfilerApp.name,
              description: leadProfilerApp.description,
              version: leadProfilerApp.version,
              ui_definition: leadProfilerApp.ui_definition,
            };
            localManifest.push(profilerToInstall);
            await manifestStore.set(MANIFEST_KEY, localManifest);
            await manifestStore.save();
          }
        }

        // --- D: Core Comparison Logic ---
        const installedAppIds = new Set(localManifest.map((app) => app.id));
        
        // Show ALL apps not currently installed
        const finalAvailableApps = allApps.filter((app) => !installedAppIds.has(app.id));

        // --- E: Set State ---
        setInstalledApps(localManifest);
        setAvailableApps(finalAvailableApps);

      } catch (error) {
        console.error('Failed to load MarketPlace:', error);
      } finally {
        if (!isBackground) setIsLoading(false);
      }
  }, []);

  // 2. The Effect Loop (Initial Load + Heartbeat)
  useEffect(() => {
    if (!isAuthenticated) {
      setIsLoading(false);
      return;
    }

    // A. Initial Load (Blocking)
    initializeAppLibrary(false);

    // B. Heartbeat (Non-Blocking) - Runs every 5 minutes
    const intervalId = setInterval(() => {
        initializeAppLibrary(true);
    }, 5 * 60 * 1000); // 5 Minutes

    return () => clearInterval(intervalId);
  }, [isAuthenticated, initializeAppLibrary]);


  // --- ACTIONS ---

  const downloadApp = async (appToDownload: ApiApp) => {
    console.log('Downloading app:', appToDownload.name);
    const newInstalledApp: InstalledApp = {
      id: appToDownload.id,
      name: appToDownload.name,
      description: appToDownload.description,
      version: appToDownload.version,
      ui_definition: appToDownload.ui_definition, // Capture the recipe
    };

    const manifestStore = await Store.load('app-library.manifest');
    const localManifest = (await manifestStore.get<InstalledApp[]>(MANIFEST_KEY)) || [];

    localManifest.push(newInstalledApp);
    await manifestStore.set(MANIFEST_KEY, localManifest);
    await manifestStore.save();

    setInstalledApps((current) => [...current, newInstalledApp]);
    setAvailableApps((current) =>
      current.filter((app) => app.id !== appToDownload.id),
    );
  };

  const uninstallApp = async (appToUninstall: InstalledApp) => {
    console.log('Uninstalling app:', appToUninstall.name);

    const manifestStore = await Store.load('app-library.manifest');
    let localManifest = (await manifestStore.get<InstalledApp[]>(MANIFEST_KEY)) || [];

    localManifest = localManifest.filter((app) => app.id !== appToUninstall.id);
    await manifestStore.set(MANIFEST_KEY, localManifest);
    await manifestStore.save();

    setInstalledApps((current) =>
      current.filter((app) => app.id !== appToUninstall.id),
    );

    const appToAddBack = allServerApps.find((app) => app.id === appToUninstall.id);
    if (appToAddBack) {
      setAvailableApps((current) => [...current, appToAddBack]);
    }
  };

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

export const useMarketPlace = () => {
  const context = useContext(MarketPlaceContext);
  if (context === undefined) {
    throw new Error('useMarketPlace must be used within a MarketPlaceProvider');
  }
  return context;
};