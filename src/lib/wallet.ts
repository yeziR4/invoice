import {createPublicClient,http,isAddress,parseUnits,decodeEventLog,parseAbi,type Address,type EIP1193Provider,type Hex,type Abi} from 'viem';
import {sepolia} from 'viem/chains';
import {normalize} from 'viem/ens';
import {getOfficialAddress} from '@bloxchain/sdk';
import {inspectAccount,SEPOLIA_CATALOG,type BloxContext} from './bloxchain';
import mandate from '../contracts/InvoicePayments.json';
import token from '../contracts/DemoUSD.json';
import verifier from '../contracts/ExecutionVerifier.json';
import {networkFees} from './fees';
import {injectedSession} from './injectedWallet';
import {selectedWalletAccount,walletWasDisconnected} from './walletAccounts';
declare global {interface Window {ethereum?:EIP1193Provider & {on?:(event:string,handler:(value:unknown)=>void)=>void;removeListener?:(event:string,handler:(value:unknown)=>void)=>void}}}
export type LiveConfig={verifier?:string;account:string;mandate:string;token:string;broadcaster:string;recovery:string;reviewer:string};
export const emptyConfig:LiveConfig={verifier:'',account:'',mandate:'',token:'',broadcaster:'',recovery:'',reviewer:''};
// Official ENSv2 Sepolia MockUSDC, freely mintable for test-name registration.
// https://docs.ens.domains/learn/deployments/#sepolia-ensv2
export const ENS_TEST_USDC='0x240b0316df57887dbbe58b586508b19e633a14aa' as const;
const ensFundsAbi=parseAbi(['function mint(address to,uint256 amount)','event Transfer(address indexed from,address indexed to,uint256 value)']);
export const ensureAddress=(value:string,label:string):Address=>{if(!isAddress(value))throw new Error(`Enter a valid ${label} address.`);return value};
export async function switchSepolia(){if(!window.ethereum)throw new Error('Connect an Ethereum wallet first.');await window.ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId:'0xaa36a7'}]})}
export async function session(){
 if(!window.ethereum)throw new Error('Connect an Ethereum wallet first.');
 if(walletWasDisconnected()||!selectedWalletAccount())throw new Error('Choose a wallet account first.');
 return injectedSession(window.ethereum,sepolia,selectedWalletAccount());
}
export async function context(config:LiveConfig):Promise<BloxContext>{
 const {client,wallet}=await session();const account=ensureAddress(config.account,'governed account');
 const {owner,broadcaster}=await inspectAccount(client,wallet,sepolia,account);
 return {client,wallet,chain:sepolia,account,owner,broadcaster,verifier:config.verifier?ensureAddress(config.verifier,'execution verifier'):undefined,guardDefinitions:getOfficialAddress(SEPOLIA_CATALOG,'GuardControllerDefinitions'),roleDefinitions:getOfficialAddress(SEPOLIA_CATALOG,'RuntimeRBACDefinitions')};
}
export async function deployVerifier(config:LiveConfig){const s=await session();const hash=await s.wallet.deployContract({account:s.address,chain:sepolia,abi:verifier.abi,bytecode:verifier.bytecode as Hex,args:[ensureAddress(config.account,'governed account')],...await networkFees(s.client)});const receipt=await s.client.waitForTransactionReceipt({hash});if(receipt.status!=='success'||!receipt.contractAddress)throw new Error('Verifier deployment failed.');return {address:receipt.contractAddress,hash}}
export async function mintEnsTestFunds(){
 const s=await session();
 const simulated=await s.client.simulateContract({account:s.address,address:ENS_TEST_USDC,abi:ensFundsAbi,functionName:'mint',args:[s.address,100_000_000n],type:'eip1559',...await networkFees(s.client)});
 const hash=await s.wallet.writeContract(simulated.request);const receipt=await s.client.waitForTransactionReceipt({hash});
 const minted=receipt.logs.some(log=>{if(log.address.toLowerCase()!==ENS_TEST_USDC.toLowerCase())return false;try{const event=decodeEventLog({abi:ensFundsAbi,data:log.data,topics:log.topics});return event.eventName==='Transfer'&&event.args.to.toLowerCase()===s.address.toLowerCase()&&event.args.value===100_000_000n}catch{return false}});
 if(receipt.status!=='success'||!minted)throw new Error('The wallet transaction did not confirm the ENS test-token mint.');
 return {hash,recipient:s.address};
}
export async function deployToken(){const s=await session();const hash=await s.wallet.deployContract({account:s.address,chain:sepolia,abi:token.abi,bytecode:token.bytecode as Hex,...await networkFees(s.client)});const receipt=await s.client.waitForTransactionReceipt({hash});if(receipt.status!=='success'||!receipt.contractAddress)throw new Error('Test token deployment failed.');return {address:receipt.contractAddress,hash}}
export async function deployMandate(config:LiveConfig){
 const s=await session();const account=ensureAddress(config.account,'governed account'),reviewer=ensureAddress(config.reviewer,'reviewer'),asset=ensureAddress(config.token,'test token');
 await inspectAccount(s.client,s.wallet,sepolia,account);
 const hash=await s.wallet.deployContract({account:s.address,chain:sepolia,abi:mandate.abi,bytecode:mandate.bytecode as Hex,args:[account,reviewer,asset,250_000_000n,1_500_000_000n,2_500_000_000n],...await networkFees(s.client)});
 const receipt=await s.client.waitForTransactionReceipt({hash});if(receipt.status!=='success'||!receipt.contractAddress)throw new Error('Mandate deployment failed.');return {address:receipt.contractAddress,hash};
}
export async function writeMandate(config:LiveConfig,functionName:string,args:unknown[]){
 const s=await session();const address=ensureAddress(config.mandate,'mandate contract');
 const simulated=await s.client.simulateContract({address,abi:mandate.abi as Abi,functionName,args,account:s.address,type:'eip1559',...await networkFees(s.client)});
 const hash=await s.wallet.writeContract(simulated.request);const receipt=await s.client.waitForTransactionReceipt({hash});if(receipt.status!=='success')throw new Error('Transaction reverted.');return receipt;
}
export async function fundMandate(config:LiveConfig){const s=await session();const address=ensureAddress(config.token,'test token');const request=await s.client.simulateContract({account:s.address,address,abi:token.abi as Abi,functionName:'transfer',args:[ensureAddress(config.mandate,'mandate contract'),parseUnits('10000',6)],type:'eip1559',...await networkFees(s.client)});const hash=await s.wallet.writeContract(request.request);const receipt=await s.client.waitForTransactionReceipt({hash});if(receipt.status!=='success')throw new Error('Funding transaction reverted.');return receipt}
export async function mandateState(config:LiveConfig){
 const s=await session(),address=ensureAddress(config.mandate,'mandate contract');
 const read=async(fn:string,args:unknown[]=[])=>s.client.readContract({address,abi:mandate.abi as Abi,functionName:fn,args});
 const [governed,reviewer,asset,auto,per,daily,paused,spent]=await Promise.all([read('governedAccount'),read('reviewer'),read('token'),read('autonomousLimit'),read('perPaymentLimit'),read('dailyLimit'),read('paused'),read('dailySpent',[(await s.client.getBlock()).timestamp/86400n])]);
 if(String(governed).toLowerCase()!==config.account.toLowerCase()||String(asset).toLowerCase()!==config.token.toLowerCase())throw new Error('Mandate is linked to a different account or token.');
 const balance=await s.client.readContract({address:ensureAddress(config.token,'test token'),abi:token.abi as Abi,functionName:'balanceOf',args:[address]});
 return {governed,reviewer,asset,auto:Number(auto)/1e6,per:Number(per)/1e6,daily:Number(daily)/1e6,paused:Boolean(paused),spent:Number(spent)/1e6,balance:Number(balance)/1e6};
}
export async function verifyInvoice(config:LiveConfig,id:Hex,vendor:Address,amount:bigint){
 const s=await session(),address=ensureAddress(config.mandate,'mandate contract');
 const read=(functionName:string,args:unknown[])=>s.client.readContract({address,abi:mandate.abi as Abi,functionName,args});
 const [allowed,paid,commitment]=await Promise.all([read('approvedVendors',[vendor]),read('paidInvoices',[id]),read('invoiceCommitment',[id,vendor,amount])]);
 const approved=await read('approvals',[commitment]);return {allowed:Boolean(allowed),paid:Boolean(paid),approved:Boolean(approved)};
}
export async function resolveIdentity(name:string,rpcUrl:string){
 if(!/^https:\/\//.test(rpcUrl))throw new Error('Use an HTTPS Sepolia RPC endpoint.');
 const client=createPublicClient({chain:sepolia,transport:http(rpcUrl,{timeout:15000,retryCount:1})});
 const normalized=normalize(name);
 const [address,description,url]=await Promise.all([client.getEnsAddress({name:normalized}),client.getEnsText({name:normalized,key:'description'}),client.getEnsText({name:normalized,key:'url'})]);
 if(!address)throw new Error('This name has no Ethereum payment address on Sepolia.');
 return {name:normalized,address,description,url};
}
export function hasInvoicePaid(receipt:{logs:readonly unknown[]},contract:Address,id:Hex){return receipt.logs.some(log=>{try{const l=log as {address:string;data:Hex;topics:[Hex,...Hex[]]};if(l.address.toLowerCase()!==contract.toLowerCase())return false;const e=decodeEventLog({abi:mandate.abi,data:l.data,topics:l.topics});return e.eventName==='InvoicePaid'&&(e.args as unknown as {invoiceId:string}).invoiceId===id}catch{return false}})}
