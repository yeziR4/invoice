import {createPublicClient,http,encodeFunctionData,encodeAbiParameters,parseAbiParameters,keccak256,type Address,type Hex,type PublicClient} from 'viem';
import {basicAccountAbi} from '@bloxchain/sdk/abi/BasicAccount';
import {GuardController,MAX_TX_GAS,assertUnderMaxTxGas} from '@bloxchain/sdk';
import verifierArtifact from '../contracts/ExecutionVerifier.json';
import simulator from '../contracts/AtomicExecutionSimulator.json';
import {affordableFees} from './fees';
import type {BloxContext,SignedOperation} from './bloxchain';

const paramsType=parseAbiParameters('(address requester,address target,uint256 value,uint256 gasLimit,bytes32 operationType,bytes4 executionSelector,bytes executionParams)');
const callsType=parseAbiParameters('(address target,uint256 value,bytes callData)[]');
export const verifierAbi=verifierArtifact.abi;

export async function validateVerifier(client:PublicClient,verifier:Address,account:Address){
 const [code,boundAccount]=await Promise.all([client.getCode({address:verifier}),client.readContract({address:verifier,abi:verifierAbi,functionName:'governedAccount'})]);
 if(!code||String(boundAccount).toLowerCase()!==account.toLowerCase())throw new Error('Execution verifier is not bound to this governed account.');
 let expected=verifierArtifact.deployedBytecode.slice(2).toLowerCase();
 for(const refs of Object.values(verifierArtifact.immutableReferences))for(const {start,length} of refs)expected=expected.slice(0,start*2)+account.slice(2).toLowerCase().padStart(length*2,'0')+expected.slice((start+length)*2);
 if(code.slice(2).toLowerCase()!==expected)throw new Error('Execution verifier code does not match the published read-only contract and bound account.');
}
export async function nextRecordId(ctx:BloxContext){
 const reader=new GuardController(ctx.client,ctx.wallet,ctx.account,ctx.chain);
 const exists=async(id:bigint)=>(await reader.getTransactionHistory(id,id)).length>0;
 let low=0n,high=1n;
 while(await exists(high)){low=high;high*=2n;if(high>2n**64n)throw new Error('Could not bound the account transaction counter.');}
 while(high-low>1n){const mid=(low+high)/2n;if(await exists(mid))low=mid;else high=mid;}
 return high;
}
export async function atomicOperationCalls(ctx:BloxContext,operation:SignedOperation){
 if(!ctx.verifier||operation.verifier?.toLowerCase()!==ctx.verifier.toLowerCase())throw new Error('Sign a fresh request bound to the configured execution verifier.');
 await validateVerifier(ctx.client,ctx.verifier,ctx.account);
 const txId=await nextRecordId(ctx);
 const functionName=operation.kind==='guard'?'guardConfigBatchRequestAndApprove':operation.kind==='payment'?'requestAndApproveExecution':'roleConfigBatchRequestAndApprove';
 const paramsHash=keccak256(encodeAbiParameters(paramsType,[operation.signed.txRecord.params]));
 return [{to:ctx.account,data:encodeFunctionData({abi:basicAccountAbi,functionName,args:[operation.signed]}),value:0n},{to:ctx.verifier,data:encodeFunctionData({abi:verifierAbi,functionName:'assertCompleted',args:[txId,paramsHash]}),value:0n}];
}
export function encodeAtomicSimulation(calls:{to:Address;data:Hex;value:bigint}[]){
 return encodeFunctionData({abi:simulator.abi,functionName:'execute',args:['0x0100000000000000000000000000000000000000000000000000000000000000',encodeAbiParameters(callsType,[calls.map(c=>({target:c.to,value:c.value,callData:c.data}))])]});
}
export async function simulateAtomicOperation(ctx:BloxContext,sender:Address,calls:Awaited<ReturnType<typeof atomicOperationCalls>>){
 // State overrides give an ordinary EOA the same atomic call semantics during this
 // read-only preview, even when MetaMask will upgrade it only at confirmation time.
 const client=ctx.chain.id===11155111?createPublicClient({chain:ctx.chain,transport:http('https://ethereum-sepolia-rpc.publicnode.com',{timeout:15000,retryCount:1})}):ctx.client;
 const request={account:sender,to:sender,data:encodeAtomicSimulation(calls),stateOverride:[{address:sender,code:simulator.deployedBytecode as Hex}]};
 const estimate=await client.estimateGas(request);
 if(estimate<=0n)throw new Error('Atomic execution could not be estimated. No wallet transaction was requested.');
 const gas=(estimate*125n+99n)/100n+50_000n;
 assertUnderMaxTxGas(gas,'Atomic verified execution',ctx.chain.id===11155111?100_000_000n:MAX_TX_GAS);
 await client.call({...request,gas});
 await affordableFees(client,sender,gas);
 return gas;
}
export async function submitAtomicOperation(ctx:BloxContext,operation:SignedOperation,sender:Address){
 const calls=await atomicOperationCalls(ctx,operation);
 await simulateAtomicOperation(ctx,sender,calls);
 // Never fall back to separate transactions: the second call must roll back the first
 // if its ledger record is FAILED, mismatched, or unavailable to the read-only verifier.
 const batch=await ctx.wallet.sendCalls({account:sender,chain:ctx.chain,calls,forceAtomic:true,experimental_fallback:false});
 const status=await ctx.wallet.waitForCallsStatus({id:batch.id,throwOnFailure:true,timeout:180000});
 if(!status.atomic||status.status!=='success'||status.receipts?.length!==1)throw new Error('Wallet did not confirm a single successful atomic transaction. Check the batch before retrying.');
 return ctx.client.waitForTransactionReceipt({hash:status.receipts[0].transactionHash});
}
