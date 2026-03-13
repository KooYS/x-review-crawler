/**
 * 웹훅 전송 서비스
 * 크롤링된 트윗 데이터를 외부 API로 전송하는 책임
 */
export class WebhookService {
  constructor(webhookUrl, { chunkSize = 10 } = {}) {
    this._url = webhookUrl
    this._chunkSize = chunkSize
  }

  /**
   * 트윗 데이터를 청크 단위로 웹훅 전송
   * @param {Array} tweets - 전송할 트윗 목록
   * @param {string} searchQuery - 검색어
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
