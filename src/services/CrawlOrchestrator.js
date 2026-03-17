import { Tweet } from '../models/Tweet.js'
import { VideoCapture } from './VideoCapture.js'

/**
 * Crawl orchestrator
 * Service layer that coordinates the entire crawling flow
 * - Tab navigation → content script injection → crawl start → result collection → webhook transmission
 */
export class CrawlOrchestrator {
  /**
   * @param {import('../models/CrawlState.js').CrawlState} state
   * @param {import('../messaging/MessageBus.js').MessageBus} messageBus
   * @param {import('./WebhookService.js').WebhookService} webhookService
   * @param {import('../models/Settings.js').Settings} settings
   * @param {import('./VideoCapture.js').VideoCapture} videoCapture
   */
  constructor(state, messageBus, webhookService, settings, videoCapture) {
    this._state = state
    this._bus = messageBus
    this._webhook = webhookService
    this._settings = settings
    this._videoCapture = videoCapture
  }

  /**
   * @param {'new' | 'resume' | 'here'} mode
   */
  async start(tabId, hashtag, tweetCount, mode) {
    if (mode === 'new') {
      this._state.startNew({ tabId, hashtag, tweetCount })
    } else if (mode === 'resume') {
      this._state.startResume({ tabId, tweetCount })
      this._log(`Keeping previous data: ${this._state.tweets.length} tweets`)
    } else {
      this._state.startHere({ tabId, hashtag, tweetCount })
    }

    if (this._settings.enabledFields.includes('video')) {
      this._videoCapture.start(tabId)
    }

    const remaining = mode === 'resume' ? this._state.remaining : tweetCount
    if (remaining <= 0) {
      this._log('Target already reached.')
      this._finish(true)
      return
    }

    try {
      if (mode === 'new') {
        const searchUrl = `https://x.com/search?q=${encodeURIComponent(hashtag)}&src=typed_query`
        await chrome.tabs.update(tabId, { url: searchUrl })
        await this._waitForTabLoad(tabId)
      }

      if (hashtag) this._log(`Query: ${hashtag}`)
      this._log(`Target: ${tweetCount} tweets (remaining: ${remaining})`)
      this._setStatus('Crawling...')

      await chrome.scripting.executeScript({
        target: { tabId },
        files: [
          'src/content/TweetParser.js',
          'src/content/TweetCrawler.js',
          'src/content/index.js',
        ],
      })

      await this._sleep(2000)

      await this._bus.sendToTab(tabId, {
        type: 'crawl-start',
        targetCount: remaining,
        seenTexts: this._state.seenTexts,
        settings: {
          scrollDelayMin: this._settings.scrollDelayMin,
          scrollDelayMax: this._settings.scrollDelayMax,
          enabledFields: this._settings.enabledFields,
        },
      })
    } catch (error) {
      this._logError(`Error: ${error.message}`)
      this._videoCapture.stop()
      this._finish(false)
    }
  }

  async stop() {
    const { running, tabId } = this._state
    if (!running || !tabId) return

    try {
      await this._bus.sendToTab(tabId, { type: 'crawl-stop' })
      this._log('Requesting stop...')
      this._setStatus('Stopping...')

      setTimeout(() => {
        if (this._state.running) {
          this._log('Force stopped')
          this._finish(false)
        }
      }, 3000)
    } catch {
      this._finish(false)
    }
  }

  async handleResult(newTweets, cancelled) {
    const tweets = newTweets.map((t) => {
      const tweet = Tweet.fromRaw(t)
      const posterUrls = t._videoPosterUrls || []
      if (posterUrls.length > 0) {
        const resolved = this._videoCapture.resolveVideos(posterUrls)
        tweet.video = posterUrls
          .map((poster) => resolved[poster] || null)
          .filter(Boolean)
      }
      return tweet
    })
    this._videoCapture.stop()
    this._state.addTweets(tweets)

    if (cancelled) {
      this._log(`Crawling stopped (this batch: ${tweets.length}, total: ${this._state.tweets.length})`)
    } else {
      this._log(`Collection complete (this batch: ${tweets.length}, total: ${this._state.tweets.length})`)
    }

    if (tweets.length > 0) {
      if (this._settings.useWebhook) {
        await this._sendWebhook(tweets)
      } else {
        this._exportJson(tweets)
      }
    }

    this._finish(!cancelled || tweets.length > 0)
  }

  handleProgress(collected) {
    this._state.updateProgress(collected)
    this._log(`Collecting: ${this._state.collected}/${this._state.target}`)
  }

  // --- Private ---

  async _sendWebhook(tweets) {
    const tweetData = tweets.map((t) => t.toJSON())
    const { totalChunks, failedChunks } = await this._webhook.send(
      tweetData,
      this._state.hashtag,
      {
        onProgress: (chunk, total) => this._setStatus(`Sending webhook... (${chunk}/${total})`),
        onSuccess: (chunk, total, count) => this._log(`Webhook ${chunk}/${total} sent (${count} tweets)`),
        onError: (msg) => this._logError(msg),
      },
    )

    if (failedChunks === 0) {
      this._log(`Webhook complete (${totalChunks} chunks)`)
    } else {
      this._logError(`Webhook partially failed (${failedChunks}/${totalChunks} chunks)`)
    }
  }

  _exportJson(tweets) {
    const tweetData = tweets.map((t) => t.toJSON())
    const payload = {
      searchQuery: this._state.hashtag,
      exportedAt: new Date().toISOString(),
      count: tweetData.length,
      data: tweetData,
    }
    this._log(`Preparing JSON export (${tweetData.length} tweets)`)
    this._bus.send({ type: 'export-json', payload })
  }

  _finish(success) {
    this._state.finish()
    this._bus.send({ type: 'done', success, canResume: this._state.canResume })
  }

  _log(text, level = 'info') {
    this._state.addLog(text, level)
    this._bus.send({ type: 'log', text, level })
  }

  _logError(text) {
    this._log(text, 'error')
  }

  _setStatus(text) {
    this._state.setStatus(text)
    this._bus.send({ type: 'status', text })
  }

  _waitForTabLoad(tabId) {
    return new Promise((resolve) => {
      chrome.tabs.onUpdated.addListener(function listener(id, info) {
        if (id === tabId && info.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(listener)
          resolve()
        }
      })
    })
  }

  _sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }
}
