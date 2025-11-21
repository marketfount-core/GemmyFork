# server/worker.py
import eventlet

# 1. Apply the patch. This file is *only* used by the worker.
eventlet.monkey_patch()

# 2. Import the Celery app instance from our main app
from app.celery_app import celery

# 3. Import the tasks so the worker can find them
import app.tasks