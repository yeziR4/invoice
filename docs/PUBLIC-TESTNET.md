# Public Sepolia verification and remaining submission work

The deployment and both payment paths are complete. See [the public proof page](https://invoiceguard-hasan.yezirhasan.chatgpt.site/proof), [deployment evidence](../deployments/sepolia.json), and [submission package](SUBMISSION.md).

## Completed

- Official BasicAccount, DemoUSD, InvoicePayments and bound ExecutionVerifier deployed.
- Verifier read access configured with zero execution permissions.
- Exact payInvoice target guard and distinct owner-sign/broadcaster-submit grants configured.
- Reviewer approved the demo recipient; 100 igUSD paid under the automatic limit.
- Reviewer separately approved the exact 840 igUSD invoice; payment completed and approval was consumed.
- ENSv2 name registered, resolving to the approved recipient, and shown in the app.
- Live read-only calls reject unknown recipients, unapproved large invoices and duplicate IDs. These are deployed-contract simulations, not mined rejection transactions.
- Source, reproducible tests, deployment records, scope disclosure and human demo script prepared. Public GitHub publication is blocked pending repository creation.

## Remaining

1. Create an empty public GitHub repository and push the prepared source. Automatic repository creation was rejected by the connected GitHub app.
2. Record a 2–4 minute human-narrated demo showing permitted execution and deployed-contract rejections. The current rejection proof uses read-only calls; there is no mined malicious-recipient rejection receipt. Show that distinction explicitly. If a mined rejection is requested, a wallet-authorized attempt is still needed; do not re-label old out-of-gas configuration failures as policy denials.
3. Submit the [Bloxchain Builder Feedback Form](https://forms.gle/DKkTisEkeEeh7nay7) with public repository and root FEEDBACK.md links, then record actual completion in the submission.
4. Review and submit the ETHGlobal entry with source, public app, proof page, AI disclosure, and the human-narrated video.

ENS prize readiness additionally depends on demonstrating meaningful agent identity/discoverability. The present integration is a real vendor lookup and invoice destination; agent metadata and a hosted AI runtime are not configured. Uniswap remains quote-only and is not a completed prize target.

## Reproduce without a wallet

```sh
npm ci
npm run verify:sepolia
```

This checks the current Sepolia deployment through public RPC without any signing key. It verifies both successful payment receipts, exact Transfer/InvoicePaid events, reviewer approval consumption, ENS resolution, mandate bindings/limits, and exact error names from three read-only policy-rejection calls. A network failure is a failure to verify, never evidence of a rejected payment.

## Set up a separate treasury

Use the app’s Testnet setup with an owner, broadcaster and recovery wallet. Set the reviewer independently from owner and broadcaster (it may be recovery). Fund transaction senders with faucet Sepolia ETH. Mint the official account, deploy/fund the demo token and mandate, deploy the verifier, then sign each configuration as owner and submit it as broadcaster. Approve recipients and larger invoices as reviewer. EIP-5792 atomic wallet batches are required; separate-send fallback is disabled. Local test mnemonics must never be imported into public-network wallets.
