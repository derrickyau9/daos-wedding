// Node.js 24 | node server/export.mjs [output.csv]
import { closeSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { databasePath, privatePath } from './replies.mjs'

// CSV quoting handles separators. A leading apostrophe keeps user text literal in Excel.
function cell(value, literal = false) {
  let text = String(value ?? '')
  if (literal || /^[\s\p{Cf}]*[=+@\-]/u.test(text.normalize('NFKC'))) text = "'" + text
  return '"' + text.replaceAll('"', '""') + '"'
}

export function exportReplies(file = databasePath, target) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const output = privatePath(resolve(target || resolve(dirname(file), 'replies-' + stamp + '.csv')))
  if (!/\.csv$/i.test(output)) throw new Error('Use a .csv filename.')
  const db = new DatabaseSync(privatePath(file), { readOnly: true })
  let fd
  try {
    const positions = Array.from({ length: 10 }, (_, index) => index)
    const columns = positions.map(i => `MAX(CASE WHEN m.position = ${i} THEN m.name END) AS guest${i}`)
    const statement = db.prepare(`
      SELECT r.submitted_at, r.attendance, r.guests, r.phone, r.notes, ${columns.join(', ')}
      FROM responses r LEFT JOIN response_members m ON m.response_id = r.id
      GROUP BY r.id ORDER BY r.submitted_at, r.id`)
    mkdirSync(dirname(output), { recursive: true, mode: 0o700 })
    fd = openSync(output, 'wx', 0o600)
    const header = ['submitted_at_utc', 'attendance', 'guests', 'phone', 'notes', ...positions.map(i => 'guest_' + (i+1))]
    writeFileSync(fd, '\uFEFF' + header.join(',') + '\r\n')
    for (const row of statement.iterate()) {
      const fields = [cell(row.submitted_at), cell(row.attendance), cell(row.guests),
        cell(row.phone, true), cell(row.notes), ...positions.map(i => cell(row['guest' + i]))]
      writeFileSync(fd, fields.join(',') + '\r\n')
    }
    return output
  } finally {
    if (fd !== undefined) closeSync(fd)
    db.close()
  }
}

if (import.meta.main ?? (process.argv[1] && resolve(process.argv[1]) === import.meta.filename)) {
  const output = exportReplies(databasePath, process.argv[2])
  console.log('Saved RSVP export to', output)
}
