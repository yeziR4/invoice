import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sepolia} from 'viem/chains';
import {estimateSignedOperationGas,submitSignedOperation,type BloxContext,type SignedOperation} from '../src/lib/bloxchain';
const owner='0x1111111111111111111111111111111111111111';
const broadcaster='0x2222222222222222222222222222222222222222';
const account='0x3333333333333333333333333333333333333333';
const operation={kind:'guard',account,target:account,owner,broadcaster,chainId:11155111,expiresAt:Date.now()+3600000,signed:{params:{signer:owner,nonce:0n}}} as SignedOperation;
function fixture(estimate=5_706_412n){
 const calls:{estimate?:any;simulation?:any;sent:boolean}={sent:false};
 const client={getCode:async()=>undefined,readContract:async()=>0n,estimateContractGas:async(request:unknown)=>{calls.estimate=request;return estimate},simulateContract:async(request:unknown)=>{calls.simulation=request;return {} }};
 const wallet={account:{address:broadcaster,type:'json-rpc'},writeContract:async()=>{calls.sent=true;throw Error('Must not send')}};
 const ctx={client,wallet,chain:sepolia,account,owner,broadcaster} as unknown as BloxContext;
 return {ctx,calls};
}
test('live-sized Sepolia guard request gets the complete estimated envelope and exact-limit simulation',async()=>{
 const {ctx,calls}=fixture();const gas=await estimateSignedOperationGas(ctx,operation,broadcaster);
 assert.ok(gas>5_706_412n&&gas<8_000_000n);
 assert.equal(calls.estimate.account,broadcaster);assert.equal(calls.estimate.address,account);assert.equal(calls.estimate.functionName,'guardConfigBatchRequestAndApprove');assert.deepEqual(calls.estimate.args,[operation.signed]);
 assert.deepEqual(calls.simulation,{...calls.estimate,gas});assert.equal(calls.sent,false);
});
test('estimation or exact-limit simulation failure stops before any wallet submission',async()=>{
 for(const method of ['estimateContractGas','simulateContract'] as const){const {ctx,calls}=fixture();ctx.client[method]=async()=>{throw Error('Preflight failed')};await assert.rejects(submitSignedOperation(ctx,operation),/Preflight failed/);assert.equal(calls.sent,false)}
});
test('invalid and over-cap estimates fail closed, using the official Sepolia gas overlay',async()=>{
 for(const estimate of [0n,100_000_000n]){const {ctx,calls}=fixture(estimate);await assert.rejects(estimateSignedOperationGas(ctx,operation,broadcaster));assert.equal(calls.simulation,undefined);assert.equal(calls.sent,false)}
 const {ctx}=fixture(20_000_000n);assert.ok(await estimateSignedOperationGas(ctx,operation,broadcaster)>16_777_216n);
});

test('smart-account broadcaster and consumed signatures stop before estimation or wallet submission',async()=>{
 for(const variant of ['delegated','consumed']){const {ctx,calls}=fixture();if(variant==='delegated')ctx.client.getCode=async()=>('0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b' as const);else ctx.client.readContract=async()=>1n as any;await assert.rejects(submitSignedOperation(ctx,operation),variant==='delegated'?/standard-account mode/:/already been used/);assert.equal(calls.estimate,undefined);assert.equal(calls.sent,false)}
});
