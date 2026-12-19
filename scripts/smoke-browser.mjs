import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const url = process.argv[2] || 'http://127.0.0.1:5173/tests/canvas-harness.html'
const browser = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const profile = await mkdtemp(join(tmpdir(), 'synccampus-smoke-'))
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let child, socket
try {
  child = spawn(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true })
  const endpoint = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Browser debugging endpoint timed out')), 20000)
    child.once('error', (error) => { clearTimeout(timeout); reject(error) })
    child.once('exit', (code) => { clearTimeout(timeout); reject(new Error('Browser exited: ' + code)) })
    let stderr = ''
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
      const match = stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)
      if (match) { clearTimeout(timeout); resolve('http://127.0.0.1:' + match[1]) }
    })
  })
  const page = await (await fetch(endpoint + '/json/new?about:blank', { method: 'PUT' })).json()
  socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  let next = 0
  const pending = new Map()
  const errors = []
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data)
    if (message.id) {
      const request = pending.get(message.id)
      if (request) { pending.delete(message.id); message.error ? request.reject(new Error(message.error.message)) : request.resolve(message.result) }
    } else if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || ''))
    else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '))
    else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry.text)
  }
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++next
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text + ': ' + (result.exceptionDetails.exception?.description || ''))
    return result.result.value
  }
  const check = (condition, label) => { if (!condition) throw new Error('Failed: ' + label); console.log('PASS ' + label) }
  const click = async (selector) => {
    const found = await evaluate('(() => { const el = document.querySelector(' + JSON.stringify(selector) + '); if (!el) return false; el.click(); return true })()')
    check(found, selector + ' available')
    await delay(100)
  }
  const wait = async (expression, label) => {
    for (let i = 0; i < 120; i++) { if (await evaluate(expression)) { console.log('PASS ' + label); return } await delay(100) }
    throw new Error('Timed out: ' + label)
  }
  const input = async (selector, value) => {
    await evaluate('(() => { const el = document.querySelector(' + JSON.stringify(selector) + '); if (!el) throw Error("Missing input"); const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ' + JSON.stringify(value) + '); el.dispatchEvent(new Event("input", {bubbles:true})); })()')
    await delay(100)
  }
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await send('Page.navigate', { url })
  await wait('!!document.querySelector(".canvas-card")', 'canvas rendered')
  if (process.env.SCREENSHOT_PATH) {
    const shot = await send('Page.captureScreenshot', { format: 'png' })
    await writeFile(process.env.SCREENSHOT_PATH, Buffer.from(shot.data, 'base64'))
  }
  await click('[aria-label="Fill color #dc2626"]')
  check(await evaluate('getComputedStyle(document.querySelector("[data-canvas-id=brief]")).backgroundColor') === 'rgb(220, 38, 38)', 'fill color rendered')
  await evaluate('(() => { const el = document.querySelector(".inspector-panel select"); el.value = "diamond"; el.dispatchEvent(new Event("change", {bubbles:true})); })()')
  await wait('!!document.querySelector("[data-canvas-id=brief] .node-outline polygon")', 'diamond rendered')
  await evaluate('document.querySelector("[data-connection-id]").dispatchEvent(new KeyboardEvent("keydown", { key:"Enter", bubbles:true }))')
  await wait('!!document.querySelector(".inspector-panel .inspector-color-field") && document.querySelector(".inspector-panel").textContent.includes("CONNECTOR")', 'connector inspector selected')
  await evaluate('(() => { const el = document.querySelector(".inspector-panel select"); el.value = "elbow"; el.dispatchEvent(new Event("change", {bubbles:true})); })()')
  await wait('!!document.querySelector("[data-connection-id] .connector-hit")?.getAttribute("d")?.includes("H")', 'elbow connector rendered')
  const viewUrl = new URL(url); viewUrl.searchParams.set('view','1')
  await send('Page.navigate', { url: viewUrl.href })
  await wait('!!document.querySelector(".canvas-card") && !document.querySelector(".tool-rail")', 'view-only tools disabled')
  check(await evaluate('document.querySelector(".inspector-panel fieldset")?.disabled'), 'view-only inspector disabled')
  const studioUrl = new URL(url); studioUrl.searchParams.delete('view'); studioUrl.searchParams.set('studio', '1')
  await send('Page.navigate', { url: studioUrl.href })
  await wait('!!document.querySelector(".document-pane") && !!document.querySelector(".split-divider")', 'split document studio rendered')
  await click('[aria-label="Edit Markdown"]')
  await wait('!!document.querySelector(".markdown-editor .markdown-preview")', 'Markdown editor and preview rendered')
  await click('.slash-actions button')
  await click('.markdown-editor .project-primary')
  await wait('!!document.querySelector(".document-block")', 'Markdown applied')
  await evaluate('document.querySelector(".document-block").click()')
  await click('.doc-pin')
  await wait('Array.from(document.querySelectorAll(".canvas-card")).some(el => el.getAttribute("aria-label") === "Document reference")', 'document pinned to canvas')
  await click('[aria-label="Insert canvas reference"]')
  await wait('!!document.querySelector(".doc-snapshot img")', 'live canvas reference rendered')
  await click('[data-test-palette]')
  await wait('!!document.querySelector(".palette-dialog input")', 'command palette opened')
  await evaluate('document.querySelector(".palette-dialog input").dispatchEvent(new KeyboardEvent("keydown", {key:"Escape", bubbles:true}))')
  await wait('!document.querySelector(".palette-dialog")', 'command palette closed')
  check(errors.length === 0, 'no browser console errors or exceptions' + (errors.length ? ': ' + errors.join('; ') : ''))
} finally {
  socket?.close()
  child?.kill()
  await delay(500)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {})
}

