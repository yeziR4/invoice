import {test} from 'node:test';
import assert from 'node:assert/strict';
import {networkFees,affordableFees} from '../src/lib/fees';
const address='0x1111111111111111111111111111111111111111';
function reader(base:bigint|null,price:bigint,balance=100_000_000_000_000_000n){return {getBlock:async()=>({baseFeePerGas:base}),getGasPrice:async()=>price,getBalance:async()=>balance} as unknown as Parameters<typeof affordableFees>[0]}
test('Sepolia fees stay based on RPC data, with no one-gwei wallet floor',async()=>{const fees=await affordableFees(reader(1_181_720n,1_181_722n),address,100_000_000n);assert.equal(fees.maxPriorityFeePerGas,2n);assert.equal(fees.maxFeePerGas,2_363_442n);assert.equal(fees.maximumFee,236_344_200_000_000n);assert.ok(fees.maximumFee<1_000_000_000_000_000n)});
test('unaffordable full official envelope is rejected before signing',async()=>{await assert.rejects(affordableFees(reader(1_000_000_000n,1_100_000_000n),address,100_000_000n),/Insufficient test ETH/)});
test('a moving base fee gets headroom even when RPC gas price lags',async()=>{const fees=await networkFees(reader(100n,90n));assert.deepEqual(fees,{maxFeePerGas:201n,maxPriorityFeePerGas:1n})});
test('missing or invalid fee data fails closed',async()=>{await assert.rejects(networkFees(reader(null,100n)),/Could not obtain/);await assert.rejects(networkFees(reader(100n,0n)),/Could not obtain/)});
