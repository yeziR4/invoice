# Guard submission gas regression

On December 6, 2026, both broadcaster submissions to the deployed Sepolia account reverted. Their sender, typed signature and configuration payload were correct. The transaction traces show `Out of gas` in the EngineBlox delegatecall under an outer limit of 4,000,000. Each used 3,877,439 gas before reverting. Failed hashes are in `deployments/sepolia.json`; neither applied the guard configuration.

The app now estimates the complete signed call on the deployed account, adds 25% plus 50,000 gas, checks the official network cap and available balance, and simulates with the exact send limit before opening the wallet. It retains SDK strict preflight and inner-receipt verification.

Verified against live Sepolia with the same public transaction calldata:

- `eth_estimateGas`: 5,706,412 gas.
- New padded send limit: 7,183,015 gas.
- `eth_call` at the new limit succeeds; the old 4M limit reverts.
- `eth_simulateV1` at the new limit reports outer success, 5,645,203 gas used, and Bloxchain inner `COMPLETED`. Configuration events identify the expected `payInvoice` selector and mandate.
- Replay on a local fork with the real deployed bytecode and signature also completes internally, but the available Anvil Osaka gas schedule has lower costs than current Sepolia. It cannot establish Sepolia gas sufficiency.

The checks above do not broadcast a public-chain transaction. A fresh wallet-confirmed submission and receipt are still needed. Automated tests also verify that estimation and exact-limit simulation failures stop before any wallet send, and that the official Sepolia gas overlay applies.
