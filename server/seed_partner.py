# server/seed_partner.py
import uuid
import secrets
from app.database import SessionLocal
from app import models, crud

def seed_mock_partner():
    db = SessionLocal()
    try:
        # 1. Create Partner
        partner_name = "Mock Partner Inc."
        email = "dev@mockpartner.com"
        
        partner = db.query(models.Partner).filter_by(email=email).first()
        if not partner:
            print(f"Creating {partner_name}...")
            partner = models.Partner(
                id=uuid.uuid4(),
                name=partner_name,
                email=email,
                stripe_connect_id="acct_TEST123", # Fake
                webhook_signing_secret=secrets.token_hex(32) # Generate secure key
            )
            db.add(partner)
            db.commit()
            db.refresh(partner)
        
        print(f"✅ Partner Ready: {partner.name}")
        print(f"   ID: {partner.id}")
        print(f"   Secret: {partner.webhook_signing_secret}")
        
        # We need this ID for the Manifest later!
        return partner.id

    except Exception as e:
        print(f"❌ Error: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_mock_partner()