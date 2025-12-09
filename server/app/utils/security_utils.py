import hmac
import hashlib
import json
import logging

logger = logging.getLogger(__name__)

def generate_hmac_signature(secret: str, payload: dict) -> str:
    """
    Generates a SHA256 HMAC signature for a JSON payload.
    Used to sign requests sent to Partners.
    """
    if not secret:
        return ""
        
    # Canonicalize the payload (sort keys to ensure consistency)
    payload_bytes = json.dumps(payload, sort_keys=True).encode('utf-8')
    secret_bytes = secret.encode('utf-8')
    
    signature = hmac.new(secret_bytes, payload_bytes, hashlib.sha256).hexdigest()
    return signature

def verify_hmac_signature(secret: str, payload: dict, signature_header: str) -> bool:
    """
    Verifies that the incoming webhook signature matches the payload.
    Used to validate Callbacks from Partners.
    """
    if not secret or not signature_header:
        return False
        
    expected_signature = generate_hmac_signature(secret, payload)
    
    # Use constant_time_compare to prevent timing attacks
    return hmac.compare_digest(expected_signature, signature_header)