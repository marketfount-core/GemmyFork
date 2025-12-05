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

APP_MANIFEST: List[AppDefinition] = [
    # 1. LEAD PROFILER (v2 - The Real Deal)
    AppDefinition(
        id="f47ac10b-58cc-4372-a567-0e02b2c3d479",
        name="Lead Profiler",
        description="Generate a comprehensive sales dossier including time-in-role, pain points, and strategic advice.",
        silver_credits_per_run=50,
        version="1.2.0", # Bump version to force update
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
                },
                {
                    "key": "industry",
                    "type": "text",
                    "label": "Industry (Optional)",
                    "placeholder": "e.g. Marketing AI, SaaS, Plumbing",
                    "required": False
                }
            ],
            "action": {
                "endpoint": "/apps/lead-profiler/run",
                "method": "POST"
            },
            "outputs": [
                # --- IDENTITY SECTION ---
                { "key": "profile.role", "type": "key-value", "label": "Current Role" },
                { "key": "profile.time_in_role", "type": "key-value", "label": "Time in Role" },
                { "key": "profile.location", "type": "key-value", "label": "Location" },
                { "key": "profile.confidence_score", "type": "key-value", "label": "AI Confidence (0-100)" },
                
                # --- CONTACT SECTION ---
                { "key": "profile.email_guess", "type": "key-value", "label": "Email Guess" },
                { "key": "profile.linkedin_url", "type": "link", "label": "LinkedIn Profile" },
                
                # --- STRATEGY SECTION ---
                { "key": "profile.disc_type", "type": "key-value", "label": "DISC Personality" },
                { "key": "profile.ice_breaker", "type": "text-block", "label": "Recommended Ice Breaker" },
                
                # --- INTELLIGENCE SECTION ---
                { "key": "profile.summary", "type": "text-block", "label": "Professional Summary" },
                { "key": "profile.pain_points", "type": "list", "label": "Likely Pain Points & Challenges" },
                { "key": "profile.key_insights", "type": "list", "label": "Key Insights" }
            ]
        }
    ),
]