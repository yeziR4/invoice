# Builder feedback — InvoiceGuard

Intended public source: https://github.com/yeziR4/invoiceguard — awaiting repository creation; the connected GitHub app lacks creation permission.

Public verification: https://invoiceguard-hasan.yezirhasan.chatgpt.site/proof

Final implementation: two governed Sepolia payments (100 and 840 igUSD) completed, the second after exact reviewer approval. Atomic wallet batches and the deployed read-only verifier prevent caught inner failures from being presented as successful settlement. Full receipts are in [deployments/sepolia.json](deployments/sepolia.json).

## Bloxchain SDK 2.0.2 / contracts 2.0.0

- Positive: published artifacts, SDK role/guard encoders, official address catalog, and inner transaction outcome helpers enable integration without altering core contracts.
- Critical documentation distinction: target allowlists do not restrict recipients encoded in calldata. InvoiceGuard therefore adds its own invoice mandate with approved vendors and budgets.
- Important execution distinction: request-and-approve meta-transactions bypass the direct timelock. The app documents this and adds exact independent invoice review for larger payments.
- A successful outer receipt is insufficient. We require a COMPLETED inner record plus InvoicePaid event, and test actual token balance movement locally.
- Practical friction: artifact bytecode requires an Osaka-compatible EVM; common older local nodes do not support transient storage. The tests use a published Anvil binary rather than patching protocol sources.
- Frontend build warning: an SDK ABI JSON is imported both with and without JSON attributes. Vite builds successfully but reports the inconsistent attributes.
- Browser wallet integration: querying `eth_accounts` does not populate viem's WalletClient.account. The SDK signer correctly refuses such a client. InvoiceGuard now rebinds the currently selected public address as a JSON-RPC account for each action; regression coverage signs and submits both configuration batches through an injected-provider-style client on a real local EVM.
- TypeScript JSON inference broadens catalog fields; the loaded package JSON needs an explicit official-address type boundary before passing to the SDK.
- Sepolia's published 100,000,000-gas mint envelope can produce an unaffordable wallet quote if the wallet applies a roughly one-gwei default priority fee. InvoiceGuard now reads current block and RPC gas-price data, preserves the full published gas limit and strict simulation, explicitly supplies a fee cap through the SDK, and checks balance against the maximum cost before requesting a signature. The SDK `gasPrice` option is an EIP-1559 cap and chooses its own priority fee; this should ideally expose max-fee and priority-fee fields independently.

The Bloxchain Builder Feedback Form has **not** been submitted. Submit https://forms.gle/DKkTisEkeEeh7nay7 after the repository is public and note completion in the hackathon submission.

## ENSv2

- Use a supported viem version and Sepolia's canonical Universal Resolver rather than hardcoding implementation addresses.
- Useful practical distinction: resolving an identity does not authorize an invoice destination. The reviewer must pin and approve the resulting recipient address.
- Registered `invoiceguard-hasan.eth` on Sepolia and verified its address through the canonical Universal Resolver in both the app and a public read-only verifier. The resolved address feeds invoice drafting, then goes through separate vendor authorization.
- The registration UI displays USD-denominated pricing for freely minted test MockUSDC. Explicit test-token labeling and an integrated funding button reduced confusion; InvoiceGuard now provides that button and verifies the actual mint event.
- Description and URL records were unset at verification. Agent-specific metadata and delegated record editing were not implemented; no live experience with those capabilities is claimed.

## Uniswap

- Implemented a server-side Trading API quote adapter; provider credentials stay outside the frontend.
- Quote requests are read-only Ethereum mainnet WETH→USDC; no swap execution or connection to Sepolia token funding exists yet.
- No live API key was configured, so no claims are made about tested Uniswap quotes or successful routing.
- The Uniswap Developer Feedback Form has **not** been submitted. Complete https://developers.uniswap.org/hackathon-feedback with a public repository and this file when the integration is verified.

## Live guard execution gas

The published official Sepolia BasicAccount needed an estimated 5,706,412 gas for the two-action guard batch, versus much lower cost on an Osaka local fork. Our initial 4M outer cap reverted twice in the EngineBlox delegatecall. We now estimate the exact full signed call and simulate using the exact send envelope; at 7,183,015 gas, live `eth_simulateV1` reported inner COMPLETED and 5,645,203 gas used. This was read-only verification, not a successful public configuration transaction. Keeping the official network gas overlays and current gas-schedule differences prominent would help builders avoid testing only local template costs.

MetaMask's auto-enabled EIP-7702 route subsequently replaced our direct-call gas envelope with its own batch estimate. The outer `redeemDelegations` transaction succeeded while the account's inner guard execution recorded FAILED/OOG. We detected this through SDK inner-receipt verification. A gas estimator that treats caught inner failure as success can underprice these batches. At that stage, the app blocked delegated broadcasters and invalidated consumed signatures. That interim restriction has since been superseded by the atomic execution path described below.

The code-before-send check also proved insufficient when MetaMask upgraded the EOA during wallet confirmation. We replaced UI submissions with required-atomic EIP-5792 operation-plus-postcondition batches. A bound read-only verifier checks exact transaction parameters and COMPLETED status. Its zero-execution-permission reader role is bootstrapped in the same atomic pattern. This makes failed inner execution visible to the wallet’s gas estimator as an outer revert and rolls back consumed nonces and ledger effects. Local actual-artifact tests and a historical live Sepolia read-only replay cover success and rollback; the public verifier deployment, reader-role bootstrap, guard setup, role setup, and both payments have now completed through that path on Sepolia. The checker has zero execution permissions. See the deployment record for each receipt.
