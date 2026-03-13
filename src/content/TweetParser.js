/**
 * 트윗 DOM 파서
 * article 요소에서 트윗 데이터를 추출하는 책임
 */
class TweetParser {
  parse(article) {
    const textEl = article.querySelector('[data-testid="tweetText"]')
    const text = textEl?.innerText || ''

    const images = article.querySelectorAll('[data-testid="tweetPhoto"] img')
    const imageUrls = Array.from(images)
      .map((img) => img.src)
      .filter(Boolean)

    if (imageUrls.length === 0) return null

    const authorEl = article.querySelector('[data-testid="User-Name"] a')
    const timeEl = article.querySelector('time')
    const likeEl = article.querySelector('[data-testid="like"]')
    const retweetEl = article.querySelector('[data-testid="retweet"]')
    const linkEl = article.querySelector('[data-testid="User-Name"] a[role="link"][dir="ltr"]')

    return {
      text,
      author: authorEl?.innerText || '',
      timestamp: timeEl?.getAttribute('datetime') || '',
      engagement: {
        likes: likeEl?.innerText || '0',
        retweets: retweetEl?.innerText || '0',
      },
      image: imageUrls,
      link: linkEl?.getAttribute('href') || '',
    }
  }
}
