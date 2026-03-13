import { Settings } from '../models/Settings.js'

/**
 * UI 컨트롤러
 * Sidepanel의 DOM 조작과 사용자 인터랙션을 관리
 * background와의 메시지 통신을 통해 상태를 동기화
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

  // --- UI 상태 변경 ---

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

  // --- 입력 검증 ---

  _getHashtag() {
    const hashtag = document.querySelector('#hashtag').value.trim()
    if (!hashtag || hashtag === '#') {
      alert('검색어를 입력하세요')
      return null
    }
    if (!hashtag.startsWith('#')) {
      alert('검색어 앞에 #을 입력하세요')
      return null
    }
    return hashtag
  }

  _getTweetCount() {
    return Number.parseInt(document.querySelector('#tweetCount').value, 10)
  }

  // --- 이벤트 바인딩 ---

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
    this._setStatus('시작 중...')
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
    this._setStatus('현재 페이지에서 수집 중...')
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
    this._setStatus('중지 요청 중...')
    this._stopBtn.disabled = true
  }

  _onReset() {
    chrome.runtime.sendMessage({ type: 'reset' })
    this._logEl.innerHTML = ''
    this._setStatus('')
    this._showIdleUI(false)
  }

  // --- 설정 패널 ---

  async _openSettings() {
    const settings = await Settings.load()

    const useWebhookEl = document.querySelector('#settingUseWebhook')
    useWebhookEl.checked = settings.useWebhook
    document.querySelector('#settingWebhookUrl').value = settings.webhookUrl
    document.querySelector('#settingChunkSize').value = settings.chunkSize
    document.querySelector('#settingDelayMin').value = settings.scrollDelayMin
    document.querySelector('#settingDelayMax').value = settings.scrollDelayMax

    this._updateWebhookUI(settings.useWebhook)

    // 기존 리스너 제거 후 등록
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

  // --- JSON 다운로드 ---

  _downloadJson(payload) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tweets-${payload.searchQuery || 'export'}-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  // --- Background 상태 복원 ---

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

  // --- Background 메시지 수신 ---

  _listenMessages() {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg.type === 'log') this._addLog(msg.text, msg.level)
      if (msg.type === 'status') this._setStatus(msg.text)
      if (msg.type === 'export-json') {
        this._downloadJson(msg.payload)
      }
      if (msg.type === 'done') {
        this._setStatus(
          msg.success ? '크롤링 완료!' : '크롤링 실패',
          msg.success ? 'success' : 'error',
        )
        this._showIdleUI(msg.canResume)
      }
    })
  }
}
