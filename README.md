# WIMA — On-chain Escrow Marketplace Prototype

A standalone bootstrapped WIMA marketplace application, separate from the existing GitHub Pages pitch website. It includes a real local SQLite database and working listing and transaction workflow. Arc is the intended settlement network.

> **Prototype boundary:** database-backed marketplace actions work locally. Wallet connection, funding, escrow, QR meetup confirmation, and release are not live; those workflow actions are simulations and do not move money or call a blockchain. Circle Wallets is presented as a proposed wallet option only. The site is not affiliated with or endorsed by Circle. No KYC, wallet, Circle, M-Pesa, or smart-contract integration is active. Do not use real funds or personal identity information.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
cp .env.example .env
npm start
```

Open <http://localhost:3000>. The SQLite database is created at `data/wima.sqlite` on first run. Listings, transactions, and their event history persist across restarts.

## Included prototype workflows

- Browse and create Kenyan technology listings.
- Create a transaction from a listing.
- Walk a transaction through simulated funding, two-sided meetup confirmation, buyer inspection, acceptance, or a dispute.
- Inspect a chronological transaction event log.
- Display Arc testnet as the intended network; no wallet or RPC transaction is used.
- Present Circle Wallets as a proposed user-authorized wallet experience. The connection control is deliberately disabled because no Circle integration is configured.

## Wallet and Arc integration status

The interface is pitch-ready as a proposed Circle Wallets experience, not a live Circle integration. Before enabling it, confirm directly with Circle the required wallet custody model, onboarding/API requirements, regional availability, and support for the desired Arc network. User-authorized signing should not be described as user-exclusive key custody unless the selected product terms and architecture support that claim. WIMA must never request users' seed phrases or private keys.

Arc testnet metadata is shown for product direction; do not assume Circle Wallets user-controlled web-wallet support on Arc testnet until confirmed against Circle's current official supported-chain documentation. The current backend has no Circle credentials, wallet account mapping, signing, RPC calls, or transaction receipt verification.

## Database and API

- `GET /api/config` — prototype/network metadata.
- `GET /api/listings` — active listings.
- `POST /api/listings` — create a listing.
- `GET /api/transactions` — recent transactions.
- `POST /api/transactions` — start a transaction for a listing.
- `GET /api/transactions/:id` — transaction and event history.
- `POST /api/transactions/:id/actions` — perform an allowed prototype workflow action.

## Before any real-money launch

Add authenticated accounts and authorization; independently review a purpose-built escrow contract; validate Arc network and USDC contract details against Circle's official documentation; implement an explicitly selected wallet model and secure transaction verification; define dispute, refund, custody, consumer-protection, privacy, and compliance operations; obtain security and legal reviews. The local SQLite setup is for a prototype, not a production deployment or multi-instance server.
