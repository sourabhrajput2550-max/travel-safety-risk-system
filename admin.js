const router = require('express').Router();
const { getDb, save, nextId } = require('../db');
const { requireAdmin } = require('../auth');
const { CATEGORIES, scoreDestination } = require('../services/risk');
const { getDestination, listDestinations } = require('../services/feeds');
const { broadcastAlert } = require('../services/notifications');

router.use(requireAdmin);

router.get('/overview', (req, res) => {
  const db = getDb();
  res.json({
    users: db.users.length,
    travelers: db.users.filter((u) => u.role === 'traveler').length,
    activeSubscriptions: db.subscriptions.filter((s) => s.active).length,
    plans: db.plans.length,
    notificationsSent: db.notifications.length,
    notificationsFailedEmail: db.notifications.filter((n) => n.emailStatus === 'failed').length,
    destinationsMonitored: listDestinations().length,
    manualAlerts: db.manualAlerts.filter((a) => a.active).length,
    userReports: db.reports.filter((r) => r.status === 'open').length,
  });
});

// Monitor feeds: current computed score for every destination
router.get('/feeds', async (req, res, next) => {
  try {
    const rows = [];
    for (const d of listDestinations()) {
      const full = await getDestination(d.id);
      const { overall, level, categories } = scoreDestination(full.risks);
      rows.push({
        id: d.id,
        name: d.name,
        overall,
        level,
        sources: Object.fromEntries(Object.entries(categories).map(([k, v]) => [k, v.source])),
      });
    }
    res.json({ feeds: rows });
  } catch (err) {
    next(err);
  }
});

// Manual alerts: create, list, deactivate. Creating one notifies subscribers.
router.get('/alerts', (req, res) => {
  res.json({ alerts: getDb().manualAlerts });
});

router.post('/alerts', async (req, res, next) => {
  try {
    const destinationId = String(req.body.destinationId || '');
    const category = String(req.body.category || '');
    const severity = Number(req.body.severity);
    const description = String(req.body.description || '').trim();
    const dest = await getDestination(destinationId);
    if (!dest) return res.status(400).json({ error: 'Unknown destination' });
    if (!CATEGORIES.includes(category)) return res.status(400).json({ error: 'Invalid category' });
    if (!Number.isInteger(severity) || severity < 0 || severity > 4) {
      return res.status(400).json({ error: 'Severity must be 0-4' });
    }
    if (!description) return res.status(400).json({ error: 'Description is required' });

    const severityLabel = ['None', 'Low', 'Moderate', 'High', 'Severe'][severity];
    const alert = {
      id: nextId('alert'),
      destinationId,
      destinationName: dest.name,
      category,
      severity,
      severityLabel,
      description,
      active: true,
      createdAt: new Date().toISOString(),
    };
    const db = getDb();
    db.manualAlerts.push(alert);
    db.history.push({ destinationId, overall: null, level: severityLabel, note: `Manual ${category} alert`, at: alert.createdAt });
    save();
    const notified = await broadcastAlert(alert);
    res.status(201).json({ alert, notified });
  } catch (err) {
    next(err);
  }
});

router.post('/alerts/:id/deactivate', (req, res) => {
  const alert = getDb().manualAlerts.find((a) => a.id === Number(req.params.id));
  if (!alert) return res.status(404).json({ error: 'Alert not found' });
  alert.active = false;
  save();
  res.json({ ok: true });
});

// User reports (e.g. travellers flagging incorrect or dangerous conditions)
router.get('/reports', (req, res) => {
  res.json({ reports: getDb().reports });
});

router.post('/reports/:id/resolve', (req, res) => {
  const report = getDb().reports.find((r) => r.id === Number(req.params.id));
  if (!report) return res.status(404).json({ error: 'Report not found' });
  report.status = 'resolved';
  save();
  res.json({ ok: true });
});

// Analytics report
router.get('/reports/analytics', (req, res) => {
  const db = getDb();
  const bySeverity = {};
  for (const n of db.notifications) bySeverity[n.status] = (bySeverity[n.status] || 0) + 1;
  const emailOk = db.notifications.filter((n) => n.emailStatus === 'sent').length;
  const emailTotal = db.notifications.filter((n) => n.emailStatus !== 'skipped').length;
  res.json({
    generatedAt: new Date().toISOString(),
    alertDeliverySuccessRate: emailTotal ? Math.round((emailOk / emailTotal) * 100) : null,
    notificationStatus: bySeverity,
    subscriptionsByDestination: countBy(db.subscriptions.filter((s) => s.active), 'destinationId'),
    plansByDestination: countBy(db.plans, 'destinationId'),
    manualAlertsByCategory: countBy(db.manualAlerts, 'category'),
  });
});

function countBy(items, key) {
  return items.reduce((acc, item) => {
    acc[item[key]] = (acc[item[key]] || 0) + 1;
    return acc;
  }, {});
}

module.exports = router;
