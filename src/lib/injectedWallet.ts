import {createPublicClient,createWalletClient,custom,type Chain,type EIP1193Provider} from 'viem';
import {sepolia} from 'viem/chains';

/** Re-read provider state for each action and bind the selected JSON-RPC account for SDK signing. */
export async function injectedSession(provider:EIP1193Provider,chain:Chain=sepolia){
 const transport=custom(provider);
 const connection=createWalletClient({chain,transport});
 if(await connection.getChainId()!==chain.id)throw new Error(`Switch your wallet to ${chain.name} testnet before continuing.`);
 const [address]=await connection.getAddresses();
 if(!address)throw new Error('Connect your wallet first.');
 // requestAddresses/getAddresses do not populate WalletClient.account. Bloxchain's EIP-712
 // signer requires this explicit JSON-RPC account, even when MetaMask already exposes eth_accounts.
 const wallet=createWalletClient({account:address,chain,transport});
 const client=createPublicClient({chain,transport});
 return {client,wallet,address};
}
