import { GAS_BRIDGE_URL } from '../config'

const CHANNEL = 'resell-web'
let frame
let readyPromise
let sequence = 0
const pending = new Map()

export const isBackendConfigured = () => Boolean(GAS_BRIDGE_URL && GAS_BRIDGE_URL.startsWith('https://script.google.com/'))

function ensureBridge() {
  if (!isBackendConfigured()) return Promise.reject(new Error('Backend is not connected yet.'))
  if (readyPromise) return readyPromise

  readyPromise = new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      readyPromise = null
      reject(new Error('ReSell backend did not respond. Check the Apps Script deployment URL and access settings.'))
    }, 20000)

    frame = document.createElement('iframe')
    frame.title = 'ReSell secure backend connection'
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:absolute;width:1px;height:1px;left:-9999px;border:0;'
    frame.src = GAS_BRIDGE_URL
    document.body.appendChild(frame)

    const onMessage = event => {
      if (event.source !== frame.contentWindow || !event.data || event.data.source !== 'resell-gas-bridge') return
      if (event.data.type === 'ready') {
        window.clearTimeout(timeout)
        window.removeEventListener('message', onMessage)
        resolve(true)
        return
      }
      const item = pending.get(event.data.id)
      if (!item) return
      pending.delete(event.data.id)
      window.clearTimeout(item.timeout)
      if (event.data.result) item.resolve(event.data.result)
      else if (event.data.ok) item.resolve({ ok: true, data: event.data.data })
      else item.resolve({ ok: false, error: event.data.error || 'Backend request failed.' })
    }

    window.addEventListener('message', onMessage)
    frame.addEventListener('error', () => {
      window.clearTimeout(timeout)
      reject(new Error('Unable to load the Apps Script bridge.'))
    }, { once: true })
  })
  return readyPromise
}

export async function backendCall(action, payload = {}) {
  await ensureBridge()
  const id = String(++sequence)
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      pending.delete(id)
      reject(new Error('The request timed out. Please try again.'))
    }, 25000)
    pending.set(id, { resolve, reject, timeout })
    frame.contentWindow.postMessage({ source: CHANNEL, type: 'call', id, action, payload }, '*')
  })
}

export async function getBackendConfig() {
  await ensureBridge()
  const id = String(++sequence)
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      pending.delete(id)
      reject(new Error('Could not read backend configuration.'))
    }, 15000)
    pending.set(id, { resolve, reject, timeout })
    frame.contentWindow.postMessage({ source: CHANNEL, type: 'config', id }, '*')
  })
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
