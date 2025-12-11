# server/app/api/payments.py
import stripe
import logging
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session

from .. import crud, schemas, models
from ..database import get_db
from ..config import settings
from ..dependencies import get_current_user

router = APIRouter()

@router.post("/payments/create-checkout-session", response_model=schemas.CheckoutSessionResponse, tags=["Payments"])
def create_checkout_session(
    request_data: schemas.CheckoutSessionCreate,
    current_user: models.User = Depends(get_current_user)
):
    stripe.api_key = settings.STRIPE_API_KEY
    
    # 1. Select Product
    if request_data.product_type == "gold":
        price_id = settings.STRIPE_PRICE_ID_GOLD
        # Define how many credits this pack gives (Hardcoded for MVP, or dynamic based on price)
        # For now, let's assume 1 unit of the Stripe Price = 20 Gold Credits
        # Ideally, you put this quantity in the metadata or map it here.
        # Let's simplify: 1 Purchase = 20 Gold Credits (matches your Stripe setup)
        credits_amount = 20 
    else:
        price_id = settings.STRIPE_PRICE_ID_SILVER
        credits_amount = 1000 # Silver default
        
    try:
        checkout_session = stripe.checkout.Session.create(
            payment_method_types=['card'],
            line_items=[{'price': price_id, 'quantity': 1}],
            mode='payment',
            client_reference_id=str(current_user.id),
            # 2. Add Metadata so Webhook knows what to do
            metadata={
                "product_type": request_data.product_type,
                "credits_amount": credits_amount
            },
            success_url=f"{settings.CLIENT_URL}?payment=success",
            cancel_url=f"{settings.CLIENT_URL}?payment=cancelled",
        )
        return schemas.CheckoutSessionResponse(session_url=checkout_session.url)
    except Exception as e:
        logging.error(f"Stripe session creation failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to create payment session: {e}")

@router.post("/webhooks/stripe", tags=["Payments"])
async def stripe_webhook(request: Request, db: Session = Depends(get_db)):
    payload = await request.body()
    sig_header = request.headers.get('stripe-signature')
    
    if not sig_header:
        raise HTTPException(status_code=400, detail="Missing stripe-signature header")

    try:
        event = stripe.Webhook.construct_event(
            payload=payload, 
            sig_header=sig_header, 
            secret=settings.STRIPE_WEBHOOK_SECRET
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")

    if event['type'] == 'checkout.session.completed':
        session = event['data']['object']
        user_id = session.get('client_reference_id')
        metadata = session.get('metadata', {})
        
        if not user_id:
            return {"status": "error", "detail": "Missing client_reference_id"}

        # 3. Read Metadata & Credit User
        product_type = metadata.get("product_type", "silver")
        amount = int(metadata.get("credits_amount", 100))

        try:
            if product_type == "gold":
                crud.add_gold_credits_to_user(db=db, user_id=user_id, amount=amount)
                logging.info(f"Added {amount} GOLD credits to {user_id}")
            else:
                crud.add_credits_to_user(db=db, user_id=user_id, amount=amount)
                logging.info(f"Added {amount} SILVER credits to {user_id}")
                
        except Exception as e:
            logging.error(f"Failed to add credits: {e}")
            raise HTTPException(status_code=500, detail="Database update failed")

    return {"status": "success"}