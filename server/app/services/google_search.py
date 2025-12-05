# server/app/services/google_search.py
import httpx
import logging
from ..config import settings

logger = logging.getLogger(__name__)

def search_google(query: str, num_results: int = 10):
    """
    Performs a Google Custom Search and returns a structured list of results.
    Handles API limits and network errors gracefully.
    """
    api_key = settings.GOOGLE_SEARCH_API_KEY
    cx = settings.GOOGLE_SEARCH_CX
    
    if not api_key or not cx:
        logger.error("Google Search API credentials missing in config.")
        return []

    url = "https://www.googleapis.com/customsearch/v1"
    
    # Google API allows max 10 results per page/request
    safe_num = min(num_results, 10)
    
    params = {
        "key": api_key,
        "cx": cx,
        "q": query,
        "num": safe_num,
        "gl": "us",        # Geolocation: United States (Change if you are elsewhere)
        "hl": "en",        # Host Language: English
        "filter": "0",     # 0 = OFF. Do NOT filter "similar" or "low quality" results. Give us everything.
        "safe": "off"      # Disable SafeSearch to ensure no business content is hidden
    }

    try:
        # Using synchronous request since this runs inside a dedicated Celery worker thread
        with httpx.Client(timeout=15.0) as client:
            response = client.get(url, params=params)
            
            if response.status_code == 429:
                logger.warning(f"Google Search quota exceeded for query: {query}")
                return []
                
            response.raise_for_status()
            data = response.json()
            
            results = []
            if "items" in data:
                for item in data["items"]:
                    results.append({
                        "title": item.get("title", "No Title"),
                        "link": item.get("link", ""),
                        "snippet": item.get("snippet", "")
                    })
            
            logger.info(f"Google Search found {len(results)} results for: '{query}'")
            return results

    except httpx.RequestError as e:
        logger.error(f"Google Search network error: {e}")
        return []
    except Exception as e:
        logger.error(f"Google Search unexpected error: {e}")
        return []