const express = require('express');
const crypto = require('crypto');
const { getDb } = require('../db');
const { auth, customerOnly } = require('../config/auth');
const { REWARDS, getCollection } = require('../rewards');

const router = express.Router();
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// GET /api/collection  -> every movie (locked/unlocked), points, shop, my codes
router.get('/', auth, ah(async (req, res) => {
  res.json(await getCollection(getDb(), req.user.id));
}));

// POST /api/collection/redeem  { rewardKey } -> spends points, returns a personal code
router.post('/redeem', auth, customerOnly, ah(async (req, res) => {
  const reward = REWARDS.find((r) => r.key === (req.body && req.body.rewardKey));
  if (!reward) return res.status(400).json({ error: 'Unknown reward' });
  const db = getDb();
  const col = await getCollection(db, req.user.id);
  if (col.balance < reward.cost)
    return res.status(400).json({ error: `You need ${reward.cost - col.balance} more points for this reward.` });

  const code = 'LC' + reward.pct + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  await db
    .prepare('INSERT INTO reward_codes (user_id, code, reward_key, discount_pct, points_cost, created_at) VALUES (?,?,?,?,?,?)')
    .run(req.user.id, code, reward.key, reward.pct, reward.cost, new Date().toISOString());
  res.json({ code, pct: reward.pct, cost: reward.cost, balance: col.balance - reward.cost });
}));

module.exports = router;
