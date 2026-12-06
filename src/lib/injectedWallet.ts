import {createPublicClient,createWalletClient,custom,type Address,type Chain,type EIP1193Provider} from 'viem';
import {sepolia} from 'viem/chains';

/** Re-read provider state for each action and bind the selected JSON-RPC account for SDK signing. */
export async function injectedSession(provider:EIP1193Provider,chain:Chain=sepolia,selected?:Address){
 const transport=custom(provider);
 const connection=createWalletClient({chain,transport});
 if(await connection.getChainId()!==chain.id)throw new Error(`Switch your wallet to ${chain.name} testnet before continuing.`);
 const accounts=await connection.getAddresses();
 const address=selected?accounts.find(a=>a.toLowerCase()===selected.toLowerCase()):accounts[0];
 if(selected&&!address)throw new Error('This account is no longer authorized. Choose accounts in your wallet again.');
 if(!address)throw new Error('Connect your wallet first.');
 // requestAddresses/getAddresses do not populate WalletClient.account. Bloxchain's EIP-712
 // signer requires this explicit JSON-RPC account, even when MetaMask already exposes eth_accounts.
 const wallet=createWalletClient({account:address,chain,transport});
 const client=createPublicClient({chain,transport});
 return {client,wallet,address};
}
