import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Import our new routers
from .api import auth, apps, admin, payments, callbacks

# Configure logging
logging.basicConfig(level=logging.INFO)

# Initialize the FastAPI app
app = FastAPI(
    title="MarketFount Dynamics API",
    description="Backend API for the MarketFount Dynamics desktop application.",
    version="1.0.0"
)

# Define allowed origins
# We add both localhost and 127.0.0.1 to cover all bases
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "tauri://localhost", # Standard Tauri origin on Windows/Linux
    "tauri://127.0.0.1"
]

# Add CORSMiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- REGISTER ROUTERS ---
app.include_router(auth.router)
app.include_router(apps.router)
app.include_router(admin.router)
app.include_router(payments.router)
app.include_router(callbacks.router)