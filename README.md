[한국어](README.ko.md)

# X Review Crawler

A Chrome extension that crawls tweets from X (Twitter) search results. Collects tweet data including text, author, engagement metrics, images, and video URLs — then exports as JSON or sends to a webhook.

<video src="docs/demo.mp4" autoplay loop muted playsinline width="720"></video>

## Features

- **Hashtag Search Crawling** — Enter a hashtag, set the number of tweets, and start collecting
- **Collect from Current Page** — Skip navigation and crawl tweets from the page you're already on
- **Configurable Data Fields** — Toggle which fields to collect (text, author, timestamp, likes, retweets, image, video, link)
- **Video URL Capture** — Captures actual video URLs via network request monitoring (experimental)
- **JSON Export** — Downloads collected data as a structured JSON file
- **Webhook Support** — Send data directly to an external API in configurable chunk sizes
- **Scroll Delay Control** — Adjustable scroll speed to avoid rate limiting

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer mode** (top right toggle)
4. Click **Load unpacked** and select the project folder

![Enable Developer mode and click Load unpacked](docs/1.png)

5. Once loaded successfully, the extension will appear in the list

![Extension loaded](docs/2.png)

## Usage

### Basic Crawling

1. Open the side panel by clicking the extension icon
2. Enter a hashtag with `#` prefix (e.g. `#tesla`)
3. Set the number of tweets to collect
4. Click **New Search** to navigate to X search and start crawling

![Enter hashtag and tweet count](docs/search.png)

### Crawling in Progress

Once crawling starts, the panel shows real-time logs with collection progress. When complete, results are delivered via webhook or downloaded as a JSON file depending on your settings.

![Crawling logs](docs/search-result.png)

### Collect from Current Page

If you're already on an X search results page:

1. Enter the hashtag for labeling
2. Click **Collect from Here** to start crawling without page navigation

### Settings

Click the gear icon to open the settings panel.

![Settings panel](docs/settings.png)

| Section | Setting | Description |
|---------|---------|-------------|
| **Output** | Send via Webhook | Toggle webhook delivery on/off (disabled by default) |
| | Webhook URL | Endpoint URL to receive tweet data |
| | Chunk Size | Number of tweets per webhook request |
| **Crawling** | Scroll Delay (ms) | Min ~ max delay between scrolls to control crawling speed |
| **Data Fields** | Text, Author, Timestamp, ... | Toggle individual fields to include in the output |
| | Video | Captures video URLs via network monitoring (experimental, disabled by default) |

> When webhook is disabled, results are automatically downloaded as a JSON file.

### Output Format

```json
{
  "searchQuery": "#tesla",
  "exportedAt": "2026-03-17T03:20:20.282Z",
  "count": 10,
  "data": [
    {
      "text": "Tweet content here...",
      "author": "Username",
      "timestamp": "2026-03-15T17:32:50.000Z",
      "engagement": {
        "likes": "11",
        "retweets": "9"
      },
      "image": ["https://pbs.twimg.com/..."],
      "video": ["https://video.twimg.com/..."],
      "link": "https://x.com/user/status/123456"
    }
  ]
}
```

> `image` and `video` fields only appear when data exists.

## Video Capture (Experimental)

When the **Video** field is enabled, the extension monitors network requests to capture actual video URLs from `video.twimg.com`.

**Limitations:**
- Videos must be loaded (scrolled into view) during crawling to be captured
- X uses HLS streaming, so some videos may only return `.m3u8` playlist URLs instead of direct `.mp4`
- Audio-only segments are automatically filtered out
- This feature is disabled by default

## Permissions

| Permission | Purpose |
|------------|---------|
| `activeTab` | Access the current tab for crawling |
| `scripting` | Inject content scripts into X pages |
| `tabs` | Navigate tabs to search URLs |
| `sidePanel` | Display the extension UI |
| `storage` | Persist user settings |
| `webRequest` | Monitor network requests for video URL capture |

## Project Structure

```
x-review-crawler/
├── manifest.json
├── sidepanel.html
├── icons/
└── src/
    ├── background.js            # Service worker (composition root)
    ├── sidepanel.js             # Side panel entry point
    ├── models/
    │   ├── Settings.js          # Settings with defaults & persistence
    │   ├── CrawlState.js        # Crawl progress state machine
    │   └── Tweet.js             # Tweet data model
    ├── services/
    │   ├── CrawlOrchestrator.js # Coordinates the crawl flow
    │   ├── WebhookService.js    # Chunked webhook delivery
    │   └── VideoCapture.js      # Network-based video URL capture
    ├── messaging/
    │   └── MessageBus.js        # Chrome messaging abstraction
    ├── content/
    │   ├── TweetParser.js       # DOM → tweet data extraction
    │   ├── TweetCrawler.js      # Scroll + collect loop
    │   └── index.js             # Content script entry point
    └── ui/
        └── UIController.js      # Side panel DOM & interactions
```

## Author

**KooYS** — [GitHub](https://github.com/KooYS)