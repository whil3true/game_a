import assert from 'node:assert/strict';
import path from 'node:path';
import { readdir, readFile, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { LANG } from '../src/text.js';
const root=new URL('../',import.meta.url);
async function files(dir){
  const entries=await readdir(dir,{withFileTypes:true});
  const children=await Promise.all(entries.map(e=>e.isDirectory()?files(path.join(dir,e.name)):path.join(dir,e.name)));
  return children.flat();
}
const publicFiles=await files('dist');
const banned=/\.(?:svgz?|eps|ai|pdf|wmf|emf|dxf)$/i;
for(const name of [...publicFiles,...await files('src'),...await files('assets')]){
  assert.ok(!banned.test(name),'Unsupported asset '+name);
  if(/\.(?:js|css|html)$/i.test(name)){
    const text=await readFile(name,'utf8');
    assert.doesNotMatch(text,/<\s*svg\b|image\/svg|data:[^,]*svg|\.svgz?(?:["'?#)\x60]|$)/i,name);
    if(name.startsWith('dist'))assert.doesNotMatch(text,/(?:https?:\/\/|localhost|127\.0\.0\.1)/i,name);
  }
  if(name.startsWith('dist/assets/')){
    const buf=await readFile(name);
    if(name.endsWith('.png'))assert.equal(buf.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    else{assert.ok(name.endsWith('.webp'));assert.equal(buf.subarray(8,12).toString(),'WEBP');}
  }
}
function schema(v){
  if(typeof v==='string'||typeof v==='function')return typeof v;
  if(Array.isArray(v))return v.map(schema);
  return Object.fromEntries(Object.keys(v).sort().map(k=>[k,schema(v[k])]));
}
assert.deepEqual(schema(LANG.en),schema(LANG.ru),'Locale texts differ in structure');
for(const f of [...await files('src'),...await files('tools'),...await files('tests')].filter(f=>/\.(?:mjs|js)$/.test(f))){
  execFileSync(process.execPath,['--check',f]);
}
for(const name of ['assets/cover.webp','assets/water.webp','index.html','game.js','style.css','THIRD_PARTY_NOTICES.md','licenses/esbuild-MIT.txt']){
  await access(new URL('dist/'+name,root));
}
console.log('Syntax, locale parity, local paths, raster signatures and distribution notices verified across '+publicFiles.length+' shipped files.');
