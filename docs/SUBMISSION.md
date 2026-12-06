# InvoiceGuard — submission draft

## Links

- [Public app](https://invoiceguard-hasan.yezirhasan.chatgpt.site)
- [Wallet-free Sepolia verification](https://invoiceguard-hasan.yezirhasan.chatgpt.site/proof)
- [Public source](https://github.com/yeziR4/invoice)
- [Deployment record](../deployments/sepolia.json)
- [Builder feedback](../FEEDBACK.md), [AI disclosure](AI-ASSISTANCE.md)

## One-line pitch

An invoice assistant with a governed treasury: separate wallets authorize, submit and review payments, while contracts enforce who gets paid and how much.

## Project description

An invoice can look legitimate while directing money to a changed address. InvoiceGuard turns invoice text into a reviewable payment proposal, resolves a vendor’s ENS name, and routes settlement through a Bloxchain BasicAccount. The owner signs an exact operation, a separate broadcaster submits it, and a downstream payment mandate enforces approved recipients, per-payment and daily limits, and invoice-ID replay protection. Larger invoices require an exact approval from a third wallet acting as reviewer.

We demonstrated both paths on Ethereum Sepolia: 100 igUSD under the 250 igUSD threshold, and 840 igUSD after separate reviewer approval. Both completed with exact InvoicePaid and ERC20 Transfer evidence, and the larger approval was consumed. The public verification page re-reads those receipts, resolves the registered ENSv2 name, and performs clearly labeled read-only contract calls rejecting an unknown vendor, an unapproved large invoice, and a duplicate invoice ID.

Bloxchain can catch an inner revert while the outer transaction succeeds. We encountered this with wallet gas estimation. A bound read-only verifier now checks the exact operation’s COMPLETED record in the same atomic wallet batch. An inner failure reverts the batch, including nonce and ledger effects. The verifier receives read access with zero execution permissions.

## How it works

1. Import invoice fields manually or through deterministic parsing. Optional server-side AI extraction produces an untrusted draft if configured.
2. Resolve an ENSv2 identity; separately approve the exact recipient address.
3. Check the deployed mandate. Above 250 igUSD, the reviewer approves the exact invoice ID, recipient and amount.
4. Owner signs Bloxchain typed data; broadcaster submits an atomic operation plus completion check.
5. Verify inner execution, payment event, token transfer and paid-ID state. Export a labeled audit trail.

An ENS name identifies a destination; it never authorizes spending. The signed request-and-approve path does not apply Bloxchain’s one-day timelock. Separate invoice approval supplies the review requirement for larger payments.

## Why it matters

InvoiceGuard separates proposing a payment from possessing the power to send it. A prompt, editable vendor label, or front-end bypass cannot give the mandate an unapproved destination or turn approval for one invoice into permission for another. This is a working treasury-control prototype with publicly reproducible evidence.

## Work completed during the event

Started from scratch on December 5, 2026. The React interface, invoice workflow, payment mandate, execution verifier, atomic submission adapter, tests, public deployment, evidence page and documentation were built during this event with AI assistance. Existing public dependencies were reused; protocol core contracts were not modified. Commit history and the AI disclosure document provenance.

Hasan directed the product, tested it in MetaMask, supplied failure reports, controlled the wallets, approved configuration and payments, and registered/tested the ENS name. Implementation and tests were AI-assisted; no manual code authorship is claimed on Hasan’s behalf.

## ParticleCS prize explanation

Target: **Best Governed Agentic App with Bloxchain Protocol**.

Uses SDK 2.0.2/contracts 2.0.0, the official address catalog, and a BasicAccount minted through Sepolia’s official BasicFactory. Owner and broadcaster have separate guarded payInvoice permissions. InvoicePayments adds recipient and budget constraints that a target allowlist alone cannot enforce. A distinct reviewer authorizes exact larger invoices and manages vendor approval/pause.

Implementation: [Bloxchain adapter](../src/lib/bloxchain.ts), [atomic execution](../src/lib/atomicExecution.ts), [payment mandate](../contracts/InvoicePayments.sol), [read-only verifier](../contracts/ExecutionVerifier.sol), [real-artifact EVM tests](../test/mandate.test.ts).

Evidence:

- [100 igUSD payment](https://sepolia.etherscan.io/tx/0xa34664961cfd1eb2542526b32dd10141c4b7b17c94bf98c9267fd7c357399f13)
- [Exact reviewer approval](https://sepolia.etherscan.io/tx/0x60aa46f55a1d372201a1582070f0229e1344437f431e3809e5c7a96f531e60c5)
- [840 igUSD payment](https://sepolia.etherscan.io/tx/0x49b21dd2fbf32be97702160e0341f2cd5d9a6cc8af776f0f4c5b635a5f785a5b)

Rejections are live read-only calls to deployed contract code; no mined policy-rejection transaction is claimed. Earlier gas failures are not policy-rejection evidence. The video should show this distinction; sponsor eligibility remains the sponsor’s decision.

**Submission status:** The participant confirmed on December 6, 2026 that the demo video was completed and the ETHGlobal entry was submitted. A public showcase/video URL has not yet been recorded here. Separate Bloxchain Builder Feedback Form completion is not yet confirmed.

## ENS explanation and limits

[invoiceguard-hasan.eth was registered on Sepolia](https://sepolia.etherscan.io/tx/0x30f328fc933d9dfff687ad1b8467cf8dd0e0d76a2ce7ae08e991fbf1521daed4) and resolves through the canonical Universal Resolver to the approved test recipient. Actual lookup populates invoice drafting; the result is not hard-coded. The app also reads description/URL and provides free ENS test-token funding. See [resolveIdentity](../src/lib/wallet.ts) and [setup interface](../src/SepoliaWorkspace.tsx).

ENS’s prize targets AI-agent identity/discoverability. This registered name represents a demo vendor/payment identity. Agent-specific records, registry attestations, delegated metadata management and a hosted AI runtime are not configured. This is a functioning ENS integration, but those limits matter when selecting the ENS prize. Do not describe it as an autonomous ENS-named agent fleet.

## Other scope limits

- Optional AI extraction exists; no hosted key is configured. Public review is deterministic and labeled rule-based, rather than an autonomous AI payer.
- Uniswap mainnet quote adapter exists; no hosted key, verified quote, swap or settlement. Not a completed prize target.
- All demo authorities and the recipient are participant-controlled. This demonstrates role separation, rather than independent organizations or customer revenue. igUSD is valueless.
- Invoices/audit events are browser-local. The evidence page reads Sepolia independently. No production multi-user accounting database exists.
- No independent audit. Mandate limits are immutable. Atomic-capable wallets are required; a concurrent ledger update may safely revert a pending batch.

## Prepared Bloxchain feedback form content

Repository: https://github.com/yeziR4/invoice

Feedback: https://github.com/yeziR4/invoice/blob/main/FEEDBACK.md

We integrated official BasicAccount governance with an invoice-specific mandate, separate signer/broadcaster/reviewer authority, and two successful Sepolia payments. The main issue was gas estimation of caught inner failure inside MetaMask EIP-7702 batching. We added a read-only, account-bound completion verifier in the same atomic batch so failure reverts at the outer level. The repo includes receipts, signed-path timelock semantics, real-artifact integration tests, and fee/account-binding feedback. A public proof page reproduces receipt and policy checks without a wallet.

## Final entry checklist

- [x] Public app and wallet-free verification
- [x] Source, setup, architecture, root feedback and transaction evidence prepared
- [x] Public GitHub repository created and prepared source pushed
- [x] AI and observed human-contribution disclosure
- [x] Demo video completed (participant-confirmed)
- [ ] Public showcase/video URL recorded here
- [ ] Bloxchain feedback form submitted and completion recorded
- [x] Final ETHGlobal entry submitted (participant-confirmed, December 6, 2026)

[Submission instructions](https://ethglobal.com/events/agenticmarkets/info/details) publish a December 6, 2026 deadline at 12:00 EST (18:00 Africa/Lagos), a 2–4 minute video, and up to three partner selections. Select integrations the entry can substantiate. [Prize requirements](https://ethglobal.com/events/agenticmarkets/prizes).
