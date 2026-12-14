import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { compute, assert } from './model.js'
export function app(file = new URL('./data.sqlite', import.meta.url)) {
  const db = new DatabaseSync(file)
  db.exec(
    'CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY, source TEXT NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP)',
  )
  const html = readFileSync(new URL('./index.html', import.meta.url))
  const server = createServer(async (req, res) => {
    const respond = (code, body) => {
      res.writeHead(code, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify(body))
    }
    const host = req.headers.host
    if (
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host)
    )
      return respond(403, 'Local access only')
    if (req.url === '/' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/html;charset=utf-8',
        'X-Frame-Options': 'DENY',
      })
      return res.end(html)
    }
    if (req.url !== '/api') return respond(404, 'Unknown path')
    if (req.method === 'GET')
      return respond(
        200,
        db.prepare('SELECT * FROM runs ORDER BY id DESC').all(),
      )
    if (req.method !== 'POST') return respond(405, 'Use POST')
    if (req.headers['content-type'] !== 'application/json')
      return respond(415, 'Send JSON')
    try {
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 32000) return respond(413, 'Request too large')
      }
      let body
      try {
        body = JSON.parse(raw)
      } catch {
        return respond(400, 'Invalid JSON')
      }
      const input = body?.input
      assert(
        typeof input === 'string' &&
          input.trim() &&
          input.length <= 12000 &&
          input.split('\n').length <= 250,
        'Enter up to 250 lines and 12,000 characters',
      )
      const result = compute(input)
      if (body.save === true) {
        db.exec('BEGIN IMMEDIATE')
        try {
          db.prepare('INSERT INTO runs(source) VALUES (?)').run(input)
          db.exec(
            'DELETE FROM runs WHERE id NOT IN (SELECT id FROM runs ORDER BY id DESC LIMIT 30); COMMIT',
          )
        } catch (err) {
          db.exec('ROLLBACK')
          throw err
        }
      }
      respond(200, result)
    } catch (e) {
      if (e instanceof RangeError) return respond(400, e.message)
      respond(500, 'Could not process input')
    }
  })
  server.on('close', () => db.close())
  return server
}
const port = 4215
if (import.meta.main)
  app().listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
