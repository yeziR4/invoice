# InvoiceGuard

An invoice agent with a spending mandate. Built from scratch for ETHGlobal Agentic Markets, December 5, 2026.

InvoiceGuard reviews invoice proposals, lets an independent human approve sensitive payments, and routes execution through a governed Bloxchain BasicAccount. A separate `InvoicePayments` contract enforces exact recipient access, per-payment and daily budgets, invoice replay protection, and exact human approval. Bloxchain's target allowlist alone does **not** constrain calldata recipients.

## Current status

- Functional dashboard: invoice import, queue filters/search, policy review, explicit sandbox approvals and payments, persistent browser workspace, audit export.
- Real Bloxchain integration tested on a local Osaka EVM using the unmodified published EngineBlox, definition libraries, BasicAccount and BasicFactory artifacts.
- Browser wallet setup for Sepolia: mint official BasicAccount, deploy a freely mintable test token and mandate, fund it, register guarded function and role grants, approve vendors, sign as owner, submit as independent broadcaster, verify inner completion and `InvoicePaid` event.
- In-app wallet account chooser and permission management: authorize multiple MetaMask accounts, select the sender explicitly, or disconnect. Broadcaster selection is offered beside signed requests. Pending signatures are stored only for the current tab until expiry, including through refreshes.
- ENSv2 test-registration funding: mint 100 free MockUSDC to the selected Sepolia wallet through the official ENS test-token contract, with actual mint-event verification. The user pays only testnet gas; no real USDC is used.
- ENSv2 address and text-record reads through viem's Sepolia Universal Resolver. No sample name is presented as a resolved identity.
- Optional AI extraction: a server-side OpenAI call creates an untrusted draft. It never approves or executes a payment. Without a key, structured rule-based import works and AI is visibly disabled.
- Optional Uniswap mainnet WETH→USDC quote integration. **Quote only**: no swap, cross-chain bridge, or payment funding from the quote is implemented. Uniswap prize qualification should not be claimed as complete.
- **A governed BasicAccount has now been deployed and independently verified on Ethereum Sepolia.** See [the deployment record](deployments/sepolia.json) for the successful mint, factory lineage, roles, timelock, transaction link and actual network fee. DemoUSD and InvoicePayments are also deployed, with the correct reviewer and immutable limits; the mandate has been funded with 10,000 igUSD. ExecutionVerifier is deployed at `0x3446E1C69d27b0426906cf79bB8d8dA3Fb4d8db0`; its reader-role bootstrap completed in a public atomic MetaMask batch, with code binding and zero execution permissions verified. Guard configuration also completed on Sepolia: the payInvoice schema and exact mandate target are verified. Payment-role configuration is confirmed with exact owner-sign/broadcaster-execute grants. The reviewer has approved the owner wallet as a demo vendor. The first live payment, `IG-DEMO-001`, transferred 100 igUSD with verified inner COMPLETED, InvoicePaid and ERC20 Transfer events. The second invoice, `IG-DEMO-002`, transferred 840 igUSD after exact independent-reviewer approval; that approval was consumed and the mandate balance is now 9,060 igUSD. Live read-only calls also reject unknown vendors, unapproved larger invoices and duplicate IDs; these are simulations, not mined rejection receipts. ENSv2 name `invoiceguard-hasan.eth` is registered to the owner and resolves to the approved payment wallet through the canonical Sepolia Universal Resolver. InvoiceGuard’s actual resolver function is verified against it. Profile metadata and final submission material remain pending. Complete [PUBLIC-TESTNET.md](docs/PUBLIC-TESTNET.md) before claiming Particle or ENS prize readiness.

## Run locally

Requires Node.js 22.12+ and npm. Keep all keys in an untracked `.env`, never in browser variables or Git.

```sh
npm ci
npm run dev
```

Open the local app on port 3000. Sandbox works without a wallet, API key, or blockchain RPC. `npm run dev` includes the optional API endpoints. To run the built app:

```sh
npm run build
npm start
```

Optional `.env` configuration:

```text
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4.1-mini
UNISWAP_API_KEY=...
```

Hosted server secrets are configured through the hosting platform. The Sites workflow requires the OpenAI Developers plugin's approved key setup for a hosted OpenAI key. No provider key has been provisioned as part of this build. Keys are never requested in chat or sent to the browser. AI invoice extraction sends the invoice text to OpenAI only when the user selects **Draft with AI**. A quote sends the amount and public swapper address to Uniswap only when the user selects **Get live quote**.

## Validate

```sh
npm test
npm run build
```

`npm test` compiles InvoicePayments with solc 0.8.35, starts a local Anvil Osaka node on 18545, deploys and links real Bloxchain artifacts, mints and configures a BasicAccount, and exercises payments and denials. Test wallets use the public Anvil mnemonic and exist only in the test file. Never fund them on a public network.

The UI requires verified atomic wallet batches. Deploy an `ExecutionVerifier` bound to the governed account, then grant it the `INVOICEGUARD_RECEIPT_READER` role, which has zero execution permissions. Submit the Bloxchain operation and the verifier’s exact-record completion check in one EIP-5792 atomic batch. The verifier bootstrap uses this same batch: missing read access or an inner failure reverts the whole transaction. MetaMask may retain smart-account mode. Consumed signatures are blocked before any send. The former direct submission path remains only for compatibility/integration tests.

Verified submissions estimate and simulate the entire batch using a read-only broadcaster-code override. The checker’s runtime code and every immutable account binding are verified against the published artifact. A failed or mismatched inner record makes the batch revert, including nonce/ledger/token changes. An atomic-capable wallet is required; there is no fallback to separate sends. A concurrent ledger update can invalidate the predicted record ID, causing a safe revert. See [the gas regression](docs/GAS-REGRESSION.md) for the live Sepolia verification.

Tests also cover checker bootstrap, a read-only role with no execution permissions, guard and payment-role setup, successful token payment through an atomic wallet adapter, preflight failure before wallet submission, and full nonce/ledger/token rollback on inner failure or insufficient gas.

Tests cover gas estimation and preflight failures, explicit account selection when the owner and broadcaster are both authorized, wallet permission requests and revocation, pending-signature persistence/expiry, successful token movement, inner failure in a successful outer receipt, exact approval amount, duplicate IDs, budgets, authorization, pause/resume, approval revocation, configuration convergence, hostile invoice instructions, input validation, and API credential boundaries.

Browser UI QA is not yet verified in this execution environment; do not describe build/test success as browser acceptance.

## Architecture and authority

```text
Invoice text → optional AI draft → validated structured invoice → deterministic policy review
                                                              ↓
Human owner signs typed Bloxchain operation → independent broadcaster submits
                                                              ↓
BasicAccount target + role checks → InvoicePayments.payInvoice → approved token transfer
                                              ↑
                      independent reviewer approves exact larger invoices
```

The signed Bloxchain request-and-approve path **does not apply the account timelock**. This app uses separate owner and broadcaster authority plus invoice-specific reviewer approval. The BasicAccount is minted with the required one-day timelock for other delayed governance operations; it is not a delay on this payment flow.

The `InvoicePayments` reviewer can approve/remove vendor addresses, pause payments, approve exact invoices, and revoke approvals. The reviewer cannot call `payInvoice`. The governed account cannot change the mandate or approve its own invoices. Reviewer must be independent of owner and broadcaster in the provided setup flow. The recovery wallet may be the reviewer.

Invoice IDs are normalized and hashed globally within each mandate, rather than relying on editable display names. Approval commitments include chain ID, contract address, invoice ID, recipient, and amount. The freely mintable `DemoUSD` token has no economic value.

Sandbox data is browser-local and simulated. Sepolia wallet actions are explicit. Exported audit data records its mode. Server state does not store invoices, wallet secrets, or signing authority. A shared, multi-user production accounting database is outside this prototype.

## Sponsor integration locations

| Sponsor | Implementation | Remaining work |
| --- | --- | --- |
| ParticleCS | `src/lib/bloxchain.ts`, `src/lib/wallet.ts`, `contracts/InvoicePayments.sol`, `test/mandate.test.ts` | Mined rejection evidence if required (live rejection simulations are recorded), feedback form |
| ENS | `src/lib/wallet.ts: resolveIdentity`, `src/SepoliaWorkspace.tsx` | Add useful profile/agent records and capture live resolving-name demo; name registration and address resolution are verified |
| Uniswap | `server/api.ts: /api/quote`, `src/SepoliaWorkspace.tsx` | API key, live quote, meaningful swap/settlement implementation and verification before prize claims |

Package pins: `@bloxchain/sdk` 2.0.2, `@bloxchain/contracts` 2.0.0. Official addresses are resolved from the installed package's `official-deployed-addresses.json`, with official BasicFactory lineage verified for imported Sepolia accounts. No protocol core sources are modified.

## Submission material

- [Build specification](docs/BUILD-SPEC.md)
- [AI assistance and prompts](docs/AI-ASSISTANCE.md)
- [Public testnet checklist](docs/PUBLIC-TESTNET.md)
- [Demo script](docs/DEMO-SCRIPT.md)
- [Builder feedback](FEEDBACK.md)

Application code is MIT licensed. Bloxchain dependencies remain MPL-2.0; their licenses and notices are preserved in npm packages. This prototype has not undergone an independent security audit. Use testnet assets only.
