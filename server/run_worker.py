# This is our new, custom entry point for the Celery worker.

# 1. Apply the monkey-patch at the absolute beginning.
# This is now the first thing that runs.
import eventlet
eventlet.monkey_patch()

# 2. Import the Celery app *after* the patch is applied.
from app.celery_app import celery

# 3. Define the arguments for the worker.
# This is the programmatic way of saying:
# 'worker --loglevel=info -P eventlet'
worker_argv = [
    'worker',
    '--loglevel=info',
    '-P', 'eventlet',
]

# 4. Run the worker's main function.
if __name__ == '__main__':
    celery.worker_main(worker_argv)