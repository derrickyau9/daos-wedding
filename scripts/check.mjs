import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {build} from 'vite';
import sharp from 'sharp';
import {loadSettings} from './content.mjs';

const forbidden=/(^|\/)(?:\.env(?:\..*)?|(?:private|data|dist|node_modules|src\/generated)(?:\/|$))|\.(?:pem|key|p12|csv|sqlite3?|db)(?:$|-)/i;
if (existsSync('.git')) {
  const paths=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0');
  assert(!paths.some(p=>forbidden.test(p)), 'Private or generated files are tracked. Review git ls-files.');
}
execFileSync(process.execPath,['--test'],{stdio:'inherit'});
await import('./prepare.mjs');
await build();
const settings=await loadSettings();
const files=await readdir('dist',{recursive:true});
const artwork=files.filter(file=>/^assets[\\/]art\d+[SL]-.*\.webp$/.test(file));
assert(artwork.length>0 && artwork.length<=2*settings.images.length);
for(const file of artwork) {
  const info=await sharp('dist/'+file).metadata();
  assert(!info.exif && !info.xmp && !info.iptc,'Image metadata remained in the output');
}
assert(!files.some(file=>forbidden.test(file.replaceAll('\\','/'))), 'Inspect dist for private files.');
for (const name of ['portrait-path','portrait-rings','wide-path','wide-rings']) {
  assert(existsSync('dist/garden/'+name+'.webp'));
}
console.log('OK · settings, storage, retries, build, media and tracked paths');
