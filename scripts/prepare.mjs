import {mkdir,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {loadSettings,resolveImage} from './content.mjs';

const {images,...settings} = await loadSettings();
const output = 'src/generated';
await mkdir(output, {recursive:true});
const imports = [], cards = [];
for (const [i,{src,...card}] of images.entries()) {
  const input = await resolveImage(src);
  const info = await sharp(input).metadata();
  if (!['jpeg','png','webp','heif'].includes(info.format)) throw new Error('Unsupported raster at image '+(i+1));
  for (const [size,width] of [['S',760], ['L',1920]]) {
    const id = 'art'+i+size;
    await sharp(input).rotate().resize({width,height:2400,fit:'inside',withoutEnlargement:true})
      .webp({quality:size==='S'?81:87}).toFile(output+'/'+id+'.webp');
    imports.push('import '+id+' from "./'+id+'.webp";');
  }
  cards.push('{...'+JSON.stringify(card)+',small:art'+i+'S,full:art'+i+'L}');
}
// Vite only includes imported derivatives. Originals and unused pictures stay out of dist.
await writeFile(output+'/invitation.js',imports.join('\n')+'\nexport default {...'+JSON.stringify(settings)+',images:['+cards.join(',')+']};\n');
console.log('Prepared '+images.length+' image(s) without EXIF.');
