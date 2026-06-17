# 📡 BigQuery Release Notes Tracker & Tweet Composer

A lightweight Flask web app that fetches the latest **Google BigQuery release notes** from the official RSS feed, parses them into structured updates, and lets you compose **tweet-ready content** directly from the UI.

---

## ✨ Features

- 🔄 **Live RSS Feed** — Pulls BigQuery release notes directly from Google's official feed
- 🗂️ **Structured Parsing** — Splits entries by update type (e.g., General, Feature, Fix) using `<h3>` headings
- 🐦 **Tweet Composer** — Converts HTML release notes to clean plain text, ready to post
- ⚡ **Smart Caching** — In-memory cache with a 10-minute TTL to reduce redundant network calls
- 🔁 **Fallback Support** — Serves cached data if the network fetch fails
- 🔃 **Manual Refresh** — Force a fresh fetch via `?refresh=true` query param

---

## 🗂️ Project Structure

```
sagarsrao-event-talks-app/
├── app.py              # Flask backend — feed fetching, parsing, caching, API
├── templates/
│   └── index.html      # Jinja2 frontend template
├── static/             # CSS, JS, and other static assets
└── .gitignore
```

---

## 🚀 Getting Started

### Prerequisites

- Python 3.8+
- pip

### 1. Clone the Repository

```bash
git clone https://github.com/sagarsrao/sagarsrao-event-talks-app.git
cd sagarsrao-event-talks-app
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

> **Note:** If `requirements.txt` is missing, install manually:
> ```bash
> pip install flask feedparser requests
> ```

### 3. Run the App

```bash
python app.py
```

The app will start at: **http://127.0.0.1:5001**

---

## 🔌 API Reference

### `GET /`
Serves the main web UI.

---

### `GET /api/release-notes`

Fetches and returns parsed BigQuery release notes.

| Query Param | Type | Default | Description |
|-------------|------|---------|-------------|
| `refresh` | `boolean` | `false` | Set to `true` to bypass cache and fetch fresh data |

**Example:**
```bash
# Fetch from cache (or network if cache is stale)
curl http://127.0.0.1:5001/api/release-notes

# Force a fresh fetch
curl http://127.0.0.1:5001/api/release-notes?refresh=true
```

**Response Structure:**
```json
{
  "status": "success",
  "source": "cache | network | cache_fallback",
  "cached_at": 1718000000,
  "data": {
    "title": "BigQuery Release Notes",
    "subtitle": "Stay updated with BigQuery releases",
    "entries": [
      {
        "date": "June 17, 2025",
        "updated": "2025-06-17T00:00:00Z",
        "link": "https://...",
        "updates": [
          {
            "id": "entry-id-1",
            "type": "Feature",
            "content": "<html content>",
            "text_content": "Plain text version for tweets"
          }
        ]
      }
    ]
  }
}
```

**Status values:**

| Status | Source | Meaning |
|--------|--------|---------|
| `success` | `network` | Fresh data fetched successfully |
| `success` | `cache` | Served from in-memory cache |
| `warning` | `cache_fallback` | Network failed; stale cache returned |
| `error` | — | Network failed and no cache available |

---

## ⚙️ Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `FEED_URL` | Google BigQuery RSS | Source RSS feed URL |
| `CACHE_DURATION` | `600` (10 min) | Cache TTL in seconds |
| `host` | `127.0.0.1` | Flask host |
| `port` | `5001` | Flask port |

To use environment variables for configuration (recommended for production):

```python
app.run(debug=os.environ.get("FLASK_DEBUG", "false").lower() == "true")
```

---

## 📦 Dependencies

| Package | Purpose |
|---------|---------|
| `flask` | Web framework |
| `feedparser` | RSS/XML feed parsing |
| `requests` | HTTP client for fetching the feed |

---

## 🛠️ Development Notes

- **Cache** is in-memory and resets on every app restart. For production, consider Redis or a persistent store.
- **Debug mode** is currently enabled — set `debug=False` or use an environment variable before deploying.
- The `strip_html()` utility converts HTML release notes to clean plain text by removing tags, unescaping entities, and collapsing whitespace — optimized for Twitter's character constraints.

---

## 📋 Roadmap

- [ ] Add `requirements.txt`
- [ ] Tweet directly from the UI via Twitter/X API
- [ ] Persistent cache with Redis
- [ ] Filter release notes by update type
- [ ] Dark mode UI
- [ ] Deploy to Cloud Run or App Engine

---

## 🤝 Contributing

Pull requests are welcome! For major changes, please open an issue first to discuss what you'd like to change.

---

## 📄 License

This project is open source. Feel free to use and adapt it.

---

## 👤 Author

**Sagar S Rao** — [@sagarsrao](https://github.com/sagarsrao)
