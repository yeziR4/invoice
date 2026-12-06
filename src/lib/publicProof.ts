import {BaseError, ContractFunctionRevertedError, createPublicClient, decodeEventLog, formatUnits, http, keccak256, parseAbi, toBytes, type Abi, type Address, type Hex} from 'viem';
import {sepolia} from 'viem/chains';
import {normalize} from 'viem/ens';
import {assertInnerSuccess, readInnerOutcomes} from '@bloxchain/sdk';
import deployment from '../../deployments/sepolia.json';
import mandate from '../contracts/InvoicePayments.json';

export const proofDeployment=deployment;
export const proofRpc='https://ethereum-sepolia-rpc.publicnode.com';
export const sourceUrl='https://github.com/yeziR4/invoiceguard';
export const publicSourceReady=false;
export type ProofCheck={title:string;detail:string;kind:'transaction'|'state'|'simulation';hash?:string};
export type PublicProof={block:string;balance:string;checks:ProofCheck[]};
const tokenAbi=parseAbi(['function balanceOf(address) view returns(uint256)','event Transfer(address indexed from,address indexed to,uint256 value)']);
const same=(a:unknown,b:unknown)=>String(a).toLowerCase()===String(b).toLowerCase();
function requireProof(condition:unknown,message:string):asserts condition {if(!condition)throw new Error(message)}

/** Public RPC reads only. No wallet, signing client, state overrides or transaction sends. */
export async function readPublicProof():Promise<PublicProof>{
 const client=createPublicClient({chain:sepolia,transport:http(proofRpc,{timeout:20000,retryCount:1})});
 requireProof(await client.getChainId()===sepolia.id,'RPC is not Ethereum Sepolia.');
 const block=await client.getBlock();
 const account=deployment.governedAccount as Address, address=deployment.invoicePayments as Address;
 const recipient=deployment.owner as Address;
 const read=(functionName:string,args:unknown[]=[])=>client.readContract({address,abi:mandate.abi as Abi,functionName,args,blockNumber:block.number});
 const [governed,reviewer,token,auto,per,daily,balance,resolved]=await Promise.all([
  read('governedAccount'),read('reviewer'),read('token'),read('autonomousLimit'),read('perPaymentLimit'),read('dailyLimit'),
  client.readContract({address:deployment.demoToken as Address,abi:tokenAbi,functionName:'balanceOf',args:[address],blockNumber:block.number}),
  client.getEnsAddress({name:normalize(deployment.ensIdentity.name),blockNumber:block.number}),
 ]);
 requireProof(same(governed,account)&&same(reviewer,deployment.mandateConfiguration.reviewer)&&same(token,deployment.demoToken),'Mandate account, reviewer or token binding differs from the published deployment.');
 requireProof(auto===250_000_000n&&per===1_500_000_000n&&daily===2_500_000_000n,'Mandate limits differ from the published policy.');
 requireProof(same(resolved,recipient),'ENS name no longer resolves to the published recipient.');
 const checks:ProofCheck[]=[
  {title:'Mandate bindings and limits',detail:'Account, independent reviewer and token match. Limits: 250 automatic / 1,500 per payment / 2,500 per day (igUSD).',kind:'state'},
  {title:'ENSv2 identity resolves',detail:`${deployment.ensIdentity.name} → ${resolved}. Resolution identifies a recipient; it does not grant payment authority.`,kind:'state'},
 ];
 const payments=[deployment.permittedPayment,deployment.reviewerApprovedPayment];
 const verified=await Promise.all(payments.map(async payment=>{
  const receipt=await client.getTransactionReceipt({hash:payment.transactionHash as Hex});
  requireProof(receipt.status==='success','Published payment receipt reverted.');
  assertInnerSuccess(receipt,{address:account,abi:mandate.abi});
  requireProof(readInnerOutcomes(receipt,{address:account}).some(o=>o.statusName==='COMPLETED'),'Payment has no completed Bloxchain execution.');
  const amount=BigInt(payment.amountIGUSD)*1_000_000n;
  const paid=receipt.logs.some(log=>{if(!same(log.address,address))return false;try{const event=decodeEventLog({abi:mandate.abi,data:log.data,topics:log.topics});const args=event.args as unknown as {invoiceId:Hex;vendor:Address;amount:bigint};return event.eventName==='InvoicePaid'&&same(args.invoiceId,payment.invoiceHash)&&same(args.vendor,recipient)&&args.amount===amount}catch{return false}});
  const moved=receipt.logs.some(log=>{if(!same(log.address,token))return false;try{const event=decodeEventLog({abi:tokenAbi,data:log.data,topics:log.topics});return event.eventName==='Transfer'&&same(event.args.from,address)&&same(event.args.to,recipient)&&event.args.value===amount}catch{return false}});
  requireProof(paid&&moved,'Payment or exact token-transfer event is missing.');
  requireProof(await read('paidInvoices',[payment.invoiceHash])===true,'Invoice is not marked paid.');
  return {title:`${payment.invoiceId}: ${payment.amountIGUSD} igUSD paid`,detail:'Mined Sepolia transaction: inner COMPLETED, exact InvoicePaid event, token transfer and paid-ID state verified.',kind:'transaction' as const,hash:payment.transactionHash};
 }));
 checks.push(...verified);
 const large=deployment.reviewerApprovedPayment;
 const approval=await client.getTransactionReceipt({hash:large.approvalTransactionHash as Hex});
 const commitment=await read('invoiceCommitment',[large.invoiceHash,recipient,840_000_000n]);
 const approved=approval.logs.some(log=>{if(!same(log.address,address))return false;try{const event=decodeEventLog({abi:mandate.abi,data:log.data,topics:log.topics});const args=event.args as unknown as {commitment:Hex;reviewer:Address};return event.eventName==='InvoiceApproved'&&same(args.commitment,commitment)&&same(args.reviewer,reviewer)}catch{return false}});
 requireProof(approval.status==='success'&&approved&&approval.blockNumber<BigInt(large.blockNumber),'Exact reviewer approval before payment could not be verified.');
 requireProof(await read('approvals',[commitment])===false,'Consumed invoice approval is unexpectedly active.');
 checks.push({title:'840 igUSD approval was exact and consumed',detail:'Independent reviewer approved the invoice commitment before payment. That approval is no longer active.',kind:'transaction',hash:large.approvalTransactionHash});
 const freshId=keccak256(toBytes(`invoiceguard-public-proof-${block.number}`));
 const expectRevert=async(title:string,invoiceId:Hex,vendor:Address,amount:bigint,expected:string)=>{
  try{await client.simulateContract({address,abi:mandate.abi as Abi,functionName:'payInvoice',args:[invoiceId,vendor,amount],account,blockNumber:block.number});}
  catch(error){
   const revert=error instanceof BaseError?error.walk(e=>e instanceof ContractFunctionRevertedError):undefined;
   requireProof(revert instanceof ContractFunctionRevertedError&&revert.data?.errorName===expected,`${title}: expected ${expected}; got ${error instanceof Error?error.message.slice(0,180):'an unknown RPC error'}.`);
   return {title,detail:`Deployed contract returned ${expected} in a read-only eth_call. No transaction was broadcast and no gas was spent.`,kind:'simulation' as const};
  }
  throw new Error(`${title}: deployed contract unexpectedly allowed the simulation.`);
 };
 checks.push(...await Promise.all([
  expectRevert('Unknown recipient rejected',freshId,'0x000000000000000000000000000000000000dEaD',100_000_000n,'VendorNotApproved'),
  expectRevert('Large invoice without approval rejected',freshId,recipient,840_000_000n,'HumanApprovalRequired'),
  expectRevert('Duplicate invoice rejected',deployment.permittedPayment.invoiceHash as Hex,recipient,100_000_000n,'InvoiceAlreadyPaid'),
 ]));
 return {block:String(block.number),balance:formatUnits(balance,6),checks};
}
