// Node.js 24 | node --test test/db.test.mjs
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { exportReplies } from '../server/export.mjs'
import { createWeddingServer } from '../server/index.mjs'
import { openReplies, parseReply, privatePath, saveReply } from '../server/replies.mjs'

const payload = {
  requestId: '00000000-0000-4000-8000-000000000001',
  members: [{ name: 'Guest A' }, { name: 'Guest B' }],
  attendance: 'yes', guests: 2, phone: '+1 202 555 0100', notes: 'One vegetarian meal',
}

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'rsvp-test-'))
  const directory = join(dir, 'dist')
  const database = join(dir, 'data', 'rsvp.sqlite')
  mkdirSync(directory)
  writeFileSync(join(directory, 'index.html'), '<h1>Invitation</h1>')
  writeFileSync(join(directory, 'demo.mp4'), '0123456789')
  const server = createWeddingServer({ database, directory, publicOrigin: '' })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    rmSync(dir, { recursive: true, force: true })
  })
  const base = 'http://127.0.0.1:' + server.address().port
  const get = (path, init) => fetch(base + path, init)
  const post = (data, headers = {}) => get('/api/rsvp', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, ...headers },
    body: typeof data === 'string' ? data : JSON.stringify(data),
  })
  return { dir, database, directory, get, post }
}

test('serves only built assets, supports seeking and keeps responses private', async t => {
  const { get, database, directory } = await fixture(t)
  assert.equal(await (await get('/?lang=en')).text(), '<h1>Invitation</h1>')
  assert.deepEqual(await (await get('/api/health')).json(), { ok: true })
  const range = await get('/demo.mp4', { headers: { Range: 'bytes=3-6' } })
  assert.equal(range.status, 206)
  assert.equal(range.headers.get('content-range'), 'bytes 3-6/10')
  assert.equal(await range.text(), '3456')
  assert.equal((await get('/demo.mp4', { headers: { Range: 'bytes=12-' } })).status, 416)
  assert.equal((await get('/api/rsvp')).status, 405)
  assert.equal((await get('/api/export')).status, 404)
  assert.equal((await get('/data/rsvp.sqlite')).status, 404)
  assert.throws(() => openReplies(join(directory, 'bad.sqlite'), directory))
  assert.throws(() => privatePath(join(directory, 'out.csv'), directory))
  assert.throws(() => exportReplies(database, join(directory, 'bad.json')))
})

test('two simultaneous retries store one ordered group; changed details conflict', async t => {
  const { database, post } = await fixture(t)
  const results = await Promise.all([post(payload), post(payload)])
  for (const response of results) {
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { ok: true })
  }
  assert.equal((await post({ ...payload, members: payload.members.toReversed() })).status, 409)
  assert.equal((await post({ ...payload, notes: 'Changed' })).status, 409)
  const db = openReplies(database)
  try {
    assert.equal(db.prepare('SELECT count(*) AS n FROM responses').get().n, 1)
    assert.deepEqual(db.prepare('SELECT name FROM response_members ORDER BY position').all().map(r => r.name),
      ['Guest A', 'Guest B'])
  } finally { db.close() }
})

test('validates JSON, size, request keys, contact details, attendance and count', async t => {
  const { post } = await fixture(t)
  assert.equal((await post(payload, { Origin: 'https://other.invalid' })).status, 403)
  assert.equal((await post(payload, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post('{')).status, 400)
  assert.equal((await post('x'.repeat(17000))).status, 413)
  for (const diff of [
    { members: [] }, { members: Array(11).fill({ name: 'Test' }), guests: 11 },
    { members: [{ name: ' ' }], guests: 1 }, { members: [{ name: 'x'.repeat(61) }], guests: 1 },
    { phone: 'ext' }, { phone: '12' }, { phone: '0'.repeat(41) }, { notes: 'x'.repeat(1001) },
    { requestId: 'invalid' }, { attendance: 'maybe' }, { guests: '2' }, { attendance: 'no' },
  ]) {
    const response = await post({ ...payload, ...diff })
    assert.equal(response.status, 400)
    assert.deepEqual(await response.json(), { ok: false, error: 'INVALID_REPLY' })
  }
  const legacy = { ...payload, requestId: undefined, notes: undefined }
  assert.equal((await post({ ...legacy, attendance: 'no', guests: 0 })).status, 200)
  assert.equal((await post({ ...legacy, attendance: 'unsure', guests: 10,
    members: Array.from({ length: 10 }, (_, i) => ({ name: 'Guest ' + i })) })).status, 200)
})

test('rolls back the whole group if a member write fails', () => {
  const db = openReplies(':memory:')
  try {
    db.exec(`CREATE TRIGGER cancel_group BEFORE INSERT ON response_members
      WHEN NEW.position = 1 BEGIN SELECT RAISE(ABORT, 'cancelled'); END;`)
    assert.throws(() => saveReply(db, parseReply(payload)), /cancelled/)
    assert.equal(db.prepare('SELECT count(*) AS n FROM responses').get().n, 0)
    assert.equal(db.prepare('SELECT count(*) AS n FROM response_members').get().n, 0)
    db.exec('DROP TRIGGER cancel_group')
    assert.equal(saveReply(db, parseReply(payload)), 'saved')
  } finally { db.close() }
})

test('exports UTF-8 household rows as literal spreadsheet text without overwriting files', async t => {
  const { database, post, dir } = await fixture(t)
  await post({ ...payload, members: [{ name: '=demo' }, { name: '来宾乙' }], notes: '＋文本,"hello"\nsecond line' })
  const target = join(dir, 'guests.csv')
  const lines = readFileSync(exportReplies(database, target), 'utf8')
  assert.ok(lines.startsWith('\uFEFFsubmitted_at_utc,attendance,guests,phone,notes,guest_1'))
  assert.ok(lines.includes(`"'+1 202 555 0100","'＋文本,""hello""\nsecond line","'=demo","来宾乙"`))
  assert.throws(() => exportReplies(database, target), { code: 'EEXIST' })
  assert.equal(readFileSync(target, 'utf8'), lines)
})
