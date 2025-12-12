import hmac
import hashlib
import json
import logging
import time
from typing import Union

logger = logging.getLogger(__name__)

def verify_timestamp(timestamp: float, tolerance: int = 300) -> bool:
    """
    Verifies that the request timestamp is within the allowed tolerance window (default 5 minutes).
    Prevents Replay Attacks where a valid signed message is captured and re-sent later.
    """
    try:
        now = time.time()
        # Check if timestamp is in the future (allow small drift) or too far in the past
        if timestamp > now + 30: # 30 seconds future drift allowance
            return False
        
        if timestamp < now - tolerance: # Too old
            return False
            
        return True
    except (TypeError, ValueError):
        return False

def generate_hmac_signature(secret: str, payload: Union[dict, str, bytes]) -> str:
    """
    Generates a SHA256 HMAC signature.
    If payload is a dict, it is canonicalized (sorted keys).
    If payload is str/bytes, it is used exactly as is.
    """
    if not secret:
        return ""
        
    if isinstance(payload, dict):
        # Canonicalize if we are originating the data
        payload_bytes = json.dumps(payload, sort_keys=True).encode('utf-8')
    elif isinstance(payload, str):
        payload_bytes = payload.encode('utf-8')
    else:
        payload_bytes = payload # Already bytes
        
    secret_bytes = secret.encode('utf-8')
    
    signature = hmac.new(secret_bytes, payload_bytes, hashlib.sha256).hexdigest()
    return signature

def verify_hmac_signature(secret: str, payload: Union[dict, str, bytes], signature_header: str) -> bool:
    """
    Verifies the signature permissively.
    Tries hashing the payload exactly as received.
    If that fails and payload is bytes/str, tries hashing the .strip() version
    to handle invisible newlines/spaces added by some webhooks (like Make.com).
    """
    if not secret or not signature_header:
        return False
        
    # 1. Try Exact Match
    if hmac.compare_digest(generate_hmac_signature(secret, payload), signature_header):
        return True

    # 2. Try Stripped Match (Handle invisible whitespace)
    if isinstance(payload, (str, bytes)):
        try:
            # Decode if bytes to strip, then re-encode, or just strip bytes
            if isinstance(payload, bytes):
                clean_payload = payload.strip()
            else:
                clean_payload = payload.strip().encode('utf-8')
                
            if hmac.compare_digest(generate_hmac_signature(secret, clean_payload), signature_header):
                return True
        except Exception:
            pass # Ignore errors, just fail validation
            
    return False