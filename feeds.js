// Merges seed data with optional live weather data (OpenWeather) and manual admin alerts.
const destinations = require('../data/destinations');
const { getDb } = require('../db');

async function fetchLiveWeather(city) {
  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) return null;
  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${key}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const windSpeed = data.wind?.speed ?? 0;
    const severity = windSpeed > 20 ? 3 : windSpeed > 12 ? 2 : 1;
    const condition = data.weather?.[0]?.description || 'unknown conditions';
    return { severity, description: `Live: ${condition}, wind ${windSpeed} m/s.`, source: 'OpenWeather' };
  } catch {
    return null;
  }
}

function listDestinations() {
  return destinations.map(({ id, name, country }) => ({ id, name, country }));
}

async function getDestination(id) {
  const base = destinations.find((d) => d.id === id);
  if (!base) return null;
  const risks = JSON.parse(JSON.stringify(base.risks));
  const live = await fetchLiveWeather(base.name);
  if (live) risks.weather = live;

  const manual = getDb().manualAlerts.filter((a) => a.destinationId === id && a.active);
  for (const alert of manual) {
    const current = risks[alert.category];
    if (!current || alert.severity > current.severity) {
      risks[alert.category] = { severity: alert.severity, description: alert.description, source: 'Admin alert' };
    }
  }
  return { ...base, risks };
}

module.exports = { listDestinations, getDestination };
