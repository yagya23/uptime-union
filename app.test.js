import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compute, example } from './model.js'
import { app } from './server.js'
test('preview, save, reject invalid input and read history', async (t) => {
  const server = app(':memory:')
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port + '/api'
  const post = (input, save) =>
    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ input, save }),
    })
  assert.deepEqual(await (await post(example, false)).json(), compute(example))
  assert.deepEqual(await (await fetch(url)).json(), [])
  assert.equal((await post('', true)).status, 400)
  assert.equal((await post(example, true)).status, 200)
  const rows = await (await fetch(url)).json()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].source, example)
})

test('example and boundary conditions', () => {
  const result = compute(example)
  ;((r, c, a) => {
    a.match(r.summary, /45 min/)
    a.equal(c('60\n0|60\n5|10').rows.length, 1)
  })(result, compute, assert)
})
test('invalid input', () =>
  assert.throws(() => compute('10\n9|11'), RangeError))
