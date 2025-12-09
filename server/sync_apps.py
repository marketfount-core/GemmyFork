import asyncio
import logging
import uuid
from app.database import SessionLocal
from app import models
from app.registry_manifest import APP_MANIFEST

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("AppSync")

async def sync_apps():
    """
    Reads APP_MANIFEST and synchronizes it with the database.
    1. Upserts (Update/Insert) apps defined in the manifest.
    2. Prunes (Deletes) apps in the DB that are NOT in the manifest.
    """
    db = SessionLocal()
    try:
        logger.info(f"--- Starting App Sync ---")
        logger.info(f"Manifest contains {len(APP_MANIFEST)} apps.")
        
        # Track IDs in the manifest to know what to keep
        manifest_ids = set()

        # 1. UPSERT STEP
        for app_def in APP_MANIFEST:
            app_uuid = uuid.UUID(app_def.id)
            manifest_ids.add(app_uuid)
            
            db_app = db.query(models.App).filter(models.App.id == app_uuid).one_or_none()
            
            if db_app:
                logger.info(f"[UPDATE] {app_def.name}")
                db_app.name = app_def.name
                db_app.description = app_def.description
                db_app.silver_credits_per_run = app_def.silver_credits_per_run
                # NEW: Update Gold Price
                db_app.price_gold = app_def.price_gold
                db_app.version = app_def.version
                db_app.min_client_version = app_def.min_client_version
                db_app.ui_definition = app_def.ui_definition
            else:
                logger.info(f"[CREATE] {app_def.name}")
                new_app = models.App(
                    id=app_uuid,
                    name=app_def.name,
                    description=app_def.description,
                    silver_credits_per_run=app_def.silver_credits_per_run,
                    # NEW: Set Gold Price
                    price_gold=app_def.price_gold,
                    version=app_def.version,
                    min_client_version=app_def.min_client_version,
                    ui_definition=app_def.ui_definition
                )
                db.add(new_app)
        
        # 2. PRUNE STEP
        all_db_apps = db.query(models.App).all()
        for db_app in all_db_apps:
            if db_app.id not in manifest_ids:
                logger.warning(f"[DELETE] Found orphan app: {db_app.name} ({db_app.id})")
                db.execute(
                    models.UserAppEntitlement.__table__.delete().where(
                        models.UserAppEntitlement.app_id == db_app.id
                    )
                )
                db.delete(db_app)

        db.commit()
        logger.info("--- App Sync Complete! Database is perfectly synced. ---")
        
    except Exception as e:
        logger.error(f"Sync failed: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    asyncio.run(sync_apps())