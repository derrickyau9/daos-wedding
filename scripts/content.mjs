import {readFile, realpath} from 'node:fs/promises';
import {resolve, relative, isAbsolute, sep} from 'node:path';

function expect(ok, name) {
  if (!ok) throw new Error('Check invitation setting “' + name + '”. See invitation.example.json.');
}
function copy(value, name) {
  expect(typeof value === 'string' && value.trim().length, name);
  return value.trim();
}
function pair(value, name) {
  return {zh:copy(value?.zh,name+'.zh'), en:copy(value?.en,name+'.en')};
}

// Build an explicit projection. Never serialize the whole private config to the page.
export function readSettings(raw) {
  expect(Array.isArray(raw.names) && raw.names.length === 2, 'names');
  const names = raw.names.map(v => copy(v, 'names'));
  const date = copy(raw.date, 'date');
  const dt = new Date(date + 'T00:00:00Z');
  expect(/^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(dt) && dt.toISOString().startsWith(date), 'date');
  const time = raw.time || '';
  expect(typeof time==='string' && (!time || /^([01]\d|2[0-3]):[0-5]\d$/.test(time)), 'time');
  const mapUrl = raw.mapUrl || '';
  if (mapUrl) {
    expect(typeof mapUrl==='string' && URL.canParse(mapUrl), 'mapUrl');
    const url = new URL(mapUrl);
    expect(url.protocol==='https:' && !url.username && !url.password, 'mapUrl');
  }
  expect(['wine','ink','marine'].includes(raw.theme), 'theme');
  expect(typeof raw.garden==='boolean', 'garden');
  expect(Array.isArray(raw.images) && raw.images.length>0 && raw.images.length<=24, 'images (1–24)');
  const images = raw.images.map((image,i) => {
    const name = 'images[' + i + ']';
    const src = copy(image?.src, name+'.src');
    expect(/^(demo|photos)\/[^/\\:\x00-\x1f]+\.(webp|png|jpe?g|avif)$/i.test(src)
      && ['demo','photos'].includes(src.split('/')[0]), name+'.src');
    const focus = image.focus ?? [50,50];
    expect(Array.isArray(focus) && focus.length===2 && focus.every(v=>Number.isFinite(v) && v>=0 && v<=100), name+'.focus');
    return {src, focus, alt:pair(image.alt,name+'.alt')};
  });
  return {names,date,time,venue:pair(raw.venue,'venue'),address:pair(raw.address,'address'),
    message:pair(raw.message,'message'),mapUrl,theme:raw.theme,garden:raw.garden,images};
}

export async function loadSettings() {
  let content;
  try { content = await readFile('private/invitation.json', 'utf8'); }
  catch (error) {
    if (error.code!=='ENOENT') throw error;
    content = await readFile('invitation.example.json', 'utf8');
  }
  return readSettings(JSON.parse(content.replace(/^\uFEFF/,'')));
}

export async function resolveImage(src) {
  const [base,file] = src.split('/');
  const root = resolve(base==='demo'?'demo':'private/photos');
  const path = await realpath(resolve(root,file));
  const part = relative(root,path);
  expect(!isAbsolute(part) && !part.startsWith('..'+sep) && !part.includes(sep), 'image path');
  return path;
}
