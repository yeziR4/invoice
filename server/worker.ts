import {api,type AppEnv} from './api';
import embedded from '../.local/assets.json';
const assets=embedded as Record<string,{type:string;body:string}>;
export default {async fetch(request:Request,env:AppEnv){const path=new URL(request.url).pathname;if(path.startsWith('/api/'))return api(request,env);const asset=assets[path==='/'?'/index.html':path]??(!path.includes('.')?assets['/index.html']:null);if(!asset)return new Response('Not found',{status:404});return new Response(asset.body,{headers:{'content-type':asset.type,'cache-control':path.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin'}})}};
