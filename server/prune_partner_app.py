# server/prune_partner_app.py
from app.database import SessionLocal
from app import models

def force_prune():
    db = SessionLocal()
    try:
        # Find the specific app by name
        app_name = "Partner Protocol Test"
        print(f"Searching for '{app_name}'...")
        
        apps = db.query(models.App).filter(models.App.name == app_name).all()
        
        if not apps:
            print(f"❌ No app named '{app_name}' found in the database.")
            return

        for app in apps:
            print(f"Found App: {app.name} ({app.id})")
            
            # 1. Delete Entitlements (Cascade)
            db.query(models.UserAppEntitlement).filter(
                models.UserAppEntitlement.app_id == app.id
            ).delete()
            
            # 2. Delete Licenses (Cascade)
            db.query(models.UserAppLicense).filter(
                models.UserAppLicense.app_id == app.id
            ).delete()

            # 3. Delete Ledger Entries (Cascade - Optional, but keeps DB clean)
            db.query(models.PartnerLedger).filter(
                models.PartnerLedger.app_id == app.id
            ).delete()

            # 4. Delete the App
            db.delete(app)
            print(f"✅ DELETED '{app.name}' and all related records.")

        db.commit()
        print("Cleanup complete.")

    except Exception as e:
        print(f"❌ Error: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    force_prune()