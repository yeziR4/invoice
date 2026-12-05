import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {api} from '../server/api';
const root=path.resolve('dist/client');
const types:Record<string,string>={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
createServer(async(req,res)=>{try{
 const host=req.headers.host??'localhost';
 const url=new URL(req.url??'/',`http://${host}`);
 if(url.pathname.startsWith('/api/')){
  let body='';for await(const chunk of req){body+=chunk;if(body.length>24000){res.writeHead(413);res.end('Too large');return}}
  const response=await api(new Request(url,{method:req.method,headers:{...(req.headers.origin?{origin:req.headers.origin}:{}),'content-type':'application/json'},...(req.method==='POST'?{body}:{})}),process.env);
  res.writeHead(response.status,{'content-type':'application/json','cache-control':'no-store'});res.end(await response.text());return;
 }
 let file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);res.end('Forbidden');return}
 try{if((await stat(file)).isDirectory())file=path.join(file,'index.html')}catch{file=path.join(root,'index.html')}
 res.writeHead(200,{'content-type':types[path.extname(file)]??'application/octet-stream'});res.end(await readFile(file));
}catch{res.writeHead(500);res.end('Request failed')}}).listen(Number(process.env.PORT??3000),'0.0.0.0',()=>console.log(`InvoiceGuard listening on ${process.env.PORT??3000}`));
