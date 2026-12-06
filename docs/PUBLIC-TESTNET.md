# Public Sepolia completion checklist

Status: BasicAccount, DemoUSD and InvoicePayments deployments plus 10,000 igUSD funding are complete on Ethereum Sepolia; permission configuration, payment evidence and ENS identity remain pending. Verified account: `0x77186c3B66D2F328A081719756EB55b0329C19CC`. Mint transaction, actual fee, roles, timelock and factory lineage are recorded in `deployments/sepolia.json`. Local integration tests do not establish a public-chain payment.

1. Open the hosted app in a browser with an Ethereum wallet. Use test ETH only. Connect owner and switch to Sepolia.
2. Select distinct owner, broadcaster, and recovery wallets. Set the reviewer to a wallet independent of owner and broadcaster; reviewer may equal recovery. Each sender needs faucet test ETH. Never import the local test mnemonic.
3. Mint a BasicAccount through the official factory using Testnet setup. Save the mint hash and clone address. Existing current-factory clones can be imported.
4. Deploy DemoUSD, then deploy InvoicePayments with the governed account and independent reviewer. Record addresses and deployment receipts. Constructor limits: 250 / 1,500 / 2,500 igUSD. Test token uses six decimals and has no monetary value.
5. Fund InvoicePayments with test tokens from the deployer's DemoUSD supply. This app never asks for ERC20 unlimited approvals.
6. As owner, sign guard configuration. Click **Choose broadcaster account**, select the authorized broadcaster, then submit. If it is missing, use **Choose accounts in MetaMask** to authorize it. Use **Switch account** to select owner for role signing, then choose broadcaster for submission. Pending signatures remain in this tab through refreshes until expiry; **Disconnect wallet** is available in the account chooser. Confirm both inner COMPLETED records.
7. As reviewer, approve a test vendor address. Resolve a real vendor or agent ENSv2 name on Sepolia and verify that the address matches the approved vendor. Register a name and publish useful description/service records via ENS if needed. No prefilled sandbox address is a real approved vendor.
8. Import a new invoice for that vendor. Verify on-chain, sign as owner, and submit as broadcaster. Check actual InvoicePaid and ERC20 Transfer events, token balance movement, and the Bloxchain inner status.
9. For an over-250 invoice, show rejection before human approval. Approve the exact invoice as reviewer, then sign and submit it separately. Changing amount or recipient invalidates that approval.
10. For on-chain rejection evidence, submit a signed payment to an unapproved recipient using a dedicated Sepolia script derived from the integration test. The UI intentionally rejects the obvious invalid proposal before asking for a wallet signature. Verify FAILED inner status and VendorNotApproved revert bytes. Do not equate UI refusal with an on-chain rejection.
11. Put explorer URLs and transaction IDs into a deployment record in the public repository. Complete sponsor feedback forms. Record a human-narrated 2–4 minute demo at 720p or higher.

The draft lacks public repository access, public testnet receipts, and an independently verified resolving ENS name. Do not mark these as completed until observed.
