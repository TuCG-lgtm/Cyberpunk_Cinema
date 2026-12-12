// Membership ranks. Every customer is a member; rank is earned automatically:
// 1 XP per $1 spent on CONFIRMED bookings. The rank's discount is applied by
// the server when a booking is created (never trusted from the browser).
const TIERS = [
  { key: 'ROOKIE', at: 0, pct: 0 },
  { key: 'NETRUNNER', at: 25, pct: 5 },
  { key: 'SAMURAI', at: 100, pct: 10 },
  { key: 'LEGEND', at: 250, pct: 15 },
];

async function getMembership(db, userId) {
  const r = await db
    .prepare("SELECT SUM(total_price) AS spent FROM bookings WHERE user_id = ? AND status = 'CONFIRMED'")
    .get(userId);
  const spent = Number((r && (r.spent ?? r.SPENT)) || 0);
  const xp = Math.floor(spent);
  let i = 0;
  TIERS.forEach((t, idx) => { if (xp >= t.at) i = idx; });
  return {
    memberNo: 'LC-' + String(userId).padStart(6, '0'),
    spent: Math.round(spent * 100) / 100,
    xp,
    tier: TIERS[i].key,
    pct: TIERS[i].pct,
    next: TIERS[i + 1] || null,
    tiers: TIERS,
  };
}

module.exports = { TIERS, getMembership };
