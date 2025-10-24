import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './contexts/AuthContext'
import { SaveDataProvider } from './contexts/SaveDataContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
      <AuthProvider>
        <SaveDataProvider>
          <App />
        </SaveDataProvider>
      </AuthProvider>
  </StrictMode>,
)