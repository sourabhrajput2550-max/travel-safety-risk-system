// Risk model: each category has a severity 0-4. Overall score is a weighted average
// scaled to 0-100 and mapped to a Low / Moderate / High level.
const CATEGORIES = ['weather', 'health', 'political', 'disaster'];
const WEIGHTS = { weather: 0.3, health: 0.3, political: 0.25, disaster: 0.15 };
const MAX_SEVERITY = 4;

function classify(score) {
  if (score >= 60) return 'High';
  if (score >= 30) return 'Moderate';
  return 'Low';
}

function severityLabel(severity) {
  return ['None', 'Low', 'Moderate', 'High', 'Severe'][severity] || 'None';
}

function scoreDestination(risks) {
  const categories = {};
  let weighted = 0;
  for (const key of CATEGORIES) {
    const entry = risks[key] || { severity: 0, description: 'No data', source: 'n/a' };
    const severity = Math.min(MAX_SEVERITY, Math.max(0, Number(entry.severity) || 0));
    const score = Math.round((severity / MAX_SEVERITY) * 100);
    categories[key] = { ...entry, severity, score, level: classify(score), label: severityLabel(severity) };
    weighted += WEIGHTS[key] * score;
  }
  const overall = Math.round(weighted);
  return { overall, level: classify(overall), categories };
}

module.exports = { CATEGORIES, WEIGHTS, classify, scoreDestination };
