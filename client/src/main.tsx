import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './contexts/AuthContext'
import { SaveDataProvider } from './contexts/SaveDataContext';
import { UserProvider } from './contexts/UserContext';
import { MarketPlaceProvider } from './contexts/MarketPlaceContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
      <AuthProvider>
        <UserProvider>
          <MarketPlaceProvider>
            <SaveDataProvider>
              <App />
            </SaveDataProvider>
          </MarketPlaceProvider>
        </UserProvider>
      </AuthProvider>
  </StrictMode>,
)