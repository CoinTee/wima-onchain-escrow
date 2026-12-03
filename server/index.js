const path = require('node:path');
const fs = require('node:fs');
require('dotenv').config();
const express = require('express');
const Database = require('better-sqlite3');
const { randomUUID } = require('node:crypto');

const app = express();
const port = Number(process.env.PORT || 3000);
const dbPath = path.resolve(process.env.DB_PATH || './data/wima.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL,
    description TEXT NOT NULL, price_kes INTEGER NOT NULL CHECK(price_kes > 0),
    seller_name TEXT NOT NULL, location TEXT NOT NULL, created_at TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY, listing_id TEXT NOT NULL REFERENCES listings(id),
    buyer_name TEXT NOT NULL, seller_name TEXT NOT NULL, amount_kes INTEGER NOT NULL,
    status TEXT NOT NULL, buyer_meetup INTEGER NOT NULL DEFAULT 0,
    seller_meetup INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, transaction_id TEXT NOT NULL REFERENCES transactions(id),
    actor TEXT NOT NULL, action TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT NOT NULL
  );
`);
const seed = db.prepare('SELECT COUNT(*) AS n FROM listings').get();
if (seed.n === 0) {
  const insert = db.prepare(`INSERT INTO listings
    (id,title,category,description,price_kes,seller_name,location,created_at)
    VALUES (@id,@title,@category,@description,@price,@seller,@location,@created)`);
  const now = new Date().toISOString();
  db.transaction(() => [
    { title: 'iPhone 13 · 128 GB', category: 'Phones', description: 'Good condition, unlocked. Includes charging cable.', price: 52000, seller: 'Amina' },
    { title: 'MacBook Air M1 · 8/256 GB', category: 'Laptops', description: 'Lightly used laptop. Battery and device can be inspected at handover.', price: 85000, seller: 'Brian' },
    { title: 'Apple Watch SE · GPS', category: 'Wearables', description: 'Good condition with original band. Meet in a public place.', price: 24000, seller: 'Njeri' }
  ].forEach((item, i) => insert.run({ ...item, id: `seed-${i + 1}`, location: 'Nairobi', created: now })))();
}

app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, '..', 'public')));
const now = () => new Date().toISOString();
const clean = (value, max = 180) => String(value ?? '').trim().slice(0, max);
const fail = (res, code, message) => res.status(code).json({ error: message });
const event = db.prepare('INSERT INTO events (transaction_id,actor,action,details,created_at) VALUES (?,?,?,?,?)');
const getTransaction = db.prepare(`SELECT t.*, l.title AS listing_title, l.category, l.location
  FROM transactions t JOIN listings l ON l.id=t.listing_id WHERE t.id=?`);

app.get('/api/config', (_req, res) => res.json({
  app: 'WIMA Marketplace Prototype', network: 'Arc Testnet', chainId: 5042002,
  currency: 'KES', escrowMode: 'simulated', walletConnected: false,
  notice: 'No blockchain transaction or payment is performed by this prototype.'
}));
app.get('/api/listings', (_req, res) => res.json(db.prepare('SELECT * FROM listings WHERE active=1 ORDER BY created_at DESC').all()));
app.post('/api/listings', (req, res) => {
  const title = clean(req.body.title, 100), category = clean(req.body.category, 40);
  const description = clean(req.body.description, 600), seller = clean(req.body.sellerName, 70);
  const location = clean(req.body.location, 80), price = Number(req.body.priceKes);
  if (!title || !category || !description || !seller || !location || !Number.isSafeInteger(price) || price < 1) return fail(res, 400, 'Enter a title, category, description, seller, location, and whole-number KSh price.');
  const listing = { id: randomUUID(), title, category, description, price_kes: price, seller_name: seller, location, created_at: now(), active: 1 };
  db.prepare(`INSERT INTO listings (id,title,category,description,price_kes,seller_name,location,created_at,active)
    VALUES (@id,@title,@category,@description,@price_kes,@seller_name,@location,@created_at,@active)`).run(listing);
  res.status(201).json(listing);
});
app.get('/api/transactions', (_req, res) => res.json(db.prepare(`SELECT t.*,l.title AS listing_title FROM transactions t JOIN listings l ON l.id=t.listing_id ORDER BY t.created_at DESC LIMIT 50`).all()));
app.post('/api/transactions', (req, res) => {
  const listing = db.prepare('SELECT * FROM listings WHERE id=? AND active=1').get(clean(req.body.listingId, 80));
  const buyer = clean(req.body.buyerName, 70);
  if (!listing) return fail(res, 404, 'Listing not found or no longer active.');
  if (!buyer) return fail(res, 400, 'Enter the buyer display name.');
  if (buyer.toLowerCase() === listing.seller_name.toLowerCase()) return fail(res, 400, 'Buyer and seller must be different demo participants.');
  const id = randomUUID(), timestamp = now();
  db.transaction(() => {
    db.prepare(`INSERT INTO transactions (id,listing_id,buyer_name,seller_name,amount_kes,status,created_at,updated_at)
      VALUES (?,?,?,?,?,'awaiting_funding',?,?)`).run(id, listing.id, buyer, listing.seller_name, listing.price_kes, timestamp, timestamp);
    event.run(id, buyer, 'transaction_created', `Started a prototype transaction for ${listing.title}. No payment was made.`, timestamp);
  })();
  res.status(201).json(getTransaction.get(id));
});
app.get('/api/transactions/:id', (req, res) => {
  const transaction = getTransaction.get(req.params.id);
  if (!transaction) return fail(res, 404, 'Transaction not found.');
  transaction.events = db.prepare('SELECT actor,action,details,created_at FROM events WHERE transaction_id=? ORDER BY id').all(req.params.id);
  res.json(transaction);
});
app.post('/api/transactions/:id/actions', (req, res) => {
  const id = req.params.id, action = clean(req.body.action, 32), actor = clean(req.body.actor, 70);
  const t = getTransaction.get(id);
  if (!t) return fail(res, 404, 'Transaction not found.');
  let status = t.status, buyerMeetup = t.buyer_meetup, sellerMeetup = t.seller_meetup;
  let details = '';
  if (action === 'simulate_funding' && actor === t.buyer_name && status === 'awaiting_funding') {
    status = 'funded_simulated'; details = 'Prototype funding marked complete. No KES or USDC was transferred.';
  } else if (action === 'confirm_meetup' && (actor === t.buyer_name || actor === t.seller_name) && status === 'funded_simulated') {
    if (actor === t.buyer_name) buyerMeetup = 1; else sellerMeetup = 1;
    if (buyerMeetup && sellerMeetup) status = 'inspection';
    details = `${actor} confirmed the meetup in the prototype. This is not a real QR scan or location check.`;
  } else if (action === 'accept' && actor === t.buyer_name && status === 'inspection') {
    status = 'released_simulated'; details = 'Buyer accepted the item in the prototype. No escrow funds were released.';
  } else if (action === 'dispute' && actor === t.buyer_name && ['funded_simulated', 'inspection'].includes(status)) {
    status = 'disputed'; details = 'Buyer opened a prototype dispute. No funds are held or returned.';
  } else if (action === 'close_dispute' && status === 'disputed' && (actor === t.buyer_name || actor === t.seller_name)) {
    status = 'closed_simulated'; details = 'Demo dispute closed by a participant. This does not resolve a real claim or move funds.';
  } else {
    return fail(res, 409, 'That action is not available for this participant at the current stage.');
  }
  const timestamp = now();
  db.transaction(() => {
    db.prepare('UPDATE transactions SET status=?,buyer_meetup=?,seller_meetup=?,updated_at=? WHERE id=?').run(status, buyerMeetup, sellerMeetup, timestamp, id);
    event.run(id, actor, action, details, timestamp);
  })();
  const updated = getTransaction.get(id);
  updated.events = db.prepare('SELECT actor,action,details,created_at FROM events WHERE transaction_id=? ORDER BY id').all(id);
  res.json(updated);
});
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));
app.listen(port, () => console.log(`WIMA prototype listening at http://localhost:${port}`));
