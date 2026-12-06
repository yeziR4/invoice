import {isAddress,decodeAbiParameters,parseAbiParameters,formatUnits,keccak256,toBytes,toFunctionSelector} from 'viem';
import type {SignedOperation} from './bloxchain';

export type PendingRequest={operation:SignedOperation;invoiceId:string|null};
export const pendingStorageKey='ig:pending:v1';
/** Render the signed values, never the currently selected invoice draft. */
export function pendingPaymentDetails(operation:SignedOperation,invoiceId?:string|null){
 if(operation.kind!=='payment')return null;
 try{
  const params=operation.signed.txRecord.params;
  if(params.executionSelector.toLowerCase()!==toFunctionSelector('payInvoice(bytes32,address,uint256)').toLowerCase())return null;
  const [invoiceHash,recipient,amount]=decodeAbiParameters(parseAbiParameters('bytes32,address,uint256'),params.executionParams);
  const label=invoiceId&&keccak256(toBytes(invoiceId.trim().toLowerCase()))===invoiceHash?invoiceId:undefined;
  return {invoiceId:label,invoiceHash,recipient,amount:formatUnits(amount,6)};
 }catch{return null}
}
// Tab-scoped storage retains a signed request through a refresh, without putting it in
// permanent browser storage, URLs, telemetry, or a server. Contract signatures expire.
export function encodePending(value:PendingRequest){return JSON.stringify(value,(_key,value)=>typeof value==='bigint'?{$igBigInt:value.toString()}:value)}
export function decodePending(raw:string|null,now=Date.now()):PendingRequest|null{
 try{
  if(!raw)return null;
  const value=JSON.parse(raw,(_key,value)=>value&&typeof value==='object'&&Object.keys(value).length===1&&typeof value.$igBigInt==='string'?BigInt(value.$igBigInt):value) as PendingRequest;
  const op=value.operation;
  if(!op||!['guard','roles','payment','verifier'].includes(op.kind)||![op.account,op.target,op.owner,op.broadcaster].every(a=>typeof a==='string'&&isAddress(a))||op.chainId!==11155111||!Number.isFinite(op.expiresAt)||op.expiresAt<=now||!/^0x[0-9a-f]+$/i.test(op.signed?.signature)||Number(op.signed.params.deadline)*1000!==op.expiresAt)return null;
  if(value.invoiceId!==null&&typeof value.invoiceId!=='string')return null;
  return value;
 }catch{return null}
}
export function restorePending(){try{return decodePending(sessionStorage.getItem(pendingStorageKey))}catch{return null}}
export function persistPending(value:PendingRequest|null){try{if(value)sessionStorage.setItem(pendingStorageKey,encodePending(value));else sessionStorage.removeItem(pendingStorageKey)}catch{/* storage may be unavailable */}}
