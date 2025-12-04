from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class AppDefinition(BaseModel):
    id: str
    name: str
    description: str
    silver_credits_per_run: int
    version: str
    min_client_version: str
    ui_definition: Optional[Dict[str, Any]] = None

# --- THE APP MANIFEST ---
APP_MANIFEST: List[AppDefinition] = [
    # 1. LEAD PROFILER (The Universal Version)
    AppDefinition(
        id="f47ac10b-58cc-4372-a567-0e02b2c3d479",
        name="Lead Profiler",
        description="Generate a comprehensive profile for any B2B lead, including role, summary, and email guess.",
        silver_credits_per_run=50,
        version="1.1.0",
        min_client_version="1.0.0",
        
        # THE RECIPE
        ui_definition={
            "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
            "name": "Lead Profiler",
            "cost": 50,
            "inputs": [
                { 
                    "key": "lead_full_name", 
                    "type": "text", 
                    "label": "Lead Full Name", 
                    "placeholder": "e.g. Satya Nadella", 
                    "required": True 
                },
                { 
                    "key": "company", 
                    "type": "text", 
                    "label": "Company", 
                    "placeholder": "e.g. Microsoft", 
                    "required": True 
                }
            ],
            "action": {
                "endpoint": "/apps/lead-profiler/run",
                "method": "POST"
            },
            "outputs": [
                { "key": "profile.role", "type": "key-value", "label": "Role" },
                { "key": "profile.email_guess", "type": "key-value", "label": "Email Guess" },
                { "key": "profile.summary", "type": "text-block", "label": "Professional Summary" },
                { "key": "profile.key_insights", "type": "list", "label": "Key Insights" }
            ]
        }
    ),
]