import { lazy } from 'react';
import type { ComponentType, LazyExoticComponent } from 'react';

// 1. UPDATE INTERFACE
export interface AppComponentProps {
  sessionId: string; // 
  setActiveView: (view: 'hubs' | 'marketplace') => void;
}

type AppRegistry = Record<
  string, 
  LazyExoticComponent<ComponentType<AppComponentProps>>
>;

export const APP_REGISTRY: AppRegistry = {
};

export const getAppComponent = (appId: string) => {
  return APP_REGISTRY[appId];
};