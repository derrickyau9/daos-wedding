import {copyFile, mkdir} from 'node:fs/promises';
import {constants} from 'node:fs';

await mkdir('private/photos', {recursive:true});
try {
  await copyFile('invitation.example.json','private/invitation.json',constants.COPYFILE_EXCL);
  console.log('Created private/invitation.json. Add pictures in private/photos and use photos/<file> as src.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('Kept your existing private/invitation.json unchanged.');
}
