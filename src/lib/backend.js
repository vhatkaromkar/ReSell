import { GAS_BRIDGE_URL } from '../config'

const CHANNEL = 'resell-web'
let frame
let readyPromise
let readyResolve
let readyReject
let sequence = 0
const pending = new Map()

export const isBackendConfigured = () => Boolean(
  GAS_BRIDGE_URL && GAS_BRIDGE_URL.startsWith('https://script.google.com/')
)

function receiveMessage(event) {
  if (!frame || event.source !== frame.contentWindow || !event.data || event.data.source !== 'resell-gas-bridge') return
  if (event.data.type === 'ready') {
    if (readyResolve) {
      readyResolve(true)
      readyResolve = null
      readyReject = null
    }
    return
  }
  const item = pending.get(String(event.data.id))
  if (!item) return
  pending.delete(String(event.data.id))
  window.clearTimeout(item.timeout)
  if (event.data.result) item.resolve(event.data.result)
  else if (event.data.ok) item.resolve({ ok: true, data: event.data.data })
  else item.resolve({ ok: false, error: event.data.error || 'Backend request failed.' })
}

function ensureBridge() {
  if (!isBackendConfigured()) return Promise.reject(new Error('Backend is not connected yet.'))
  if (readyPromise) return readyPromise

  readyPromise = new Promise((resolve, reject) => {
    readyResolve = resolve
    readyReject = reject
    const timeout = window.setTimeout(() => {
      readyPromise = null
      readyResolve = null
      readyReject = null
      reject(new Error('ReSell backend did not respond. Check the Apps Script deployment URL and access settings.'))
    }, 20000)

    frame = document.createElement('iframe')
    frame.title = 'ReSell secure backend connection'
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:absolute;width:1px;height:1px;left:-9999px;border:0;'
    frame.src = GAS_BRIDGE_URL
    document.body.appendChild(frame)
    window.addEventListener('message', receiveMessage)

    frame.addEventListener('load', () => {
      // The Apps Script bridge sends a ready message once google.script.run is available.
    }, { once: true })
    frame.addEventListener('error', () => {
      window.clearTimeout(timeout)
      readyPromise = null
      readyResolve = null
      readyReject = null
      reject(new Error('Unable to load the Apps Script bridge.'))
    }, { once: true })
  })
  return readyPromise
}

function request(type, action, payload) {
  return ensureBridge().then(() => new Promise((resolve, reject) => {
    const id = String(++sequence)
    const timeout = window.setTimeout(() => {
      pending.delete(id)
      reject(new Error('The request timed out. Please try again.'))
    }, 25000)
    pending.set(id, { resolve, reject, timeout })
    frame.contentWindow.postMessage({ source: CHANNEL, type, id, action, payload }, '*')
  }))
}

export function backendCall(action, payload = {}) {
  return request('call', action, payload)
}

export function getBackendConfig() {
  return request('config', '', {})
}

export function getStoredToken() {
  try { return window.localStorage.getItem('resell_session') || '' } catch { return '' }
}

export function setStoredToken(token) {
  try {
    if (token) window.localStorage.setItem('resell_session', token)
    else window.localStorage.removeItem('resell_session')
  } catch { /* Storage may be unavailable in private browsing. */ }
}
