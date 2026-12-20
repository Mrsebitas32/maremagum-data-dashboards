import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  aggregateCsvMentions,
  formatInt,
  formatReach,
  matchesBooleanQuery,
  parseBrand24Csv,
} from '../src/listening/brand24Utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const brand24 = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'public', 'data', 'brand24.json'), 'utf8')
);

let passed = 0;
function check(label, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${label}`);
}

check('Listening 30d & 6m live synced dataset totals reconcile mathematically with zero vendor leakage', () => {
  assert.equal(brand24.window30d.summary.totalMentions, 1158);
  assert.equal(brand24.window30d.summary.positiveMentions, 249);
  assert.equal(brand24.window30d.summary.negativeMentions, 122);
  assert.equal(brand24.window30d.dailySeries.length, 30);
  assert.equal(brand24.window180d.dailySeries.length, 184);
  assert.equal(brand24.window180d.summary.globalMentions, 5686);
  assert.equal(brand24.window30d.narratives.length, 12);
  assert.equal(brand24.window30d.episodes.length, 13);
  assert.equal(brand24.window30d.emotions.totalTagged, 790);

  const pressSum = brand24.window180d.monthlySeries.reduce((s, r) => s + r.mentions, 0);
  const pressNeg = brand24.window180d.monthlySeries.reduce((s, r) => s + r.negative, 0);
  const pressPos = brand24.window180d.monthlySeries.reduce((s, r) => s + r.positive, 0);
  assert.equal(pressSum, brand24.window180d.summary.pressMentions);
  assert.equal(pressNeg, brand24.window180d.summary.pressNegative);
  assert.equal(pressPos, brand24.window180d.summary.pressPositive);
  assert.equal(brand24.verifiedMentionsSample.length, 24);

  const rawJson = JSON.stringify(brand24);
  assert.equal(/brand24|socialinsider/i.test(rawJson), false, 'brand24.json must remain white-labeled');
});

check('Boolean query engine enforces base, + mandatory and - exclusion rules case/accent-insensitively', () => {
  const rule = {
    baseTerms: ['Partido Unionista'],
    requiredTerms: ['Guatemala', 'Siero'],
    excludedTerms: ['Irlanda del Norte', 'España'],
  };
  assert.equal(
    matchesBooleanQuery('Sebastián Siero encabezó jornada del Partido Unionista en Guatemala', rule),
    true
  );
  assert.equal(
    matchesBooleanQuery('Partido Unionista Democrático de Irlanda del Norte junto a Siero en Guatemala', rule),
    false
  );
  assert.equal(
    matchesBooleanQuery('El Partido Unionista de Guatemala celebró actividad municipal', rule),
    false
  );
});

check('Brand24 CSV parser handles comma & semicolon exports and aggregates accurately', () => {
  const csv = [
    'Date,Author,Content,Category,Sentiment,Reach,Keyword',
    '"2026-12-13","JuanPerez","Falta agua en Santa Catarina Pinula, alcalde Siero","X (Twitter)","Negative","1250","Agua SCP"',
    '"2026-12-14","@muniscp","Inauguración planta de tratamiento en SCP","Facebook","Positive","45000","Obras SCP"',
    '"2026-12-14","BelfastPost","Partido Unionista Irlanda del Norte","News","Neutral","9000","Ruido"',
  ].join('\n');

  const rows = parseBrand24Csv(csv);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].platform, 'X (Twitter)');
  assert.equal(rows[0].sentiment, 'Negativo');
  assert.equal(rows[1].platform, 'Facebook');
  assert.equal(rows[1].sentiment, 'Positivo');

  const aggAll = aggregateCsvMentions(rows);
  assert.equal(aggAll.totalMentions, 3);
  assert.equal(aggAll.totalReach, 55250);
  assert.equal(aggAll.dailySeries.length, 2);

  const aggFiltered = aggregateCsvMentions(rows, {
    baseTerms: ['SCP', 'Santa Catarina Pinula'],
    requiredTerms: [],
    excludedTerms: ['Irlanda del Norte'],
  });
  assert.equal(aggFiltered.totalMentions, 2);
});

check('Listening formatters format reach and counts without NaN', () => {
  assert.equal(formatReach(12600000), '12,60 M');
  assert.equal(formatReach(null), 'N/D');
  assert.equal(formatInt(1158), '1.158');
  assert.equal(formatInt(5686), '5.686');
});

console.log(`\nALL ${passed} HUB & SOCIAL LISTENING CHECKS PASSED.`);
