# Guard submission gas regression

On December 6, 2026, both broadcaster submissions to the deployed Sepolia account reverted. Their sender, typed signature and configuration payload were correct. The transaction traces show `Out of gas` in the EngineBlox delegatecall under an outer limit of 4,000,000. Each used 3,877,439 gas before reverting. Failed hashes are in `deployments/sepolia.json`; neither applied the guard configuration.

The app now estimates the complete signed call on the deployed account, adds 25% plus 50,000 gas, checks the official network cap and available balance, and simulates with the exact send limit before opening the wallet. It retains SDK strict preflight and inner-receipt verification.

Verified against live Sepolia with the same public transaction calldata:

- `eth_estimateGas`: 5,706,412 gas.
- New padded send limit: 7,183,015 gas.
- `eth_call` at the new limit succeeds; the old 4M limit reverts.
- `eth_simulateV1` at the new limit reports outer success, 5,645,203 gas used, and Bloxchain inner `COMPLETED`. Configuration events identify the expected `payInvoice` selector and mandate.
- Replay on a local fork with the real deployed bytecode and signature also completes internally, but the available Anvil Osaka gas schedule has lower costs than current Sepolia. It cannot establish Sepolia gas sufficiency.

The diagnostic checks above did not broadcast a public-chain transaction. Public configuration and payment receipts were obtained later through the atomic path below. Automated tests also verify that estimation and exact-limit simulation failures stop before any wallet send, and that the official Sepolia gas overlay applies.

## MetaMask EIP-7702 follow-up

The next wallet transaction, `0x0358eb378ff6b6d2ed432ffde36739d0196e166e3f94eac166557e1e1d7a115d`, used MetaMask `redeemDelegations` instead of a direct account call. Its outer receipt succeeded, but Bloxchain recorded inner FAILED. The trace shows the wallet chose a 5,946,647 total gas limit, and only 1,145,028 gas reached the guard self-call; an EngineBlox delegatecall ran out of gas. This consumed signer nonce 0 without applying the schema or target whitelist.

The live direct-call simulation established the direct route only. An interim mitigation blocked delegated broadcasters, but this was insufficient when MetaMask upgraded the account during confirmation. That restriction was replaced in the UI by required atomic batches; consumed signatures remain blocked before submission.

## Verified atomic execution

A subsequent transaction, `0x05cc7a2083d1e773fcc1512cd83042abe64fcb2f95e097705c7a42e9d0428f0c`, upgraded the broadcaster during confirmation again, so checking code before requesting the wallet did not prevent rewriting the envelope. This consumed signer nonce 1 and recorded inner FAILED for tx 2. No guard schema or target was installed.

The UI now requires a bound `ExecutionVerifier`. Its new role has zero execution permissions and only enables the protocol’s role-gated ledger reads. Both bootstrap and subsequent operations use `wallet_sendCalls` with atomicity required: the signed operation is followed by `assertCompleted(nextTxId, exactTxParamsHash)`. If the first call catches an inner failure, the checker reverts and the wallet’s entire atomic batch rolls back. No separate-send fallback is permitted. The app checks bytecode and every immutable account reference before accepting a verifier address.

Local integration tests deploy the real Bloxchain artifacts, bootstrap the checker through an atomic wallet adapter, configure guard and roles, pay a token invoice, and verify full rollback on invalid recipients and low gas. A historical read-only Sepolia replay also tested the exact public signed guard payload through the atomic simulator and checker: an estimate of 6,091,812 gas succeeded, and the 4M-gas variant reverted. The replay used code overrides, including an already-authorized reader address to isolate the completion check; it does not establish that a new verifier has been deployed or bootstrapped publicly.

The state-override simulator is preview-only code. It is never deployed or granted authority. The completion checker cannot transfer funds, forward arbitrary calls, or modify the governed account. A concurrent account transaction can make a predicted ledger ID stale; this causes the atomic check to revert safely. A reverted atomic batch still costs testnet gas.

## Public completion

The verifier was subsequently deployed at `0x3446E1C69d27b0426906cf79bB8d8dA3Fb4d8db0`. Reader-role bootstrap, guard setup and role setup completed publicly through atomic MetaMask batches. Two payments then completed: 100 igUSD under the automatic limit and 840 igUSD after exact reviewer approval. Each has inner COMPLETED, InvoicePaid and exact token-transfer evidence. Full receipts are in [the deployment record](../deployments/sepolia.json). [The public proof page](https://invoiceguard-hasan.yezirhasan.chatgpt.site/proof) and `npm run verify:sepolia` recheck the receipts and current contract policies without a wallet.
