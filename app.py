import os
import re
import html
import time
import requests
import feedparser
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Simple in-memory cache
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION = 600  # 10 minutes cache
_cache = {
    "data": None,
    "timestamp": 0
}

def strip_html(html_str):
    """Utility to convert HTML release notes to clean plain text for tweeting."""
    # Convert paragraph tags to linebreaks for readability in text
    text = re.sub(r'</p>\s*<p>', '\n\n', html_str)
    # Remove all other HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    # Unescape HTML entities
    text = html.unescape(text)
    # Clean up multiple whitespaces/tabs, but preserve newlines
    lines = [re.sub(r'[ \t]+', ' ', line).strip() for line in text.split('\n')]
    text = '\n'.join(lines)
    # Remove extra consecutive blank lines
    text = re.sub(r'\n{3,}', '\n\n', text).strip()
    return text

def parse_release_notes(feed_content):
    """Parses RSS XML into structure list of dates, each with sub-updates split by <h3>."""
    feed = feedparser.parse(feed_content)
    
    entries = []
    for entry in feed.entries:
        date_str = entry.get('title', 'Unknown Date')
        updated_str = entry.get('updated', '')
        link = entry.get('link', '')
        summary = entry.get('summary', '')
        entry_id = entry.get('id', '')
        
        # Split summary by <h3> tags
        parts = re.split(r'<h3>', summary, flags=re.IGNORECASE)
        updates = []
        
        # The first part is text before the first <h3> (usually empty)
        first_part = parts[0].strip()
        if first_part and not re.match(r'^<p>\s*</p>$', first_part):
            updates.append({
                "id": f"{entry_id}-0",
                "type": "General",
                "content": first_part,
                "text_content": strip_html(first_part)
            })
            
        for idx, part in enumerate(parts[1:], start=1):
            sub_parts = re.split(r'</h3>', part, maxsplit=1, flags=re.IGNORECASE)
            if len(sub_parts) == 2:
                update_type = sub_parts[0].strip()
                content = sub_parts[1].strip()
                updates.append({
                    "id": f"{entry_id}-{idx}",
                    "type": update_type,
                    "content": content,
                    "text_content": strip_html(content)
                })
            else:
                updates.append({
                    "id": f"{entry_id}-{idx}",
                    "type": "Update",
                    "content": part.strip(),
                    "text_content": strip_html(part)
                })
                
        # If no updates were parsed but there's summary content
        if not updates and summary.strip():
            updates.append({
                "id": f"{entry_id}-1",
                "type": "Update",
                "content": summary.strip(),
                "text_content": strip_html(summary)
            })
            
        entries.append({
            "date": date_str,
            "updated": updated_str,
            "link": link,
            "updates": updates
        })
        
    return {
        "title": feed.feed.get('title', 'BigQuery Release Notes'),
        "subtitle": feed.feed.get('subtitle', 'Stay updated with BigQuery releases'),
        "entries": entries
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    # Return cache if valid and not forcing refresh
    if not force_refresh and _cache["data"] and (current_time - _cache["timestamp"] < CACHE_DURATION):
        return jsonify({
            "status": "success",
            "source": "cache",
            "cached_at": _cache["timestamp"],
            "data": _cache["data"]
        })
        
    try:
        # Fetch fresh data
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        response = requests.get(FEED_URL, headers=headers, timeout=10)
        response.raise_for_status()
        
        parsed_data = parse_release_notes(response.text)
        
        # Update cache
        _cache["data"] = parsed_data
        _cache["timestamp"] = current_time
        
        return jsonify({
            "status": "success",
            "source": "network",
            "cached_at": current_time,
            "data": parsed_data
        })
        
    except Exception as e:
        # If network call fails and we have cached data, return the cache as fallback
        if _cache["data"]:
            return jsonify({
                "status": "warning",
                "message": f"Failed to fetch updates from network ({str(e)}). Displaying cached data.",
                "source": "cache_fallback",
                "cached_at": _cache["timestamp"],
                "data": _cache["data"]
            })
        
        return jsonify({
            "status": "error",
            "message": f"Failed to fetch release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5001)
