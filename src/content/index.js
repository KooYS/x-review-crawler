/**
 * Content Script 진입점
 * TweetParser, TweetCrawler가 먼저 로드된 상태에서 실행
 * (executeScript files 순서로 보장)
 */
;(() => {
  let crawler = null

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === 'crawl-start') {
      const settings = msg.settings || {}
      const parser = new TweetParser(settings.enabledFields || null)
      crawler = new TweetCrawler(parser, {
        scrollDelayMin: settings.scrollDelayMin,
        scrollDelayMax: settings.scrollDelayMax,
      })

      const seenTexts = new Set(msg.seenTexts || [])
      crawler.crawl(msg.targetCount, seenTexts).then((tweets) => {
        chrome.runtime.sendMessage({
          type: 'crawl-result',
          tweets,
          cancelled: crawler.isCancelled,
        }).catch(() => {})
      })
      sendResponse({ ok: true })
    }

    if (msg.type === 'crawl-stop') {
      if (crawler) crawler.cancel()
      sendResponse({ ok: true })
    }
  })
})()
