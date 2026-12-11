const router = require('express').Router();
const destinations = require('../data/destinations');
const { listDestinations, getDestination } = require('../services/feeds');
const { scoreDestination } = require('../services/risk');
const { getDb } = require('../db');

router.get('/', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const list = listDestinations().filter(
    (d) => !q || d.name.toLowerCase().includes(q) || d.country.toLowerCase().includes(q)
  );
  res.json({ destinations: list });
});

router.get('/:id', async (req, res, next) => {
  try {
    const dest = await getDestination(req.params.id);
    if (!dest) return res.status(404).json({ error: 'Destination not found' });
    const { overall, level, categories } = scoreDestination(dest.risks);
    const history = getDb().history.filter((h) => h.destinationId === dest.id).slice(-30);
    res.json({
      id: dest.id,
      name: dest.name,
      country: dest.country,
      overall,
      level,
      categories,
      emergency: dest.emergency,
      checklist: dest.checklist,
      history,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/checklist', (req, res) => {
  const dest = destinations.find((d) => d.id === req.params.id);
  if (!dest) return res.status(404).json({ error: 'Destination not found' });
  res.json({ checklist: dest.checklist });
});

module.exports = router;
