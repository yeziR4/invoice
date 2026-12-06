import {isAddress,type Address,type EIP1193Provider} from 'viem';

let selected:Address|undefined;
let disconnected=false;
export const selectedWalletAccount=()=>selected;
export const walletWasDisconnected=()=>disconnected;
export function selectWalletAccount(address:Address){selected=address;disconnected=false}
export function clearWalletAccount(){selected=undefined;disconnected=true}
export async function authorizedAccounts(provider:EIP1193Provider):Promise<Address[]>{
 const accounts=await provider.request({method:'eth_accounts'});
 return accounts.filter((address):address is Address=>isAddress(address));
}
function unsupported(error:unknown){const code=(error as {code?:number})?.code;return code===4200||code===-32601}
/** Reopen the permission chooser even if this origin already has an account. */
export async function requestWalletAccounts(provider:EIP1193Provider){
 try{await provider.request({method:'wallet_requestPermissions',params:[{eth_accounts:{}}]})}
 catch(error){if(!unsupported(error))throw error;await provider.request({method:'eth_requestAccounts'})}
 return authorizedAccounts(provider);
}
/** Some injected wallets do not implement revocation; always clear this app's selection. */
export async function disconnectWallet(provider?:EIP1193Provider){
 let revoked=false;
 if(provider){try{await provider.request({method:'wallet_revokePermissions',params:[{eth_accounts:{}}]});revoked=true}catch(error){if(!unsupported(error))throw error}}
 clearWalletAccount();return revoked;
}
