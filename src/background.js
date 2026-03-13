import { CrawlState } from './models/CrawlState.js'
import { MessageBus } from './messaging/MessageBus.js'
import { WebhookService } from './services/WebhookService.js'
import { CrawlOrchestrator } from './services/CrawlOrchestrator.js'

const WEBHOOK_URL = 'https://shop.duckzill.com/api/twitter_scrap_webhook.php'

// --- 의존성 조립 (Composition Root) ---
const state = new CrawlState()
const messageBus = new MessageBus()
const webhookService = new WebhookService(WEBHOOK_URL)
const orchestrator = new CrawlOrchestrator(state, messageBus, webhookService)

// --- 아이콘 클릭 → 사이드패널 열기 ---
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId })
})

// --- 메시지 라우팅 ---
messageBus.on('get-state', () => state.toSnapshot())

messageBus.on('start-crawling', (msg) => {
  orchestrator.start(msg.tabId, msg.hashtag, msg.tweetCount, 'new')
  return { ok: true }
})

messageBus.on('resume-crawling', (msg) => {
  orchestrator.start(msg.tabId, state.hashtag, msg.tweetCount, 'resume')
  return { ok: true }
})

messageBus.on('collect-here', (msg) => {
  orchestrator.start(msg.tabId, msg.hashtag, msg.tweetCount, 'here')
  return { ok: true }
})

messageBus.on('stop-crawling', () => {
  orchestrator.stop()
  return { ok: true }
})

messageBus.on('reset', () => {
  state.reset()
  return { ok: true }
})

messageBus.on('crawl-progress', (msg) => {
  orchestrator.handleProgress(msg.collected)
  return { ok: true }
})

messageBus.on('crawl-result', (msg) => {
  orchestrator.handleResult(msg.tweets, msg.cancelled)
  return { ok: true }
})
