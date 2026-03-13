/**
 * 트윗 크롤러
 * 스크롤 + 수집 루프를 관리하며, 취소 가능한 비동기 크롤링을 수행
 * TweetParser에 의존
 */
class TweetCrawler {
  constructor(parser) {
    this._parser = parser
    this._cancelled = false
    this._cancelResolve = null
  }

  cancel() {
    this._cancelled = true
    if (this._cancelResolve) {
      this._cancelResolve()
      this._cancelResolve = null
    }
  }

  get isCancelled() {
    return this._cancelled
  }

  async crawl(targetCount, seenTexts) {
    this._cancelled = false
    const collected = []
    let lastHeight = 0
    let noNewCount = 0

    while (collected.length < targetCount && !this._cancelled) {
      const articles = document.querySelectorAll('article[data-testid="tweet"]')

      let newCount = 0
      for (const article of articles) {
        if (collected.length >= targetCount || this._cancelled) break

        try {
          const tweet = this._parser.parse(article)
          if (!tweet) continue
          if (seenTexts.has(tweet.text)) continue

          seenTexts.add(tweet.text)
          collected.push(tweet)
          newCount++

          chrome.runtime.sendMessage({
            type: 'crawl-progress',
            collected: collected.length,
            target: targetCount,
          }).catch(() => {})
        } catch {
          // skip
        }
      }

      if (this._cancelled) break

      if (newCount === 0) {
        noNewCount++
        if (noNewCount >= 3) break
      } else {
        noNewCount = 0
      }

      window.scrollTo(0, document.body.scrollHeight)
      await this._cancellableSleep(Math.random() * 3000 + 2000)

      if (this._cancelled) break

      const newHeight = document.body.scrollHeight
      if (newHeight === lastHeight) noNewCount++
      lastHeight = newHeight
    }

    return collected
  }

  _cancellableSleep(ms) {
    return new Promise((resolve) => {
      this._cancelResolve = resolve
      setTimeout(() => {
        this._cancelResolve = null
        resolve()
      }, ms)
    })
  }
}
