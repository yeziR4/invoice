# InvoiceGuard

An invoice agent with a spending mandate. Built from scratch for ETHGlobal Agentic Markets, December 5, 2026.

InvoiceGuard reviews invoice proposals, lets an independent human approve sensitive payments, and routes execution through a governed Bloxchain BasicAccount. A separate `InvoicePayments` contract enforces exact recipient access, per-payment and daily budgets, invoice replay protection, and exact human approval. Bloxchain's target allowlist alone does **not** constrain calldata recipients.

## Try it and verify it

- [Public app](https://invoiceguard-hasan.yezirhasan.chatgpt.site) — sandbox works without a wallet or login.
- [Public Sepolia verification](https://invoiceguard-hasan.yezirhasan.chatgpt.site/proof) — independently re-reads real receipts, ENS and contract policy checks. No wallet required.
- [Public GitHub source](https://github.com/yeziR4/invoice)
- [Submission description and remaining requirements](docs/SUBMISSION.md)
- [Deployment record](deployments/sepolia.json) — full addresses, receipts and explicitly labeled read-only simulations.

## Verified on Ethereum Sepolia

| Evidence | Result |
| --- | --- |
| Official Bloxchain BasicAccount | Deployed and official factory lineage checked |
| Payment mandate | Funded with 10,000 freely minted igUSD; limits 250 / 1,500 / 2,500 |
| Owner and broadcaster | Separate signing/submission permissions for guarded `payInvoice` |
| Read-only execution verifier | Deployed, bound to account, reader role with zero spending permissions |
| [100 igUSD payment](https://sepolia.etherscan.io/tx/0xa34664961cfd1eb2542526b32dd10141c4b7b17c94bf98c9267fd7c357399f13) | Inner COMPLETED, InvoicePaid and exact ERC20 transfer |
| [840 igUSD payment](https://sepolia.etherscan.io/tx/0x49b21dd2fbf32be97702160e0341f2cd5d9a6cc8af776f0f4c5b635a5f785a5b) | Exact independent-reviewer approval before payment, consumed afterward |
| Live policy checks | Unknown vendor, unapproved larger invoice and duplicate ID revert in read-only calls; no mined rejection receipt is claimed |
| ENSv2 | `invoiceguard-hasan.eth` registered on Sepolia and resolves to the already-approved payment recipient |

The two payments total 940 igUSD; the recorded remaining mandate balance is 9,060 igUSD. `/proof` checks the current balance rather than assuming it stays unchanged. Demo wallets and recipient are controlled by the participant; this is a payment-control demonstration, not external revenue.

The app includes invoice import, search, deterministic policy review, separate sandbox/Sepolia data, audit export, explicit wallet account selection, and tab-scoped pending-signature recovery. ENS lookup can draft an invoice to the resolved address, but reviewer approval is still required for that address.

Optional AI extraction is implemented server-side but no hosted OpenAI key is configured. Deterministic import/review works without it and is labeled accordingly. Optional Uniswap mainnet WETH→USDC quotes are implemented but unverified without a key; swaps, bridging and quote-funded Sepolia settlement are not implemented. No Uniswap qualification or autonomous AI execution is claimed.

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
npm run verify:sepolia
```

`verify:sepolia` performs public RPC reads only. If Node runs behind a required proxy, use `NODE_USE_ENV_PROXY=1 npm run verify:sepolia` with Node 24+. It rechecks the same evidence as `/proof`, including exact contract revert names; connection failures never count as denials.

`npm test` compiles InvoicePayments with solc 0.8.35, starts a local Anvil Osaka node on 18545, deploys and links real Bloxchain artifacts, mints and configures a BasicAccount, and exercises payments and denials. Test wallets use the public Anvil mnemonic and exist only in the test file. Never fund them on a public network.

The UI requires verified atomic wallet batches. Deploy an `ExecutionVerifier` bound to the governed account, then grant it the `INVOICEGUARD_RECEIPT_READER` role, which has zero execution permissions. Submit the Bloxchain operation and the verifier’s exact-record completion check in one EIP-5792 atomic batch. The verifier bootstrap uses this same batch: missing read access or an inner failure reverts the whole transaction. MetaMask may retain smart-account mode. Consumed signatures are blocked before any send. The former direct submission path remains only for compatibility/integration tests.

Verified submissions estimate and simulate the entire batch using a read-only broadcaster-code override. The checker’s runtime code and every immutable account binding are verified against the published artifact. A failed or mismatched inner record makes the batch revert, including nonce/ledger/token changes. An atomic-capable wallet is required; there is no fallback to separate sends. A concurrent ledger update can invalidate the predicted record ID, causing a safe revert. See [the gas regression](docs/GAS-REGRESSION.md) for the live Sepolia verification.

Tests also cover checker bootstrap, a read-only role with no execution permissions, guard and payment-role setup, successful token payment through an atomic wallet adapter, preflight failure before wallet submission, and full nonce/ledger/token rollback on inner failure or insufficient gas.

Tests cover gas estimation and preflight failures, explicit account selection when the owner and broadcaster are both authorized, wallet permission requests and revocation, pending-signature persistence/expiry, successful token movement, inner failure in a successful outer receipt, exact approval amount, duplicate IDs, budgets, authorization, pause/resume, approval revocation, configuration convergence, hostile invoice instructions, input validation, and API credential boundaries.

Browser checks cover setup controls, nested-dialog cleanup, and the public proof page. The participant performed the MetaMask approvals and successful public payments; the automated browser has no access to that wallet session.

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
| ParticleCS | `src/lib/bloxchain.ts`, `src/lib/atomicExecution.ts`, `contracts/InvoicePayments.sol`, `test/mandate.test.ts` | Human-narrated allowed/rejected demo, builder feedback form; no mined rejection receipt exists |
| ENS | `src/lib/wallet.ts: resolveIdentity`, `src/SepoliaWorkspace.tsx`, `src/lib/publicProof.ts` | Registered/resolving vendor identity works; agent-specific identity/discoverability remains limited and AI is not enabled on the host |
| Uniswap | `server/api.ts: /api/quote`, `src/SepoliaWorkspace.tsx` | API key, live quote, meaningful swap/settlement implementation and verification before prize claims |

Package pins: `@bloxchain/sdk` 2.0.2, `@bloxchain/contracts` 2.0.0. Official addresses are resolved from the installed package's `official-deployed-addresses.json`, with official BasicFactory lineage verified for imported Sepolia accounts. No protocol core sources are modified.

## Submission material

- [Build specification](docs/BUILD-SPEC.md)
- [AI assistance and prompts](docs/AI-ASSISTANCE.md)
- [Public testnet checklist](docs/PUBLIC-TESTNET.md)
- [Demo script](docs/DEMO-SCRIPT.md)
- [Builder feedback](FEEDBACK.md)

Application code is MIT licensed. Bloxchain dependencies remain MPL-2.0; their licenses and notices are preserved in npm packages. This prototype has not undergone an independent security audit. Use testnet assets only.
