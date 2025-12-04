from pydantic import BaseModel
from typing import List

class AppDefinition(BaseModel):
    id: str
    name: str
    description: str
    silver_credits_per_run: int
    version: str
    min_client_version: str

# --- THE APP MANIFEST ---
# This list is the Single Source of Truth for your MarketPlace.
# To add, update, or re-price an app, edit this list and run 'sync_apps.py'.

APP_MANIFEST: List[AppDefinition] = [
    # 1. LEAD PROFILER
    AppDefinition(
        id="f47ac10b-58cc-4372-a567-0e02b2c3d479", # Permanent, hardcoded UUID
        name="Lead Profiler",
        description="Generate a comprehensive profile for any B2B lead, including role, summary, and email guess.",
        silver_credits_per_run=100, # We can change the price here easily!
        version="1.0.0",
        min_client_version="1.0.0"
    ),
    
    # FUTURE APPS will be added here...
]