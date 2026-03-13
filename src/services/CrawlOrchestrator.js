import { Tweet } from '../models/Tweet.js'

/**
 * 크롤링 오케스트레이터
 * 크롤링의 전체 흐름을 조율하는 서비스 레이어
 * - 탭 네비게이션 → content script 주입 → 크롤링 시작 → 결과 수집 → 웹훅 전송
 */
export class CrawlOrchestrator {
  /**
   * @param {import('../models/CrawlState.js').CrawlState} state
   * @param {import('../messaging/MessageBus.js').MessageBus} messageBus
   * @param {import('./WebhookService.js').WebhookService} webhookService
   * @param {import('../models/Settings.js').Settings} settings
   */
  constructor(state, messageBus, webhookService, settings) {
    this._state = state
    this._bus = messageBus
    this._webhook = webhookService
    this._settings = settings
  }

  /**
   * @param {'new' | 'resume' | 'here'} mode
   */
  async start(tabId, hashtag, tweetCount, mode) {
    if (mode === 'new') {
      this._state.startNew({ tabId, hashtag, tweetCount })
    } else if (mode === 'resume') {
      this._state.startResume({ tabId, tweetCount })
      this._log(`이전 수집 데이터: ${this._state.tweets.length}개 유지`)
    } else {
      this._state.startHere({ tabId, hashtag, tweetCount })
    }

    const remaining = mode === 'resume' ? this._state.remaining : tweetCount
    if (remaining <= 0) {
      this._log('이미 목표 수집량에 도달했습니다.')
      this._finish(true)
      return
    }

    try {
      if (mode === 'new') {
        const searchUrl = `https://x.com/search?q=${encodeURIComponent(hashtag)}&src=typed_query`
        await chrome.tabs.update(tabId, { url: searchUrl })
        await this._waitForTabLoad(tabId)
      }

      if (hashtag) this._log(`검색어: ${hashtag}`)
      this._log(`목표 수집량: ${tweetCount}개 (잔여: ${remaining}개)`)
      this._setStatus('크롤링 중...')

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
      this._logError(`오류: ${error.message}`)
      this._finish(false)
    }
  }

  async stop() {
    const { running, tabId } = this._state
    if (!running || !tabId) return

    try {
      await this._bus.sendToTab(tabId, { type: 'crawl-stop' })
      this._log('크롤링 중지 요청...')
      this._setStatus('중지 중...')

      setTimeout(() => {
        if (this._state.running) {
          this._log('강제 중지됨')
          this._finish(false)
        }
      }, 3000)
    } catch {
      this._finish(false)
    }
  }

  async handleResult(newTweets, cancelled) {
    const tweets = newTweets.map((t) => Tweet.fromRaw(t))
    this._state.addTweets(tweets)

    if (cancelled) {
      this._log(`크롤링 중지됨 (이번 ${tweets.length}개, 누적 ${this._state.tweets.length}개)`)
    } else {
      this._log(`수집 완료 (이번 ${tweets.length}개, 누적 ${this._state.tweets.length}개)`)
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
    this._log(`수집 중: ${this._state.collected}/${this._state.target}`)
  }

  // --- Private ---

  async _sendWebhook(tweets) {
    const tweetData = tweets.map((t) => t.toJSON())
    const { totalChunks, failedChunks } = await this._webhook.send(
      tweetData,
      this._state.hashtag,
      {
        onProgress: (chunk, total) => this._setStatus(`웹훅 전송 중... (${chunk}/${total})`),
        onSuccess: (chunk, total, count) => this._log(`웹훅 전송 ${chunk}/${total} 성공 (${count}개)`),
        onError: (msg) => this._logError(msg),
      },
    )

    if (failedChunks === 0) {
      this._log(`웹훅 전송 완료 (${totalChunks}건)`)
    } else {
      this._logError(`웹훅 전송 일부 실패 (${failedChunks}/${totalChunks}건)`)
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
    this._log(`JSON 내보내기 준비 (${tweetData.length}개)`)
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
