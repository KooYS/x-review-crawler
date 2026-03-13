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
