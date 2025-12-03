import {
  createContext,
  useState,
  useEffect,
  useContext,
  useCallback,
} from 'react';
import type { ReactNode } from 'react';
import { UsersService } from '../api-client';
import type { UserProfile } from '../api-client';
import { useAuth } from './AuthContext';

// 1. Define the shape of our User Profile data
type UserProfileState = UserProfile | null;

// 2. Define the shape of the Context
type UserContextType = {
  profile: UserProfileState;
  isLoading: boolean;
  refreshProfile: () => Promise<void>;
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
      // Background update - no global loading state needed
      const userProfile = await UsersService.getUserProfileUsersMeProfileGet();
      setProfile(userProfile);
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
      // We generally don't clear the profile on a transient network error
      // to avoid UI flashing, but for auth errors the AuthContext handles logout.
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  // 6. HEARTBEAT & INITIAL LOAD
  useEffect(() => {
    // A. Initial Fetch
    refreshProfile();

    // B. Set up the "Heartbeat" (Poll every 30 seconds)
    // This ensures that if credits are added externally (Admin, Stripe),
    // the UI stays in sync without the user doing anything.
    const intervalId = setInterval(() => {
      if (isAuthenticated) {
        refreshProfile();
      }
    }, 30_000); // 30,000 ms = 30 seconds

    // Cleanup: Stop the timer if the component unmounts or user logs out
    return () => clearInterval(intervalId);
  }, [refreshProfile, isAuthenticated]);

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