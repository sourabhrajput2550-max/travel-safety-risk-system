const test = require('node:test');
const assert = require('node:assert/strict');
const { classify, scoreDestination } = require('../src/services/risk');

test('classify maps scores to Low / Moderate / High', () => {
  assert.equal(classify(0), 'Low');
  assert.equal(classify(29), 'Low');
  assert.equal(classify(30), 'Moderate');
  assert.equal(classify(60), 'High');
});

test('scoreDestination computes weighted overall score', () => {
  const risks = {
    weather: { severity: 4 },
    health: { severity: 4 },
    political: { severity: 4 },
    disaster: { severity: 4 },
  };
  const result = scoreDestination(risks);
  assert.equal(result.overall, 100);
  assert.equal(result.level, 'High');
  assert.equal(result.categories.weather.label, 'Severe');
});

test('scoreDestination clamps invalid severities', () => {
  const result = scoreDestination({ weather: { severity: 99 }, health: { severity: -3 } });
  assert.equal(result.categories.weather.severity, 4);
  assert.equal(result.categories.health.severity, 0);
  assert.equal(result.categories.disaster.level, 'Low');
});
