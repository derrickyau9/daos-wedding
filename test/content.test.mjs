// Node.js 24 | npm ci && node --test test/content.test.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import sharp from 'sharp'
import { build } from 'vite'
import { readSettings } from '../scripts/content.mjs'

const root = resolve(import.meta.dirname, '..')
const sample = JSON.parse(readFileSync(join(root, 'invitation.example.json'), 'utf8'))
const image = { src: 'demo/sample.webp', alt: { zh: '花园', en: 'Garden' } }
const example = { ...sample, images: [image] }

// Run the real scripts in an isolated project. No access to the local invitation is needed.
function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'invitation-test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 4 }))
  const file = name => join(cwd, name)
  writeFileSync(file('invitation.example.json'), JSON.stringify(example))
  function run(script) {
    const proc = spawnSync(process.execPath, [join(root, 'scripts', script)], { cwd, encoding: 'utf8' })
    assert.ifError(proc.error)
    assert.equal(proc.status, 0, proc.stderr)
  }
  return { cwd, file, run }
}

test('validates the example, optional settings and bilingual photo descriptions', () => {
  assert.doesNotThrow(() => readSettings(sample))
  const input = { ...example, date: '2032-02-29', time: '', theme: 'ink', garden: false }
  assert.deepEqual(readSettings(input), { ...input, images: [{ ...image, focus: [50, 50] }] })
  for (const change of [
    { names: ['A'] }, { date: '2031-02-29' }, { time: '24:00' }, { theme: 'unknown' },
    { mapUrl: 'http://example.invalid/' }, { garden: 1 }, { message: { zh: '欢迎' } },
    { images: [] }, { images: Array(25).fill(image) },
  ]) assert.throws(() => readSettings({ ...example, ...change }), /Check invitation setting/)
  for (const change of [
    { src: 'photos/../sample.jpg' }, { src: 'photos/sub\\sample.jpg' }, { src: 'photos/image.svg' },
    { focus: [-1, 20] }, { focus: [100, 101] }, { alt: { en: 'Garden', zh: ' ' } },
  ]) assert.throws(() => readSettings({ ...example, images: [{ ...image, ...change }] }), /images\[0\]/)
})

test('init copies the example once and preserves existing settings and photos byte for byte', t => {
  const { file, run } = fixture(t)
  run('init.mjs')
  const settings = file('private/invitation.json')
  assert.deepEqual(JSON.parse(readFileSync(settings, 'utf8')), example)
  const edited = '\uFEFF' + JSON.stringify({ ...example, theme: 'marine' }, null, 2)
  writeFileSync(settings, edited)
  writeFileSync(file('private/photos/keep.jpg'), 'existing file')
  run('init.mjs')
  assert.equal(readFileSync(settings, 'utf8'), edited)
  assert.equal(readFileSync(file('private/photos/keep.jpg'), 'utf8'), 'existing file')
})

test('prepare works without private settings using the bundled example', async t => {
  const { file, run } = fixture(t)
  mkdirSync(file('demo'))
  const input = await sharp({ create: { width: 8, height: 12, channels: 3, background: '#b3ccb0' } })
    .webp().toBuffer()
  writeFileSync(file(image.src), input)
  run('prepare.mjs')
  const info = await sharp(readFileSync(file('src/generated/art0L.webp'))).metadata()
  assert.deepEqual([info.width, info.height], [8, 12])
  assert.match(readFileSync(file('src/generated/invitation.js'), 'utf8'), /Garden/)
})

test('prepare rotates before stripping EXIF and bundles only approved fields and derived images', async t => {
  const { cwd, file, run } = fixture(t)
  run('init.mjs')
  const original = await sharp({ create: { width: 1350, height: 900, channels: 3, background: '#f2ded0' } })
    .withMetadata({ orientation: 6 })
    .withExif({ IFD0: { Artist: 'PRIVATE_EXIF' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '1/1 2/1 3/1' } })
    .jpeg().toBuffer()
  const before = await sharp(original).metadata()
  assert.equal(before.orientation, 6)
  assert.ok(before.exif.includes('PRIVATE_EXIF'))
  const photo = file('private/photos/PRIVATE_FILENAME.jpg')
  writeFileSync(photo, original)
  writeFileSync(file('private/photos/unused.jpg'), 'PRIVATE_UNUSED')
  const settings = {
    ...example, theme: 'marine', internal: 'PRIVATE_NOTES',
    images: [{ src: 'photos/PRIVATE_FILENAME.jpg', extra: 'PRIVATE_IMAGE',
      alt: { ...image.alt, internal: 'PRIVATE_ALT' } }],
  }
  writeFileSync(file('private/invitation.json'), '\uFEFF' + JSON.stringify(settings))
  run('prepare.mjs')
  assert.deepEqual(readFileSync(photo), original)
  const manifest = readFileSync(file('src/generated/invitation.js'), 'utf8')
  assert.match(manifest, /marine/)
  assert.doesNotMatch(manifest, /PRIVATE_|private\/photos/)

  // Bundle the generated module in memory, using only the temporary directory.
  writeFileSync(file('index.html'),
    '<script type="module">import card from "./src/generated/invitation.js"; window.card = card</script>')
  const { output } = await build({
    root: cwd, configFile: false, logLevel: 'silent',
    build: { write: false, assetsInlineLimit: 0 },
  })
  const dimensions = []
  for (const asset of output) {
    const data = Buffer.from(asset.type === 'chunk' ? asset.code : asset.source)
    assert.ok(!asset.fileName.includes('PRIVATE_') && !data.includes('PRIVATE_'))
    assert.ok(!asset.fileName.endsWith('.jpg') && !data.includes(original))
    if (!asset.fileName.endsWith('.webp')) continue
    const info = await sharp(data).metadata()
    assert.equal(info.exif, undefined)
    assert.equal(info.orientation, undefined)
    dimensions.push([info.width, info.height])
  }
  assert.deepEqual(dimensions.sort(), [[760, 1140], [900, 1350]])
})
