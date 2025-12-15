import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { OpenAPI } from '../api-client/core/OpenAPI';
import { AuthService } from '../api-client/services/AuthService';
import type { Token } from '../api-client/models/Token';
import type { UserLogin } from '../api-client/models/UserLogin';

// VERIFICATION LOG
console.log("💥💥💥 AUTH CONTEXT LOADED - CAMELCASE FIX 💥💥💥");

OpenAPI.BASE = import.meta.env.VITE_API_BASE_URL;

const REFRESH_TOKEN_ACCOUNT = 'refresh_token';

interface AuthContextType {
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: UserLogin) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const tryRefreshSession = async () => {
      try {
        // FIX: Use 'getItem' (camelCase)
        const storedRefreshToken = await invoke<string>('plugin:keychain|getItem', {
            key: REFRESH_TOKEN_ACCOUNT
        });

        if (!storedRefreshToken) {
          throw new Error('No refresh token found');
        }

        const response: Token = await AuthService.refreshAccessTokenRefreshPost({
          refresh_token: storedRefreshToken,
        });

        setAccessToken(response.access_token);
        OpenAPI.TOKEN = response.access_token; 

        // FIX: Use 'saveItem' (camelCase)
        await invoke('plugin:keychain|saveItem', {
            key: REFRESH_TOKEN_ACCOUNT,
            password: response.refresh_token
        });

      } catch (error) {
        console.error('Refresh failed / No session:', error);
        setAccessToken(null);
        try {
          // FIX: Use 'removeItem' (camelCase)
          await invoke('plugin:keychain|removeItem', {
            key: REFRESH_TOKEN_ACCOUNT
          });
        } catch (deleteError) {
          console.warn('Delete failed:', deleteError);
        }
      } finally {
        setIsLoading(false);
      }
    };

    tryRefreshSession();
  }, []);

  const login = async (credentials: UserLogin) => {
    const response: Token =
      await AuthService.loginForAccessTokenLoginPost(credentials);

    setAccessToken(response.access_token);
    OpenAPI.TOKEN = response.access_token;

    // FIX: Use 'saveItem' (camelCase)
    await invoke('plugin:keychain|saveItem', {
        key: REFRESH_TOKEN_ACCOUNT,
        password: response.refresh_token
    });
  };

  const logout = async () => {
    setAccessToken(null);
    OpenAPI.TOKEN = undefined;

    // FIX: Use 'removeItem' (camelCase)
    await invoke('plugin:keychain|removeItem', {
        key: REFRESH_TOKEN_ACCOUNT
    });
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

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};