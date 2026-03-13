/**
 * 설정 도메인 모델
 * 크롤링/웹훅/데이터 필드 설정의 기본값과 직렬화를 관리
 */
export class Settings {
  static DEFAULTS = {
    useWebhook: true,
    webhookUrl: 'https://shop.duckzill.com/api/twitter_scrap_webhook.php',
    chunkSize: 10,
    scrollDelayMin: 2000,
    scrollDelayMax: 5000,
    fields: {
      text: true,
      author: true,
      timestamp: true,
      likes: true,
      retweets: true,
      image: true,
      link: true,
    },
  }

  static FIELD_LABELS = {
    text: '본문',
    author: '작성자',
    timestamp: '작성일시',
    likes: '좋아요 수',
    retweets: '리트윗 수',
    image: '이미지',
    link: '링크',
  }

  constructor(data = {}) {
    const d = Settings.DEFAULTS
    this.useWebhook = data.useWebhook ?? d.useWebhook
    this.webhookUrl = data.webhookUrl ?? d.webhookUrl
    this.chunkSize = data.chunkSize ?? d.chunkSize
    this.scrollDelayMin = data.scrollDelayMin ?? d.scrollDelayMin
    this.scrollDelayMax = data.scrollDelayMax ?? d.scrollDelayMax
    this.fields = { ...d.fields, ...data.fields }
  }

  get enabledFields() {
    return Object.entries(this.fields)
      .filter(([, v]) => v)
      .map(([k]) => k)
  }

  toJSON() {
    return {
      useWebhook: this.useWebhook,
      webhookUrl: this.webhookUrl,
      chunkSize: this.chunkSize,
      scrollDelayMin: this.scrollDelayMin,
      scrollDelayMax: this.scrollDelayMax,
      fields: { ...this.fields },
    }
  }

  static async load() {
    const data = await chrome.storage.local.get('settings')
    return new Settings(data.settings ?? {})
  }

  async save() {
    await chrome.storage.local.set({ settings: this.toJSON() })
  }
}
