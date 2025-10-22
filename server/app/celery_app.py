from celery import Celery

# We'll use the same Redis container our auth system uses.
# The developer note confirms Redis is at localhost:6379[cite: 186].
BROKER_URL = "redis://localhost:6379/1"
RESULT_BACKEND_URL = "redis://localhost:6379/2"

# Initialize the Celery app
# We use 'app' as the main name, similar to our FastAPI app.
celery = Celery(
    "app",
    broker=BROKER_URL,
    backend=RESULT_BACKEND_URL,
    include=["app.tasks"]  # List of modules to import when the worker starts
)

celery.conf.update(
    task_track_started=True,
)