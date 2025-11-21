from celery import Celery
from .config import settings

# Create the Celery app instance
celery = Celery(
    __name__,
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND
)

# Load configuration from our FastAPI settings
celery.conf.update(
    task_track_started=True
)

# Automatically discover tasks in app.tasks
celery.autodiscover_tasks(['app'])