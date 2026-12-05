# InvoiceGuard build specification

Started December 5, 2026 for ETHGlobal Agentic Markets. New application, from scratch. Public dependencies are reused; no prior project-specific application code is imported.

## Product

An invoice-review workspace for a small team's governed treasury. An agent proposes an invoice payment, an independent human reviews sensitive payments, and contracts enforce authority. The first version targets Bloxchain Protocol, with ENS identity resolution and Uniswap quotes as meaningful extensions.

## Non-negotiable behavior

- Separate replayable local demo from Sepolia wallet operation, in both labels and data.
- Never describe local browser state as an on-chain payment or browser policy checks as on-chain enforcement.
- Never collect a wallet private key. Sepolia signing uses the user's wallet and explicit confirmations.
- An InvoicePayments contract enforces vendor addresses, token, per-payment and daily budgets, invoice replay protection, human approvals, and pause state. Bloxchain target allowlists alone do not restrict calldata recipients.
- All spending and approval tests run on a local EVM. Local tests are not evidence of an official supported-network deployment.
- Use current @bloxchain/sdk 2.0.2 and @bloxchain/contracts 2.0.0, and resolve the official catalog rather than old AccountBlox addresses.
- A deterministic invoice review is explicitly labeled rule-based. An optional LLM may propose structured invoice data, but cannot approve or execute a payment.

## Demo acceptance

1. Review a legitimate invoice and pay it within the mandate.
2. Hold an over-threshold invoice for separate human approval.
3. Reject an unknown recipient on-chain, plus test amount, duplicate, wrong-role, and daily-budget failures.
4. Export an audit trail without fabricated transaction hashes.

## Build order

Contract and integration APIs; review dashboard; guarded wallet operations; meaningful tests; documentation and feedback; public testnet deployment and human-narrated demo before submission.

## AI assistance

The user chose the hackathon and sponsor targets, registered, and confirmed staking. Codex assists implementation, research, validation, and documentation in this chat. Preserve this specification and the instructions used to direct the build. Human review, wallet control, final deployment and demo narration remain required for the submission.
