import {test} from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../server/api';
test('status reports missing integrations honestly',async()=>{const response=await api(new Request('https://app.example/api/status'),{});assert.deepEqual(await response.json(),{ai:false,quotes:false})});
test('AI draft endpoint fails closed without credentials',async()=>{const response=await api(new Request('https://app.example/api/review',{method:'POST',body:JSON.stringify({text:'Invoice 123'})}),{});assert.equal(response.status,503)});
test('API refuses cross-origin spending of server API credentials',async()=>{const response=await api(new Request('https://app.example/api/review',{method:'POST',headers:{origin:'https://another.example'},body:'{}'}),{OPENAI_API_KEY:'test-placeholder'});assert.equal(response.status,403)});
test('invalid quote values fail before any provider call',async()=>{for(const amount of ['-1','0','1e18','NaN']){const response=await api(new Request('https://app.example/api/quote',{method:'POST',body:JSON.stringify({amount,swapper:'0x1111111111111111111111111111111111111111'})}),{UNISWAP_API_KEY:'test-placeholder'});assert.equal(response.status,400)}});
test('oversized body is rejected even without content-length',async()=>{const response=await api(new Request('https://app.example/api/review',{method:'POST',body:'a'.repeat(24001)}),{OPENAI_API_KEY:'test-placeholder'});assert.equal(response.status,413)});
test('unknown routes and invalid JSON return bounded errors',async()=>{assert.equal((await api(new Request('https://app.example/api/other',{method:'POST',body:'{}'}),{})).status,404);assert.equal((await api(new Request('https://app.example/api/review',{method:'POST',body:'malformed'}),{})).status,400)});
