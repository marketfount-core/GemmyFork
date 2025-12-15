from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class AppDefinition(BaseModel):
    id: str
    name: str
    description: str
    silver_credits_per_run: int
    price_gold: int = 0 
    version: str
    min_client_version: str
    ui_definition: Optional[Dict[str, Any]] = None

# --- THE APP MANIFEST ---
APP_MANIFEST: List[AppDefinition] = [
    # 1. LEAD PROFILER
    AppDefinition(
        id="f47ac10b-58cc-4372-a567-0e02b2c3d479",
        name="Lead Profiler",
        description="Generate a comprehensive sales dossier including time-in-role, pain points, and strategic advice.",
        silver_credits_per_run=15,
        price_gold=5,
        version="1.2.1",
        min_client_version="1.0.0",
        
        # THE RECIPE (Keep your existing JSON here)
        ui_definition={
            "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
            "name": "Lead Profiler",
            "cost": 50,
            "inputs": [
                # --- AUTH BRIDGE (GENERIC) ---
                {
                    "key": "linkedin_cookie",
                    "type": "auth_bridge",
                    "label": "Connect LinkedIn",
                    "provider_config": {
                        "target_url": "https://www.linkedin.com/feed/",
                        "cookie_name": "li_at",
                        "validation_url": "https://www.linkedin.com/voyager/api/me"
                    },
                    "required": False
                },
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
                    "label": "Occupation / Industry",
                    "placeholder": "e.g. Marketing AI, SaaS",
                    "required": False
                }
            ],
            "action": {
                "endpoint": "/apps/lead-profiler/run",
                "method": "POST"
            },
            "outputs": [
                { "key": "profile.professional.role", "type": "key-value", "label": "Role" },
                { "key": "profile.professional.time_in_role", "type": "key-value", "label": "Time in Role" },
                { "key": "profile.professional.business_focus", "type": "text-block", "label": "Business Focus & Mandate" },
                { "key": "profile.personal", "type": "social-links", "label": "Verified Social Profiles" },
                { "key": "profile.strategy.confidence_score", "type": "key-value", "label": "Profile Confidence" },
                { "key": "profile.strategy.ice_breaker", "type": "text-block", "label": "Recommended Ice Breaker" },
                { "key": "profile.strategy.pain_points", "type": "list", "label": "Strategic Pain Points" },
                { "key": "profile.strategy.key_insights", "type": "list", "label": "Key Insights" }
            ]
        }
    ),
]