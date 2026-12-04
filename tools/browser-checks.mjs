import assert from 'node:assert/strict';

export async function inspectSound(browser, url) {
  const page=await browser.newPage({locale:'en-US'});
  try {
    await page.addInitScript(()=>{
      const create=AudioContext.prototype.createDynamicsCompressor;
      const probe={instances:0};
      AudioContext.prototype.createDynamicsCompressor=function(){
        const compressor=create.call(this),analyser=this.createAnalyser();
        analyser.fftSize=2048;
        compressor.connect(analyser);
        probe.context=this;probe.analyser=analyser;probe.instances++;
        return compressor;
      };
      window.tideTestAudio=probe;
    });
    await page.goto(url);
    await page.locator('#front-content [data-action="new"]').click();
    const collect=()=>page.evaluate(async()=>{
      const probe=window.tideTestAudio,signal=new Float32Array(probe.analyser.fftSize);
      let peak=0,power=0,samples=0;
      const until=performance.now()+760;
      while(performance.now()<until){
        probe.analyser.getFloatTimeDomainData(signal);
        for(const v of signal){peak=Math.max(peak,Math.abs(v));power+=v*v;}
        samples+=signal.length;
        await new Promise(resolve=>setTimeout(resolve,16));
      }
      return {peak,rms:Math.sqrt(power/samples),sampleRate:probe.context.sampleRate,instances:probe.instances};
    });
    const data=collect();
    await page.keyboard.press('w');await page.waitForTimeout(170);await page.keyboard.press('Space');
    const sounding=await data;
    assert.equal(sounding.instances,1);
    assert.ok(sounding.peak>.001 && sounding.peak<.98,JSON.stringify(sounding));
    await page.keyboard.press('Escape');
    await page.locator('[data-action="settings"]:visible').click();
    await page.locator('#mute').check();
    await page.waitForTimeout(900);
    const muted=await collect();
    assert.ok(muted.peak<.0005,JSON.stringify(muted));
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await page.waitForFunction(()=>window.tideTestAudio.context.state==='suspended');
    return {sampleRate:sounding.sampleRate,peak:sounding.peak,rms:sounding.rms,mutedPeak:muted.peak,contexts:sounding.instances,blurSuspended:true};
  } finally {await page.close();}
}

export async function checkFallbacks(browser,url){
  const cases=[
    {name:'storage and audio unavailable', setup:()=>{
      Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Unavailable','SecurityError');}});
      Object.defineProperty(window,'AudioContext',{value:undefined});
    }},
    {name:'no Canvas 2D', setup:()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='2d'?null:get.call(this,type,...args);};
    }},
    {name:'missing raster asset', block:'**/assets/skate.png'},
    {name:'missing game script', block:'**/game.js'},
  ];
  for(const entry of cases){
    const page=await browser.newPage({locale:'en-US'});
    try{
      if(entry.setup)await page.addInitScript(entry.setup);
      if(entry.block)await page.route(entry.block,route=>route.abort('failed'));
      await page.goto(url);
      if(entry.name==='storage and audio unavailable'){
        await page.locator('[data-action="new"]').click();await page.keyboard.press('w');
        assert.equal(await page.locator('#turn-label').textContent(),'Turn 2');
        assert.match(await page.locator('#notice').textContent(),/saving is unavailable/);
      }else if(entry.name==='missing game script'){
        await page.locator('#front-content button').waitFor();
        assert.match(await page.locator('#front-content').textContent(),/entire archive/);
      }else {
        await page.locator('dialog[open]').waitFor();
        assert.match(await page.locator('dialog').textContent(),entry.block?/could not be loaded/:/Canvas 2D/);
        assert.equal(await page.locator('[data-action="reload"]').count(),1);
      }
    }finally{await page.close();}
  }
  return cases.map(e=>e.name);
}
