import { createContext, useContext, useState, useEffect, } from 'react';
import type { ReactNode } from 'react';
import { Store } from '@tauri-apps/plugin-store';
// Import from the specific generated folders
import { OpenAPI } from '../api-client/core/OpenAPI';
import { AuthService } from '../api-client/services/AuthService';
import type { Token } from '../api-client/models/Token';
import type { UserLogin } from '../api-client/models/UserLogin';

// Tell the API client where our backend is
OpenAPI.BASE = 'http://127.0.0.1:8000';

// 1. Setup our secure store
// This file will be saved in the app's private data dir
let sessionStore: Store | null = null; // Declare but don't initialize yet
// 2. Define the shape of our context
interface AuthContextType {
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: UserLogin) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// 3. Create the Provider component
export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 4. On app load, try to refresh the session
  useEffect(() => {
    const tryRefreshSession = async () => {
      try {
        sessionStore = await Store.load('.session');
        // Check the secure store for a refresh token
        const storedRefreshToken = await sessionStore.get<string>('refresh_token');

        if (!storedRefreshToken) {
          throw new Error('No refresh token found');
        }

        // Use the refresh token to get a new access token
        const response: Token = await AuthService.refreshAccessTokenRefreshPost({
          refresh_token: storedRefreshToken,
        });

        // SUCCESS!
        // Store new access token in memory (React state)
        setAccessToken(response.access_token);
        OpenAPI.TOKEN = response.access_token; // Set for all future API calls

        // Store new refresh token securely
        await sessionStore.set('refresh_token', response.refresh_token);

      } catch (error) {
        // Failure means the refresh token is invalid or expired.
        console.error('Refresh failed:', error);
        setAccessToken(null);
       // We only try to delete if the store was loaded
      if (sessionStore) { // <-- Add check
           try {
             await sessionStore.delete('refresh_token');
           } catch (deleteError) {
             console.error("Failed to delete refresh token:", deleteError);
           }
         }
       } finally {
         setIsLoading(false);
       }
    };

    tryRefreshSession();
  }, []);

  // 5. Define the login function
  const login = async (credentials: UserLogin) => {
    const response: Token = await AuthService.loginForAccessTokenLoginPost(credentials);
  // --- LOAD THE STORE HERE ---
    if (!sessionStore) {
      sessionStore = await Store.load('.session');
    }

    // Store access token in memory
    setAccessToken(response.access_token);
    OpenAPI.TOKEN = response.access_token;

    // Store refresh token securely
    await sessionStore.set('refresh_token', response.refresh_token);
    await sessionStore.save(); // Explicitly save to disk
  };

  // 6. Define the logout function
  const logout = async () => {
    setAccessToken(null);
    OpenAPI.TOKEN = undefined;
    // --- LOAD THE STORE HERE ---
    if (!sessionStore) {
      sessionStore = await Store.load('.session');
    }
    await sessionStore.delete('refresh_token');
    await sessionStore.save();
  };

  const value = {
    accessToken,
    isAuthenticated: !!accessToken,
    isLoading,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// 7. Create a hook to easily use the context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};