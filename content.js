/**
 * Content Script - X 페이지에서 실행되는 크롤링 로직
 * background와 메시지로 통신하며, 중지 신호를 받으면 즉시 멈춤
 */
let isCancelled = false
let cancelResolve = null

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'crawl-start') {
    isCancelled = false
    const seenTexts = new Set(msg.seenTexts || [])
    crawlTweets(msg.targetCount, seenTexts).then((tweets) => {
      chrome.runtime.sendMessage({
        type: 'crawl-result',
        tweets,
        cancelled: isCancelled,
      }).catch(() => {})
    })
    sendResponse({ ok: true })
  }

  if (msg.type === 'crawl-stop') {
    isCancelled = true
    // 진행 중인 sleep을 즉시 깨움
    if (cancelResolve) {
      cancelResolve()
      cancelResolve = null
    }
    sendResponse({ ok: true })
  }
})

/** 취소 가능한 sleep */
function cancellableSleep(ms) {
  return new Promise((resolve) => {
    cancelResolve = resolve
    setTimeout(() => {
      cancelResolve = null
      resolve()
    }, ms)
  })
}

async function crawlTweets(targetCount, seenTexts) {
  const collectedTweets = []
  let lastHeight = 0
  let noNewCount = 0

  const randomDelay = () => Math.random() * 3000 + 2000

  while (collectedTweets.length < targetCount && !isCancelled) {
    const articles = document.querySelectorAll('article[data-testid="tweet"]')

    let newCount = 0
    for (const article of articles) {
      if (collectedTweets.length >= targetCount || isCancelled) break

      try {
        const textEl = article.querySelector('[data-testid="tweetText"]')
        const text = textEl?.innerText || ''

        if (seenTexts.has(text)) continue
        seenTexts.add(text)

        const images = article.querySelectorAll('[data-testid="tweetPhoto"] img')
        if (images.length === 0) continue

        const imageUrls = Array.from(images)
          .map((img) => img.src)
          .filter(Boolean)
        if (imageUrls.length === 0) continue

        const authorEl = article.querySelector('[data-testid="User-Name"] a')
        const timeEl = article.querySelector('time')
        const likeEl = article.querySelector('[data-testid="like"]')
        const retweetEl = article.querySelector('[data-testid="retweet"]')
        const linkEl = article.querySelector('[data-testid="User-Name"] a[role="link"][dir="ltr"]')

        collectedTweets.push({
          text,
          author: authorEl?.innerText || '',
          timestamp: timeEl?.getAttribute('datetime') || '',
          engagement: {
            likes: likeEl?.innerText || '0',
            retweets: retweetEl?.innerText || '0',
          },
          image: imageUrls,
          link: linkEl?.getAttribute('href') || '',
        })
        newCount++

        chrome.runtime.sendMessage({
          type: 'crawl-progress',
          collected: collectedTweets.length,
          target: targetCount,
        }).catch(() => {})
      } catch {
        // skip
      }
    }

    if (isCancelled) break

    if (newCount === 0) {
      noNewCount++
      if (noNewCount >= 3) break
    } else {
      noNewCount = 0
    }

    window.scrollTo(0, document.body.scrollHeight)
    await cancellableSleep(randomDelay())

    if (isCancelled) break

    const newHeight = document.body.scrollHeight
    if (newHeight === lastHeight) noNewCount++
    lastHeight = newHeight
  }

  return collectedTweets
}
