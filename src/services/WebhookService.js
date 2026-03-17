/**
 * Webhook transmission service
 * Responsible for sending crawled tweet data to an external API
 */
export class WebhookService {
  constructor(webhookUrl, { chunkSize = 10 } = {}) {
    this._url = webhookUrl
    this._chunkSize = chunkSize
  }

  /**
   * Send tweet data to webhook in chunks
   * @param {Array} tweets - tweets to send
   * @param {string} searchQuery - search query
   * @param {object} callbacks - { onProgress, onSuccess, onError }
   * @returns {{ totalChunks: number, failedChunks: number }}
   */
  async send(tweets, searchQuery, { onProgress, onSuccess, onError } = {}) {
    const totalChunks = Math.ceil(tweets.length / this._chunkSize)
    let failedChunks = 0

    for (let i = 0; i < tweets.length; i += this._chunkSize) {
      const chunkIndex = Math.floor(i / this._chunkSize) + 1
      const chunk = tweets.slice(i, i + this._chunkSize)

      onProgress?.(chunkIndex, totalChunks)

      try {
        const response = await fetch(this._url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({ searchQuery, data: chunk }),
        })

        if (!response.ok) {
          let body = ''
          try { body = await response.text() } catch {}
          const errorMsg = `[${chunkIndex}/${totalChunks}] ${response.status} ${response.statusText} | ${body.slice(0, 500) || '(empty body)'}`
          onError?.(errorMsg)
          failedChunks++
          continue
        }

        onSuccess?.(chunkIndex, totalChunks, chunk.length)
      } catch (error) {
        failedChunks++
        onError?.(`[${chunkIndex}/${totalChunks}] ${String(error)}`)
      }
    }

    return { totalChunks, failedChunks }
  }
}
