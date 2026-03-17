import { Settings } from '../models/Settings.js'

/**
 * UI controller
 * Manages DOM manipulation and user interaction in the sidepanel
 * Synchronizes state through message communication with background
 */
export class UIController {
  constructor() {
    this._statusEl = document.querySelector('#status')
    this._logEl = document.querySelector('#log')
    this._startBtn = document.querySelector('#startBtn')
    this._collectHereBtn = document.querySelector('#collectHereBtn')
    this._stopBtn = document.querySelector('#stopBtn')
    this._resetBtn = document.querySelector('#resetBtn')

    this._mainPanel = document.querySelector('#mainPanel')
    this._settingsPanel = document.querySelector('#settingsPanel')
    this._settingsBtn = document.querySelector('#settingsBtn')

    this._bindEvents()
    this._restoreState()
    this._listenMessages()
  }

  // --- UI state changes ---

  _setStatus(text, type = '') {
    this._statusEl.textContent = text
    this._statusEl.className = type
  }

  _addLog(text, level = 'info') {
    const entry = document.createElement('div')
    entry.className = `log-entry ${level === 'error' ? 'error' : ''}`
    entry.textContent = text
    this._logEl.appendChild(entry)
    this._logEl.scrollTop = this._logEl.scrollHeight
  }

  _showRunningUI() {
    this._startBtn.style.display = 'none'
    this._collectHereBtn.style.display = 'none'
    this._resetBtn.style.display = 'none'
    this._stopBtn.style.display = 'block'
    this._stopBtn.disabled = false
  }

  _showIdleUI(canResume = false) {
    this._stopBtn.style.display = 'none'
    this._startBtn.style.display = 'block'
    this._collectHereBtn.style.display = 'block'
    this._resetBtn.style.display = canResume ? 'block' : 'none'
  }

  // --- Input validation ---

  _getHashtag() {
    const hashtag = document.querySelector('#hashtag').value.trim()
    if (!hashtag || hashtag === '#') {
      alert('Please enter a search query')
      return null
    }
    if (!hashtag.startsWith('#')) {
      alert('Search query must start with #')
      return null
    }
    return hashtag
  }

  _getTweetCount() {
    return Number.parseInt(document.querySelector('#tweetCount').value, 10)
  }

  // --- Event binding ---

  _bindEvents() {
    this._startBtn.addEventListener('click', () => this._onStart())
    this._collectHereBtn.addEventListener('click', () => this._onCollectHere())
    this._stopBtn.addEventListener('click', () => this._onStop())
    this._resetBtn.addEventListener('click', () => this._onReset())

    this._settingsBtn.addEventListener('click', () => this._openSettings())
    document.querySelector('#saveSettingsBtn').addEventListener('click', () => this._saveSettings())
    document.querySelector('#cancelSettingsBtn').addEventListener('click', () => this._closeSettings())
  }

  async _onStart() {
    const hashtag = this._getHashtag()
    if (!hashtag) return

    this._logEl.innerHTML = ''
    this._setStatus('Starting...')
    this._showRunningUI()

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    chrome.runtime.sendMessage({
      type: 'start-crawling',
      tabId: tab.id,
      hashtag,
      tweetCount: this._getTweetCount(),
    })
  }

  async _onCollectHere() {
    const hashtag = this._getHashtag()
    if (!hashtag) return

    this._logEl.innerHTML = ''
    this._setStatus('Collecting from current page...')
    this._showRunningUI()

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    chrome.runtime.sendMessage({
      type: 'collect-here',
      tabId: tab.id,
      hashtag,
      tweetCount: this._getTweetCount(),
    })
  }

  _onStop() {
    chrome.runtime.sendMessage({ type: 'stop-crawling' })
    this._setStatus('Requesting stop...')
    this._stopBtn.disabled = true
  }

  _onReset() {
    chrome.runtime.sendMessage({ type: 'reset' })
    this._logEl.innerHTML = ''
    this._setStatus('')
    this._showIdleUI(false)
  }

  // --- Settings panel ---

  async _openSettings() {
    const settings = await Settings.load()

    const useWebhookEl = document.querySelector('#settingUseWebhook')
    useWebhookEl.checked = settings.useWebhook
    document.querySelector('#settingWebhookUrl').value = settings.webhookUrl
    document.querySelector('#settingChunkSize').value = settings.chunkSize
    document.querySelector('#settingDelayMin').value = settings.scrollDelayMin
    document.querySelector('#settingDelayMax').value = settings.scrollDelayMax

    this._updateWebhookUI(settings.useWebhook)

    // Remove existing listener before registering
    if (this._webhookToggleHandler) {
      useWebhookEl.removeEventListener('change', this._webhookToggleHandler)
    }
    this._webhookToggleHandler = (e) => this._updateWebhookUI(e.target.checked)
    useWebhookEl.addEventListener('change', this._webhookToggleHandler)

    this._renderFieldToggles(settings.fields)

    this._mainPanel.classList.add('hidden')
    this._settingsPanel.classList.add('open')
  }

  _updateWebhookUI(enabled) {
    const options = document.querySelector('#webhookOptions')
    const note = document.querySelector('#jsonExportNote')
    options.classList.toggle('disabled', !enabled)
    note.style.display = enabled ? 'none' : 'block'
  }

  _renderFieldToggles(fields) {
    const container = document.querySelector('#fieldToggles')
    container.innerHTML = ''

    const videoNote = document.querySelector('#videoNote')

    for (const [key, enabled] of Object.entries(fields)) {
      const label = Settings.FIELD_LABELS[key] || key
      const row = document.createElement('div')
      row.className = 'field-toggle'
      row.innerHTML = `
        <label for="field_${key}">${label}</label>
        <div class="toggle-switch">
          <input type="checkbox" id="field_${key}" data-field="${key}" ${enabled ? 'checked' : ''}>
          <span class="toggle-slider"></span>
        </div>
      `
      container.appendChild(row)

      if (key === 'video') {
        videoNote.style.display = enabled ? 'block' : 'none'
        row.querySelector('input').addEventListener('change', (e) => {
          videoNote.style.display = e.target.checked ? 'block' : 'none'
        })
      }
    }
  }

  async _saveSettings() {
    const settings = new Settings({
      useWebhook: document.querySelector('#settingUseWebhook').checked,
      webhookUrl: document.querySelector('#settingWebhookUrl').value.trim(),
      chunkSize: Number.parseInt(document.querySelector('#settingChunkSize').value, 10),
      scrollDelayMin: Number.parseInt(document.querySelector('#settingDelayMin').value, 10),
      scrollDelayMax: Number.parseInt(document.querySelector('#settingDelayMax').value, 10),
      fields: this._getFieldValues(),
    })

    await settings.save()
    chrome.runtime.sendMessage({ type: 'settings-updated' })
    this._closeSettings()
  }

  _getFieldValues() {
    const fields = {}
    for (const checkbox of document.querySelectorAll('#fieldToggles input[type="checkbox"]')) {
      fields[checkbox.dataset.field] = checkbox.checked
    }
    return fields
  }

  _closeSettings() {
    this._settingsPanel.classList.remove('open')
    this._mainPanel.classList.remove('hidden')
  }

  // --- JSON download ---

  _downloadJson(payload) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tweets-${payload.searchQuery || 'export'}-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  // --- Restore background state ---

  _restoreState() {
    chrome.runtime.sendMessage({ type: 'get-state' }, (state) => {
      if (!state) return

      if (state.running) {
        this._showRunningUI()
        this._setStatus(state.status)
      } else {
        this._showIdleUI(state.canResume)
        if (state.logs.length > 0) {
          this._setStatus(state.status)
        }
      }

      for (const log of state.logs) {
        this._addLog(log.text, log.level)
      }
    })
  }

  // --- Receive background messages ---

  _listenMessages() {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg.type === 'log') this._addLog(msg.text, msg.level)
      if (msg.type === 'status') this._setStatus(msg.text)
      if (msg.type === 'export-json') {
        this._downloadJson(msg.payload)
      }
      if (msg.type === 'done') {
        this._setStatus(
          msg.success ? 'Crawling complete!' : 'Crawling failed',
          msg.success ? 'success' : 'error',
        )
        this._showIdleUI(msg.canResume)
      }
    })
  }
}
