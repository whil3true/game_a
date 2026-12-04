import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { keeper } from './balance.mjs';
import { checkFallbacks, inspectSound } from './browser-checks.mjs';
import { newRun, act, salvage } from '../src/rules.js';
import { STORAGE_KEY } from '../src/storage.js';

const mode=process.argv[2]||'smoke';
const url=process.env.QA_URL||pathToFileURL(path.resolve('dist/index.html')).href;
const output=path.resolve(process.env.QA_OUTPUT||'artifacts/qa');
await mkdir(output,{recursive:true});
const chromiumPath=process.env.CHROMIUM_PATH||(!process.env.CI && existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath:chromiumPath,headless:true,args:['--enable-precise-memory-info']});
const errors=[],cancelledImages=[],requests=new Set(),successful=new Set();
let context,page;
const capture=async name=>{await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});};
const button=key=>page.locator('button[data-action="'+key+'"]:visible').first();
const ledger=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),STORAGE_KEY);
const ready=()=>page.locator('#front-content .primary').waitFor();
async function reload(){
  await page.waitForLoadState('networkidle');
  await page.reload();await ready();
}
const press=async(key)=>{await page.keyboard.press(key);await page.waitForTimeout(140);};
const fit=async r=>{const key=r.hull<=4?'repair':r.offers[0];await page.locator('[data-choice="'+key+'"]').click();};
const attach=p=>{
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.on('requestfailed',req=>{
    const reason=req.failure()?.errorText;
    if(reason==='net::ERR_ABORTED' && req.resourceType()==='image')cancelledImages.push(req.url());
    else errors.push(req.url()+' '+reason);
  });
  p.on('response',resp=>{requests.add(resp.url());if(resp.status()>=400)errors.push(resp.status()+' '+resp.url());else successful.add(resp.url());});
};
async function fresh(lang='ru-RU', width=1366,height=768) {
  await context?.close();
  context=await browser.newContext({locale:lang,viewport:{width,height},deviceScaleFactor:1});
  page=await context.newPage();attach(page);
  await page.goto(url);await ready();
}
async function fixture(r,language='ru'){
  const l={version:1,settings:{lang:language,volume:52,muted:false,reduced:false},record:{voyages:1,wins:0,best:r.watch+1},run:r};
  await page.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[STORAGE_KEY,l]);
  await reload();await button('continue').click();
}
function atWatch(seed,watch){
  const r=newRun(seed);
  while(r.watch<watch){
    if(r.phase==='salvage')salvage(r,r.hull<=4?'repair':r.offers[0]);
    else if(r.phase==='watch')act(r,...keeper(r));
    else throw Error('Fixture did not reach requested watch');
  }
  return r;
}
async function anAction(r){
  const [key,lane]=keeper(r);
  if(key==='beam')await press(String(lane+1));
  else if(key==='wind')await press('w');
  else {await button('bell').click();await page.waitForTimeout(135);}
}
function checkRequests() {
  const base=new URL('./',url);
  for(const entry of requests)assert.ok(entry.startsWith(base.href),'Unexpected external or root-relative request '+entry);
  for(const entry of cancelledImages)assert.ok(successful.has(entry),'Image was cancelled and never loaded '+entry);
  assert.deepEqual(errors,[]);
}

async function smoke() {
  await fresh();
  assert.equal(await page.locator('html').getAttribute('lang'),'ru');
  await capture('01-menu-ru');
  await button('settings').click();
  await page.locator('#lang-setting').selectOption('en');
  await page.locator('#volume').fill('32');
  await page.locator('#mute').check();
  await page.locator('#motion').selectOption('reduced');
  await press('Escape');
  await reload();
  assert.deepEqual((await ledger()).settings,{lang:'en',volume:32,muted:true,reduced:true});
  await capture('02-menu-en');
  await button('guide').click();
  assert.equal(await page.locator('.creature-entry').count(),4);
  await press('Escape');
  await button('new').click();
  const first=(await ledger()).run;
  assert.equal(first.watch,0);
  assert.equal(await button('bell').isDisabled(),true);
  // Hit a known creature on the dial using the center of its physical bearing.
  const e=first.enemies[0], box=await page.locator('#chart').boundingBox();
  const scale=Math.min(box.width/900,box.height/620),k=[0,101,179,254][e.ring],a=e.lane*Math.PI/4-Math.PI/2;
  const x=box.x+(box.width-900*scale)/2+(450+Math.cos(a)*k)*scale;
  const y=box.y+(box.height-620*scale)/2+(299+Math.sin(a)*k*.68-9)*scale;
  await page.mouse.click(x,y);
  let r=(await ledger()).run;
  assert.equal(r.echo,e.lane);
  assert.equal(r.beats,1);
  await press('Escape');
  assert.equal(await page.locator('dialog').getAttribute('data-panel'),'pause');
  await press('8');
  assert.deepEqual((await ledger()).run,r);
  await button('menu').click();
  await button('new').click();
  assert.equal(await page.locator('dialog').getAttribute('data-panel'),'replace');
  await press('Escape');
  await reload();
  await button('continue').click();
  assert.deepEqual((await ledger()).run,r);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.equal(await page.locator('dialog').getAttribute('data-panel'),'pause');
  await button('settings').click();
  await page.locator('#lang-setting').selectOption('ru');
  await page.locator('#motion').selectOption('full');
  await page.locator('#mute').uncheck();
  await press('Escape');
  await capture('03-pause');
  await button('back').click();
  await page.waitForTimeout(160);
  await button('wind').click();await page.waitForTimeout(160);
  assert.equal(await button('bell').isDisabled(),false);
  await press('Space');
  assert.equal((await ledger()).run.echo,null);
  await button('rig').click();await press('Escape');
  const start=newRun(139018);
  await fixture(start);
  // Capture an actual short sequence in the live renderer with the same chart each run.
  await page.waitForTimeout(580);await capture('motion-0');
  await page.keyboard.press(String(start.enemies[0].lane+1));
  await capture('motion-1');await page.waitForTimeout(90);await capture('motion-2');
  await page.waitForTimeout(245);await capture('motion-3');await page.waitForTimeout(260);await capture('motion-4');
  await fixture(start);
  let savedReward=false, tookBell=false, maxEnemies=0;
  let previous=-1, guard=0;
  for(;;){
    r=(await ledger()).run;
    if(++guard>120)throw Error('Campaign failed to progress at '+r.beats);
    maxEnemies=Math.max(r.enemies.length,maxEnemies);
    if(r.phase==='won')break;
    assert.notEqual(r.phase,'lost','Curated chart can be completed through the UI');
    if(r.phase==='salvage'){
      if(!savedReward){
        await capture('05-salvage');const before=structuredClone(r);
        await button('menu').click();await reload();await button('continue').click();
        assert.deepEqual((await ledger()).run,before);savedReward=true;
      }
      await fit(r);previous=-1;continue;
    }
    assert.notEqual(r.beats,previous,'Input must advance the accepted turn');previous=r.beats;
    if(r.watch===0&&r.turn===4){await page.waitForTimeout(530);await capture('04-dial');}
    if(r.watch===3&&r.turn===4){await page.waitForTimeout(540);await capture('06-crown');}
    const choice=keeper(r);if(choice[0]==='bell')tookBell=true;
    await anAction(r);
  }
  assert.equal((await ledger()).record.wins,1);
  assert.equal(await page.locator('dialog').getAttribute('data-panel'),'ending');
  await capture('07-victory');
  await button('replay').click();
  assert.deepEqual((await ledger()).run,newRun(r.seed));
  while((r=(await ledger()).run).phase==='watch')await press('w');
  assert.equal(r.phase,'lost');await capture('08-defeat');
  await button('menu').click();assert.ok(await button('new').isVisible());
  assert.equal((await ledger()).record.wins,1);
  for(const [w,h] of [[1024,768],[1280,720],[1920,1080]]){
    await page.setViewportSize({width:w,height:h});
    await fixture(atWatch(291,2));
    const area=await page.evaluate(()=>{
      const body=document.body.getBoundingClientRect();
      return {right:document.querySelector('.console').getBoundingClientRect().right,width:innerWidth,
        bottom:document.querySelector('.journal').getBoundingClientRect().bottom,height:innerHeight,
        scroll:document.documentElement.scrollWidth,body:body.width};
    });
    assert.ok(area.right<=w+1 && area.bottom<=h && area.scroll<=w,JSON.stringify(area));
    if(w===1024)await capture('09-compact');
    await press('Escape');await button('menu').click();
  }
  await page.evaluate(k=>localStorage.setItem(k,'{broken'),STORAGE_KEY);await reload();
  assert.ok(await page.locator('#notice').isVisible());
  await button('new').click();assert.equal((await ledger()).run.turn,0);
  checkRequests();
  const report={browser:await browser.version(),url,validated:['RU/EN menu','volume, mute, motion and language persisted','pointer and keyboard targeting','bell, winding and echoes','pause and focus loss','new-game confirmation','resume on reload','salvage resume','complete victory','defeat and restart','identical chart replay','three desktop sizes','corrupt-save recovery'],maxEnemies,tookBell,resourceCount:requests.size,completedImageReloads:cancelledImages.length,consoleErrors:errors};
  report.audio=await inspectSound(browser,url);
  report.fallbacks=await checkFallbacks(browser,url);
  await writeFile(path.join(output,'browser.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}

async function benchmark(){
  await fresh('en-US',1920,1080);
  let r=atWatch(4815,2);
  await fixture(r,'en');
  await page.waitForTimeout(600);
  const sample=page.evaluate(async()=>{
    const deltas=[];
    const heapStart=performance.memory?.usedJSHeapSize??null;
    const nav=performance.getEntriesByType('navigation')[0];
    await new Promise(resolve=>{
      requestAnimationFrame(start=>{
        let last=start;
        function frame(time){
          if(time>last)deltas.push(time-last);
          last=time;
          if(time-start>=60000)resolve();else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
    });
    const heapEnd=performance.memory?.usedJSHeapSize??null;
    // Query renderer identity after timing so creating this diagnostic WebGL context cannot stall the trace.
    const gl=document.createElement('canvas').getContext('webgl');
    const info=gl?.getExtension('WEBGL_debug_renderer_info');
    const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):null;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    deltas.sort((a,b)=>a-b);
    const pct=p=>deltas[Math.min(deltas.length-1,Math.ceil(deltas.length*p)-1)];
    const total=deltas.reduce((n,v)=>n+v,0),round=n=>+n.toFixed(2);
    return {durationSeconds:round(total/1000),frames:deltas.length,meanFPS:round(deltas.length*1000/total),meanMs:round(total/deltas.length),
      p95Ms:round(pct(.95)),p99Ms:round(pct(.99)),maxMs:round(deltas.at(-1)),heapStartBytes:heapStart,heapEndBytes:heapEnd,over50Ms:deltas.filter(ms=>ms>50).length,
      loadEventMs:round(nav.loadEventEnd-nav.startTime),renderer,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio};
  });
  const start=Date.now();let actions=0,maxEnemies=0;
  while(Date.now()-start<60300){
    r=(await ledger()).run;maxEnemies=Math.max(maxEnemies,r.enemies.length);
    if(r.phase==='watch'){await anAction(r);actions++;}
    else if(r.phase==='salvage')await fit(r);
    else await button('start').click();
    await page.waitForTimeout(610);
  }
  const metrics={...(await sample),browser:await browser.version(),actions,maxEnemies};
  checkRequests();
  await writeFile(path.join(output,'benchmark.json'),JSON.stringify(metrics,null,2)+'\n');
  console.log(JSON.stringify(metrics));
}

try{
  if(mode==='smoke')await smoke();
  else if(mode==='bench')await benchmark();
  else throw Error('Use smoke or bench');
} finally { await browser.close(); }
