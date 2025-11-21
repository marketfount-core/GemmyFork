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
    try:
        checkout_session = stripe.checkout.Session.create(
            payment_method_types=['card'],
            line_items=[{'price': settings.STRIPE_PRICE_ID, 'quantity': 1}],
            mode='payment',
            client_reference_id=str(current_user.id),
            success_url=f"{settings.CLIENT_URL}/marketplace?payment=success",
            cancel_url=f"{settings.CLIENT_URL}/marketplace?payment=cancelled",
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
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid payload: {e}")
    except stripe.SignatureVerificationError as e:
        raise HTTPException(status_code=400, detail=f"Invalid signature: {e}")

    if event['type'] == 'checkout.session.completed':
        session = event['data']['object']
        user_id = session.get('client_reference_id')
        
        if not user_id:
            logging.error("Stripe webhook received with no client_reference_id")
            return {"status": "error", "detail": "Missing client_reference_id"}

        try:
            crud.add_credits_to_user(db=db, user_id=user_id, amount=100)
            logging.info(f"Successfully added 100 credits to user {user_id} via webhook.")
        except Exception as e:
            logging.error(f"Failed to add credits: {e}")
            raise HTTPException(status_code=500, detail="Database update failed")

    return {"status": "success"}