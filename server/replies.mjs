// Node.js 24 | SQLite storage shared by the HTTP service and local export command.
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const root = resolve(import.meta.dirname, '..')
export const databasePath = resolve(root, process.env.RSVP_DATABASE_PATH || 'data/rsvp.sqlite')

export function inside(base, file) {
  const path = relative(base, file)
  return !isAbsolute(path) && !/^\.\.(?:[\\/]|$)/.test(path)
}

// Resolve the nearest existing ancestor as well, including mounted data directories.
export function privatePath(file, webRoot = resolve(root, 'dist')) {
  file = resolve(file)
  let ancestor = file
  while (!existsSync(ancestor)) {
    const parent = dirname(ancestor)
    if (ancestor === parent) throw new Error('RSVP storage is unavailable.')
    ancestor = parent
  }
  const actual = resolve(realpathSync(ancestor), relative(ancestor, file))
  for (const dir of [webRoot, resolve(root, 'public')]) {
    if (inside(dir, file) || inside(existsSync(dir) ? realpathSync(dir) : dir, actual)) {
      throw new Error('Keep RSVP files outside dist/ and public/.')
    }
  }
  return file
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const tel = /^\+?[0-9 ().-]+(?: *(?:转|分机|ext\.?|x|#) *\d{1,8})?$/i

export function parseReply(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const { members, attendance, guests, requestId } = input
  if (requestId !== undefined && (typeof requestId !== 'string' || !uuid.test(requestId))) return null
  if (!Array.isArray(members) || members.length < 1 || members.length > 10) return null
  const names = members.map(m => typeof m?.name === 'string' ? m.name.trim() : '')
  if (names.some(n => !n || n.length > 60 || !n.isWellFormed() || /[\x00-\x1f\x7f]/.test(n))) return null
  if (!['yes', 'no', 'unsure'].includes(attendance) || guests !== (attendance === 'no' ? 0 : names.length)) return null
  if (typeof input.phone !== 'string') return null
  const phone = input.phone.normalize('NFKC').trim()
  if (phone.length > 40 || !tel.test(phone) || phone.replace(/\D/g, '').length < 6) return null
  if (input.notes !== undefined && typeof input.notes !== 'string') return null
  const notes = (input.notes ?? '').trim()
  if (notes.length > 1000 || !notes.isWellFormed() || notes.includes('\0')) return null
  return { names, attendance, guests, phone, notes, requestId: requestId?.toLowerCase() }
}

export function openReplies(file = databasePath, webRoot) {
  if (file !== ':memory:') {
    file = privatePath(file, webRoot)
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  }
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS responses (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, household_members TEXT NOT NULL DEFAULT '',
      attendance TEXT NOT NULL CHECK (attendance IN ('yes','no','unsure')),
      guests INTEGER NOT NULL CHECK (guests BETWEEN 0 AND 10),
      phone TEXT NOT NULL, notes TEXT NOT NULL, submitted_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS response_members (
      id TEXT PRIMARY KEY, response_id TEXT NOT NULL REFERENCES responses(id) ON DELETE CASCADE,
      name TEXT NOT NULL, position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 9),
      UNIQUE(response_id, position)
    ) STRICT;
  `)
  return db
}

export function saveReply(db, { names, attendance, guests, phone, notes, requestId }) {
  const id = requestId ? 'rsvp:' + requestId : randomUUID()
  db.exec('BEGIN IMMEDIATE')
  try {
    const saved = db.prepare('SELECT attendance, guests, phone, notes FROM responses WHERE id = ?').get(id)
    if (saved) {
      const members = db.prepare('SELECT name FROM response_members WHERE response_id = ? ORDER BY position').all(id)
      const same = saved.attendance === attendance && saved.guests === guests
        && saved.phone === phone && saved.notes === notes && members.length === names.length
        && members.every((member, i) => member.name === names[i])
      db.exec('COMMIT')
      return same ? 'replayed' : 'conflict'
    }
    db.prepare(`INSERT INTO responses (id, name, attendance, guests, phone, notes, submitted_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(id, names.join('、'), attendance, guests, phone, notes, new Date().toISOString())
    const insert = db.prepare('INSERT INTO response_members (id, response_id, name, position) VALUES (?, ?, ?, ?)')
    names.forEach((name, i) => insert.run(randomUUID(), id, name, i))
    db.exec('COMMIT')
    return 'saved'
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}
