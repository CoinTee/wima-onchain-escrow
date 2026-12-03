# WIMA — On-chain Escrow Marketplace Prototype

A standalone bootstrapped WIMA marketplace application. This repository is separate from the existing GitHub Pages pitch website. It includes a real local SQLite database and a working listing/transaction workflow, with Arc testnet shown as the intended chain.

> **Prototype boundary:** database-backed marketplace actions work locally. Funding, escrow, QR meetup confirmation, and release are simulated and do not move money or call a blockchain. No KYC, wallet, Circle, M-Pesa, or smart-contract integration is active. Do not use real funds or personal identity information.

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
- Choose the acting buyer or seller in the prototype UI.
- Display Arc testnet configuration as the planned network; no wallet or RPC write is performed.

## Arc configuration

The app defaults to Arc Testnet metadata (chain ID `5042002`). Check the current official Arc developer documentation before connecting a wallet or deploying anything. Set `ARC_RPC_URL` only when you are ready to build and verify a real integration. The current prototype does not use this variable or send transactions. Never put a private key in this app or commit secrets.

## API

- `GET /api/config` — prototype/network metadata.
- `GET /api/listings` — active listings.
- `POST /api/listings` — create a listing.
- `GET /api/transactions` — recent transactions.
- `POST /api/transactions` — start a transaction for a listing.
- `GET /api/transactions/:id` — transaction and event history.
- `POST /api/transactions/:id/actions` — perform an allowed prototype workflow action.

## Before any real-money launch

Add authenticated accounts and authorization; independently review a purpose-built escrow contract; validate Arc network and USDC contract details against Circle's official docs; implement wallet signing and transaction verification; define dispute, refund, custody, consumer-protection, privacy, and compliance operations; and obtain security and legal reviews. The local SQLite setup is for a prototype, not a production deployment or multi-instance server.
