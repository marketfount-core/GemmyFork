import time
import json
import datetime
import logging
from urllib.parse import urlparse
import google.generativeai as genai
import httpx
from celery.exceptions import Ignore
from .celery_app import celery
from .database import SessionLocal
from . import crud
from .config import settings
from .services.google_search import search_google
from .services.scraper import scrape_url
from .utils.security_utils import generate_hmac_signature
from .redis_client import sync_redis_client

# Configure Gemini
genai.configure(api_key=settings.GOOGLE_API_KEY)

logger = logging.getLogger(__name__)

# --- TASK 1: LEAD PROFILER (The AI Agent) ---
@celery.task(bind=True)
def run_lead_profiler_task(self, user_id_str: str, lead_full_name: str, company: str, industry: str = None, cost: int = 50):
    try:
        logger.info(f"Starting Profile Job for: {lead_full_name} @ {company} (Industry: {industry})")

        # --- 1. THE EYES: Targeted Search Vectors ---
        all_results = []
        
        # A. Identity
        q_person = f"site:linkedin.com/in/ \"{lead_full_name}\""
        all_results.extend(search_google(q_person, num_results=3))

        # B. Connection
        q_connect = f"\"{lead_full_name}\" {company}"
        all_results.extend(search_google(q_connect, num_results=3))

        # C. Context
        if industry:
            q_thoughts = f"\"{lead_full_name}\" {industry} blog article"
            all_results.extend(search_google(q_thoughts, num_results=2))

        # D. Company Baseline
        q_biz = f"\"{company}\" homepage services about"
        all_results.extend(search_google(q_biz, num_results=3))

        # --- 2. THE DUAL-TARGET DEEP DIVE ---
        url_company_truth = None
        url_person_bio = None
        
        company_clean = company.split(' ')[0].lower() 

        for res in all_results:
            link = res.get('link', '').lower()
            if company_clean in link and not any(x in link for x in ['linkedin', 'facebook', 'twitter', 'instagram']):
                if "/about" in link or link.count('/') <= 3: 
                    url_company_truth = res['link']
                    break
        
        for res in all_results:
            link = res.get('link', '').lower()
            title = res.get('title', '').lower()
            if lead_full_name.lower() in title and link != url_company_truth:
                if not any(x in link for x in ['linkedin', 'facebook']):
                    url_person_bio = res['link']
                    break

        scraped_content = ""
        if url_company_truth:
            logger.info(f"Scraping Company Baseline: {url_company_truth}")
            content = scrape_url(url_company_truth)
            scraped_content += f"\n=== SOURCE A: COMPANY BASELINE ({url_company_truth}) ===\n{content}\n"
            
        if url_person_bio:
            logger.info(f"Scraping Person Context: {url_person_bio}")
            content = scrape_url(url_person_bio)
            scraped_content += f"\n=== SOURCE B: PERSON CONTEXT ({url_person_bio}) ===\n{content}\n"

        # --- 3. THE BRAIN: Strict Synthesis ---
        search_context = json.dumps(all_results, indent=2)
        today_date = datetime.date.today().strftime("%B %d, %Y")
        
        model = genai.GenerativeModel('gemini-2.5-flash') 
        
        prompt = f"""
        You are a rigorous B2B Intelligence Analyst.
        
        TARGET LEAD: {lead_full_name}
        TARGET COMPANY: {company}
        TARGET INDUSTRY: {industry or "Unknown"}
        DATE: {today_date}
        
        --- DATA VAULT ---
        SEARCH SNIPPETS:
        {search_context}
        
        DEEP SCRAPES:
        {scraped_content}
        
        --- INSTRUCTIONS ---
        1. **ESTABLISH COMPANY TRUTH FIRST:** Look at "SOURCE A". What does {company} *actually* do?
        2. **SEGREGATE TIMELINE:** Determine if the Lead *currently* works there. 
        3. **ROLE VERIFICATION:** Infer role from "SOURCE B".
        4. **PAIN POINTS:** Based on Company Mission.
        5. **CONFIDENCE:** Low (0-50) if no direct link. High (90-100) if explicit bio found.

        RETURN JSON (Schema):
        {{
          "profile": {{
            "professional": {{
              "role": "...",
              "company": "{company}",
              "location": "...",
              "business_focus": "...",
              "time_in_role": "..."
            }},
            "personal": {{
              "linkedin_url": "...", 
              "twitter_url": "...",
              "facebook_url": "...",
              "instagram_url": "...",
              "youtube_url": "...",
              "website_url": "..."
            }},
            "strategy": {{
              "ice_breaker": "...",
              "pain_points": ["..."],
              "key_insights": ["..."],
              "confidence_score": 0
            }}
          }}
        }}
        """

        max_retries = 2
        final_json = None
        
        for attempt in range(max_retries + 1):
            try:
                response = model.generate_content([prompt])
                clean_text = response.text.replace("```json", "").replace("```", "").strip()
                final_json = json.loads(clean_text)
                break 
            except Exception as parse_error:
                logger.warning(f"Gemini JSON Error: {parse_error}")
                if attempt == max_retries:
                    raise ValueError("Failed to generate valid JSON.")
                prompt += f"\n\nERROR: Invalid JSON. Fix this error: {parse_error}"

        db = SessionLocal()
        try:
            crud.commit_credits(db, user_id_str, cost)
        finally:
            db.close()
            
        return final_json

    except Exception as e:
        logger.error(f"Lead Profiler Failed: {e}")
        db = SessionLocal()
        try:
            crud.release_pending_credits(db, user_id_str, cost)
        finally:
            db.close()
        raise e


# --- TASK 2: PARTNER WEBHOOK PROXY (The Gateway) ---
@celery.task(bind=True)
def run_webhook_app_task(self, user_id_str: str, app_id_str: str, inputs: dict, cost: int):
    """
    The "Gateway" Task.
    1. Looks up the App's webhook URL and Partner's Secret.
    2. Sends the signed request to the Partner.
    3. Saves job metadata to Redis.
    4. Suspends itself (does NOT return success yet).
    """
    db = SessionLocal()
    try:
        # 1. Get App & Partner Details
        app = crud.get_app_by_id(db, app_id_str)
        if not app or not app.webhook_url:
            raise ValueError("App not configured for webhook execution.")
            
        partner = app.partner
        if not partner:
            raise ValueError("App has no associated partner.")

        # 2. Prepare Payload
        payload = {
            "job_id": self.request.id,
            "user_id": user_id_str,
            "inputs": inputs,
            "timestamp": time.time()
        }
        
        # 3. Serialize and Sign Payload
        payload_json_str = json.dumps(payload) 
        signature = generate_hmac_signature(partner.webhook_signing_secret, payload_json_str)
        
        # 4. Send to Partner
        with httpx.Client(timeout=10.0) as client:
            response = client.post(
                app.webhook_url,
                content=payload_json_str, # Send the string we just signed
                headers={
                    "X-MarketFount-Signature": signature,
                    "Content-Type": "application/json"
                }
            )
            response.raise_for_status()

        # 5. Save Metadata to Redis
        job_meta = {
            "user_id": user_id_str,
            "app_id": app_id_str,
            "partner_id": str(partner.id),
            "cost": cost,
            "secret": partner.webhook_signing_secret 
        }
        sync_redis_client.setex(f"job_meta:{self.request.id}", 86400, json.dumps(job_meta))

        # 6. Suspend Task
        self.update_state(state='PARTNER_PROCESSING', meta={'status': 'Waiting for Partner...'})
        raise Ignore()

    except Ignore:
        # This is expected behavior. Do NOT refund. Do NOT log error.
        # Just let Celery handle the suspension.
        raise

    except Exception as e:
        logger.error(f"Webhook Task Failed: {e}")
        # Refund immediately on ACTUAL failure
        crud.release_pending_credits(db, user_id_str, cost)
        raise e
    finally:
        db.close()