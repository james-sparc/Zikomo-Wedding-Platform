const { app, BrowserWindow, shell } = require('electron')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

let server
const origin = 'http://127.0.0.1:48765'
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
}
function serveWeb() {
  const root = app.isPackaged
    ? path.join(process.resourcesPath, 'web')
    : path.resolve(__dirname, '../client/dist')
  if (!fs.existsSync(path.join(root, 'index.html')))
    throw new Error('Run npm run build:web before starting the desktop app.')
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405).end()
        return
      }
      let pathname
      try {
        pathname = decodeURIComponent(new URL(req.url, origin).pathname)
      } catch {
        res.writeHead(400).end()
        return
      }
      let file = path.resolve(root, '.' + pathname)
      if (file !== root && !file.startsWith(root + path.sep)) {
        res.writeHead(403).end()
        return
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        if (path.extname(pathname)) {
          res.writeHead(404).end()
          return
        }
        file = path.join(root, 'index.html')
      }
      res.writeHead(200, {
        'Content-Type': types[path.extname(file)] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-cache',
      })
      if (req.method === 'HEAD') res.end()
      else fs.createReadStream(file).pipe(res)
    })
    server.once('error', reject)
    server.listen(48765, '127.0.0.1', resolve)
  })
}
async function createWindow() {
  const dev = process.env.ZIKOMO_DEV_URL
  if (!dev) await serveWeb()
  const url = dev || origin
  const window = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 360,
    minHeight: 550,
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
  })
  const base = new URL(url).origin
  const authHosts = ['accounts.google.com', 'appleid.apple.com']
  window.webContents.setWindowOpenHandler(({ url: target }) => {
    if (target.startsWith('https://')) void shell.openExternal(target)
    return { action: 'deny' }
  })
  window.webContents.on('will-navigate', (event, target) => {
    let parsed
    try {
      parsed = new URL(target)
    } catch {
      event.preventDefault()
      return
    }
    if (
      parsed.origin === base ||
      (parsed.protocol === 'https:' &&
        (authHosts.includes(parsed.hostname) || parsed.hostname.endsWith('.supabase.co')))
    )
      return
    event.preventDefault()
    if (parsed.protocol === 'https:') void shell.openExternal(target)
  })
  await window.loadURL(url)
}
app
  .whenReady()
  .then(createWindow)
  .catch((error) => {
    console.error(error.message)
    app.quit()
  })
app.on('window-all-closed', () => app.quit())
app.on('before-quit', () => {
  if (server) server.close()
})
