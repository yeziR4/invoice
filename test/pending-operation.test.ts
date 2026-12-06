import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {SignedOperation} from '../src/lib/bloxchain';
import {encodeAbiParameters,parseAbiParameters,keccak256,toBytes,toFunctionSelector} from 'viem';
import {encodePending,decodePending,pendingPaymentDetails} from '../src/lib/pendingOperation';
const address='0x0000000000000000000000000000000000000001';
const operation={kind:'guard',account:address,target:address,owner:address,broadcaster:address,chainId:11155111,expiresAt:2000000,signed:{signature:'0xabcdef',params:{deadline:2000n,nonce:1n}}} as SignedOperation;
test('signed request survives storage with bigint fields and invoice association intact',()=>{const value={operation,invoiceId:'INV-123'};assert.deepEqual(decodePending(encodePending(value),1000000),value)});
test('expired, malformed, and mismatched-deadline requests are discarded',()=>{assert.equal(decodePending(encodePending({operation,invoiceId:null}),2000000),null);assert.equal(decodePending('broken'),null);assert.equal(decodePending(encodePending({operation:{...operation,expiresAt:2100000},invoiceId:null}),1000000),null);assert.equal(decodePending(encodePending({operation:{...operation,broadcaster:'wrong'},invoiceId:null}),1000000),null)});
test('pending payment summary displays the exact signed amount and recipient, with a matching invoice label',()=>{
 const invoiceHash=keccak256(toBytes('ig-demo-002'));
 const payment={...operation,kind:'payment',signed:{...operation.signed,txRecord:{params:{executionSelector:toFunctionSelector('payInvoice(bytes32,address,uint256)'),executionParams:encodeAbiParameters(parseAbiParameters('bytes32,address,uint256'),[invoiceHash,address,840_000_000n])}}}} as SignedOperation;
 assert.deepEqual(pendingPaymentDetails(payment,'IG-DEMO-002'),{invoiceId:'IG-DEMO-002',invoiceHash,recipient:address,amount:'840'});
 assert.equal(pendingPaymentDetails(payment,'a different invoice')?.invoiceId,undefined);
 assert.equal(pendingPaymentDetails(operation,'IG-DEMO-002'),null);
});
