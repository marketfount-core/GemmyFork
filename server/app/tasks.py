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

# Configure Gemini
genai.configure(api_key=settings.GOOGLE_API_KEY)

logger = logging.getLogger(__name__)

@celery.task(bind=True)
def run_lead_profiler_task(self, user_id_str: str, lead_full_name: str, company: str, industry: str = None, cost: int = 50):
    try:
        logger.info(f"Starting Profile Job for: {lead_full_name} @ {company} (Industry: {industry})")

        # --- 1. THE EYES: Broad & Specific Search Vectors ---
        all_results = []
        
        # VECTOR A: THE PERSON (Broad LinkedIn Search)
        q_person = f"site:linkedin.com/in/ \"{lead_full_name}\""
        res_person = search_google(q_person, num_results=3)
        all_results.extend(res_person)

        # VECTOR B: THE CONNECTION (Person + Company)
        q_connect = f"\"{lead_full_name}\" {company}"
        res_connect = search_google(q_connect, num_results=3)
        all_results.extend(res_connect)

        # VECTOR C: THOUGHT LEADERSHIP (Industry Context)
        if industry:
            q_thoughts = f"\"{lead_full_name}\" {industry} blog article"
            res_thoughts = search_google(q_thoughts, num_results=3)
            all_results.extend(res_thoughts)

        # VECTOR D: SOCIAL RADAR (For Social Box)
        # Search for X, FB, Insta, YouTube
        q_social = f"site:twitter.com OR site:x.com OR site:facebook.com OR site:instagram.com OR site:youtube.com \"{lead_full_name}\" \"{company}\""
        res_social = search_google(q_social, num_results=4)
        all_results.extend(res_social)

        # VECTOR E: COMPANY CONTEXT
        q_biz = f"\"{company}\" business news"
        res_biz = search_google(q_biz, num_results=3)
        all_results.extend(res_biz)

        # --- 2. THE MULTI-PAGE DEEP DIVE ---
        target_url_specific = None
        target_url_root = None
        
        company_clean = company.split(' ')[0].lower() # "marketfount"

        for res in all_results:
            link = res.get('link', '').lower()
            if company_clean in link and not any(x in link for x in ['linkedin', 'facebook', 'instagram', 'twitter', 'youtube']):
                if not target_url_specific:
                    target_url_specific = res['link']
                try:
                    parsed = urlparse(res['link'])
                    root = f"{parsed.scheme}://{parsed.netloc}"
                    if root != target_url_specific: 
                        target_url_root = root
                except:
                    pass
                if target_url_specific and target_url_root:
                    break

        scraped_content = ""
        if target_url_specific:
            logger.info(f"Scraping Specific Page: {target_url_specific}")
            content = scrape_url(target_url_specific)
            scraped_content += f"\n--- CONTENT FROM: {target_url_specific} ---\n{content}\n"
        if target_url_root:
            logger.info(f"Scraping Root Page: {target_url_root}")
            content = scrape_url(target_url_root)
            scraped_content += f"\n--- CONTENT FROM: {target_url_root} ---\n{content}\n"

        # --- 3. THE BRAIN: Synthesis ---
        search_context = json.dumps(all_results, indent=2)
        today_date = datetime.date.today().strftime("%B %d, %Y")
        
        model = genai.GenerativeModel('gemini-2.5-flash') 
        
        prompt = f"""
        You are an elite B2B Intelligence Analyst.
        
        TARGET: {lead_full_name}
        COMPANY: {company}
        INDUSTRY: {industry or "Unknown"}
        DATE: {today_date}
        
        DATA SOURCES:
        {search_context}
        {scraped_content}
        
        --- INSTRUCTIONS ---
        1. **IDENTITY:** Use LinkedIn snippets to find the Role. 
        2. **SOCIAL:** Only include social links (Twitter, FB, etc.) if you are >80% sure they belong to THIS person at THIS company.
        3. **STRATEGY:** Combine company news + personal posts to create "Ice Breakers".
        
        RETURN ONLY JSON matching this NESTED Schema:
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
              "confidence_score": 85
            }}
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