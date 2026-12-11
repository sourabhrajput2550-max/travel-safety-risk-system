// Simple JSON-file persistence. Swap for MongoDB/PostgreSQL in production by
// replacing these four functions; the rest of the app only uses this interface.
const fs = require('fs');
const path = require('path');

const FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'db.json');

const emptyState = () => ({
  users: [],
  plans: [],
  subscriptions: [],
  notifications: [],
  history: [],
  reports: [],
  manualAlerts: [],
  counters: {},
});

let state = null;

function getDb() {
  if (!state) {
    try {
      state = { ...emptyState(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
    } catch {
      state = emptyState();
    }
  }
  return state;
}

function save() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(getDb(), null, 2));
  fs.renameSync(tmp, FILE);
}

function nextId(name) {
  const db = getDb();
  db.counters[name] = (db.counters[name] || 0) + 1;
  return db.counters[name];
}

module.exports = { getDb, save, nextId };
