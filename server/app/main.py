import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Import our new routers
from .api import auth, apps, admin, payments

# Configure logging
logging.basicConfig(level=logging.INFO)

# Initialize the FastAPI app
app = FastAPI(
    title="MarketFount Dynamics API",
    description="Backend API for the MarketFount Dynamics desktop application.",
    version="1.0.0"
)

# Define allowed origins
origins = [
    "http://localhost:5173",  # The default Vite dev server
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