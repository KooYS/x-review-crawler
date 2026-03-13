/**
 * Chrome 메시징 추상화 레이어
 * background ↔ sidepanel/content 간 메시지 통신을 캡슐화
 */
export class MessageBus {
  constructor() {
    this._handlers = new Map()
    this._listen()
  }

  /**
   * 메시지 타입별 핸들러 등록
   * @param {string} type - 메시지 타입
   * @param {(msg: any, sender: any) => any} handler - 핸들러 (반환값이 sendResponse로 전달)
   */
  on(type, handler) {
    this._handlers.set(type, handler)
  }

  /**
   * 메시지 전송 (fire-and-forget)
   */
  send(message) {
    chrome.runtime.sendMessage(message).catch(() => {})
  }

  /**
   * 특정 탭에 메시지 전송
   */
  sendToTab(tabId, message) {
    return chrome.tabs.sendMessage(tabId, message)
  }

  _listen() {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      const handler = this._handlers.get(msg.type)
      if (handler) {
        const result = handler(msg, sender)
        if (result !== undefined) {
          sendResponse(result)
        }
      }
    })
  }
}
