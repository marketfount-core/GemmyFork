import time
import json
import datetime
import logging
from urllib.parse import urlparse
import google.generativeai as genai
from .celery_app import celery
from .database import SessionLocal
from . import crud
from .config import settings
from .services.google_search import search_google
from .services.scraper import scrape_url
import httpx
from celery.exceptions import Ignore
from .utils.security_utils import generate_hmac_signature
from .redis_client import redis_client # We need to store job metadata

# Configure Gemini
genai.configure(api_key=settings.GOOGLE_API_KEY)

logger = logging.getLogger(__name__)

# --- LEAD PROFILER TASK ---
@celery.task(bind=True)
def run_lead_profiler_task(self, user_id_str: str, lead_full_name: str, company: str, industry: str = None, cost: int = 50):
    try:
        logger.info(f"Starting Profile Job for: {lead_full_name} @ {company}")

        # --- 1. THE EYES: Targeted Search Vectors ---
        all_results = []
        
        # A. Identity (The Person)
        q_person = f"site:linkedin.com/in/ \"{lead_full_name}\""
        all_results.extend(search_google(q_person, num_results=3))

        # B. Connection (The Link)
        q_connect = f"\"{lead_full_name}\" {company}"
        all_results.extend(search_google(q_connect, num_results=3))

        # C. Context (The Industry/History)
        if industry:
            q_thoughts = f"\"{lead_full_name}\" {industry} blog article"
            all_results.extend(search_google(q_thoughts, num_results=2))

        # D. The Company Baseline (CRITICAL)
        q_biz = f"\"{company}\" homepage services about"
        all_results.extend(search_google(q_biz, num_results=3))

        # --- 2. THE DUAL-TARGET DEEP DIVE ---
        # We need TWO sources of truth: 
        # 1. Who is the Company? (To prevent service hallucinations)
        # 2. Who is the Person? (To find the role)
        
        url_company_truth = None
        url_person_bio = None
        
        company_clean = company.split(' ')[0].lower() # "marketfount"

        # Find Company Truth (Home or About page)
        for res in all_results:
            link = res.get('link', '').lower()
            # Look for main domain or about page
            if company_clean in link and not any(x in link for x in ['linkedin', 'facebook', 'twitter', 'instagram']):
                if "/about" in link or link.count('/') <= 3: # Root or near-root
                    url_company_truth = res['link']
                    break
        
        # Find Person Bio (Specific article or profile)
        for res in all_results:
            link = res.get('link', '').lower()
            title = res.get('title', '').lower()
            # If title mentions name AND it's not the company root we just found
            if lead_full_name.lower() in title and link != url_company_truth:
                if not any(x in link for x in ['linkedin', 'facebook']):
                    url_person_bio = res['link']
                    break

        scraped_content = ""
        
        # Scrape Company Truth (Priority #1 for accuracy)
        if url_company_truth:
            logger.info(f"Scraping Company Baseline: {url_company_truth}")
            content = scrape_url(url_company_truth)
            scraped_content += f"\n=== SOURCE A: COMPANY BASELINE ({url_company_truth}) ===\n{content}\n"
            
        # Scrape Person Bio (Priority #2 for detail)
        if url_person_bio:
            logger.info(f"Scraping Person Context: {url_person_bio}")
            content = scrape_url(url_person_bio)
            scraped_content += f"\n=== SOURCE B: PERSON CONTEXT ({url_person_bio}) ===\n{content}\n"

        # --- 3. THE BRAIN: Strict Synthesis ---
        
        search_context = json.dumps(all_results, indent=2)
        today_date = datetime.date.today().strftime("%B %d, %Y")
        
        model = genai.GenerativeModel('gemini-2.5-flash') 
        
        prompt = f"""
        You are a rigorous B2B Intelligence Analyst. Your job is to verify facts, not just summarize them.
        
        TARGET LEAD: {lead_full_name}
        TARGET COMPANY: {company}
        TARGET INDUSTRY: {industry or "Unknown"}
        DATE: {today_date}
        
        --- DATA VAULT ---
        SEARCH SNIPPETS:
        {search_context}
        
        DEEP SCRAPES:
        {scraped_content}
        
        --- ANALYSIS PROTOCOLS (STRICT) ---
        
        1. **ESTABLISH COMPANY TRUTH FIRST:**
           - Look at "SOURCE A" (Company Baseline). What does {company} *actually* do? 
           - IGNORE any services found in the Lead's past history (e.g. "Web Design") if they do not appear on the {company} website.
           
        2. **SEGREGATE THE TIMELINE:**
           - Determine if the Lead *currently* works at {company}.
           - If you find evidence of past roles (e.g. "Former Web Designer"), put that in **KEY INSIGHTS** as background context.
           - DO NOT list past skills as current Company Services.
           
        3. **ROLE VERIFICATION:**
           - If the Lead wrote a blog post on the Company site ("SOURCE B"), they are active.
           - If you can't find a specific title, infer based on the content they produce. (e.g. "Writes strategic vision" -> "Founder/Exec").
           
        4. **PAIN POINT DEDUCTION:**
           - Base this *only* on the Company's current mission.
           - If {company} sells "AI Courses", their pain point is "Student Acquisition" or "Curriculum Updates", NOT "Web Design Clients".
           
        5. **CONFIDENCE SCORING:**
           - Low (0-50): No direct link found between Person and Company.
           - Medium (51-89): Found Person mention on Company site (e.g. Blog Author).
           - High (90-100): Found explicit "About Us" bio matching the input.

        RETURN JSON (Exact Schema):
        {{
          "profile": {{
            "full_name": "{lead_full_name}",
            "company": "{company}",
            "role": "...",
            "time_in_role": "...",
            "location": "...",
            "email_guess": "...",
            "linkedin_url": "...",
            "company_url": "...",
            "summary": "...",
            "key_insights": ["..."],
            "pain_points": ["..."],
            "confidence_score": 0,
            "disc_type": "...",
            "ice_breaker": "..."
          }}
        }}
        """

        # Retry Loop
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

        # Ledger Commit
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

# --- WEBHOOK APP TASK ---    
@celery.task(bind=True)
def run_webhook_app_task(self, user_id_str: str, app_id_str: str, inputs: dict, cost: int):
    """
    The "Gateway" Task.
    1. Looks up the App's webhook URL and Partner's Secret.
    2. Sends the signed request to the Partner.
    3. Saves job metadata to Redis (so we can process the callback later).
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
            "job_id": self.request.id, # The Celery Task ID
            "user_id": user_id_str,    # Anonymized or hashed if needed in future
            "inputs": inputs,
            "timestamp": time.time()
        }
        
        # 3. Sign Payload
        signature = generate_hmac_signature(partner.webhook_signing_secret, payload)
        
        # 4. Send to Partner (Async/Fire-and-Forget style)
        # We assume the partner acknowledges receipt immediately.
        with httpx.Client(timeout=10.0) as client:
            response = client.post(
                app.webhook_url,
                json=payload,
                headers={
                    "X-MarketFount-Signature": signature,
                    "Content-Type": "application/json"
                }
            )
            response.raise_for_status()

        # 5. Save Metadata to Redis (TTL 24 hours)
        # We need this to verify the callback and charge the user later.
        job_meta = {
            "user_id": user_id_str,
            "app_id": app_id_str,
            "partner_id": str(partner.id),
            "cost": cost,
            "secret": partner.webhook_signing_secret # Temp store to verify callback
        }
        redis_client.setex(f"job_meta:{self.request.id}", 86400, json.dumps(job_meta))

        # 6. Suspend Task
        # We update state to 'PARTNER_PROCESSING' so the client knows it's working.
        # We raise Ignore() so Celery doesn't mark it as SUCCESS yet.
        self.update_state(state='PARTNER_PROCESSING', meta={'status': 'Waiting for Partner...'})
        raise Ignore()

    except Exception as e:
        logger.error(f"Webhook Task Failed: {e}")
        # Refund immediately on dispatch failure
        crud.release_pending_credits(db, user_id_str, cost)
        raise e
    finally:
        db.close()