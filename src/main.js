import { newRun, act, salvage, targets, nextLane, nextTide, fleetCount, KINDS, MAX_HULL, MAX_CHARGE } from './rules.js';
import { LANG, roman } from './text.js';
import { readLedger, saveLedger } from './storage.js';
import { Chart, loadArt } from './chart.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id);
let storage;
try { storage = window.localStorage; } catch { storage = null; }
const loaded=readLedger(storage,navigator.language,matchMedia('(prefers-reduced-motion: reduce)').matches);
const ledger=loaded.ledger, settings=ledger.settings;
let warning=loaded.warning, screen='menu', panels=[], chart=null, ready=false, lastAction=null, currentLane=null;
let lastInput=-Infinity;
const sound=new Sound(settings);
const t=()=>LANG[settings.lang];
const run=()=>ledger.run;
const activeSave=()=>run() && ['watch','salvage'].includes(run().phase);
const top=()=>panels.at(-1);
const icon=(name,cls='')=>'<img alt="" class="'+cls+'" src="assets/'+name+'.png">';
const button=(key,label,cls='secondary')=>'<button type="button" class="'+cls+'" data-action="'+key+'">'+label+'</button>';
const sep=' &nbsp;·&nbsp; ';

function markup(node,html) {
  if(node.lastMarkup!==html){
    node.innerHTML=html;
    node.lastMarkup=html;
  }
}

function persist() {
  if(!saveLedger(storage,ledger)) warning='noStore';
  updateNotice();
}
function updateNotice(){
  $('notice').hidden=!warning;
  $('notice').textContent=warning?t()[warning]:'';
}
function language() {
  document.documentElement.lang=settings.lang;
  document.title=t().title;
  $('chart').setAttribute('aria-label',t().aimHint);
}
function front() {
  const x=t(), saved=activeSave(), rec=ledger.record;
  markup($('front-nav'),icon('mark','front-stamp')+'<div class="nav-links">'+
    button('language',settings.lang==='ru'?'English':'Русский','nav-btn')+button('settings',x.settings,'nav-btn')+'</div>');
  const title=settings.lang==='ru'?'<span>Приливное</span><span>стекло</span>':x.title;
  let actions=ready?button(saved?'continue':'new',saved?x.resume:x.newGame,'primary')+button('guide',x.guide,'secondary'):'';
  if(saved&&ready)actions+=button('new',x.confirm,'text-btn');
  $('front-content').innerHTML='<p class="overline">'+x.genre+'</p><h1>'+title+'</h1><p class="front-description">'+x.intro+'</p>'+
    (ready?'<div class="front-actions">'+actions+'</div>':'<p class="front-actions">'+x.loading+'</p>');
  $('front-foot').innerHTML='<span>'+x.made+'</span><span class="record">'+(rec.voyages?
    '<span>'+x.voyages+' '+rec.voyages+'</span><span>'+x.best+' '+roman[rec.best-1]+'</span><span>'+x.wins+' '+rec.wins+'</span>':x.auto)+'</span>';
  updateNotice();
}
function meter(label,value,max,cls) {
  return '<div class="'+cls+'"><div class="meter-label"><span>'+label+'</span><b>'+value+' / '+max+'</b></div><div class="meter">'+
    Array.from({length:max},(_,i)=>'<i'+(i<value?' class="fill"':'')+'></i>').join('')+'</div></div>';
}
function command(key,hint,short,disabled=false) {
  return '<button class="order" data-action="'+key+'"'+(disabled?' disabled':'')+'>'+icon(key)+'<span><strong>'+t()[key]+
    '</strong><small>'+hint+'</small></span><kbd>'+short+'</kbd></button>';
}
function logLine() {
  const x=t(),s=lastAction;
  if(!s)return run().turn ? x.turn+' '+run().turn+' · '+x.auto : x.logStart;
  const first=s.key==='beam'?x.logBeam+' '+(s.lane+1):s.key==='wind'?x.logWind:x.logBell;
  const details=[];
  if(s.key==='beam')details.push(s.events.some(e=>e.type==='hit'&&e.source==='beam')?x.hit:x.miss);
  const kills=s.events.filter(e=>e.type==='kill').length;
  const damage=s.events.filter(e=>e.type==='breach').reduce((n,e)=>n+e.amount,0);
  if(kills)details.push(x.dispersed+' '+kills);
  if(damage)details.push(x.damage+' '+damage);
  else if(s.events.some(e=>e.type==='tide'))details.push(x.tide);
  if(run().watch===0 && run().turn===1 && run().echo!==null)details.push(x.echoTip(run().echo+1));
  return [first,...details].join(' · ');
}
function showAim(lane) {
  currentLane=lane;
  const note=$('aim-note');
  if(!note || !run())return;
  const x=t(),group=lane===null?[]:targets(run(),lane),e=group[0];
  let info=x.aimHint;
  if(lane!==null){
    info=x.bearing+' '+(lane+1)+' · '+(e?x.kinds[e.kind][0]+' '+e.hp+'/'+KINDS[e.kind].hp+' · '+
      (e.ring===1?x.breach:x.path+' → '+(nextLane(e)+1)):x.empty);
    if(group.length>1)info+=' (+'+(group.length-1)+')';
  }
  note.textContent=info;
  for(const b of document.querySelectorAll('.bearing'))b.classList.toggle('tracked',Number(b.dataset.lane)===lane);
}
function gameUI() {
  const r=run(),x=t(), w=r.watch;
  markup($('mast'),'<div class="brand">'+icon('mark')+'<span>'+x.title+'</span></div><div class="track" aria-label="'+x.watch+' '+(w+1)+'/4">'+
    roman.map((s,i)=>'<span class="'+(i===w?'here':i<w?'past':'')+'">'+s+'</span>').join('')+'</div><div class="mast-tools">'+
    button('guide',x.rules,'small-btn')+button('pause',x.pause+' <kbd>Esc</kbd>','small-btn')+'</div>');
  const n=nextTide(r);
  const crown=r.enemies.find(e=>e.kind==='crown');
  const boss=crown?'<div class="boss-gauge"><span>'+x.kinds.crown[0]+' <b>'+crown.hp+' / '+KINDS.crown.hp+'</b></span><i><em style="width:'+100*crown.hp/KINDS.crown.hp+'%"></em></i></div>':'';
  $('chart-top').innerHTML='<strong id="turn-label">'+x.turn+' '+(r.turn+1)+'</strong>'+boss+'<span class="tide-chip">'+x.tideIn+' '+n+' '+x.beats[n===1?0:1]+
    ' <i class="lit"></i><i class="'+(n===2?'lit':'')+'"></i></span>';
  markup($('aim-strip'),'<div class="bearings" role="group" aria-label="'+x.aim+'">'+Array.from({length:8},(_,i)=>
    '<button class="bearing" data-lane="'+i+'" aria-label="'+x.beam+' · '+x.bearing+' '+(i+1)+'">'+(i+1)+'</button>'
  ).join('')+'</div><div class="aim-note" id="aim-note"></div>');
  for(const key of $('aim-strip').querySelectorAll('[data-lane]')){
    const lane=Number(key.dataset.lane);
    key.classList.toggle('occupied',targets(r,lane).length>0);
    key.classList.toggle('echo',r.echo===lane);
  }
  showAim(currentLane);
  markup($('console'),'<p class="overline">'+x.watch+' '+roman[w]+' / IV</p><h1 class="watch-name">'+x.watches[w]+'</h1>'+
    '<div id="meters" class="meters"></div><div class="readings"><span>'+x.echo+' &nbsp;<b id="echo-value"></b></span><span>'+x.fleet+' &nbsp;<b id="fleet-value"></b></span></div>'+
    '<span class="section-label">'+x.controls+'</span>'+
    command('wind',r.relics.includes('coil')?x.coilHint:x.windHint,'W')+
    command('bell',r.relics.includes('anchor')?x.deepBellHint:x.bellHint,x.space)+
    '<button class="rig" data-action="rig"><span>'+x.rig+'</span><span>'+(r.relics.length?r.relics.map(k=>icon(k)).join(''):x.bare)+'</span></button>'+
    '<span class="section-label">'+x.log+'</span><p class="journal" id="log-line" role="status"></p>');
  $('meters').innerHTML=meter(x.integrity,r.hull,MAX_HULL,r.hull<=2?'danger':'')+meter(x.charge,r.charge,MAX_CHARGE,'charge');
  $('echo-value').textContent=r.echo===null?x.quiet:r.echo+1;
  $('fleet-value').textContent=r.wave+' / '+fleetCount(r);
  $('console').querySelector('[data-action="bell"]').disabled=r.charge<3;
  $('log-line').textContent=logLine();
  $('game-foot').innerHTML='<span>'+x.aim+' &nbsp; 1–8</span><span>'+x.seed+' &nbsp; '+r.seed.toString(16).padStart(8,'0').toUpperCase()+'</span>';
  updateNotice();
}
function titlebar(title,eyebrow='',closable=true) {
  return '<div class="dialog-top"><div>'+(eyebrow?'<p class="overline">'+eyebrow+'</p>':'')+'<h2 id="panel-title">'+title+'</h2></div>'+
    (closable?'<button class="close-btn" data-action="back" aria-label="'+t().close+'">×</button>':'')+'</div>';
}
function settingsPanel(x) {
  const selected=(a,b)=>a===b?' selected':'';
  return titlebar(x.settings)+'<label class="settings-row">'+x.language+'<select id="lang-setting"><option value="ru"'+selected(settings.lang,'ru')+'>Русский</option><option value="en"'+selected(settings.lang,'en')+'>English</option></select></label>'+
    '<label class="settings-row"><span>'+x.volume+' <output id="vol">'+settings.volume+'%</output></span><input id="volume" type="range" min="0" max="100" value="'+settings.volume+'"></label>'+
    '<label class="settings-row">'+x.mute+' <input id="mute" type="checkbox" '+(settings.muted?'checked':'')+'></label>'+
    '<label class="settings-row">'+x.motion+'<select id="motion"><option value="full"'+selected(settings.reduced,false)+'>'+x.full+'</option><option value="reduced"'+selected(settings.reduced,true)+'>'+x.reduced+'</option></select></label>'+
    (sound.failed?'<p class="dialog-copy">'+x.soundUnavailable+'</p>':'');
}
function panelBody(type) {
  const x=t(),r=run();
  if(type==='settings')return settingsPanel(x);
  if(type==='guide')return titlebar(x.guide)+'<p class="dialog-copy">'+x.guideIntro+'</p><div class="guide-steps">'+
    x.guideSteps.map(a=>'<article><h3>'+a[0]+'</h3><p>'+a[1]+'</p></article>').join('')+'</div><h3 class="field-title">'+x.field+'</h3><div class="field-list">'+
    Object.entries(x.kinds).map(([k,a])=>'<div class="creature-entry">'+icon(k)+'<span><b>'+a[0]+'</b><small>'+a[1]+'</small></span></div>').join('')+
    '</div><p class="salvage-note">'+x.salvageGuide+'</p><div class="dialog-actions">'+button('back',x.back,'primary')+'</div>';
  if(type==='pause')return titlebar(x.paused,x.watch+' '+roman[r.watch])+'<p class="dialog-copy">'+(warning==='noStore'?x.noStore:x.pauseText)+'</p><div class="dialog-actions pause-actions">'+
    button('back',x.resumeBtn,'primary')+button('settings',x.settings)+button('menu',x.menu)+'</div>';
  if(type==='replace')return titlebar(x.replace)+'<p class="dialog-copy">'+x.replaceText+'</p><div class="dialog-actions">'+button('start',x.confirm,'primary')+button('back',x.back)+'</div>';
  if(type==='salvage')return titlebar(x.salvageHeading,x.salvage,false)+'<p class="dialog-copy">'+x.salvageText+'</p><p class="salvage-reserves">'+x.integrity+' '+r.hull+'/'+MAX_HULL+sep+x.charge+' '+r.charge+'/'+MAX_CHARGE+'</p><div class="salvage-cards">'+
    [...r.offers,'repair'].map(k=>{const full=r.hull===MAX_HULL&&r.charge===MAX_CHARGE;
      const [n,d]=k==='repair'?[x.repair,full?x.fullRepair:x.repairGain(Math.min(3,MAX_HULL-r.hull),Math.min(1,MAX_CHARGE-r.charge))]:x.relics[k];
      return '<button class="loot-card" data-choice="'+k+'"'+(k==='repair'&&full?' disabled':'')+'>'+icon(k)+'<strong>'+n+'</strong><small>'+d+'</small></button>';}).join('')+
    '</div><div class="dialog-actions">'+button('menu',x.menu,'text-btn')+'</div>';
  if(type==='ending') {
    const win=r.phase==='won';
    return titlebar(win?x.won:x.lost,x.title,false)+'<p class="dialog-copy">'+(win?x.wonText:x.lostText)+'</p><div class="end-stats">'+
      [[x.watch,roman[r.watch]],[x.runTurns,r.beats],[x.runKills,r.kills]].map(([k,v])=>'<span>'+k+'<strong>'+v+'</strong></span>').join('')+
      '</div><div class="dialog-actions pause-actions">'+button('start',x.again,'primary')+button('replay',x.replay)+button('menu',x.menu)+'</div>';
  }
  if(type==='rig')return titlebar(x.rig)+'<div class="fitting-list">'+(r.relics.length?r.relics.map(k=>'<article>'+icon(k)+'<span><strong>'+x.relics[k][0]+
    '</strong>'+x.relics[k][1]+'</span></article>').join(''):'<article>'+icon('beam')+'<span><strong>'+x.bare+'</strong>'+x.guideSteps[0][1]+'</span></article>')+'</div>';
  return titlebar(x.title,'',false)+'<p class="dialog-copy">'+(type==='unsupported'?x.unsupported:x.loadFail)+'</p><div class="dialog-actions">'+button('reload',x.retry,'primary')+'</div>';
}
function syncPlayback() {
  const live=screen==='game'&&!panels.length&&run()?.phase==='watch'&&!document.hidden;
  chart?.animate(Boolean(live),settings.reduced);
  sound.ambient(Boolean(live));
}
function drawPanel(focusId='') {
  const dialog=$('panel'), type=top();
  if(type){
    dialog.classList.toggle('wide',['guide','salvage'].includes(type));
    dialog.innerHTML=panelBody(type);
    dialog.dataset.panel=type;
    if(!dialog.open)dialog.showModal();
    const focus=focusId?$(focusId):dialog.querySelector(type==='pause'?'[data-action="back"].primary':'button,select');
    focus?.focus({preventScroll:true});
  }else if(dialog.open){
    dialog.close();dialog.removeAttribute('data-panel');
  }
  syncPlayback();
}
function openPanel(type) { if(top()!==type)panels.push(type);drawPanel(); }
function back() { if(!top()||['salvage','ending','unsupported','error'].includes(top()))return;panels.pop();drawPanel(); }
function setLanguage(lang) {
  settings.lang=lang;language();persist();
  if(screen==='menu')front();else gameUI();
  if(panels.length)drawPanel(top()==='settings'?'lang-setting':'');
}
function toMenu() {
  screen='menu';panels=[];currentLane=null;lastAction=null;
  $('game').hidden=true;$('menu').hidden=false;document.body.dataset.screen='menu';
  if(chart)chart.hover=null;chart?.setRun(null);front();drawPanel();
  $('front-content').querySelector('.primary')?.focus({preventScroll:true});
}
function toGame() {
  screen='game';panels=[];lastAction=null;currentLane=null;lastInput=-Infinity;
  $('menu').hidden=true;$('game').hidden=false;document.body.dataset.screen='game';
  if(run().phase==='salvage')panels=['salvage'];
  chart.hover=null;gameUI();chart.setRun(run());chart.resize();drawPanel();
}
function start(seed=crypto.getRandomValues(new Uint32Array(1))[0]) {
  ledger.run=newRun(seed);ledger.record.voyages++;ledger.record.best=Math.max(1,ledger.record.best);
  if(warning==='badSave')warning='';
  persist();toGame();
}
function take(key,lane=null) {
  if(screen!=='game'||panels.length||!chart||performance.now()-lastInput<115)return;
  const r=run(),events=act(r,key,lane);
  if(!events)return;
  lastInput=performance.now();lastAction={key,lane,events};currentLane=lane;chart.hover=lane;
  if(events.some(e=>e.type==='echo'))sound.effect('echo');
  if(events.some(e=>e.type===key))sound.effect(key);
  if(events.some(e=>e.type==='breach'&&e.amount))sound.effect('breach');
  else if(events.some(e=>e.type==='tide'))sound.effect('tide');
  if(r.phase==='won')ledger.record.wins++;
  if(r.phase==='won'||r.phase==='lost'){panels=['ending'];sound.effect(r.phase);}
  if(r.phase==='salvage'){panels=['salvage'];sound.effect('salvage');}
  persist();gameUI();chart.setRun(r,events);drawPanel();
}
function fit(choice) {
  if(top()!=='salvage'||!salvage(run(),choice))return;
  ledger.record.best=Math.max(ledger.record.best,run().watch+1);persist();
  sound.effect('salvage');toGame();
}
document.addEventListener('click',event=>{
  const b=event.target.closest('button');
  if(!b||b.disabled)return;
  sound.unlock();
  if(b.dataset.lane!==undefined){take('beam',Number(b.dataset.lane));return;}
  if(b.dataset.choice){fit(b.dataset.choice);return;}
  const key=b.dataset.action;
  if(!key)return;
  if(key==='reload'){location.reload();return;}
  if(key==='wind'||key==='bell'){take(key);return;}
  sound.effect('ui');
  if(key==='back')back();
  else if(key==='menu')toMenu();
  else if(key==='language')setLanguage(settings.lang==='ru'?'en':'ru');
  else if(key==='new'){if(activeSave())openPanel('replace');else start();}
  else if(key==='start')start();
  else if(key==='replay'&&top()==='ending')start(run().seed);
  else if(key==='continue'&&activeSave())toGame();
  else if(['rig','pause','settings','guide'].includes(key))openPanel(key);
});
document.addEventListener('input',event=>{
  if(event.target.id==='volume'){
    settings.volume=Number(event.target.value);$('vol').textContent=settings.volume+'%';sound.level();persist();
  }
});
document.addEventListener('change',event=>{
  if(event.target.id==='lang-setting'){setLanguage(event.target.value);return;}
  if(event.target.id==='mute')settings.muted=event.target.checked;
  else if(event.target.id==='motion')settings.reduced=event.target.value==='reduced';
  else if(event.target.id!=='volume')return;
  sound.unlock();sound.level();sound.effect('ui');persist();
  if(event.target.id==='mute')drawPanel('mute');
});
$('panel').addEventListener('cancel',e=>{e.preventDefault();sound.unlock();back();});
document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
  if(panels.length)return;
  if(screen==='menu'){
    if(ready&&e.key==='Enter'&&['BODY','HTML'].includes(document.activeElement.tagName)){e.preventDefault();sound.unlock();activeSave()?toGame():start();}
    return;
  }
  if(e.key==='Escape'||e.code==='KeyH'){e.preventDefault();openPanel(e.key==='Escape'?'pause':'guide');return;}
  const digit=/^(?:Digit|Numpad)([1-8])$/.exec(e.code);
  if(digit||e.code==='KeyW'||e.code==='Space'){
    e.preventDefault();sound.unlock();take(digit?'beam':e.code==='KeyW'?'wind':'bell',digit?Number(digit[1])-1:null);
  }
});
function suspend() {
  if(screen==='game'&&!panels.length&&run()?.phase==='watch')openPanel('pause');
  sound.silence();
}
window.addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
function previewKey(event) {
  if(event.target.dataset?.lane===undefined || !chart)return;
  const lane=Number(event.target.dataset.lane);
  chart.hover=lane;showAim(lane);chart.invalidate();
}
document.addEventListener('focusin',previewKey);
$('aim-strip').addEventListener('pointerover',previewKey);

language();front();
async function boot() {
  if(!$('chart').getContext('2d')){openPanel('unsupported');return;}
  try {
    const art=await loadArt();
    chart=new Chart($('chart'),art,showAim,lane=>{sound.unlock();take('beam',lane);});
    ready=true;front();
  } catch { openPanel('error'); }
}
boot();
