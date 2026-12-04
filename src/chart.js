import { KINDS, nextLane, targets } from './rules.js';

const TAU=Math.PI*2, STEP=TAU/8, CX=450, CY=299, K=.68;
const RADII=[0,101,179,254];
const TINT={ wisp:'#a5e5bb', skate:'#9edbe6', shell:'#f1ba8c', crown:'#f9a078' };
const artNames=['cover','water','dial','beacon','wisp','skate','shell','crown','mark','beam','wind','bell','prism','fork','long','chime','coil','wick','anchor','ward','repair'];
const angle = lane => lane*STEP-Math.PI/2;
function point(lane, distance) {
  const a=angle(lane);
  return {x:CX+Math.cos(a)*distance,y:CY+Math.sin(a)*distance*K};
}
function drawArc(ctx, r, a, b) { ctx.ellipse(CX,CY,r,r*K,0,a,b); }
function line(ctx,x,y,toX,toY,col,width) {
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(toX,toY);ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke();
}
function sector(ctx,lane,from,to,fill) {
  const a=angle(lane);
  ctx.beginPath();drawArc(ctx,to,a-STEP/2+.011,a+STEP/2-.011);
  ctx.ellipse(CX,CY,from,from*K,0,a+STEP/2-.011,a-STEP/2+.011,true);
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}

export async function loadArt() {
  const items=await Promise.all(artNames.map(async key => {
    const img=new Image();
    img.src='assets/'+key+(['cover','water','dial'].includes(key)?'.webp':'.png');
    await img.decode();
    return [key,img];
  }));
  return Object.fromEntries(items);
}

export class Chart {
  constructor(canvas,art,select,fire) {
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.art=art;
    this.select=select;this.fire=fire;this.hover=null;this.run=null;
    this.effects=[];this.actors=[];this.active=false;this.reduced=false;this.raf=0;this.lastDraw=0;
    this.resizeObserver=new ResizeObserver(()=>this.resize());
    this.resizeObserver.observe(canvas);
    canvas.addEventListener('pointermove',ev=>{
      const lane=this.pick(ev);
      if(this.hover!==lane){this.hover=lane;this.select(lane);this.invalidate();}
    });
    canvas.addEventListener('pointerleave',()=>{this.hover=null;this.select(null);this.invalidate();});
    canvas.addEventListener('click',ev=>{const lane=this.pick(ev);if(lane!==null)this.fire(lane);});
  }
  resize() {
    const box=this.canvas.getBoundingClientRect();
    if(!box.width||!box.height)return;
    const density=Math.min(window.devicePixelRatio || 1,1.6);
    this.canvas.width=Math.round(box.width*density);this.canvas.height=Math.round(box.height*density);
    this.zoom=Math.min(this.canvas.width/900,this.canvas.height/620);
    this.ox=(this.canvas.width-this.zoom*900)/2;this.oy=(this.canvas.height-this.zoom*620)/2;
    this.invalidate();
  }
  pick(event) {
    if(!this.active||!this.zoom)return null;
    const box=this.canvas.getBoundingClientRect();
    const x=((event.clientX-box.left)*this.canvas.width/box.width-this.ox)/this.zoom;
    const y=((event.clientY-box.top)*this.canvas.height/box.height-this.oy)/this.zoom;
    for (let i=this.actors.length-1;i>=0;i--) {
      const o=this.actors[i];
      if(o.kind!=='beacon'&&Math.hypot((x-o.x)/o.rx,(y-o.y+18)/o.ry)<1) return o.lane;
    }
    const dx=x-CX,dy=(y-CY)/K,r=Math.hypot(dx,dy);
    if(r<55||r>362)return null;
    return (Math.round((Math.atan2(dy,dx)+Math.PI/2)/STEP)+8)%8;
  }
  setRun(run,events=[]) {
    this.run=run;
    this.effects=events;
    this.started=performance.now();
    this.invalidate();
  }
  animate(active,reduced) {
    this.active=active;
    this.reduced=reduced;
    if(!active) { cancelAnimationFrame(this.raf);this.raf=0; }
    this.invalidate();
  }
  invalidate() {
    if(this.raf||!this.run||!this.zoom)return;
    this.raf=requestAnimationFrame(time=>{
      this.raf=0;
      this.draw(time);
      if(this.active&&!this.reduced&&!document.hidden) this.invalidate();
    });
  }
  draw(time) {
    const ctx=this.ctx,run=this.run;
    if(!ctx||!run)return;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    ctx.setTransform(this.zoom,0,0,this.zoom,this.ox,this.oy);
    const age=this.reduced?2000:time-this.started;
    for(const enemy of run.enemies) {
      if(enemy.ring===1)sector(ctx,enemy.lane,64,143,'rgba(205,105,73,0.24)');
    }
    if(this.hover!==null){
      sector(ctx,this.hover,61,326,'rgba(249,202,115,0.21)');
      for(const side of [-.49,.49]){
        const a=angle(this.hover)+STEP*side;
        line(ctx,CX+Math.cos(a)*62,CY+Math.sin(a)*62*K,CX+Math.cos(a)*326,CY+Math.sin(a)*326*K,'#f5cb80',2.2);
      }
      const target=targets(run,this.hover)[0];
      if(target){
        const p=point(this.hover,RADII[target.ring]);
        ctx.strokeStyle='#ffe2a1';ctx.lineWidth=2.2;
        ctx.beginPath();ctx.ellipse(p.x,p.y+2,29,13,0,0,TAU);ctx.stroke();
      }
    }
    if(run.echo!==null) {
      sector(ctx,run.echo,60,325,'rgba(115,210,198,0.15)');
      const a=point(run.echo,63), b=point(run.echo,283);
      line(ctx,a.x,a.y,b.x,b.y,'rgba(143,222,204,.33)',5);
      line(ctx,a.x,a.y,b.x,b.y,'#abdfce',1.4);
    }
    // A dotted route and a chevron show the next ring and direction even in reduced motion.
    for(const enemy of run.enemies) {
      const p=point(enemy.lane,RADII[enemy.ring]);
      const dest=point(nextLane(enemy),enemy.ring===1?52:RADII[enemy.ring-1]);
      const warn=enemy.ring===1;
      const col=warn?'#f3a78a':TINT[enemy.kind];
      ctx.globalAlpha=warn?.94:.78;
      ctx.setLineDash([2.5,5]);line(ctx,p.x,p.y,dest.x,dest.y,col,2);ctx.setLineDash([]);
      const dir=Math.atan2(dest.y-p.y,dest.x-p.x);
      ctx.beginPath();ctx.moveTo(dest.x-10*Math.cos(dir-.47),dest.y-10*Math.sin(dir-.47));ctx.lineTo(dest.x,dest.y);
      ctx.lineTo(dest.x-10*Math.cos(dir+.47),dest.y-10*Math.sin(dir+.47));ctx.strokeStyle=col;ctx.lineWidth=1.8;ctx.stroke();
    }
    ctx.globalAlpha=1;
    for(let i=0;i<8;i++){
      const p=point(i,305), sel=i===this.hover, echo=i===run.echo;
      ctx.fillStyle=sel?'#debe82':'#263e3c';
      ctx.beginPath();ctx.ellipse(p.x,p.y,15.5,13,0,0,TAU);ctx.fill();
      ctx.strokeStyle=sel?'#ffe6ad':echo?'#a1dac9':'#a39570';ctx.lineWidth=sel?2:1.15;ctx.stroke();
      ctx.fillStyle=sel?'#203437':echo?'#b8f1dc':'#f0dfb8';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 23px Georgia, serif';
      ctx.fillText(String(i+1),p.x,p.y);
      if(echo){
        ctx.beginPath();ctx.ellipse(p.x,p.y+15,4,2.1,0,0,TAU);ctx.fill();
      }
    }
    if(age<620) this.drawWaterEffects(ctx,age);
    const actors=[], seen=new Map();
    const counts=new Map();
    for(const e of run.enemies) {
      const key=e.lane*4+e.ring;counts.set(key,(counts.get(key)||0)+1);
    }
    for(const e of run.enemies) {
      let p=point(e.lane,RADII[e.ring]);
      const travel=age<340 && this.effects.find(v=>v.type==='move'&&v.id===e.id);
      if(travel){
        const prev=point(travel.from.lane,RADII[travel.from.ring]),t=Math.min(1,age/340);
        const ease=t*t*(3-2*t);
        p={x:prev.x+(p.x-prev.x)*ease,y:prev.y+(p.y-prev.y)*ease};
      }
      const key=e.lane*4+e.ring, slot=seen.get(key)||0;seen.set(key,slot+1);
      const offset=slot-(counts.get(key)-1)/2;
      p.x+=offset*28;p.y+=Math.abs(offset)*6;
      actors.push({...p,...e,rx:e.kind==='crown'?38:27,ry:e.kind==='crown'?41:27});
    }
    actors.push({x:CX,y:CY,kind:'beacon',id:0});actors.sort((a,b)=>a.y-b.y);
    this.actors=actors;
    for(const o of actors)this.drawActor(ctx,o,time,age);
    if(age<650) this.drawSparks(ctx,age);
  }
  drawActor(ctx,o,time,age) {
    const lamp=o.kind==='beacon';
    const large=o.kind==='crown';
    const size=lamp?108:large?179:o.kind==='skate'?118:110;
    const bob=this.reduced||lamp?0:Math.sin(time*.002+o.id*1.7)*1.8;
    ctx.fillStyle='rgba(8,24,28,.46)';
    ctx.beginPath();ctx.ellipse(o.x,o.y+3,lamp?25:large?29:19,lamp?10:7,0,0,TAU);ctx.fill();
    const x=o.x-size/2,y=o.y-size*(lamp?.86:.755)+bob;
    ctx.drawImage(this.art[o.kind],x,y,size,size);
    if(lamp){
      const gl=ctx.createRadialGradient(o.x,o.y-55,1,o.x,o.y-55,20);
      gl.addColorStop(0,'rgba(255,224,145,.65)');gl.addColorStop(1,'rgba(254,201,101,0)');
      ctx.fillStyle=gl;ctx.fillRect(o.x-20,o.y-75,40,40);return;
    }
    const hp=KINDS[o.kind].hp, width=large?60:Math.max(22,hp*7.5);
    const top=o.y+7;
    if(large){ctx.fillStyle='#e7bb76';ctx.fillRect(o.x-width/2-3,top-3,width+6,10);}
    ctx.fillStyle='#13292d';ctx.fillRect(o.x-width/2-2,top-2,width+4,large?8:7);
    ctx.fillStyle='#60706a';ctx.fillRect(o.x-width/2,top,width,3);
    ctx.fillStyle=TINT[o.kind];ctx.fillRect(o.x-width/2,top,width*o.hp/hp,3);
    if(!large){
      for(let j=1;j<hp;j++){ctx.fillStyle='#243b3b';ctx.fillRect(o.x-width/2+width*j/hp-1,top,1.5,3);}
    }
    if(age<370 && this.effects.some(e=>e.type==='hit'&&e.id===o.id)){
      ctx.globalAlpha=(1-age/370)*.8;
      ctx.beginPath();ctx.ellipse(o.x,o.y-16,23+age*.045,13+age*.027,0,0,TAU);ctx.strokeStyle='#ffdc96';ctx.lineWidth=2;ctx.stroke();ctx.globalAlpha=1;
    }
  }
  drawWaterEffects(ctx,age) {
    for(const effect of this.effects){
      if(effect.type==='beam'||effect.type==='echo'){
        const echo=effect.type==='echo', t=age/(echo?370:510);
        if(t>1)continue;
        const end=point(effect.lane,294),col=echo?'#adf0db':'#ffce7b';
        ctx.globalAlpha=(1-t)*.25;line(ctx,CX,CY-14,end.x,end.y,col,echo?7:15);
        ctx.globalAlpha=(1-t)*.96;line(ctx,CX,CY-14,end.x,end.y,col,echo?1.8:3.8);
      }else if(effect.type==='bell'||effect.type==='tide'){
        const bell=effect.type==='bell';const r=bell?65+age*.43:306-age*.35;
        ctx.globalAlpha=(1-age/620)*(bell?.90:.43);ctx.strokeStyle=bell?'#f6ce84':'#a0d4c9';
        ctx.lineWidth=bell?3:2;ctx.beginPath();drawArc(ctx,r,0,TAU);ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
  }
  drawSparks(ctx,age) {
    const t=age/650;
    for(const e of this.effects){
      if(e.type!=='kill' && e.type!=='breach')continue;
      const p=e.type==='breach'?{x:CX,y:CY-22}:point(e.lane,RADII[e.ring]);
      if(t<.68){
        const radius=7+20*t;
        ctx.globalAlpha=(1-t/.68)*.95;
        ctx.beginPath();ctx.ellipse(p.x,p.y-17,radius,radius*.7,0,0,TAU);
        ctx.strokeStyle='#253b3a';ctx.lineWidth=4.2;ctx.stroke();
        ctx.strokeStyle='#ffe2a1';ctx.lineWidth=1.9;ctx.stroke();
      }
      ctx.fillStyle=e.type==='breach'?'#ff967c':'#f9dfa5';ctx.globalAlpha=(1-t)*.93;
      for(let i=0;i<9;i++){
        const a=i*TAU/9+(e.id||0);
        const r=(12+t*35)*(i%2?.8:1);
        ctx.fillRect(p.x+Math.cos(a)*r,p.y-17+Math.sin(a)*r*.65+t*t*18,3.3-t*2,3.3-t*2);
      }
    }
    ctx.globalAlpha=1;
  }
}
