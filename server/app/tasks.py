# server/app/tasks.py
import time
from .celery_app import celery

@celery.task(bind=True)
def simple_test_task(self, x, y):
    """
    This is a simple task that simulates a long-running job.
    The 'bind=True' argument makes 'self' available,
    which gives us access to the task's state and ID.
    """
    try:
        print(f"Task started: {self.request.id} | Adding {x} + {y}")
        # Simulate a 5-second job
        time.sleep(5)
        result = x + y
        print(f"Task finished: {self.request.id} | Result: {result}")
        return {"status": "Success", "result": result}
    except Exception as e:
        print(f"Task failed: {self.request.id} | Error: {e}")
        return {"status": "Failed", "error": str(e)}