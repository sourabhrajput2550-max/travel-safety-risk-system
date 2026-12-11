const router = require('express').Router();
const { getDb, save, nextId } = require('../db');
const { requireAuth } = require('../auth');
const { CATEGORIES } = require('../services/risk');
const destinations = require('../data/destinations');

router.use(requireAuth);

// Subscriptions: alert settings per destination (category 'all' or one of CATEGORIES)
router.get('/subscriptions', (req, res) => {
  const subs = getDb().subscriptions.filter((s) => s.userId === req.user.id);
  res.json({ subscriptions: subs });
});

router.post('/subscriptions', (req, res) => {
  const destinationId = String(req.body.destinationId || '');
  const category = String(req.body.category || 'all');
  if (!destinations.some((d) => d.id === destinationId)) {
    return res.status(400).json({ error: 'Unknown destination' });
  }
  if (category !== 'all' && !CATEGORIES.includes(category)) {
    return res.status(400).json({ error: 'Invalid category' });
  }
  const db = getDb();
  const existing = db.subscriptions.find(
    (s) => s.userId === req.user.id && s.destinationId === destinationId && s.category === category
  );
  if (existing) {
    existing.active = true;
  } else {
    db.subscriptions.push({
      id: nextId('subscription'),
      userId: req.user.id,
      destinationId,
      category,
      active: true,
      createdAt: new Date().toISOString(),
    });
  }
  save();
  res.status(201).json({ ok: true });
});

router.delete('/subscriptions/:id', (req, res) => {
  const sub = getDb().subscriptions.find((s) => s.id === Number(req.params.id) && s.userId === req.user.id);
  if (!sub) return res.status(404).json({ error: 'Subscription not found' });
  sub.active = false;
  save();
  res.json({ ok: true });
});

// Travel plans
router.get('/plans', (req, res) => {
  res.json({ plans: getDb().plans.filter((p) => p.userId === req.user.id) });
});

router.post('/plans', (req, res) => {
  const destinationId = String(req.body.destinationId || '');
  const startDate = String(req.body.startDate || '');
  const endDate = String(req.body.endDate || '');
  const notes = String(req.body.notes || '').slice(0, 500);
  if (!destinations.some((d) => d.id === destinationId)) {
    return res.status(400).json({ error: 'Unknown destination' });
  }
  if (!startDate || !endDate || Number.isNaN(Date.parse(startDate)) || Number.isNaN(Date.parse(endDate))) {
    return res.status(400).json({ error: 'Valid start and end dates are required' });
  }
  if (Date.parse(endDate) < Date.parse(startDate)) {
    return res.status(400).json({ error: 'End date must be after start date' });
  }
  const plan = {
    id: nextId('plan'),
    userId: req.user.id,
    destinationId,
    startDate,
    endDate,
    notes,
    createdAt: new Date().toISOString(),
  };
  getDb().plans.push(plan);
  save();
  res.status(201).json({ plan });
});

router.delete('/plans/:id', (req, res) => {
  const db = getDb();
  const idx = db.plans.findIndex((p) => p.id === Number(req.params.id) && p.userId === req.user.id);
  if (idx === -1) return res.status(404).json({ error: 'Plan not found' });
  db.plans.splice(idx, 1);
  save();
  res.json({ ok: true });
});

// In-app notifications
router.get('/notifications', (req, res) => {
  const items = getDb().notifications.filter((n) => n.userId === req.user.id).slice(-50).reverse();
  res.json({ notifications: items });
});

router.post('/notifications/:id/read', (req, res) => {
  const n = getDb().notifications.find((x) => x.id === Number(req.params.id) && x.userId === req.user.id);
  if (!n) return res.status(404).json({ error: 'Notification not found' });
  n.read = true;
  save();
  res.json({ ok: true });
});

module.exports = router;
