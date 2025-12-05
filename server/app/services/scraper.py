import httpx
import logging
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

def scrape_url(url: str, max_chars: int = 5000) -> str:
    """
    Fetches a URL and extracts the main text content.
    Skips social media and known anti-bot sites to avoid errors.
    """
    # 1. Safety Filter: Don't waste time on walled gardens
    ignored_domains = [
        "linkedin.com", "twitter.com", "x.com", 
        "facebook.com", "instagram.com", 
        "youtube.com", "tiktok.com", "pinterest.com"
    ]
    if any(domain in url for domain in ignored_domains):
        return f"[Skipped scraping for restricted domain: {url}]"

    try:
        # 2. Fetch the page (with a browser-like user agent)
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
        }
        
        with httpx.Client(timeout=10.0, follow_redirects=True, headers=headers) as client:
            response = client.get(url)
            response.raise_for_status()
            
            # 3. Parse HTML
            soup = BeautifulSoup(response.text, 'html.parser')
            
            # Remove scripts, styles, and navigation to clean up the noise
            for element in soup(['script', 'style', 'nav', 'footer', 'header']):
                element.decompose()
                
            # Get text
            text = soup.get_text(separator=' ', strip=True)
            
            # 4. Truncate
            # LLMs have limits. We take the first X characters (most relevant info is usually at top).
            if len(text) > max_chars:
                text = text[:max_chars] + "... [Truncated]"
                
            logger.info(f"Successfully scraped {len(text)} chars from {url}")
            return text

    except Exception as e:
        logger.warning(f"Failed to scrape {url}: {e}")
        return f"[Failed to scrape content from {url}]"