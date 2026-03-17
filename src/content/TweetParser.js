/**
 * Tweet DOM parser
 * Responsible for extracting tweet data from article elements
 * Collects only necessary fields based on enabledFields (prevents overfetching)
 */
class TweetParser {
  constructor(enabledFields = null) {
    this._fields = enabledFields ? new Set(enabledFields) : null
  }

  _isEnabled(field) {
    return !this._fields || this._fields.has(field)
  }

  parse(article) {
    const textEl = article.querySelector('[data-testid="tweetText"]')
    const text = textEl?.innerText || ''

    // Only collect tweets that have media (images or videos)
    if (this._isEnabled('image') || this._isEnabled('video')) {
      const hasImages = article.querySelectorAll('[data-testid="tweetPhoto"] img').length > 0
      const hasVideos = article.querySelectorAll('[data-testid="videoPlayer"]').length > 0
      if (!hasImages && !hasVideos) return null
    }

    const tweet = {}

    if (this._isEnabled('text')) {
      tweet.text = text
    }

    if (this._isEnabled('author')) {
      const authorEl = article.querySelector('[data-testid="User-Name"] a')
      tweet.author = authorEl?.innerText || ''
    }

    if (this._isEnabled('timestamp')) {
      const timeEl = article.querySelector('time')
      tweet.timestamp = timeEl?.getAttribute('datetime') || ''
    }

    if (this._isEnabled('likes') || this._isEnabled('retweets')) {
      tweet.engagement = {}
      if (this._isEnabled('likes')) {
        const likeEl = article.querySelector('[data-testid="like"]')
        tweet.engagement.likes = likeEl?.innerText || '0'
      }
      if (this._isEnabled('retweets')) {
        const retweetEl = article.querySelector('[data-testid="retweet"]')
        tweet.engagement.retweets = retweetEl?.innerText || '0'
      }
    }

    if (this._isEnabled('image')) {
      const images = article.querySelectorAll('[data-testid="tweetPhoto"] img')
      tweet.image = Array.from(images)
        .map((img) => img.src)
        .filter(Boolean)
    }

    if (this._isEnabled('video')) {
      const videos = article.querySelectorAll('[data-testid="videoPlayer"] video')
      tweet._videoPosterUrls = Array.from(videos)
        .map((v) => v.poster || '')
        .filter(Boolean)
    }

    if (this._isEnabled('link')) {
      const linkEl = article.querySelector('[data-testid="User-Name"] a[role="link"][dir="ltr"]')
      const href = linkEl?.getAttribute('href') || ''
      tweet.link = href && !href.startsWith('http') ? `https://x.com${href}` : href
    }

    // Always return text internally for duplicate checking
    tweet._text = text

    return tweet
  }
}
