/**
 * 트윗 도메인 모델
 * 크롤링된 트윗 데이터의 구조를 정의
 */
export class Tweet {
  constructor({ text, author, timestamp, engagement, image, link }) {
    this.text = text
    this.author = author
    this.timestamp = timestamp
    this.engagement = engagement
    this.image = image
    this.link = link
  }

  static fromRaw(raw) {
    return new Tweet({
      text: raw.text ?? '',
      author: raw.author ?? '',
      timestamp: raw.timestamp ?? '',
      engagement: {
        likes: raw.engagement?.likes ?? '0',
        retweets: raw.engagement?.retweets ?? '0',
      },
      image: raw.image ?? [],
      link: raw.link ?? '',
    })
  }

  toJSON() {
    return {
      text: this.text,
      author: this.author,
      timestamp: this.timestamp,
      engagement: this.engagement,
      image: this.image,
      link: this.link,
    }
  }
}
