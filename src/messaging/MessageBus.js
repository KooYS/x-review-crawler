/**
 * Chrome messaging abstraction layer
 * Encapsulates message communication between background ↔ sidepanel/content
 */
export class MessageBus {
  constructor() {
    this._handlers = new Map()
    this._listen()
  }

  /**
   * Register a handler for a message type
   * @param {string} type - message type
   * @param {(msg: any, sender: any) => any} handler - handler (return value is passed to sendResponse)
   */
  on(type, handler) {
    this._handlers.set(type, handler)
  }

  /**
   * Send message (fire-and-forget)
   */
  send(message) {
    chrome.runtime.sendMessage(message).catch(() => {})
  }

  /**
   * Send message to a specific tab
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
