import { useEffect } from 'react';
import { useAuth } from './contexts/AuthContext';
import { LoginForm } from './components/Login';
import { hubService } from './services/HubService';

function App() {
  const { isAuthenticated, isLoading, logout, accessToken } = useAuth();

  // --- useEffect HOOK ---
  useEffect(() => {
    if (isAuthenticated) {
      // Once the user is logged in, initialize the local Hubs system.
      hubService.initialize();
    }
  }, [isAuthenticated]); // Run this when isAuthenticated changes

  if (isLoading) {
    return <div>Loading session...</div>;
  }

  return (
    <div className="container">
      {isAuthenticated ? (
        <div>
          <h1>Welcome!</h1>
          <p>You are logged in.</p>
          <button onClick={() => logout()}>Logout</button>
          <pre style={{ fontSize: '10px', wordBreak: 'break-all' }}>
            Access Token (in memory): {accessToken}
          </pre>
        </div>
      ) : (
        <LoginForm />
      )}
    </div>
  );
}

export default App;