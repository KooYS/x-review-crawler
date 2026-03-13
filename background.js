const WEBHOOK_URL = 'https://shop.duckzill.com/api/twitter_scrap_webhook.php'

// 아이콘 클릭 시 사이드 패널 열기
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId })
})

/**
 * 크롤링 상태 저장소
 */
const state = {
  running: false,
  logs: [],
  status: '',
  tabId: null,
  hashtag: '',
  collected: 0,
  target: 0,
  /** 이전까지 수집된 트윗 (이어서 수집용) */
  tweets: [],
  /** 중복 방지용 텍스트 목록 */
  seenTexts: [],
}

function addLog(text, level = 'info') {
  state.logs.push({ text, level })
  chrome.runtime.sendMessage({ type: 'log', text, level }).catch(() => {})
}

function setStatus(text) {
  state.status = text
  chrome.runtime.sendMessage({ type: 'status', text }).catch(() => {})
}

function addError(text) {
  addLog(text, 'error')
}

function setDone(success) {
  state.running = false
  chrome.runtime
    .sendMessage({ type: 'done', success, canResume: state.tweets.length > 0 })
    .catch(() => {})
}

// 메시지 핸들러
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'get-state') {
    sendResponse({ ...state, canResume: state.tweets.length > 0 })
    return
  }

  // 새로 시작
  if (msg.type === 'start-crawling') {
    state.logs = []
    state.collected = 0
    state.target = msg.tweetCount
    state.hashtag = msg.hashtag
    state.tweets = []
    state.seenTexts = []
    handleCrawling(msg.tabId, msg.hashtag, msg.tweetCount, 'new')
    sendResponse({ ok: true })
    return
  }

  // 이어서 수집 (이전 데이터 유지, 현재 위치에서 계속)
  if (msg.type === 'resume-crawling') {
    state.logs = []
    state.target = msg.tweetCount
    addLog(`이전 수집 데이터: ${state.tweets.length}개 유지`)
    handleCrawling(msg.tabId, state.hashtag, msg.tweetCount, 'resume')
    sendResponse({ ok: true })
    return
  }

  // 바로 수집 (현재 페이지에서 즉시, 이동 없음, 상태 초기화)
  if (msg.type === 'collect-here') {
    state.logs = []
    state.collected = 0
    state.target = msg.tweetCount
    state.hashtag = msg.hashtag || ''
    state.tweets = []
    state.seenTexts = []
    handleCrawling(msg.tabId, state.hashtag, msg.tweetCount, 'here')
    sendResponse({ ok: true })
    return
  }

  if (msg.type === 'stop-crawling') {
    handleStop()
    sendResponse({ ok: true })
    return
  }

  // 초기화
  if (msg.type === 'reset') {
    state.tweets = []
    state.seenTexts = []
    state.logs = []
    state.status = ''
    state.collected = 0
    state.target = 0
    sendResponse({ ok: true })
    return
  }

  if (msg.type === 'crawl-progress') {
    state.collected = state.tweets.length + msg.collected
    addLog(`수집 중: ${state.collected}/${state.target}`)
    sendResponse({ ok: true })
    return
  }

  if (msg.type === 'crawl-result') {
    handleResult(msg.tweets, msg.cancelled)
    sendResponse({ ok: true })
    return
  }
})

/**
 * @param {'new' | 'resume' | 'here'} mode
 *   new: 검색 페이지로 이동 후 수집
 *   resume: 이전 데이터 유지, 현재 위치에서 계속
 *   here: 현재 페이지에서 즉시 수집 (이동 없음, 상태 초기화)
 */
async function handleCrawling(tabId, hashtag, tweetCount, mode) {
  state.running = true
  state.tabId = tabId

  const remaining = mode === 'resume' ? tweetCount - state.tweets.length : tweetCount
  if (remaining <= 0) {
    addLog('이미 목표 수집량에 도달했습니다.')
    setDone(true)
    return
  }

  try {
    // 새로 시작일 때만 페이지 이동
    if (mode === 'new') {
      const searchUrl = `https://x.com/search?q=${encodeURIComponent(hashtag)}&src=typed_query`
      await chrome.tabs.update(tabId, { url: searchUrl })
      await waitForTabLoad(tabId)
    }

    if (hashtag) addLog(`검색어: ${hashtag}`)
    addLog(`목표 수집량: ${tweetCount}개 (잔여: ${remaining}개)`)
    setStatus('크롤링 중...')

    // content script 주입
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    })

    await sleep(2000)

    // content script에 크롤링 시작 + 이전 seenTexts 전달
    await chrome.tabs.sendMessage(tabId, {
      type: 'crawl-start',
      targetCount: remaining,
      seenTexts: state.seenTexts,
    })
  } catch (error) {
    addError(`오류: ${error.message}`)
    setDone(false)
  }
}

async function handleStop() {
  if (!state.running || !state.tabId) return

  try {
    await chrome.tabs.sendMessage(state.tabId, { type: 'crawl-stop' })
    addLog('크롤링 중지 요청...')
    setStatus('중지 중...')

    // 3초 내 응답 없으면 강제 종료
    setTimeout(() => {
      if (state.running) {
        addLog('강제 중지됨')
        setDone(false)
      }
    }, 3000)
  } catch {
    state.running = false
    setDone(false)
  }
}

async function handleResult(newTweets, cancelled) {
  // 누적 저장
  state.tweets.push(...newTweets)
  const newSeenTexts = newTweets.map((t) => t.text)
  state.seenTexts.push(...newSeenTexts)

  if (cancelled) {
    addLog(`크롤링 중지됨 (이번 ${newTweets.length}개, 누적 ${state.tweets.length}개)`)
  } else {
    addLog(`수집 완료 (이번 ${newTweets.length}개, 누적 ${state.tweets.length}개)`)
  }

  // 웹훅 전송 (10개씩 chunked)
  if (newTweets.length > 0) {
    const CHUNK_SIZE = 10
    const totalChunks = Math.ceil(newTweets.length / CHUNK_SIZE)
    let failedChunks = 0

    for (let i = 0; i < newTweets.length; i += CHUNK_SIZE) {
      const chunkIndex = Math.floor(i / CHUNK_SIZE) + 1
      const chunk = newTweets.slice(i, i + CHUNK_SIZE)

      setStatus(`웹훅 전송 중... (${chunkIndex}/${totalChunks})`)
      try {
        const response = await fetch(WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({ searchQuery: state.hashtag, data: chunk }),
        })

        if (!response.ok) {
          let body = ''
          try { body = await response.text() } catch {}
          addError(`[${chunkIndex}/${totalChunks}] ${response.status} ${response.statusText} | ${body.slice(0, 500) || '(empty body)'}`)
          failedChunks++
          continue
        }
        addLog(`웹훅 전송 ${chunkIndex}/${totalChunks} 성공 (${chunk.length}개)`)
      } catch (error) {
        failedChunks++
        addError(`[${chunkIndex}/${totalChunks}] ${String(error)}`)
      }
    }

    if (failedChunks === 0) {
      addLog(`웹훅 전송 완료 (${totalChunks}건)`)
    } else {
      addError(`웹훅 전송 일부 실패 (${failedChunks}/${totalChunks}건)`)
    }
  }

  setDone(!cancelled || newTweets.length > 0)
}

function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    chrome.tabs.onUpdated.addListener(function listener(id, info) {
      if (id === tabId && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener)
        resolve()
      }
    })
  })
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
