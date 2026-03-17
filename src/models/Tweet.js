/**
 * Tweet domain model
 * Defines the structure of crawled tweet data
 */
export class Tweet {
  constructor({ text, author, timestamp, engagement, image, video, link }) {
    this.text = text
    this.author = author
    this.timestamp = timestamp
    this.engagement = engagement
    this.image = image
    this.video = video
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
      video: raw.video ?? [],
      link: raw.link ?? '',
    })
  }

  toJSON() {
    const json = {
      text: this.text,
      author: this.author,
      timestamp: this.timestamp,
      engagement: this.engagement,
      link: this.link,
    }
    if (this.image?.length > 0) json.image = this.image
    if (this.video?.length > 0) json.video = this.video
    return json
  }
}
