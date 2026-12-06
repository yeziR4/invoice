import { BasicFactory, SecureOwnable, GuardController, RuntimeRBAC, MetaTransactionSigner,
  EngineBlox, TxAction, GuardConfigActionType, RoleConfigActionType,
  GUARD_CONTROLLER_FUNCTION_SELECTORS as GC, GUARD_CONTROLLER_OPERATION_TYPES as GO,
  RUNTIME_RBAC_FUNCTION_SELECTORS as RC, RUNTIME_RBAC_OPERATION_TYPES as RO,
  guardConfigBatchExecutionParams, roleConfigBatchExecutionParams,
  encodeRegisterFunction, encodeAddTargetToWhitelist, encodeAddFunctionToRole,
  encodeRemoveFunctionFromRole, encodeCreateRole, encodeAddWallet, encodeRevokeWallet, resolveHandlerForSelectors, resolveOfficialNetwork,
  assertNetworkIsOfficial, getOfficialBasicMint, basicFactorySendGasLimit, assertOwnedAccount,
  assertInnerSuccess, readInnerOutcomes,
  MAX_TX_GAS, assertUnderMaxTxGas,
} from '@bloxchain/sdk';
import {basicAccountAbi} from '@bloxchain/sdk/abi/BasicAccount';
import official from '@bloxchain/contracts/official-deployed-addresses.json';
import {encodeFunctionData, toFunctionSelector, keccak256, toBytes, type Address, type Hex, type Chain, type PublicClient, type WalletClient} from 'viem';
import mandate from '../contracts/InvoicePayments.json';
import {affordableFees} from './fees';
import {submitAtomicOperation,validateVerifier} from './atomicExecution';

export const PAY_SIGNATURE='payInvoice(bytes32,address,uint256)';
export const PAY_SELECTOR=toFunctionSelector(PAY_SIGNATURE);
export const PAY_OPERATION=keccak256(toBytes('INVOICEGUARD_PAYMENT'));
const catalog=official as unknown as Parameters<typeof resolveOfficialNetwork>[0];
export const SEPOLIA_CATALOG=resolveOfficialNetwork(catalog,11155111);
assertNetworkIsOfficial(SEPOLIA_CATALOG);
export const officialMint=getOfficialBasicMint(SEPOLIA_CATALOG);
export type SignedOperation={kind:'guard'|'roles'|'payment'|'verifier';verifier?:Address;signed:Awaited<ReturnType<MetaTransactionSigner['signMetaTransactionWithWallet']>>;account:Address;target:Address;chainId:number;owner:Address;broadcaster:Address;expiresAt:number};
export type BloxContext={verifier?:Address;client:PublicClient;wallet:WalletClient;chain:Chain;account:Address;owner:Address;broadcaster:Address;guardDefinitions:Address;roleDefinitions:Address};
export class SignatureConsumedError extends Error{constructor(){super('This signature has already been used on-chain, including by a failed inner operation. Discard it and sign a fresh request as owner.');this.name='SignatureConsumedError'}}
export class BroadcasterAccountError extends Error{constructor(){super('Use standard-account mode for the broadcaster. In MetaMask: account menu → Account details → Smart account → turn off Sepolia, then confirm. Smart-account batching can replace the required gas limit. No transaction was requested.');this.name='BroadcasterAccountError'}}
export async function assertDirectBroadcaster(ctx:BloxContext,sender:Address){
  const code=await ctx.client.getCode({address:sender});
  if(code&&code!=='0x')throw new BroadcasterAccountError();
}
export async function mintGovernedAccount(client:PublicClient,wallet:WalletClient,chain:Chain,owner:Address,broadcaster:Address,recovery:Address,onFeeQuote?:(maximumFee:bigint)=>void){
  if(new Set([owner,broadcaster,recovery].map(a=>a.toLowerCase())).size!==3) throw new Error('Use three distinct owner, broadcaster, and recovery wallets.');
  const network=resolveOfficialNetwork(catalog,chain.id); assertNetworkIsOfficial(network);
  const gasLimit=basicFactorySendGasLimit(network);
  const fees=await affordableFees(client,owner,gasLimit);
  onFeeQuote?.(fees.maximumFee);
  // SDK 2.0.2 exposes the EIP-1559 max fee as options.gasPrice. It clamps its own priority fee
  // to that cap. Preserve its strict simulation and the full official gas limit.
  const factory=new BasicFactory(client,wallet,getOfficialBasicMint(network).factory,chain,gasLimit);
  const tx=await factory.cloneBlox({initialOwner:owner,broadcaster,recovery,timeLockPeriodSec:86400n},{from:owner,gasPrice:fees.maxFeePerGas});
  const receipt=await tx.wait();
  if(receipt.status!=='success')throw new Error('Governed account deployment reverted.');
  const account=factory.cloneAddressFromReceipt(receipt); if(!account)throw new Error('Factory did not emit a clone address.');
  await assertOwnedAccount(client,account,owner);
  return {account,hash:tx.hash};
}
export async function inspectAccount(client:PublicClient,wallet:WalletClient,chain:Chain,account:Address){
  const ownable=new SecureOwnable(client,wallet,account,chain);
  const [owner,broadcasters,timeLock]=await Promise.all([ownable.owner(),ownable.getBroadcasters(),ownable.getTimeLockPeriodSec()]);
  const broadcaster=broadcasters[0]; if(!broadcaster)throw new Error('No broadcaster found on this account.');
  await assertOwnedAccount(client,account,owner);
  // Factory lineage is checked on official networks; custom local networks are tests only.
  if(chain.id===11155111){const factory=new BasicFactory(client,wallet,officialMint.factory,chain);if(!await factory.isClone(account))throw new Error('This address was not minted by the current official BasicFactory.');}
  return {owner,broadcaster,timeLock};
}
async function sign(ctx:BloxContext,kind:SignedOperation['kind'],handler:Hex,selector:Hex,operation:Hex,params:Hex,target:Address,gasLimit:bigint){
  const signer=ctx.wallet.account?.address??(await ctx.wallet.getAddresses())[0];
  if(!signer)throw new Error('Choose the owner account first.');
  if(signer.toLowerCase()!==ctx.owner.toLowerCase())throw new Error('Connect the governed account owner to sign this operation.');
  const guard=new GuardController(ctx.client,ctx.wallet,ctx.account,ctx.chain);
  const meta=await guard.createMetaTxParams(ctx.account,handler,TxAction.SIGN_META_REQUEST_AND_APPROVE,3600n,0n,signer);
  const unsigned=await guard.generateUnsignedMetaTransactionForNew(signer,target,0n,gasLimit,operation,selector,params,meta);
  const signed=await new MetaTransactionSigner(ctx.client,ctx.wallet,ctx.account,ctx.chain).signMetaTransactionWithWallet(unsigned);
  return {kind,signed,verifier:ctx.verifier,account:ctx.account,target,chainId:ctx.chain.id,owner:ctx.owner,broadcaster:ctx.broadcaster,expiresAt:Number(signed.params.deadline)*1000} satisfies SignedOperation;
}
export const VERIFIER_ROLE_NAME='INVOICEGUARD_RECEIPT_READER';
export const VERIFIER_ROLE=keccak256(toBytes(VERIFIER_ROLE_NAME));
export async function signVerifierAccess(ctx:BloxContext){
 if(!ctx.verifier)throw new Error('Deploy the execution verifier first.');
 await validateVerifier(ctx.client,ctx.verifier,ctx.account);
 const reader=new GuardController(ctx.client,ctx.wallet,ctx.account,ctx.chain);
 const actions=[];
 let exists=true;try{await reader.getRole(VERIFIER_ROLE)}catch{exists=false}
 if(!exists)actions.push({actionType:RoleConfigActionType.CREATE_ROLE,data:encodeCreateRole(ctx.client,ctx.roleDefinitions,VERIFIER_ROLE_NAME,1n)});
 const wallets=exists?await reader.getAuthorizedWallets(VERIFIER_ROLE):[];
 if(wallets.some(w=>w.toLowerCase()===ctx.verifier!.toLowerCase()))return null;
 for(const wallet of wallets)actions.push({actionType:RoleConfigActionType.REVOKE_WALLET,data:encodeRevokeWallet(ctx.client,ctx.roleDefinitions,VERIFIER_ROLE,wallet)});
 actions.push({actionType:RoleConfigActionType.ADD_WALLET,data:encodeAddWallet(ctx.client,ctx.roleDefinitions,VERIFIER_ROLE,ctx.verifier)});
 return sign(ctx,'verifier',RC.ROLE_CONFIG_BATCH_META_SELECTOR,RC.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR,RO.ROLE_CONFIG_BATCH,roleConfigBatchExecutionParams(ctx.client,ctx.roleDefinitions,actions),ctx.account,12_000_000n);
}
export async function signGuardConfiguration(ctx:BloxContext,target:Address){
  const guard=new GuardController(ctx.client,ctx.wallet,ctx.account,ctx.chain);
  const actions=[];
  try {await guard.getFunctionSchema(PAY_SELECTOR);}catch {
    actions.push({actionType:GuardConfigActionType.REGISTER_FUNCTION,data:encodeRegisterFunction(ctx.client,ctx.guardDefinitions,PAY_SIGNATURE,'INVOICEGUARD_PAYMENT',[TxAction.SIGN_META_REQUEST_AND_APPROVE,TxAction.EXECUTE_META_REQUEST_AND_APPROVE])});
  }
  let targets:Address[]=[];try{targets=await guard.getFunctionWhitelistTargets(PAY_SELECTOR)}catch{/* schema may not exist yet */}
  if(!targets.some(a=>a.toLowerCase()===target.toLowerCase()))actions.push({actionType:GuardConfigActionType.ADD_TARGET_TO_WHITELIST,data:encodeAddTargetToWhitelist(ctx.client,ctx.guardDefinitions,PAY_SELECTOR,target)});
  if(!actions.length)return null;
  return sign(ctx,'guard',GC.GUARD_CONFIG_BATCH_META_SELECTOR,GC.GUARD_CONFIG_BATCH_EXECUTE_SELECTOR,GO.CONTROLLER_CONFIG_BATCH,guardConfigBatchExecutionParams(ctx.client,ctx.guardDefinitions,actions),ctx.account,12_000_000n);
}
export async function signRoleConfiguration(ctx:BloxContext){
  const guard=new GuardController(ctx.client,ctx.wallet,ctx.account,ctx.chain);
  const actions=[];
  for(const [role,action] of [[EngineBlox.OWNER_ROLE,TxAction.SIGN_META_REQUEST_AND_APPROVE],[EngineBlox.BROADCASTER_ROLE,TxAction.EXECUTE_META_REQUEST_AND_APPROVE]] as const){
    const existing=(await guard.getActiveRolePermissions(role)).find(p=>p.functionSelector.toLowerCase()===PAY_SELECTOR.toLowerCase());
    const bitmap=1<<action;
    if(existing&&Number(existing.grantedActionsBitmap)===bitmap)continue;
    if(existing)actions.push({actionType:RoleConfigActionType.REMOVE_FUNCTION_FROM_ROLE,data:encodeRemoveFunctionFromRole(ctx.client,ctx.roleDefinitions,role,PAY_SELECTOR)});
    actions.push({actionType:RoleConfigActionType.ADD_FUNCTION_TO_ROLE,data:encodeAddFunctionToRole(ctx.client,ctx.roleDefinitions,role,{functionSelector:PAY_SELECTOR,grantedActionsBitmap:bitmap,handlerForSelectors:await resolveHandlerForSelectors(guard,PAY_SELECTOR)})});
  }
  if(!actions.length)return null;
  return sign(ctx,'roles',RC.ROLE_CONFIG_BATCH_META_SELECTOR,RC.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR,RO.ROLE_CONFIG_BATCH,roleConfigBatchExecutionParams(ctx.client,ctx.roleDefinitions,actions),ctx.account,12_000_000n);
}
export function signPayment(ctx:BloxContext,target:Address,id:Hex,vendor:Address,amount:bigint){
  const data=encodeFunctionData({abi:mandate.abi,functionName:'payInvoice',args:[id,vendor,amount]});
  return sign(ctx,'payment',GC.REQUEST_AND_APPROVE_EXECUTION_SELECTOR,PAY_SELECTOR,PAY_OPERATION,`0x${data.slice(10)}` as Hex,target,2_000_000n);
}
export async function estimateSignedOperationGas(ctx:BloxContext,operation:SignedOperation,sender:Address){
  const functionName=operation.kind==='guard'?'guardConfigBatchRequestAndApprove':operation.kind==='roles'?'roleConfigBatchRequestAndApprove':'requestAndApproveExecution';
  // Price the complete outer call on this deployed account, not just the signed inner
  // execution gas. Official Sepolia clones have different costs from local templates.
  const estimate=await ctx.client.estimateContractGas({account:sender,address:ctx.account,abi:basicAccountAbi,functionName,args:[operation.signed]});
  if(estimate<=0n)throw new Error('Could not estimate the signed operation. No transaction was requested.');
  const padded=(estimate*125n+99n)/100n+50_000n;
  const cap=ctx.chain.id===11155111?BigInt(SEPOLIA_CATALOG.gas?.BasicFactory?.maxTxGas??MAX_TX_GAS):MAX_TX_GAS;
  assertUnderMaxTxGas(padded,'Signed operation with execution headroom',cap);
  // Simulate again with the exact send limit; an unbounded eth_call can succeed even
  // when a lower explicit transaction limit would fail in the wallet or on-chain.
  await ctx.client.simulateContract({account:sender,address:ctx.account,abi:basicAccountAbi,functionName,args:[operation.signed],gas:padded});
  return padded;
}
export async function submitSignedOperation(ctx:BloxContext,operation:SignedOperation){
  const sender=ctx.wallet.account?.address??(await ctx.wallet.getAddresses())[0];
  if(!sender)throw new Error('Choose the broadcaster account first.');
  if(operation.expiresAt<=Date.now())throw new Error('This signature expired. Discard it and sign again as owner.');
  if(sender.toLowerCase()!==ctx.broadcaster.toLowerCase())throw new Error('Switch to the independent broadcaster wallet to submit.');
  if(operation.chainId!==ctx.chain.id||operation.account.toLowerCase()!==ctx.account.toLowerCase())throw new Error('Signed operation belongs to another account or chain.');
  const guard=new GuardController(ctx.client,ctx.wallet,ctx.account,ctx.chain);
  const nonce=await guard.getSignerNonce(operation.signed.params.signer);
  if(nonce!==operation.signed.params.nonce)throw new SignatureConsumedError();
  // The current UI sends direct JSON-RPC wallet transactions. MetaMask's EIP-7702
  // batching can replace the explicit gas envelope, allowing a caught inner OOG to
  // look successful. Block that unsupported sender path before asking for a send.
  if(!ctx.verifier)await assertDirectBroadcaster(ctx,sender);
  const sendDirect=async()=>{
  const gas=await estimateSignedOperationGas(ctx,operation,sender);
  const fees=await affordableFees(ctx.client,sender,gas);
  const options={from:sender,gas,gasPrice:fees.maxFeePerGas};
  const result=operation.kind==='guard'?await guard.guardConfigBatchRequestAndApprove(operation.signed,options):(operation.kind==='roles'||operation.kind==='verifier')?await new RuntimeRBAC(ctx.client,ctx.wallet,ctx.account,ctx.chain).roleConfigBatchRequestAndApprove(operation.signed,options):await guard.requestAndApproveExecution(operation.signed,options);
  return result.wait();
  };
  const receipt=ctx.verifier?await submitAtomicOperation(ctx,operation,sender):await sendDirect();
  if(receipt.status!=='success')throw new Error('The outer transaction reverted.');
  assertInnerSuccess(receipt,{address:ctx.account,abi:mandate.abi});
  if(!readInnerOutcomes(receipt,{address:ctx.account}).some(o=>o.statusName==='COMPLETED'))throw new Error('No completed Bloxchain operation found in the receipt.');
  if(operation.kind==='payment') {
    // A successful outer Bloxchain receipt alone never proves a payment happened.
    const paidTopic=keccak256(toBytes('InvoicePaid(bytes32,address,uint256,bytes32)'));
    if(!receipt.logs.some(l=>l.address.toLowerCase()===operation.target.toLowerCase()&&l.topics[0]===paidTopic))throw new Error('InvoicePayments did not emit InvoicePaid.');
  }
  return receipt;
}
