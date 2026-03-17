import { CrawlState } from './models/CrawlState.js'
import { Settings } from './models/Settings.js'
import { MessageBus } from './messaging/MessageBus.js'
import { WebhookService } from './services/WebhookService.js'
import { CrawlOrchestrator } from './services/CrawlOrchestrator.js'
import { VideoCapture } from './services/VideoCapture.js'

// --- Composition Root ---
const state = new CrawlState()
const messageBus = new MessageBus()
const videoCapture = new VideoCapture()
let settings = new Settings()
let webhookService = new WebhookService(settings.webhookUrl, { chunkSize: settings.chunkSize })
let orchestrator = new CrawlOrchestrator(state, messageBus, webhookService, settings, videoCapture)

// Load initial settings
Settings.load().then((loaded) => {
  settings = loaded
  webhookService = new WebhookService(settings.webhookUrl, { chunkSize: settings.chunkSize })
  orchestrator = new CrawlOrchestrator(state, messageBus, webhookService, settings, videoCapture)
})

// --- Icon click → Open side panel ---
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId })
})

// --- Message routing ---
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

messageBus.on('settings-updated', async () => {
  settings = await Settings.load()
  webhookService = new WebhookService(settings.webhookUrl, { chunkSize: settings.chunkSize })
  orchestrator = new CrawlOrchestrator(state, messageBus, webhookService, settings, videoCapture)
  return { ok: true }
})
