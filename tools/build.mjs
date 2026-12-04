import { build } from 'esbuild';
import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const stage=path.join(root,'.build-tideglass');
const dist=path.join(root,'dist');
await rm(stage,{recursive:true,force:true});
await mkdir(stage,{recursive:true});
try {
  const built=await build({entryPoints:[path.join(root,'src/main.js')],bundle:true,format:'iife',platform:'browser',
    target:'chrome110',minify:true,legalComments:'none',metafile:true,outfile:path.join(stage,'game.js')});
  if(Object.keys(built.metafile.inputs).some(file=>file.split(/[\\/]/).includes('node_modules'))) {
    throw new Error('Review the distribution notices before shipping runtime dependencies.');
  }
  const sources=['assets','style.css','THIRD_PARTY_NOTICES.md','licenses'];
  for(const name of sources)await cp(path.join(root,name),path.join(stage,name),{recursive:true});
  const html=(await readFile(path.join(root,'index.html'),'utf8')).replace('<script type="module" src="src/main.js"></script>','<script defer src="game.js"></script>');
  await writeFile(path.join(stage,'index.html'),html);
  await writeFile(path.join(stage,'.nojekyll'),'');
  await rm(dist,{recursive:true,force:true});
  await rename(stage,dist);
  const bytes=Object.values(built.metafile.outputs).reduce((n,f)=>n+f.bytes,0);
  console.log('Built Tideglass. JavaScript '+bytes+' bytes, '+(await readdir(path.join(dist,'assets'))).length+' raster assets.');
} finally { await rm(stage,{recursive:true,force:true}); }
