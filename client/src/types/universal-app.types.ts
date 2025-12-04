// --- INPUT FIELD DEFINITIONS ---
export type InputType = 'text' | 'number' | 'email' | 'textarea' | 'select';

export interface AppInput {
  key: string;          // The field name sent to the API (e.g., "lead_full_name")
  type: InputType;      // What kind of input is it?
  label: string;        // Display label (e.g., "Lead Name")
  placeholder?: string; // Optional help text
  required?: boolean;   // Is it mandatory?
  options?: { label: string; value: string }[]; // For 'select' inputs
}

// --- ACTION DEFINITION ---
export interface AppAction {
  endpoint: string;     // The API route (e.g., "/apps/lead-profiler/run")
  method: 'POST';       // HTTP method (usually POST for jobs)
}

// --- OUTPUT BLOCK DEFINITIONS ---
export type OutputType = 'text-block' | 'key-value' | 'markdown' | 'link' | 'list';

export interface AppOutput {
  key: string;          // The field key in the result JSON (e.g., "profile.role")
  type: OutputType;     // How should we render it?
  label?: string;       // Optional header
}

// --- THE MASTER RECIPE ---
export interface AppRecipe {
  id: string;           // UUID
  name: string;
  description: string;
  cost: number;
  
  inputs: AppInput[];   // The Form
  action: AppAction;    // The Logic
  outputs: AppOutput[]; // The Result
}