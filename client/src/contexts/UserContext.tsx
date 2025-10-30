// C:\Users\camde\OneDrive\Documents\BUSINESS\1 MarketFount\MF Dynamics\MarketFountDynamics\client\src\contexts\UserContext.tsx

import {
  createContext,
  useState,
  useEffect,
  useContext,
  useCallback,
} from 'react';
import type { ReactNode } from 'react';
import { UsersService } from '../api-client';
import type { UserProfile } from '../api-client'; // Our new, auto-generated type
import { useAuth } from './AuthContext';

// 1. Define the shape of our User Profile data
type UserProfileState = UserProfile | null;

// 2. Define the shape of the Context
type UserContextType = {
  profile: UserProfileState;
  isLoading: boolean;
  refreshProfile: () => Promise<void>; // A function to manually refetch
};

// 3. Create the Context
const UserContext = createContext<UserContextType | undefined>(undefined);

// 4. Create the Provider
export function UserProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [profile, setProfile] = useState<UserProfileState>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 5. Define the fetch/refresh function
  const refreshProfile = useCallback(async () => {
    if (!isAuthenticated) {
      setProfile(null);
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const userProfile = await UsersService.getUserProfileUsersMeProfileGet();
      setProfile(userProfile);
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
      setProfile(null); // Clear profile on error
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]); // Re-create this function if auth state changes

  // 6. Fetch profile when auth state changes (e.g., on login)
  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]); // Run when refreshProfile is created/updated

  // 7. Provide the values
  const value = {
    profile,
    isLoading,
    refreshProfile,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

// 8. Create the "hook" to use the context
export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};