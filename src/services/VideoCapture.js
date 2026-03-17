/**
 * Video URL capture service
 * Monitors network requests for video.twimg.com to capture actual mp4/m3u8 URLs
 * Maps them by media_id for matching with tweet video thumbnails
 */
export class VideoCapture {
  constructor() {
    this._videos = new Map()
    this._listener = null
  }

  start(tabId) {
    this._videos.clear()

    if (!chrome.webRequest) return

    this._listener = (details) => {
      if (details.tabId !== tabId) return

      const url = details.url
      const match = url.match(
        /video\.twimg\.com\/(?:ext_tw_video|amplify_video)\/(\d+)/,
      )
      if (!match) return

      const mediaId = match[1]
      if (!this._videos.has(mediaId)) {
        this._videos.set(mediaId, [])
      }

      const urls = this._videos.get(mediaId)
      if (!urls.includes(url)) {
        urls.push(url)
      }
    }

    chrome.webRequest.onBeforeRequest.addListener(this._listener, {
      urls: ['*://video.twimg.com/*'],
      tabId,
    })
  }

  stop() {
    if (this._listener) {
      chrome.webRequest.onBeforeRequest.removeListener(this._listener)
      this._listener = null
    }
  }

  /**
   * Find the best video URL for a given media_id
   * Priority: video mp4 (/vid/) > m3u8 playlist > any other URL
   * Excludes audio-only segments (/aud/)
   */
  getBestUrl(mediaId) {
    const urls = this._videos.get(mediaId)
    if (!urls || urls.length === 0) return null

    // 1. Video mp4 (exclude audio-only tracks like /aud/mp4a/)
    const videoMp4s = urls.filter(
      (u) => u.includes('.mp4') && !u.includes('/aud/'),
    )
    if (videoMp4s.length > 0) return videoMp4s[videoMp4s.length - 1]

    // 2. m3u8 master playlist (playable in most players)
    const playlists = urls.filter((u) => u.includes('.m3u8'))
    if (playlists.length > 0) return playlists[0]

    // 3. Fallback (skip audio-only)
    const nonAudio = urls.filter((u) => !u.includes('/aud/'))
    return nonAudio[0] || urls[0]
  }

  /**
   * Extract media_id from a poster/thumbnail URL
   * e.g. pbs.twimg.com/ext_tw_video_thumb/{media_id}/...
   */
  static extractMediaId(posterUrl) {
    const match = posterUrl.match(
      /(?:ext_tw_video_thumb|amplify_video_thumb)\/(\d+)/,
    )
    return match ? match[1] : null
  }

  /**
   * Given an array of poster URLs, return a map of poster → best video URL
   */
  resolveVideos(posterUrls) {
    const result = {}
    for (const poster of posterUrls) {
      const mediaId = VideoCapture.extractMediaId(poster)
      if (mediaId) {
        const videoUrl = this.getBestUrl(mediaId)
        if (videoUrl) {
          result[poster] = videoUrl
        }
      }
    }
    return result
  }
}
