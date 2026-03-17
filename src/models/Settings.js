/**
 * Settings domain model
 * Manages defaults and serialization for crawling/webhook/data field settings
 */
export class Settings {
  static DEFAULTS = {
    useWebhook: false,
    webhookUrl: '',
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
      video: false,
      link: true,
    },
  }

  static FIELD_LABELS = {
    text: 'Text',
    author: 'Author',
    timestamp: 'Timestamp',
    likes: 'Likes',
    retweets: 'Retweets',
    image: 'Image',
    video: 'Video',
    link: 'Link',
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
