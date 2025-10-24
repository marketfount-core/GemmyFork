import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

interface SaveDataContextType {
  dataToSave: any | null; // Holds the data (e.g., profile JSON)
  fileNameSuggestionData: { leadName: string; companyName: string } | null; // Optional suggested filename
  setDataToSave: (data: any | null, suggestionData?: { leadName: string; companyName: string } | null) => void;
  clearDataToSave: () => void;
}

const SaveDataContext = createContext<SaveDataContextType | undefined>(undefined);

export function SaveDataProvider({ children }: { children: ReactNode }) {
  const [dataToSave, setDataToSaveState] = useState<any | null>(null);
  const [fileNameSuggestionData, setFileNameSuggestionDataState] = useState<{ leadName: string; companyName: string } | null>(null);
  const setDataToSave = (data: any | null, suggestionData?: { leadName: string; companyName: string } | null) => {    
    setDataToSaveState(data);
    setFileNameSuggestionDataState(suggestionData || null);
  };

  const clearDataToSave = () => {
    setDataToSaveState(null);
    setFileNameSuggestionDataState(null);
  };

  const value = {
    dataToSave,
    fileNameSuggestionData, // <-- CHANGE
    setDataToSave,
    clearDataToSave,
  };

  return <SaveDataContext.Provider value={value}>{children}</SaveDataContext.Provider>;
}

export const useSaveData = () => {
  const context = useContext(SaveDataContext);
  if (context === undefined) {
    throw new Error('useSaveData must be used within a SaveDataProvider');
  }
  return context;
};