import uuid
import secrets
from app.database import SessionLocal
from app import models

def seed_make_partner():
    db = SessionLocal()
    try:
        # 1. Create OR UPDATE Partner
        partner_name = "Make.com Automation Inc."
        email = "doug@make.com"
        
        partner = db.query(models.Partner).filter_by(email=email).first()
        if not partner:
            partner = models.Partner(
                id=uuid.uuid4(),
                name=partner_name,
                email=email,
                stripe_connect_id="acct_TEST_MAKE", 
                webhook_signing_secret='"temp_secret_123"' 
            )
            db.add(partner)
        else:
            # FORCE UPDATE THE SECRET
            partner.webhook_signing_secret = '"temp_secret_123"'
            
        db.commit()
        db.refresh(partner)
        
        print(f"✅ Partner Created: {partner.id}")

        # 2. Create/Link the App directly (Skipping Manifest Sync for speed)
        # We'll hijack the "Partner Protocol Test" app ID we created earlier
        APP_ID = "22222222-2222-2222-2222-222222222222" 
        app = db.query(models.App).filter(models.App.id == APP_ID).first()
        
        if app:
            app.partner_id = partner.id
            # PASTE YOUR MAKE.COM WEBHOOK URL HERE BELOW:
            app.webhook_url = "https://hook.us2.make.com/gcpgh4clj5npwa82l57tdixuvr1e1q3v" 
            db.commit()
            print(f"✅ App '{app.name}' updated with Real Webhook!")
        else:
            print("❌ App not found. Run sync_apps.py first.")

    finally:
        db.close()

if __name__ == "__main__":
    seed_make_partner()