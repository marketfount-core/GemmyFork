# server/app/celery_app.py
from celery import Celery
from .config import settings

# Create the Celery app instance
celery = Celery(
    __name__,
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND
)

# Load configuration
celery.conf.update(
    task_track_started=True,
    # Keep results for 5 days (in seconds: 60 * 60 * 24 * 5)
    # This ensures that if a user loses internet over the weekend, 
    # their job result is still waiting for them when they return.
    result_expires=432000 
)

# Automatically discover tasks in app.tasks
celery.autodiscover_tasks(['app'])