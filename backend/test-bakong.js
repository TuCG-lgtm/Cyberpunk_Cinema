// Run this from YOUR machine (Cambodia network required).
//
// Usage:
//   cd backend
//   node test-bakong.js
//
// If you have a Bakong registered email, set it below — this attempts
// a fresh token via /v1/renew_token first, which is the documented fix
// for "Unauthorized, not yet requested for token" even when the
// existing token hasn't calendar-expired.

// Credentials come from backend/.env (BAKONG_TOKEN, BAKONG_ACCOUNT_ID,
// BAKONG_ENV, BAKONG_EMAIL) — never hard-code them here.
require('dotenv').config({ quiet: true });

const REGISTERED_EMAIL = process.env.BAKONG_EMAIL;

const bakong = require('./bakong');
const { buildKHQR } = require('./khqr');

(async () => {
  console.log('Using base URL:', bakong.baseUrl());
  console.log('Account:', bakong.accountId());

  console.log('\n--- Test 1: does this Bakong account exist? (field name fixed: account_id) ---');
  try {
    const r = await bakong.checkAccountExists();
    console.log('✅ Reached Bakong. Response:', JSON.stringify(r));
  } catch (e) {
    console.log('❌ Failed:', e.message);
  }

  if (REGISTERED_EMAIL) {
    console.log('\n--- Test 2: renew token using your registered email ---');
    try {
      const fresh = await bakong.renewToken(REGISTERED_EMAIL);
      console.log('✅ Got a fresh token:', fresh.slice(0, 40) + '...');
      process.env.BAKONG_TOKEN = fresh; // use it for the rest of this run
      console.log('   (using this fresh token for the remaining tests below)');
    } catch (e) {
      console.log('❌ renew_token failed:', e.message);
    }
  } else {
    console.log('\n--- Test 2: SKIPPED (no REGISTERED_EMAIL set at the top of this file) ---');
  }

  console.log('\n--- Test 3: generate a QR with your real account, check its MD5 ---');
  const qr = buildKHQR({ amount: 1.0, currency: 'USD', billNumber: 'TEST123' });
  console.log('QR string:', qr);
  const md5 = bakong.md5OfQr(qr);
  console.log('MD5:', md5);

  console.log('\n--- Test 4: check payment status for that QR (expect "not paid" — nobody scanned it) ---');
  try {
    const r = await bakong.checkTransactionByMd5(qr);
    console.log('✅ Reached Bakong. paid:', r.paid, '(should be false — this is a fresh unpaid QR)');
  } catch (e) {
    console.log('❌ Failed:', e.message);
  }

  console.log('\nDone.');
})();