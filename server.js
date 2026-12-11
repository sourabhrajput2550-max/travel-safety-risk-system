require('dotenv').config();
const path = require('path');
const express = require('express');
const { ensureAdmin } = require('./src/auth');

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/destinations', require('./src/routes/destinations'));
app.use('/api/user', require('./src/routes/user'));
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (!err.expose) console.error(err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Internal server error' });
});

function start(port = process.env.PORT || 3000) {
  ensureAdmin();
  return app.listen(port, () => console.log(`TravelSafe Risk running on http://localhost:${port}`));
}

if (require.main === module) start();

module.exports = { app, start };
