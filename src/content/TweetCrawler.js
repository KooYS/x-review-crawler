/**
 * Tweet crawler
 * Manages scroll + collection loop with cancellable async crawling
 * Depends on TweetParser
 */
class TweetCrawler {
  constructor(parser, { scrollDelayMin = 2000, scrollDelayMax = 5000 } = {}) {
    this._parser = parser
    this._scrollDelayMin = scrollDelayMin
    this._scrollDelayMax = scrollDelayMax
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

    const randomDelay = () =>
      Math.random() * (this._scrollDelayMax - this._scrollDelayMin) + this._scrollDelayMin

    while (collected.length < targetCount && !this._cancelled) {
      const articles = document.querySelectorAll('article[data-testid="tweet"]')

      let newCount = 0
      for (const article of articles) {
        if (collected.length >= targetCount || this._cancelled) break

        try {
          const tweet = this._parser.parse(article)
          if (!tweet) continue

          const text = tweet._text
          if (seenTexts.has(text)) continue

          seenTexts.add(text)
          delete tweet._text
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
      await this._cancellableSleep(randomDelay())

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
