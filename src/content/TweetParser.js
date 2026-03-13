/**
 * 트윗 DOM 파서
 * article 요소에서 트윗 데이터를 추출하는 책임
 * enabledFields에 따라 필요한 필드만 수집 (overfetching 방지)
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

    // image 필드가 활성일 때만 이미지 필터링 적용
    if (this._isEnabled('image')) {
      const images = article.querySelectorAll('[data-testid="tweetPhoto"] img')
      const imageUrls = Array.from(images)
        .map((img) => img.src)
        .filter(Boolean)
      if (imageUrls.length === 0) return null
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

    if (this._isEnabled('link')) {
      const linkEl = article.querySelector('[data-testid="User-Name"] a[role="link"][dir="ltr"]')
      tweet.link = linkEl?.getAttribute('href') || ''
    }

    // 중복 체크를 위해 text는 항상 내부적으로 반환
    tweet._text = text

    return tweet
  }
}
