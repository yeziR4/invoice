import {test} from 'node:test';
import assert from 'node:assert/strict';
import {type EIP1193Provider} from 'viem';
import {injectedSession} from '../src/lib/injectedWallet';
const owner='0x8a3574CC378c7bF623F718b9EF3bD69d441E13Cb';
const broadcaster='0x0ead2F8981578bdA591D88633dDD32727aF82554';
function provider(accounts:string[],chainId='0xaa36a7'){return {request:async({method}:{method:string})=>{if(method==='eth_accounts')return accounts;if(method==='eth_chainId')return chainId;throw new Error(`Unexpected RPC ${method}`)}} as EIP1193Provider}
test('injected wallet is bound to the selected account for SDK typed-data signing',async()=>{const s=await injectedSession(provider([owner]));assert.equal(s.wallet.account?.address.toLowerCase(),owner.toLowerCase());assert.equal(s.wallet.account?.type,'json-rpc');assert.equal(s.address.toLowerCase(),owner.toLowerCase())});
test('new sessions pick up owner-to-broadcaster account switching',async()=>{const accounts=[owner];const p=provider(accounts);assert.equal((await injectedSession(p)).wallet.account?.address.toLowerCase(),owner.toLowerCase());accounts[0]=broadcaster;assert.equal((await injectedSession(p)).wallet.account?.address.toLowerCase(),broadcaster.toLowerCase())});
test('wrong chain and disconnected wallet fail before signing',async()=>{await assert.rejects(injectedSession(provider([owner],'0x1')),/Switch your wallet/);await assert.rejects(injectedSession(provider([])),/Connect your wallet/)});
