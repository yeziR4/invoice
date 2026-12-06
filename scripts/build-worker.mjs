import {build} from 'esbuild';
import {readdir,readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
// Embed the static Vite output so the Worker is self-contained and needs no asset binding.
const assets={};
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json'};
await writeFile('dist/client/deployment.json',await readFile('deployments/sepolia.json'));
async function walk(directory){for(const item of await readdir(directory,{withFileTypes:true})){const file=path.join(directory,item.name);if(item.isDirectory())await walk(file);else{const key='/'+path.relative('dist/client',file).split(path.sep).join('/');assets[key]={type:types[path.extname(file)]??'text/plain',body:await readFile(file,'utf8')};}}}
await walk('dist/client');
await mkdir('.local',{recursive:true});
await writeFile('.local/assets.json',JSON.stringify(assets));
await build({entryPoints:['server/worker.ts'],outfile:'dist/server/index.js',bundle:true,format:'esm',target:'es2022',platform:'browser',minify:true});
await mkdir('dist/.openai',{recursive:true});
try{await writeFile('dist/.openai/hosting.json',await readFile('.openai/hosting.json'))}catch{/* project registration is optional for local builds */}
console.log('Built Worker API entry point.');
