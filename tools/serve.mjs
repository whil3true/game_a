import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.png':'image/png','.webp':'image/webp','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8'};
const root=fileURLToPath(new URL('../dist/',import.meta.url));
function option(name) {
  const index=process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index+1];
}
const port=Number(option('--port')||process.env.PORT||3000);
const host=option('--host')||process.env.HOST||'127.0.0.1';
http.createServer(async(req,res)=>{
  try{
    let pathname=decodeURIComponent(new URL(req.url,'http://preview.invalid').pathname);
    if(pathname==='/game_a'){res.writeHead(308,{location:'/game_a/'}).end();return;}
    if(pathname.startsWith('/game_a/'))pathname=pathname.slice('/game_a'.length);
    if(pathname==='/')pathname='/index.html';
    const target=path.resolve(root,'.'+pathname);
    if(!target.startsWith(root)){res.writeHead(404).end();return;}
    const bytes=await readFile(target);
    res.writeHead(200,{'content-type':mime[path.extname(target)]||'application/octet-stream','cache-control':'no-store'});
    res.end(req.method==='HEAD'?undefined:bytes);
  }catch{res.writeHead(404).end();}
}).listen(port,host,()=>console.log('Tideglass preview listening on '+host+' port '+port));
