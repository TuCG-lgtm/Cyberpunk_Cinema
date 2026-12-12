const express = require('express');
const { getDb, USE_ORACLE } = require('../db');
const { auth, managerOnly } = require('../config/auth');

const router = express.Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const CUSTOMER_ROLE = USE_ORACLE ? "N'CUSTOMER'" : "'CUSTOMER'";
const MANAGER_ROLE = USE_ORACLE ? "N'MANAGER'" : "'MANAGER'";
const OPEN_STATUS = USE_ORACLE ? "N'OPEN'" : "'OPEN'";
const RESOLVED_STATUS = USE_ORACLE ? "N'RESOLVED'" : "'RESOLVED'";

const nowISO = () => new Date().toISOString();

function normalizeTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const text = String(value).trim();
  if (!text) return null;
  if (text.includes('T') && (text.endsWith('Z') || /[+-]\d\d:\d\d$/.test(text))) {
    const d = new Date(text);
    return Number.isNaN(d.getTime()) ? text : d.toISOString();
  }
  const d = new Date(text.includes(' ') ? text.replace(' ', 'T') + 'Z' : text);
  return Number.isNaN(d.getTime()) ? text : d.toISOString();
}

function mapConversation(r) {
  return {
    id: r.conversation_id,
    customerId: r.customer_id,
    status: r.status,
    createdAt: normalizeTimestamp(r.created_at),
    lastMessageAt: normalizeTimestamp(r.last_message_at),
  };
}

function mapMessage(r) {
  return {
    id: r.message_id,
    conversationId: r.conversation_id,
    senderId: r.sender_id,
    senderRole: r.sender_role,
    body: r.body,
    createdAt: normalizeTimestamp(r.created_at),
    readAt: normalizeTimestamp(r.read_at),
  };
}

function validateBody(body) {
  const text = String(body == null ? '' : body).trim();
  if (!text) return { error: 'Message cannot be empty' };
  if (text.length > 1000) return { error: 'Message cannot exceed 1000 characters' };
  return { text };
}

async function findConversationByCustomer(db, customerId) {
  return db.prepare('SELECT * FROM conversations WHERE customer_id = ?').get(customerId);
}

async function findConversationById(db, id) {
  return db.prepare('SELECT * FROM conversations WHERE conversation_id = ?').get(id);
}

async function getLastMessage(db, conversationId) {
  return db.prepare(
    'SELECT message_id, body, created_at FROM messages WHERE conversation_id = ? ORDER BY message_id DESC'
  ).get(conversationId);
}

async function getUnreadCount(db, conversationId, roleLiteral) {
  const row = await db.prepare(
    `SELECT COUNT(*) AS n FROM messages
     WHERE conversation_id = ? AND sender_role = ${roleLiteral} AND read_at IS NULL`
  ).get(conversationId);
  return Number(row.n ?? row.N ?? 0);
}

async function insertMessage(db, conversationId, senderId, senderRole, body, createdAt) {
  await db.prepare(
    `INSERT INTO messages (conversation_id, sender_id, sender_role, body, created_at, read_at)
     VALUES (?,?,?,?,?,NULL)`
  ).run(conversationId, senderId, senderRole, body, createdAt);
  const row = await db.prepare(
    'SELECT MAX(message_id) AS id FROM messages WHERE conversation_id = ?'
  ).get(conversationId);
  const id = Number(row.id ?? row.ID);
  const message = await db.prepare('SELECT * FROM messages WHERE message_id = ?').get(id);
  return mapMessage(message);
}

const postRates = new Map();
function rateLimited(userId) {
  const now = Date.now();
  const entry = postRates.get(userId);
  if (!entry || now - entry.start >= 60 * 1000) {
    postRates.set(userId, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  if (entry.count > 10) return true;
  return false;
}

router.get('/mine', auth, ah(async (req, res) => {
  if (req.user.role !== 'CUSTOMER') return res.status(403).json({ error: 'Customer access only' });
  const db = getDb();
  const conversation = await findConversationByCustomer(db, req.user.id);
  if (!conversation) return res.json({ conversation: null, messages: [] });
  const readAt = nowISO();
  await db.prepare(
    `UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_role = ${MANAGER_ROLE} AND read_at IS NULL`
  ).run(readAt, conversation.conversation_id);
  const after = Math.max(0, Number(req.query.after) || 0);
  const rows = await db.prepare(
    'SELECT * FROM messages WHERE conversation_id = ? AND message_id > ? ORDER BY message_id ASC'
  ).all(conversation.conversation_id, after);
  res.json({
    conversation: mapConversation(conversation),
    messages: rows.map(mapMessage),
  });
}));

router.get('/unread-count', auth, ah(async (req, res) => {
  const db = getDb();
  if (req.user.role === 'MANAGER') {
    const row = await db.prepare(
      `SELECT COUNT(*) AS n FROM messages
       WHERE sender_role = ${CUSTOMER_ROLE} AND read_at IS NULL`
    ).get();
    return res.json({ count: Number(row.n ?? row.N ?? 0) });
  }
  if (req.user.role === 'CUSTOMER') {
    const row = await db.prepare(
      `SELECT COUNT(*) AS n
       FROM messages m JOIN conversations c ON c.conversation_id = m.conversation_id
       WHERE c.customer_id = ? AND m.sender_role = ${MANAGER_ROLE} AND m.read_at IS NULL`
    ).get(req.user.id);
    return res.json({ count: Number(row.n ?? row.N ?? 0) });
  }
  res.status(403).json({ error: 'Customer or manager access required' });
}));

router.post('/', auth, ah(async (req, res) => {
  if (req.user.role !== 'CUSTOMER') return res.status(403).json({ error: 'Customer access only' });
  if (rateLimited(req.user.id)) return res.status(429).json({ error: 'Too many messages. Please wait one minute.' });
  const checked = validateBody(req.body && req.body.body);
  if (checked.error) return res.status(400).json({ error: checked.error });

  const db = getDb();
  let conversation = await findConversationByCustomer(db, req.user.id);
  const now = nowISO();
  if (!conversation) {
    await db.prepare(
      'INSERT INTO conversations (customer_id, status, created_at, last_message_at) VALUES (?,?,?,?)'
    ).run(req.user.id, 'OPEN', now, now);
    conversation = await findConversationByCustomer(db, req.user.id);
  } else if (conversation.status === 'RESOLVED') {
    await db.prepare(
      'UPDATE conversations SET status = ?, last_message_at = ? WHERE conversation_id = ?'
    ).run('OPEN', now, conversation.conversation_id);
  } else {
    await db.prepare(
      'UPDATE conversations SET last_message_at = ? WHERE conversation_id = ?'
    ).run(now, conversation.conversation_id);
  }
  const message = await insertMessage(
    db,
    conversation.conversation_id,
    req.user.id,
    'CUSTOMER',
    checked.text,
    now
  );
  res.status(201).json({ message });
}));

router.get('/conversations', auth, managerOnly, ah(async (req, res) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const status = String(req.query.status || 'ALL').toUpperCase();
  let rows;
  if (q) {
    const pattern = `%${q}%`;
    rows = await db.prepare(
      `SELECT c.*, u.username, u.email
       FROM conversations c JOIN users u ON u.user_id = c.customer_id
       WHERE (LOWER(u.username) LIKE ? OR LOWER(u.email) LIKE ?)
       ORDER BY c.last_message_at DESC`
    ).all(pattern, pattern);
  } else {
    rows = await db.prepare(
      `SELECT c.*, u.username, u.email
       FROM conversations c JOIN users u ON u.user_id = c.customer_id
       ORDER BY c.last_message_at DESC`
    ).all();
  }
  if (status === 'OPEN' || status === 'RESOLVED') {
    rows = rows.filter((r) => r.status === status);
  }
  const out = [];
  for (const r of rows) {
    const last = await getLastMessage(db, r.conversation_id);
    const unread = await getUnreadCount(db, r.conversation_id, CUSTOMER_ROLE);
    out.push({
      id: r.conversation_id,
      customerId: r.customer_id,
      username: r.username,
      email: r.email,
      status: r.status,
      lastMessage: last ? String(last.body).slice(0, 80) : '',
      lastMessageAt: normalizeTimestamp(last ? last.created_at : r.last_message_at),
      unread,
    });
  }
  if (status === 'UNREAD') return res.json(out.filter((r) => r.unread > 0));
  res.json(out);
}));

router.get('/conversations/:id', auth, managerOnly, ah(async (req, res) => {
  const db = getDb();
  const conversation = await findConversationById(db, req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
  await db.prepare(
    `UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_role = ${CUSTOMER_ROLE} AND read_at IS NULL`
  ).run(nowISO(), conversation.conversation_id);
  const after = Math.max(0, Number(req.query.after) || 0);
  const rows = await db.prepare(
    'SELECT * FROM messages WHERE conversation_id = ? AND message_id > ? ORDER BY message_id ASC'
  ).all(conversation.conversation_id, after);
  const customer = await db.prepare('SELECT user_id, username, email FROM users WHERE user_id = ?').get(conversation.customer_id);
  res.json({
    conversation: mapConversation(conversation),
    customer: customer ? { id: customer.user_id, username: customer.username, email: customer.email } : null,
    messages: rows.map(mapMessage),
  });
}));

router.post('/conversations/:id/reply', auth, managerOnly, ah(async (req, res) => {
  const checked = validateBody(req.body && req.body.body);
  if (checked.error) return res.status(400).json({ error: checked.error });
  const db = getDb();
  const conversation = await findConversationById(db, req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
  const now = nowISO();
  await db.prepare(
    'UPDATE conversations SET status = ?, last_message_at = ? WHERE conversation_id = ?'
  ).run('OPEN', now, conversation.conversation_id);
  const message = await insertMessage(
    db,
    conversation.conversation_id,
    req.user.id,
    'MANAGER',
    checked.text,
    now
  );
  res.status(201).json({ message });
}));

router.patch('/conversations/:id/status', auth, managerOnly, ah(async (req, res) => {
  const status = String(req.body && req.body.status || '').toUpperCase();
  if (status !== 'OPEN' && status !== 'RESOLVED')
    return res.status(400).json({ error: 'Status must be OPEN or RESOLVED' });
  const db = getDb();
  const conversation = await findConversationById(db, req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
  await db.prepare(
    'UPDATE conversations SET status = ? WHERE conversation_id = ?'
  ).run(status, req.params.id);
  res.json({ ok: true, status });
}));

router.use((err, req, res, next) => {
  console.error('[messages route]', err);
  res.status(500).json({ error: 'Something went wrong', detail: err.message });
});

module.exports = router;
