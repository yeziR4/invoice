# Human demo script — approximately three minutes

Record your own screen and voice at 720p or higher. Target 2–4 minutes. Do not use an AI voiceover, reveal secrets, or imply the recording already exists. Let live checks finish before narrating; do not speed up footage to hide delays.

## Prepare

Open the [app](https://invoiceguard-hasan.yezirhasan.chatgpt.site), [public proof](https://invoiceguard-hasan.yezirhasan.chatgpt.site/proof), and [source](https://github.com/yeziR4/invoiceguard). The proof page links both payments and the reviewer approval. Those invoices are already paid; do not try to pay them again. A fresh workspace opens in sandbox: identify it as such, and use the proof page for real Sepolia evidence.

## 0:00–0:25 — Problem

Show invoice review, then the public proof page.

“InvoiceGuard is an invoice assistant with a governed treasury. An invoice can look legitimate while directing money to a changed address. We separate the proposal from authority to pay: the owner signs, another wallet broadcasts, and a reviewer approves larger invoices. Contracts enforce the recipient and budget rules.”

## 0:25–0:55 — Identity and limits

Show the ENS result and limits. Optionally resolve the name in Testnet setup and show Draft invoice to this address.

“This is a real ENSv2 name on Sepolia, invoiceguard-hasan.eth. Its address becomes the invoice destination. A name does not grant permission: the reviewer approves that exact address. Our mandate allows up to 250 igUSD without invoice-specific review, caps each payment at 1,500, and caps daily spending at 2,500.”

## 0:55–1:35 — Allowed execution

Show the 100 igUSD proof and explorer transfer, then the 840 approval/payment links.

“These are completed Sepolia payments using valueless test tokens. The first transferred 100 igUSD. The second transferred 840 after the reviewer approved that exact invoice, recipient and amount. The approval was consumed. We verify Bloxchain’s inner COMPLETED status, the payment event, and token transfer. These demo wallets are mine; this proves the authority flow rather than customer revenue.”

## 1:35–2:15 — Rejections

Click Verify again, then show all three rejection checks.

“The same deployed contract rejects an unknown vendor, a larger invoice without exact approval, and an already-paid invoice ID. These are live read-only calls. They execute checks against Sepolia state but do not broadcast transactions or spend gas. We label them separately from the mined successful payments. An RPC failure cannot count as a policy rejection.”

## 2:15–2:45 — Deeper integration

Show the verifier address and its source or README architecture.

“We encountered a caught inner failure that left a successful outer receipt. Our atomic wallet batch now includes the operation and an exact completion check. If the inner operation fails, the whole batch reverts. The checker has read access and no spending permissions. This signed Bloxchain path does not use the one-day timelock; larger payments use separate invoice approval.”

## 2:45–3:10 — Scope and provenance

Show the source, tests, feedback and AI disclosure.

“The repo contains contracts, tests and transaction evidence. The public runtime uses deterministic review. Optional AI drafting is implemented but not configured; Uniswap is quote-only and unverified. I directed and tested the product, controlled the wallets and registered the ENS name. Implementation was AI-assisted and is disclosed. Our contribution is a working, verifiable boundary between proposing a payment and permission to settle it.”

Before submission, make sure the recording clearly shows allowed execution and deployed-contract rejections, including their read-only label. No mined malicious-recipient rejection receipt exists. Upload with a share link judges can open.
