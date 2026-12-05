import {formatEther,type Address,type PublicClient} from 'viem';

type FeeReader=Pick<PublicClient,'getBlock'|'getGasPrice'>;
/** Derive EIP-1559 fees from the latest block and RPC gas price, rather than wallet UI defaults. */
export async function networkFees(client:FeeReader){
 const [block,gasPrice]=await Promise.all([client.getBlock(),client.getGasPrice()]);
 const base=block.baseFeePerGas;
 if(base===null||base===undefined||base<0n||gasPrice<=0n)throw new Error('Could not obtain current EIP-1559 network fees. No transaction was requested.');
 const priority=gasPrice>base?gasPrice-base:1n;
 return {maxFeePerGas:2n*base+priority,maxPriorityFeePerGas:priority};
}
/** Retain the official gas envelope; check the maximum cost before opening a signing request. */
export async function affordableFees(client:FeeReader&Pick<PublicClient,'getBalance'>,owner:Address,gasLimit:bigint){
 const [fees,balance]=await Promise.all([networkFees(client),client.getBalance({address:owner})]);
 const maximumFee=gasLimit*fees.maxFeePerGas;
 if(maximumFee>balance)throw new Error(`Insufficient test ETH for the maximum network fee. Wallet balance: ${formatEther(balance)} ETH; maximum fee: ${formatEther(maximumFee)} ETH. No transaction was requested.`);
 return {...fees,maximumFee};
}
