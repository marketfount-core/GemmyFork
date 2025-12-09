export type InputType = 'text' | 'number' | 'email' | 'textarea' | 'select' | 'auth_bridge' | 'dynamic_select';

export interface AppInput {
  key: string;          // The field name sent to the API
  type: InputType;      // What kind of input is it?
  label: string;        // Display label
  placeholder?: string; // Optional help text
  required?: boolean;   // Is it mandatory?
  options?: { label: string; value: string }[]; // For 'select' inputs
  
  // Fields for Auth & Dynamic inputs
  provider?: string;    // e.g. 'linkedin' (For auth_bridge)
  dependency?: string;  // Key of the field this input waits for (For dynamic_select)
  data_source?: { endpoint: string; method: string }; // API to fetch options from
}

// --- ACTION DEFINITION ---
export interface AppAction {
  endpoint: string;     
  method: 'POST';       
}

// --- OUTPUT BLOCK DEFINITIONS ---
// Ensure 'list' is included here from our previous fix
export type OutputType = 'text-block' | 'key-value' | 'markdown' | 'link' | 'list' | 'social-links' | 'status-card';

export interface AppOutput {
  key: string;          
  type: OutputType;     
  label?: string;       
}

// --- THE MASTER RECIPE ---
export interface AppRecipe {
  id: string;           
  name: string;
  description: string;
  cost: number;
  
  inputs: AppInput[];   
  action: AppAction;    
  outputs: AppOutput[]; 
}