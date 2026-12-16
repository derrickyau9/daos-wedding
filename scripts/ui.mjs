import {chromium} from 'playwright'
import {mkdtemp, mkdir, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createWeddingServer} from '../server/index.mjs'
import {loadSettings} from './content.mjs'
const settings=await loadSettings()
import sharp from 'sharp'
const temp=await mkdtemp(join(tmpdir(),'daos-test-'))
const database=join(temp,'test.sqlite')
const server=createWeddingServer({database})
server.listen(0,'127.0.0.1');await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
let browser
await mkdir('private/qa',{recursive:true})
try {
 browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||undefined,args:['--mute-audio']})
 for(const [width,height,lang] of [[390,844,'zh'],[1440,920,'en'],[320,650,'en'],[980,680,'zh']]) {
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,locale:lang==='zh'?'zh-CN':'en-US',reducedMotion:'reduce'})
   page.setDefaultTimeout(5000)
   const errors=[]
   page.on('pageerror',error=>errors.push(String(error)))
   page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
   await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.fakeCopy=t}}))
   await page.goto(origin+'/?garden=still')
   await page.locator('h1').waitFor()
   await page.evaluate(async()=>{await document.fonts.ready;await document.querySelector('.print img').decode()})
   assert.equal(await page.locator('html').getAttribute('lang'),lang==='zh'?'zh-CN':'en')
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   const save=async(key)=>await sharp(await page.screenshot()).webp({quality:89}).toFile('private/qa/'+width+'-'+key+'.webp')
   await save('cover')
   await page.locator('.cover .print').click()
   assert(await page.locator('dialog').isVisible())
   await page.keyboard.press('ArrowRight')
   await page.locator('dialog img').evaluate(el=>el.decode())
   assert.match(await page.locator('dialog img').getAttribute('src'),settings.images.length>1?/art1L/:/art0L/)
   await page.keyboard.press('Escape')
   await page.locator('.locale').click()
   assert.equal(await page.locator('html').getAttribute('lang'),lang!=='zh'?'zh-CN':'en')
   await page.locator('.locale').click()
   await page.locator('.cover a[href="#rsvp"]').click()
   await page.locator('.guest-name').waitFor()
   await page.waitForURL(/#rsvp$/)
   await save('reply')
   await page.locator('.guest-name').first().fill('Guest A')
   await page.locator('.add-person').click()
   await page.locator('.guest-name').nth(1).fill('Guest B')
   await page.locator('#attend-yes').evaluate(r=>r.click())
   await page.locator('#reply-phone').fill('+1 202 555 0100')
   await page.locator('.note-reply').click()
   await page.locator('.moon-receipt').waitFor()
   await page.locator('.remix-actions button').click()
   assert((await page.evaluate(()=>window.fakeCopy)).includes('https://github.com/derrickyau9/daos-wedding'))
   assert.equal(errors.length,0,JSON.stringify(errors))
   console.log('PASS '+width+' '+lang)
   await page.close()
 }
 const db=new DatabaseSync(database,{readOnly:true})
 assert.equal(db.prepare('SELECT count(*) AS n FROM response_members').get().n,8)
 assert.equal(db.prepare('SELECT sum(guests) AS n FROM responses').get().n,8)
 db.close()
 console.log('PASS isolated SQLite, 4 households, 8 guests')
} finally {await browser?.close();server.close();await once(server,'close');await rm(temp,{recursive:true,force:true})}
