import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { FEST_EVENTS, PASS_CATALOG, SCHEDULE_SLOTS, SPATIAL_ARENAS } from './src/data/catalog.js';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const SANDBOX_SECRET = crypto.randomBytes(32).toString('hex');

const orders = new Map();
const issuedPasses = new Map();

function getGatewayConfig() {
  const keyId = (process.env.PAYMENT_KEY_ID || '').trim();
  const keySecret = (process.env.PAYMENT_KEY_SECRET || '').trim();
  const isLive = Boolean(keyId && keySecret);
  return {
    mode: isLive ? 'live' : 'sandbox',
    keyId: isLive ? keyId : 'rzp_test_ignitia_sandbox',
    secret: isLive ? keySecret : SANDBOX_SECRET,
  };
}

function createSignature(orderId, paymentId, secret) {
  return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

function verifySignature(expected, actual) {
  if (!expected || !actual || expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(actual, 'utf8'));
}

const app = express();
app.use(express.json({ limit: '64kb' }));

// Serve plain HTML, CSS, JS, and generated images directly
app.use(express.static(path.resolve(process.cwd(), 'public')));
app.use('/src/assets', express.static(path.resolve(process.cwd(), 'src/assets')));

// Docker healthcheck
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ignitia-psit-web', gatewayMode: getGatewayConfig().mode });
});

// Fest catalog
app.get('/api/catalog', (_req, res) => {
  res.json({
    arenas: SPATIAL_ARENAS,
    passes: PASS_CATALOG,
    events: FEST_EVENTS,
    schedule: SCHEDULE_SLOTS,
  });
});

// Create payment order with server-calculated pricing
app.post('/api/payments/create-order', (req, res) => {
  const { passId, eventId, quantity = 1, attendeeName, attendeeEmail, collegeName, academicYear, phone } = req.body || {};

  const qty = Number(quantity);
  const passTier = PASS_CATALOG.find((p) => p.id === passId);
  if (!passTier || !Number.isInteger(qty) || qty < 1 || qty > 5) {
    return res.status(400).json({ error: 'Select a valid pass tier and quantity (1-5).' });
  }

  const name = String(attendeeName || '').trim();
  const email = String(attendeeEmail || '').trim().toLowerCase();
  const college = String(collegeName || '').trim();
  const digits = String(phone || '').replace(/\D/g, '');

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || college.length < 2 || digits.length < 10) {
    return res.status(400).json({ error: 'Please enter valid name, email, college, and 10-digit phone.' });
  }

  const amountInr = passTier.priceInr * qty;
  const orderId = `order_ign_${crypto.randomBytes(5).toString('hex')}`;
  const cfg = getGatewayConfig();

  orders.set(orderId, {
    orderId,
    passId: passTier.id,
    passTitle: passTier.name,
    quantity: qty,
    amountInr,
    attendeeName: name,
    attendeeEmail: email,
    collegeName: college,
    academicYear: String(academicYear || '2nd Year'),
    status: 'created',
  });

  res.status(201).json({ orderId, amountInr, keyId: cfg.keyId, gatewayMode: cfg.mode, passTitle: passTier.name });
});

// Sandbox payment confirmation
app.post('/api/payments/authorize-sandbox', (req, res) => {
  const cfg = getGatewayConfig();
  if (cfg.mode !== 'sandbox') {
    return res.status(403).json({ error: 'Sandbox mode disabled when live keys are configured.' });
  }
  const { orderId, paymentMethod = 'upi' } = req.body || {};
  const order = orders.get(orderId);
  if (!order || order.status === 'paid') {
    return res.status(400).json({ error: 'Invalid or already paid order.' });
  }
  const paymentId = `pay_ign_${crypto.randomBytes(5).toString('hex')}`;
  const signature = createSignature(orderId, paymentId, cfg.secret);
  res.json({ orderId, paymentId, signature, paymentMethod });
});

// Verify HMAC-SHA256 signature & issue Digital E-Pass
app.post('/api/payments/verify', (req, res) => {
  const { orderId, paymentId, signature, paymentMethod = 'upi' } = req.body || {};
  const order = orders.get(orderId);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const cfg = getGatewayConfig();
  const expected = createSignature(orderId, paymentId, cfg.secret);
  if (!verifySignature(expected, String(signature || ''))) {
    return res.status(400).json({ error: 'Payment signature verification failed.' });
  }

  order.status = 'paid';
  const passCode = `IGN26-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const pass = {
    passCode,
    orderId,
    paymentId,
    paymentMethod,
    passTitle: order.passTitle,
    quantity: order.quantity,
    amountPaidInr: order.amountInr,
    attendeeName: order.attendeeName,
    attendeeEmail: order.attendeeEmail,
    collegeName: order.collegeName,
    academicYear: order.academicYear,
  };
  issuedPasses.set(passCode, pass);
  res.json({ verified: true, pass });
});

// Look up passes by email
app.get('/api/passes/lookup', (req, res) => {
  const email = String(req.query.email || '').trim().toLowerCase();
  const passes = Array.from(issuedPasses.values()).filter((p) => p.attendeeEmail === email);
  res.json({ passes });
});

app.get('*', (_req, res) => {
  res.sendFile(path.resolve(process.cwd(), 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`IGNITIA server running on http://0.0.0.0:${PORT}`);
});
