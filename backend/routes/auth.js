const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { getDb } = require('../db');
const { sign, auth } = require('../config/auth');
const { releaseBooking } = require('../bookingLifecycle');
const { getMembership } = require('../membership');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const AVATAR_DIR = path.join(__dirname, '..', 'uploads', 'avatars');
fs.mkdirSync(AVATAR_DIR, { recursive: true });
const AVATAR_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    AVATAR_EXT[file.mimetype] ? cb(null, true) : cb(new Error('Only JPG, PNG or WEBP images are allowed')),
});
// Avatars are files named by user id, so no database column is needed.
function avatarUrlFor(id) {
  for (const ext of Object.values(AVATAR_EXT)) {
    const f = path.join(AVATAR_DIR, `u${id}.${ext}`);
    if (fs.existsSync(f)) return `/api/uploads/avatars/u${id}.${ext}?v=${Math.floor(fs.statSync(f).mtimeMs)}`;
  }
  return null;
}
function removeAvatarFiles(id) {
  for (const ext of Object.values(AVATAR_EXT)) {
    try { fs.unlinkSync(path.join(AVATAR_DIR, `u${id}.${ext}`)); } catch { /* none */ }
  }
}

const router = express.Router();

// Normalise a Cambodian phone number to "+855XXXXXXXX" (null if invalid).
function normalizePhone(input) {
  let d = String(input || '').replace(/\D/g, '');
  if (d.startsWith('855')) d = d.slice(3);
  d = d.replace(/^0+/, '');
  if (d.length < 8 || d.length > 9) return null;
  return '+855' + d;
}

// All stored spellings a phone might have (older rows were free-form).
function phoneVariants(p) {
  const n = p.slice(4); // national digits
  return [p, '855' + n, '0' + n, n];
}
const findByPhone = (db, p) =>
  db
    .prepare('SELECT * FROM users WHERE phone IN (?,?,?,?)')
    .get(...phoneVariants(p));

// POST /api/auth/register  (email + password signup — CUSTOMER only)
router.post('/register', async (req, res) => {
  const { username, email, password, fullName } = req.body || {};
  if (!username || !email || !password)
    return res.status(400).json({ error: 'Username, email and password are required' });
  const phone = req.body.phone ? normalizePhone(req.body.phone) : null;
  const db = getDb();
  const exists = await db
    .prepare('SELECT 1 FROM users WHERE email = ? OR username = ?')
    .get(email, username);
  if (exists) return res.status(409).json({ error: 'Email or username already in use' });
  const info = await db
    .prepare(
      'INSERT INTO users (username,email,password_hash,role,full_name,phone) VALUES (?,?,?,?,?,?)'
    )
    .run(username, email, bcrypt.hashSync(password, 10), 'CUSTOMER', fullName || null, phone);
  const user = await db.prepare('SELECT * FROM users WHERE user_id = ?').get(info.lastInsertRowid);
  res.json({ token: sign(user), user: publicUser(user) });
});

// POST /api/auth/login  (email or username + password; managers use this too)
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password)
    return res.status(400).json({ error: 'Account and password are required' });
  const db = getDb();
  const user = await db
    .prepare('SELECT * FROM users WHERE email = ? OR username = ?')
    .get(email, email);
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    return res.status(401).json({ error: 'Wrong account or password' });
  res.json({ token: sign(user), user: publicUser(user) });
});

// ---- Phone login / signup with a one-time code (no password) ----
// Codes live in memory. SMS goes out through Twilio when TWILIO_ACCOUNT_SID,
// TWILIO_AUTH_TOKEN and TWILIO_FROM (or TWILIO_MESSAGING_SERVICE_SID) are set.
// Without them the server runs in DEMO mode and returns the code in the
// response so the flow can still be tested. Force with OTP_DEMO=true|false.
const twilioReady = () =>
  !!(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    (process.env.TWILIO_FROM || process.env.TWILIO_MESSAGING_SERVICE_SID)
  );
const isDemo = () =>
  process.env.OTP_DEMO ? process.env.OTP_DEMO === 'true' : !twilioReady();
const otps = new Map(); // phone -> { code, exp, tries, last, purpose, username }

async function sendSms(phone, code) {
  if (isDemo()) {
    console.log(`[OTP demo] ${phone} -> ${code}`);
    return;
  }
  if (!twilioReady()) throw new Error('SMS provider is not configured');
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const body = new URLSearchParams({
    To: phone,
    Body: `Your CyberpunkCinema verification code is ${code}. It expires in 5 minutes.`,
  });
  if (process.env.TWILIO_MESSAGING_SERVICE_SID)
    body.set('MessagingServiceSid', process.env.TWILIO_MESSAGING_SERVICE_SID);
  else body.set('From', process.env.TWILIO_FROM);
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization:
        'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    console.error('[SMS] Twilio error', r.status, j.code, j.message);
    throw new Error(j.message || 'Twilio rejected the message');
  }
}

// POST /api/auth/otp/request  { phone, purpose: 'login'|'signup', username? }
router.post('/otp/request', async (req, res) => {
  const { purpose, username } = req.body || {};
  const phone = normalizePhone(req.body && req.body.phone);
  if (!phone) return res.status(400).json({ error: 'Enter a valid phone number' });
  const db = getDb();
  const existing = await findByPhone(db, phone);
  if (purpose === 'signup') {
    if (!username) return res.status(400).json({ error: 'Username is required' });
    if (existing) return res.status(409).json({ error: 'This phone number already has an account' });
    const taken = await db.prepare('SELECT 1 FROM users WHERE username = ?').get(username);
    if (taken) return res.status(409).json({ error: 'Username already in use' });
  } else if (!existing) {
    return res.status(404).json({ error: 'No account with this phone number. Sign up first.', code: 'NO_ACCOUNT' });
  }
  const prev = otps.get(phone);
  if (prev && Date.now() - prev.last < 30000)
    return res.status(429).json({ error: 'Please wait 30 seconds before requesting a new code' });

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  otps.set(phone, {
    code, exp: Date.now() + 5 * 60000, tries: 0, last: Date.now(),
    purpose: purpose === 'signup' ? 'signup' : 'login',
    username: username || null,
  });
  try {
    await sendSms(phone, code);
  } catch (e) {
    otps.delete(phone);
    return res.status(502).json({
      error: "We couldn't send the SMS right now. Please try again later.",
    });
  }
  res.json({ sent: true, ...(isDemo() ? { devCode: code } : {}) });
});

// POST /api/auth/otp/verify  { phone, code }
router.post('/otp/verify', async (req, res) => {
  const phone = normalizePhone(req.body && req.body.phone);
  const code = String((req.body && req.body.code) || '').trim();
  const rec = phone && otps.get(phone);
  if (!rec || rec.exp < Date.now())
    return res.status(400).json({ error: 'Code expired. Request a new one.' });
  if (++rec.tries > 5) {
    otps.delete(phone);
    return res.status(429).json({ error: 'Too many attempts. Request a new code.' });
  }
  if (rec.code !== code) return res.status(401).json({ error: 'Wrong code' });
  otps.delete(phone);

  const db = getDb();
  let user = await findByPhone(db, phone);
  if (rec.purpose === 'signup') {
    if (user) return res.status(409).json({ error: 'This phone number already has an account' });
    const info = await db
      .prepare(
        'INSERT INTO users (username,email,password_hash,role,full_name,phone) VALUES (?,?,?,?,?,?)'
      )
      .run(
        rec.username,
        `${phone.slice(1)}@phone.lotus.local`,
        bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 10),
        'CUSTOMER', null, phone
      );
    user = await db.prepare('SELECT * FROM users WHERE user_id = ?').get(info.lastInsertRowid);
  }
  if (!user) return res.status(404).json({ error: 'Account not found' });
  res.json({ token: sign(user), user: publicUser(user) });
});

// ---- Firebase Phone Auth (the browser sends the SMS; we verify the result) ----
// Needs FIREBASE_API_KEY (the web API key of the Firebase project) in .env.

// Pre-flight before an SMS is sent: login needs an account, signup must not have one.
router.post('/phone/check', async (req, res) => {
  const { purpose, username } = req.body || {};
  const phone = normalizePhone(req.body && req.body.phone);
  if (!phone) return res.status(400).json({ error: 'Enter a valid phone number' });
  const db = getDb();
  const existing = await findByPhone(db, phone);
  if (purpose === 'signup') {
    if (!username) return res.status(400).json({ error: 'Username is required' });
    if (existing) return res.status(409).json({ error: 'This phone number already has an account' });
    const taken = await db.prepare('SELECT 1 FROM users WHERE username = ?').get(username);
    if (taken) return res.status(409).json({ error: 'Username already in use' });
  } else if (!existing) {
    return res.status(404).json({ error: 'No account with this phone number. Sign up first.', code: 'NO_ACCOUNT' });
  }
  res.json({ ok: true });
});

// POST /api/auth/firebase  { idToken, purpose, username? }
router.post('/firebase', async (req, res) => {
  const key = process.env.FIREBASE_API_KEY;
  if (!key) return res.status(501).json({ error: 'Firebase is not configured on the server' });
  const { idToken, purpose, username } = req.body || {};
  if (!idToken) return res.status(400).json({ error: 'Missing token' });

  // Ask Google who this token belongs to (also proves it is genuine and unexpired).
  const r = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  ).catch(() => null);
  const j = r && (await r.json().catch(() => ({})));
  const fbPhone = j && j.users && j.users[0] && j.users[0].phoneNumber;
  if (!r || !r.ok || !fbPhone)
    return res.status(401).json({ error: 'Could not verify your phone number' });
  const phone = normalizePhone(fbPhone);
  if (!phone) return res.status(400).json({ error: 'Unsupported phone number' });

  const db = getDb();
  let user = await findByPhone(db, phone);
  if (purpose === 'signup') {
    if (user) return res.status(409).json({ error: 'This phone number already has an account' });
    if (!username) return res.status(400).json({ error: 'Username is required' });
    const taken = await db.prepare('SELECT 1 FROM users WHERE username = ?').get(username);
    if (taken) return res.status(409).json({ error: 'Username already in use' });
    const info = await db
      .prepare(
        'INSERT INTO users (username,email,password_hash,role,full_name,phone) VALUES (?,?,?,?,?,?)'
      )
      .run(
        username,
        `${phone.slice(1)}@phone.lotus.local`,
        bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 10),
        'CUSTOMER', null, phone
      );
    user = await db.prepare('SELECT * FROM users WHERE user_id = ?').get(info.lastInsertRowid);
  }
  if (!user)
    return res.status(404).json({ error: 'No account with this phone number. Sign up first.', code: 'NO_ACCOUNT' });
  res.json({ token: sign(user), user: publicUser(user) });
});

// ---- Google sign-in (through Firebase). Customers only. ----
// Accounts that use Google get this marker instead of a password hash, so no password works.
const GOOGLE_HASH = 'google:';
const isGoogleUser = (u) => String(u.password_hash || '').startsWith(GOOGLE_HASH);
const googleHash = () => GOOGLE_HASH + crypto.randomBytes(16).toString('hex');

async function freeUsername(db, email) {
  let base = email.split('@')[0].replace(/[^a-z0-9._]/g, '').slice(0, 24);
  if (base.length < 3) base = `user${base}`;
  let name = base;
  while (await db.prepare('SELECT 1 FROM users WHERE username = ?').get(name))
    name = `${base}${crypto.randomInt(100, 10000)}`;
  return name;
}

// POST /api/auth/google  { idToken }
router.post('/google', async (req, res) => {
  const key = process.env.FIREBASE_API_KEY;
  if (!key) return res.status(501).json({ error: 'Firebase is not configured on the server' });
  const { idToken } = req.body || {};
  if (!idToken) return res.status(400).json({ error: 'Missing token' });

  const r = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  ).catch(() => null);
  const j = r && (await r.json().catch(() => ({})));
  const account = j && j.users && j.users[0];
  // Google has now confirmed the token is genuine, so its contents can be read.
  let claims = {};
  try {
    claims = JSON.parse(Buffer.from(String(idToken).split('.')[1], 'base64url').toString());
  } catch { /* not a token */ }
  if (
    !r || !r.ok || !account || !account.email || !account.emailVerified ||
    !claims.firebase || claims.firebase.sign_in_provider !== 'google.com'
  )
    return res.status(401).json({ error: 'Could not verify your Google account' });

  const email = account.email.toLowerCase();
  const db = getDb();
  let user = await db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(email);
  if (user) {
    if (user.role !== 'CUSTOMER')
      return res.status(403).json({ error: 'Staff accounts log in with their password' });
    if (!isGoogleUser(user)) {
      // Sign-up never checked who owns the email. A phone number on the account
      // could be someone else's way back in, so don't hand this account over.
      if (user.phone)
        return res.status(409).json({
          error: 'This email is on an account with a phone number. Please log in with your phone.',
        });
      // Google proves ownership, so the old password (which anyone could have set) goes.
      await db.prepare('UPDATE users SET password_hash = ? WHERE user_id = ?').run(googleHash(), user.user_id);
      user = await db.prepare('SELECT * FROM users WHERE user_id = ?').get(user.user_id);
    }
  } else {
    const info = await db
      .prepare(
        'INSERT INTO users (username,email,password_hash,role,full_name,phone) VALUES (?,?,?,?,?,?)'
      )
      .run(
        await freeUsername(db, email),
        email,
        googleHash(),
        'CUSTOMER',
        String(account.displayName || '').slice(0, 80) || null,
        null
      );
    user = await db.prepare('SELECT * FROM users WHERE user_id = ?').get(info.lastInsertRowid);
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

// GET /api/auth/me
router.get('/me', auth, async (req, res) => {
  const db = getDb();
  const user = await db
    .prepare('SELECT * FROM users WHERE user_id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(publicUser(user));
});

const PLACEHOLDER_EMAIL = /@phone\.lotus\.local$/;

// PUT /api/auth/me  { fullName?, username?, email? }  — edit own profile
router.put('/me', auth, async (req, res) => {
  const db = getDb();
  const me = await db.prepare('SELECT * FROM users WHERE user_id = ?').get(req.user.id);
  if (!me) return res.status(404).json({ error: 'User not found' });
  const body = req.body || {};

  let username = me.username;
  if (typeof body.username === 'string' && body.username.trim() !== me.username) {
    username = body.username.trim();
    if (username.length < 3 || username.length > 30)
      return res.status(400).json({ error: 'Username must be 3-30 characters' });
    const taken = await db
      .prepare('SELECT 1 FROM users WHERE username = ? AND user_id <> ?')
      .get(username, me.user_id);
    if (taken) return res.status(409).json({ error: 'Username already in use' });
  }

  let email = me.email;
  // email can only be added once, for accounts that signed up with a phone
  if (body.email && PLACEHOLDER_EMAIL.test(me.email)) {
    email = String(body.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ error: 'Enter a valid email address' });
    const taken = await db
      .prepare('SELECT 1 FROM users WHERE email = ? AND user_id <> ?')
      .get(email, me.user_id);
    if (taken) return res.status(409).json({ error: 'Email already in use' });
  }

  const fullName =
    typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 80) || null : me.full_name;

  await db
    .prepare('UPDATE users SET username = ?, email = ?, full_name = ? WHERE user_id = ?')
    .run(username, email, fullName, me.user_id);
  const user = await db.prepare('SELECT * FROM users WHERE user_id = ?').get(me.user_id);
  res.json({ token: sign(user), user: publicUser(user) });
});

// POST /api/auth/password  { current, next } — only for accounts that have a real password login
router.post('/password', auth, async (req, res) => {
  const { current, next } = req.body || {};
  const db = getDb();
  const me = await db.prepare('SELECT * FROM users WHERE user_id = ?').get(req.user.id);
  if (me && isGoogleUser(me))
    return res.status(400).json({ error: 'This account signs in with Google, not a password' });
  if (!me || PLACEHOLDER_EMAIL.test(me.email))
    return res.status(400).json({ error: 'This account signs in with a phone code, not a password' });
  if (!next || String(next).length < 6)
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  if (!current || !bcrypt.compareSync(current, me.password_hash))
    return res.status(401).json({ error: 'Current password is wrong' });
  await db
    .prepare('UPDATE users SET password_hash = ? WHERE user_id = ?')
    .run(bcrypt.hashSync(String(next), 10), me.user_id);
  res.json({ ok: true });
});

// GET /api/auth/membership — rank, XP and the discount the server will apply
router.get('/membership', auth, async (req, res) => {
  res.json(await getMembership(getDb(), req.user.id));
});

// POST /api/auth/avatar (multipart "file") / DELETE /api/auth/avatar
router.post('/avatar', auth, (req, res) => {
  avatarUpload.single('file')(req, res, async (err) => {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Image is over 3 MB' : err.message;
      return res.status(400).json({ error: msg });
    }
    if (!req.file) return res.status(400).json({ error: 'No file received' });
    const b = req.file.buffer;
    const real =
      (b[0] === 0xff && b[1] === 0xd8) ||
      (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) ||
      (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP');
    if (!real) return res.status(400).json({ error: 'That file is not a valid image' });
    removeAvatarFiles(req.user.id);
    fs.writeFileSync(path.join(AVATAR_DIR, `u${req.user.id}.${AVATAR_EXT[req.file.mimetype]}`), req.file.buffer);
    const user = await getDb().prepare('SELECT * FROM users WHERE user_id = ?').get(req.user.id);
    res.json({ user: publicUser(user) });
  });
});
router.delete('/avatar', auth, async (req, res) => {
  removeAvatarFiles(req.user.id);
  const user = await getDb().prepare('SELECT * FROM users WHERE user_id = ?').get(req.user.id);
  res.json({ user: publicUser(user) });
});

// DELETE /api/auth/me  { confirm: 'DELETE' } — customer deletes their own account.
// Past tickets are kept as anonymous sales records (reports, refunds and audits
// need them); everything personal is erased and the phone/username are freed.
router.delete('/me', auth, async (req, res) => {
  if (req.user.role === 'MANAGER')
    return res.status(403).json({ error: 'Manager accounts cannot be deleted here' });
  if (!req.body || req.body.confirm !== 'DELETE')
    return res.status(400).json({ error: 'Type DELETE to confirm' });

  const db = getDb();
  const me = await db.prepare('SELECT * FROM users WHERE user_id = ?').get(req.user.id);
  if (!me) return res.status(404).json({ error: 'User not found' });

  // 1) give back seats for unpaid or not-yet-shown bookings
  const open = await db
    .prepare(
      `SELECT b.booking_id, b.status, st.show_date, st.start_time
       FROM bookings b JOIN showtimes st ON st.showtime_id = b.showtime_id
       WHERE b.user_id = ? AND b.status IN ('PENDING','CONFIRMED')`
    )
    .all(me.user_id);
  const now = new Date();
  for (const b of open) {
    const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(b.show_date));
    const h = /(\d{1,2}):(\d{2})/.exec(String(b.start_time));
    const when = d ? new Date(+d[1], +d[2] - 1, +d[3], h ? +h[1] : 0, h ? +h[2] : 0) : new Date(0);
    if (b.status === 'PENDING' || when >= now)
      await releaseBooking(db, b.booking_id, {
        paymentStatus: b.status === 'PENDING' ? 'CANCELLED' : undefined,
      });
  }

  // 2) erase personal data
  await db.prepare('DELETE FROM favorites WHERE user_id = ?').run(me.user_id);
  await db.prepare('DELETE FROM reviews WHERE user_id = ?').run(me.user_id);
  await db.prepare('DELETE FROM conversations WHERE customer_id = ?').run(me.user_id);

  removeAvatarFiles(me.user_id);

  // 3) anonymise the account row (bookings keep pointing at it)
  await db
    .prepare(
      'UPDATE users SET username = ?, email = ?, password_hash = ?, full_name = NULL, phone = NULL WHERE user_id = ?'
    )
    .run(
      `deleted_${me.user_id}`,
      `deleted_${me.user_id}@deleted.lotus.local`,
      bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 10),
      me.user_id
    );
  res.json({ ok: true });
});

function publicUser(u) {
  return {
    id: u.user_id,
    username: u.username,
    email: PLACEHOLDER_EMAIL.test(u.email || '') ? null : u.email,
    role: u.role,
    fullName: u.full_name,
    phone: u.phone,
    createdAt: u.created_at,
    hasPassword: !PLACEHOLDER_EMAIL.test(u.email || '') && !isGoogleUser(u),
    avatarUrl: avatarUrlFor(u.user_id),
  };
}

module.exports = router;
