import { lazy } from 'react';
import type { ComponentType, LazyExoticComponent } from 'react';

// 1. UPDATE INTERFACE
export interface AppComponentProps {
  sessionId: string; // <-- NEW REQUIRED PROP
  setActiveView: (view: 'hubs' | 'marketplace') => void;
}

type AppRegistry = Record<
  string, 
  LazyExoticComponent<ComponentType<AppComponentProps>>
>;

export const APP_REGISTRY: AppRegistry = {
  'f47ac10b-58cc-4372-a567-0e02b2c3d479': lazy(() => 
    import('../components/apps/LeadProfiler').then(module => ({ 
      default: module.LeadProfiler 
    }))
  ),
};

export const getAppComponent = (appId: string) => {
  return APP_REGISTRY[appId];
};