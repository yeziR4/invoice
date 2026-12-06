import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn, type ChildProcess} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createPublicClient,createWalletClient,defineChain,http,custom,toHex,keccak256,toBytes,type Address,type Hex,type EIP1193Provider} from 'viem';
import {mnemonicToAccount} from 'viem/accounts';
import {BasicFactory} from '@bloxchain/sdk';
import {signGuardConfiguration,signRoleConfiguration,signPayment,submitSignedOperation,signVerifierAccess,VERIFIER_ROLE,type BloxContext} from '../src/lib/bloxchain';
import mandate from '../src/contracts/InvoicePayments.json';
import token from '../src/contracts/DemoUSD.json';
import {injectedSession} from '../src/lib/injectedWallet';
import verifierArtifact from '../src/contracts/ExecutionVerifier.json';
import simulatorArtifact from '../src/contracts/AtomicExecutionSimulator.json';
import {atomicOperationCalls,encodeAtomicSimulation,nextRecordId,validateVerifier} from '../src/lib/atomicExecution';

const chain=defineChain({id:31337,name:'InvoiceGuard local test',nativeCurrency:{name:'Test Ether',symbol:'ETH',decimals:18},rpcUrls:{default:{http:['http://127.0.0.1:18545']}}});
const client=createPublicClient({chain,transport:http(),pollingInterval:30});
// Public Anvil development mnemonic. Never use these test accounts on a public chain.
const mnemonic='test test test test test test test test test test test junk';
const accounts=Array.from({length:7},(_,addressIndex)=>mnemonicToAccount(mnemonic,{addressIndex}));
const wallets=accounts.map(account=>createWalletClient({chain,transport:http(),account}));
let factory:BasicFactory;
let node:ChildProcess, vault:Address, asset:Address, governed:Address,ctx:BloxContext;
const typedSigningRequests:{address:string;payload:string}[]=[];
function browserProvider(address:Address):EIP1193Provider{return {request:async({method,params}:any)=>{
 if(method==='eth_accounts')return accounts.map(a=>a.address);
 if(method==='eth_signTypedData_v4'){assert.equal(params[0].toLowerCase(),address.toLowerCase());typedSigningRequests.push({address:params[0],payload:params[1]});}
 return client.request({method,params} as any);
}} as EIP1193Provider;}
const id=(s:string)=>keccak256(toBytes(s));
const usd=(n:number)=>BigInt(n)*1_000_000n;
async function receipt(hash:Hex){const r=await client.waitForTransactionReceipt({hash});assert.equal(r.status,'success');return r}
async function deploy(artifact:any,args:any[]=[],bytecode?:Hex){const r=await receipt(await wallets[0].deployContract({abi:artifact.abi,bytecode:bytecode??artifact.bytecode,args,gas:28_000_000n}));assert.ok(r.contractAddress);return r.contractAddress;}
async function write(index:number,address:Address,abi:any,functionName:string,args:any[]){return receipt(await wallets[index].writeContract({address,abi,functionName,args,gas:1_000_000n}));}
async function pay(invoice:string,amount:number,vendor=accounts[3].address){const signed=await signPayment({...ctx,wallet:wallets[0]},vault,id(invoice),vendor,usd(amount));return submitSignedOperation({...ctx,wallet:wallets[1]},signed);}
async function paid(invoice:string){return client.readContract({address:vault,abi:mandate.abi,functionName:'paidInvoices',args:[id(invoice)]})}
function artifact(name:string){return JSON.parse(readFileSync(`node_modules/@bloxchain/contracts/artifacts/${name}.json`,'utf8'));}

before(async()=>{
 node=spawn('node_modules/.bin/anvil',['--host','127.0.0.1','--port','18545','--hardfork','osaka','--gas-limit','100000000','--silent'],{stdio:'ignore'});
 for(let n=0;n<100;n++){try{await client.getChainId();break}catch{await new Promise(r=>setTimeout(r,50));}}
 const libraries:Record<string,Address>={};
 for(const name of ['EngineBlox','GuardControllerDefinitions','RuntimeRBACDefinitions','SecureOwnableDefinitions'])libraries[name]=await deploy(artifact(name));
 const basic=artifact('BasicAccount');let bytecode=basic.bytecode.slice(2);
 for(const refs of Object.values(basic.linkReferences) as any[])for(const [name,positions]of Object.entries(refs) as [string,any[]][])for(const pos of positions){bytecode=bytecode.slice(0,pos.start*2)+libraries[name].slice(2)+bytecode.slice((pos.start+pos.length)*2);}
 const implementation=await deploy(basic,[],`0x${bytecode}`);
 const factoryAddress=await deploy(artifact('BasicFactory'),[implementation]);
 factory=new BasicFactory(client,wallets[0],factoryAddress,chain,40_000_000n);
 const minted=await factory.cloneBlox({initialOwner:accounts[0].address,broadcaster:accounts[1].address,recovery:accounts[2].address,timeLockPeriodSec:86400n},{from:accounts[0].address});
 governed=factory.cloneAddressFromReceipt(await minted.wait())!;assert.ok(governed);
 asset=await deploy(token);
 vault=await deploy(mandate,[governed,accounts[2].address,asset,usd(250),usd(1500),usd(2500)]);
 await write(0,asset,token.abi,'transfer',[vault,usd(10000)]);
 await write(2,vault,mandate.abi,'setVendor',[accounts[3].address,true]);
 ctx={client,wallet:wallets[0],chain,account:governed,owner:accounts[0].address,broadcaster:accounts[1].address,guardDefinitions:libraries.GuardControllerDefinitions,roleDefinitions:libraries.RuntimeRBACDefinitions};
 const browserOwner=await injectedSession(browserProvider(accounts[0].address),chain,accounts[0].address);
 const browserBroadcaster=await injectedSession(browserProvider(accounts[1].address),chain,accounts[1].address);
 const guard=await signGuardConfiguration({...ctx,wallet:browserOwner.wallet},vault);assert.ok(guard);await submitSignedOperation({...ctx,wallet:browserBroadcaster.wallet},guard);
 const roles=await signRoleConfiguration({...ctx,wallet:browserOwner.wallet});assert.ok(roles);await submitSignedOperation({...ctx,wallet:browserBroadcaster.wallet},roles);
}, {timeout:120_000});
after(()=>{node?.kill('SIGTERM')});

test('Bloxchain configuration converges without duplicate grants',async()=>{assert.equal(await signGuardConfiguration(ctx,vault),null);assert.equal(await signRoleConfiguration(ctx),null)});
test('browser-style JSON-RPC wallets sign both guard and role configuration through EIP-712',()=>{assert.equal(typedSigningRequests.length,2);for(const request of typedSigningRequests){assert.equal(request.address.toLowerCase(),accounts[0].address.toLowerCase());const payload=JSON.parse(request.payload);assert.equal(payload.primaryType,'MetaTransaction');assert.equal(payload.domain.verifyingContract.toLowerCase(),governed.toLowerCase());assert.equal(Number(payload.domain.chainId),31337)}});
test('real BasicAccount pays an invoice and emits actual token movement',async()=>{const prior=await client.readContract({address:asset,abi:token.abi,functionName:'balanceOf',args:[accounts[3].address]}) as bigint;await pay('small',180);assert.equal(await paid('small'),true);assert.equal(await client.readContract({address:asset,abi:token.abi,functionName:'balanceOf',args:[accounts[3].address]}),prior+usd(180))});
test('unknown recipient fails inside Bloxchain despite successful outer receipt',async()=>{await assert.rejects(pay('unknown',100,accounts[4].address),/VendorNotApproved/);assert.equal(await paid('unknown'),false)});
test('large payment waits for exact human approval',async()=>{await assert.rejects(pay('large',840),/HumanApprovalRequired/);await write(2,vault,mandate.abi,'approveInvoice',[id('large'),accounts[3].address,usd(840)]);await assert.rejects(pay('large',841),/HumanApprovalRequired/);await pay('large',840);assert.equal(await paid('large'),true)});
test('paid invoice cannot be replayed',async()=>{await assert.rejects(pay('small',180),/InvoiceAlreadyPaid/)});
test('reviewer cannot bypass governed-account-only spending',async()=>{await assert.rejects(client.simulateContract({account:accounts[2],address:vault,abi:mandate.abi,functionName:'payInvoice',args:[id('reviewer-spend'),accounts[3].address,usd(10)]}),/OnlyGovernedAccount/)});
test('governed owner cannot grant itself a recipient approval',async()=>{await assert.rejects(client.simulateContract({account:accounts[0],address:vault,abi:mandate.abi,functionName:'setVendor',args:[accounts[4].address,true]}),/OnlyReviewer/)});
test('per-payment limit rejects even an approved recipient',async()=>{await assert.rejects(pay('too-large',1501),/AmountOutsideMandate/)});
test('daily budget remains enforced after human approval',async()=>{await write(2,vault,mandate.abi,'approveInvoice',[id('daily'),accounts[3].address,usd(1500)]);await assert.rejects(pay('daily',1500),/DailyBudgetExceeded/)});
test('pause blocks payments, unpause restores them',async()=>{await write(2,vault,mandate.abi,'setPaused',[true]);await assert.rejects(pay('paused',10),/PaymentsPaused/);await write(2,vault,mandate.abi,'setPaused',[false]);await pay('unpaused',10)});
test('independent broadcaster is required to submit signed payments',async()=>{const signed=await signPayment(ctx,vault,id('wrong-broadcaster'),accounts[3].address,usd(10));await assert.rejects(submitSignedOperation(ctx,signed),/independent broadcaster/)});
test('reviewer can revoke an unused exact approval',async()=>{await write(2,vault,mandate.abi,'approveInvoice',[id('revoked'),accounts[3].address,usd(300)]);const commitment=await client.readContract({address:vault,abi:mandate.abi,functionName:'invoiceCommitment',args:[id('revoked'),accounts[3].address,usd(300)]});await write(2,vault,mandate.abi,'revokeApproval',[commitment]);await assert.rejects(pay('revoked',300),/HumanApprovalRequired/)});


test('atomic wallet execution bootstraps a read-only checker, configures, pays, and rolls back failed inner work',async()=>{
 const smartBroadcaster=await deploy(simulatorArtifact);
 await client.request({method:'anvil_setBalance' as any,params:[smartBroadcaster,'0xde0b6b3a7640000']} as any);
 const mint=await factory.cloneBlox({initialOwner:accounts[0].address,broadcaster:smartBroadcaster,recovery:accounts[2].address,timeLockPeriodSec:86400n},{from:accounts[0].address});
 const account=factory.cloneAddressFromReceipt(await mint.wait())!;
 const verifier=await deploy(verifierArtifact,[account]);
 const target=await deploy(mandate,[account,accounts[2].address,asset,usd(250),usd(1500),usd(2500)]);
 await write(0,asset,token.abi,'transfer',[target,usd(10000)]);await write(2,target,mandate.abi,'setVendor',[accounts[3].address,true]);
 let submitted=0,lastReceipt:any;
 const provider={request:async({method,params}:any)=>{
  if(method==='eth_chainId')return toHex(chain.id);
  if(method==='eth_accounts')return [smartBroadcaster];
  if(method==='wallet_sendCalls'){
   assert.equal(params[0].atomicRequired,true);assert.equal(params[0].calls.length,2);submitted++;
   const data=encodeAtomicSimulation(params[0].calls.map((c:any)=>({...c,value:BigInt(c.value??0)})));
   const hash=await wallets[1].sendTransaction({to:smartBroadcaster,data,gas:8_000_000n});lastReceipt=await client.waitForTransactionReceipt({hash});return {id:hash};
  }
  if(method==='wallet_getCallsStatus')return {version:'2.0.0',id:params[0].id,chainId:toHex(chain.id),atomic:true,status:lastReceipt.status==='success'?200:500,receipts:[{...lastReceipt,blockNumber:toHex(lastReceipt.blockNumber),gasUsed:toHex(lastReceipt.gasUsed),status:lastReceipt.status==='success'?'0x1':'0x0'}]};
  throw Error('Unexpected wallet RPC '+method);
 }} as EIP1193Provider;
 const smartWallet=createWalletClient({chain,account:smartBroadcaster,transport:custom(provider),pollingInterval:30});
 const atomicCtx:BloxContext={...ctx,account,broadcaster:smartBroadcaster,verifier};
 const broadcasterCtx={...atomicCtx,wallet:smartWallet};
 const reader=new (await import('@bloxchain/sdk')).GuardController(client,wallets[0],account,chain);
 await validateVerifier(client,verifier,account);
 await assert.rejects(validateVerifier(client,asset,account));
 const bootstrap=await signVerifierAccess(atomicCtx);assert.ok(bootstrap);await submitSignedOperation(broadcasterCtx,bootstrap);
 assert.deepEqual((await reader.getAuthorizedWallets(VERIFIER_ROLE)).map(a=>a.toLowerCase()),[verifier.toLowerCase()]);assert.equal((await reader.getActiveRolePermissions(VERIFIER_ROLE)).length,0);
 const guard=await signGuardConfiguration(atomicCtx,target);assert.ok(guard);await submitSignedOperation(broadcasterCtx,guard);
 const roles=await signRoleConfiguration(atomicCtx);assert.ok(roles);await submitSignedOperation(broadcasterCtx,roles);
 const payment=await signPayment(atomicCtx,target,id('atomic-paid'),accounts[3].address,usd(10));await submitSignedOperation(broadcasterCtx,payment);
 assert.equal(await client.readContract({address:target,abi:mandate.abi,functionName:'paidInvoices',args:[id('atomic-paid')]}),true);
 const nonce=await reader.getSignerNonce(accounts[0].address),nextId=await nextRecordId(atomicCtx),priorSubmissions=submitted;
 const invalid=await signPayment(atomicCtx,target,id('atomic-unknown'),accounts[4].address,usd(10));
 await assert.rejects(submitSignedOperation(broadcasterCtx,invalid));assert.equal(submitted,priorSubmissions);assert.equal(await reader.getSignerNonce(accounts[0].address),nonce);
 const invalidCalls=await atomicOperationCalls(broadcasterCtx,invalid);
 const failedHash=await wallets[1].sendTransaction({to:smartBroadcaster,data:encodeAtomicSimulation(invalidCalls),gas:8_000_000n});const failed=await client.waitForTransactionReceipt({hash:failedHash});assert.equal(failed.status,'reverted');
 assert.equal(await reader.getSignerNonce(accounts[0].address),nonce);assert.equal(await nextRecordId(atomicCtx),nextId);
 assert.equal(await client.readContract({address:target,abi:mandate.abi,functionName:'paidInvoices',args:[id('atomic-unknown')]}),false);
 const valid=await signPayment(atomicCtx,target,id('atomic-low-gas'),accounts[3].address,usd(10));const validCalls=await atomicOperationCalls(broadcasterCtx,valid);
 const lowHash=await wallets[1].sendTransaction({to:smartBroadcaster,data:encodeAtomicSimulation(validCalls),gas:100_000n});assert.equal((await client.waitForTransactionReceipt({hash:lowHash})).status,'reverted');assert.equal(await reader.getSignerNonce(accounts[0].address),nonce);
}, {timeout:120000});
