/**
 * 크롤링 상태 관리 모델
 * 크롤링 진행 상태를 캡슐화하고 상태 전이 메서드를 제공
 */
export class CrawlState {
  constructor() {
    this.running = false
    this.logs = []
    this.status = ''
    this.tabId = null
    this.hashtag = ''
    this.collected = 0
    this.target = 0
    this.tweets = []
    this.seenTexts = []
  }

  get canResume() {
    return this.tweets.length > 0
  }

  get remaining() {
    return this.target - this.tweets.length
  }

  startNew({ tabId, hashtag, tweetCount }) {
    this.logs = []
    this.collected = 0
    this.target = tweetCount
    this.hashtag = hashtag
    this.tabId = tabId
    this.tweets = []
    this.seenTexts = []
    this.running = true
  }

  startResume({ tabId, tweetCount }) {
    this.logs = []
    this.target = tweetCount
    this.tabId = tabId
    this.running = true
  }

  startHere({ tabId, hashtag, tweetCount }) {
    this.logs = []
    this.collected = 0
    this.target = tweetCount
    this.hashtag = hashtag || ''
    this.tabId = tabId
    this.tweets = []
    this.seenTexts = []
    this.running = true
  }

  addTweets(newTweets) {
    this.tweets.push(...newTweets)
    const newSeenTexts = newTweets.map((t) => t.text)
    this.seenTexts.push(...newSeenTexts)
  }

  updateProgress(collected) {
    this.collected = this.tweets.length + collected
  }

  finish() {
    this.running = false
  }

  reset() {
    this.tweets = []
    this.seenTexts = []
    this.logs = []
    this.status = ''
    this.collected = 0
    this.target = 0
  }

  addLog(text, level = 'info') {
    this.logs.push({ text, level })
  }

  setStatus(text) {
    this.status = text
  }

  toSnapshot() {
    return {
      running: this.running,
      logs: [...this.logs],
      status: this.status,
      hashtag: this.hashtag,
      collected: this.collected,
      target: this.target,
      canResume: this.canResume,
    }
  }
}
