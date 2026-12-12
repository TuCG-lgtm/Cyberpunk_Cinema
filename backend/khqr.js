/*
 * KHQR generator — CyberpunkCinema
 * ------------------------------------------------------------
 * Builds a Cambodia KHQR payment string following the EMVCo
 * merchant-presented QR spec (the same TLV format Bakong / ACLEDA
 * use). A bank app that supports KHQR will scan this and read the
 * merchant name and the exact amount.
 *
 * The account defaults to BAKONG_ACCOUNT_ID from .env — your real
 * Bakong account — so a QR built here and a payment check against
 * bakong.js are checking the SAME account. If BAKONG_ACCOUNT_ID isn't
 * set, it falls back to a placeholder that will never match a real
 * payment (useful for pure demo mode with no Bakong credentials).
 *
 * TLV = Tag (2 digits) + Length (2 digits) + Value.
 * The whole string ends with tag 63 = CRC16-CCITT (0x1021, init 0xFFFF).
 */

// One TLV field: "ID" + 2-digit length + value
function field(id, value) {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

// CRC16-CCITT (False) — polynomial 0x1021, init 0xFFFF
function crc16(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Build a KHQR string.
 * @param {object} o
 * @param {number} o.amount        e.g. 18.40
 * @param {string} [o.currency]    'USD' or 'KHR'   (default USD)
 * @param {string} [o.merchant]    merchant name shown in the app
 * @param {string} [o.city]        merchant city
 * @param {string} [o.account]     Bakong account id — defaults to
 *                                 BAKONG_ACCOUNT_ID from .env
 * @param {string} [o.billNumber]  reference shown to the payer (booking ref)
 * @param {number} [o.expiresInMs] how long the QR stays valid (default 5 min)
 */
function buildKHQR({
  amount,
  currency = "USD",
  merchant = "CyberpunkCinema",
  city = "PHNOM PENH",
  account = process.env.BAKONG_ACCOUNT_ID || "lotus_cinema@aclb", // real account if configured, demo placeholder otherwise
  billNumber,
  expiresInMs = 5 * 60 * 1000, // matches the 5-minute countdown on the checkout page
} = {}) {
  // ISO 4217 numeric currency codes
  const CUR = { USD: "840", KHR: "116" };
  const cur = CUR[currency] || CUR.USD;

  // amount: KHR has no decimals, USD keeps 2
  const amt = currency === "KHR" ? String(Math.round(amount)) : amount.toFixed(2);

  // 00 – payload format indicator
  let s = field("00", "01");
  // 01 – point of initiation: 12 = dynamic (amount included, one-time)
  s += field("01", "12");

  // 29 – Bakong account information (individual template, per NBC's KHQR spec)
  //   00 = the Bakong account id itself, e.g. name@bkrt
  s += field("29", field("00", account));

  // 52 – merchant category code (7832 = cinemas)
  s += field("52", "7832");
  // 53 – transaction currency
  s += field("53", cur);
  // 54 – transaction amount
  s += field("54", amt);
  // 58 – country code
  s += field("58", "KH");
  // 59 – merchant name
  s += field("59", merchant.slice(0, 25));
  // 60 – merchant city
  s += field("60", city.slice(0, 15));

  // 62 – additional data (01 = bill number / reference)
  if (billNumber) {
    s += field("62", field("01", String(billNumber).slice(0, 25)));
  }

  // 99 – timestamps (ms since epoch). A DYNAMIC KHQR (tag 01 = 12) must carry
  //   an expiry or Bakong-connected apps reject it as "QR code has expired".
  //   00 = creation time, 01 = expiration time
  const now = Date.now();
  s += field("99", field("00", String(now)) + field("01", String(now + expiresInMs)));

  // 63 – CRC. The 4 hex digits are computed over everything INCLUDING "6304"
  s += "6304";
  s += crc16(s);

  return s;
}

module.exports = { buildKHQR, crc16 };