const $ = (sel) => document.querySelector(sel)

const statusEl = $('#status')
const logEl = $('#log')
const startBtn = $('#startBtn')
const collectHereBtn = $('#collectHereBtn')
const stopBtn = $('#stopBtn')
const resetBtn = $('#resetBtn')

function setStatus(text, type = '') {
  statusEl.textContent = text
  statusEl.className = type
}

function addLog(text, level = 'info') {
  const entry = document.createElement('div')
  entry.className = `log-entry ${level === 'error' ? 'error' : ''}`
  entry.textContent = text
  logEl.appendChild(entry)
  logEl.scrollTop = logEl.scrollHeight
}

function showRunningUI() {
  startBtn.style.display = 'none'
  collectHereBtn.style.display = 'none'
  resetBtn.style.display = 'none'
  stopBtn.style.display = 'block'
  stopBtn.disabled = false
}

function showIdleUI(canResume = false) {
  stopBtn.style.display = 'none'
  startBtn.style.display = 'block'
  collectHereBtn.style.display = 'block'
  resetBtn.style.display = canResume ? 'block' : 'none'
}

function getHashtag() {
  const hashtag = $('#hashtag').value.trim()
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

/**
 * 사이드패널이 열릴 때 background에서 현재 상태를 복원
 */
chrome.runtime.sendMessage({ type: 'get-state' }, (state) => {
  if (!state) return

  if (state.running) {
    showRunningUI()
    setStatus(state.status)
    for (const log of state.logs) addLog(log.text, log.level)
  } else {
    showIdleUI(state.canResume)
    if (state.logs.length > 0) {
      for (const log of state.logs) addLog(log.text, log.level)
      setStatus(state.status)
    }
  }
})

// background에서 오는 메시지 수신
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'log') addLog(msg.text, msg.level)
  if (msg.type === 'status') setStatus(msg.text)
  if (msg.type === 'done') {
    setStatus(msg.success ? '크롤링 완료!' : '크롤링 실패', msg.success ? 'success' : 'error')
    showIdleUI(msg.canResume)
  }
})

// 새로 검색 수집
startBtn.addEventListener('click', async () => {
  const hashtag = getHashtag()
  if (!hashtag) return
  const tweetCount = Number.parseInt($('#tweetCount').value, 10)

  logEl.innerHTML = ''
  setStatus('시작 중...')
  showRunningUI()

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })

  chrome.runtime.sendMessage({
    type: 'start-crawling',
    tabId: tab.id,
    hashtag,
    tweetCount,
  })
})

// 지금 상태에서 이어서 수집
collectHereBtn.addEventListener('click', async () => {
  const hashtag = getHashtag()
  if (!hashtag) return
  const tweetCount = Number.parseInt($('#tweetCount').value, 10)

  logEl.innerHTML = ''
  setStatus('현재 페이지에서 수집 중...')
  showRunningUI()

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })

  chrome.runtime.sendMessage({
    type: 'collect-here',
    tabId: tab.id,
    hashtag,
    tweetCount,
  })
})

// 중지
stopBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'stop-crawling' })
  setStatus('중지 요청 중...')
  stopBtn.disabled = true
})

// 초기화
resetBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'reset' })
  logEl.innerHTML = ''
  setStatus('')
  showIdleUI(false)
})
