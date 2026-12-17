import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeAnalytics } from '../src/utils/analytics.js';
import { computeDataScienceInsights } from '../src/utils/dataScience.js';
import { escapeCsvCell, SIERO_BRAND_KEY } from '../src/utils/formatters.js';
import { BRAND_QUICK_GROUPS, formatExact, formatSharePct, formatSignedPp } from '../src/utils/formatters.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const snapshotPath = path.join(rootDir, 'public', 'data', 'ecosistema.json');
const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));

let passed = 0;
function check(label, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${label}`);
}

check('Snapshot structure: 9 brands, 40 deduplicated profiles, parent project excluded', () => {
  const analytics = computeAnalytics(snapshot, { periodDays: 30 });
  assert.equal(analytics.brandStats.length, 9);
  assert.equal(analytics.channelRows.length, 40);
  const seen = new Set();
  for (const ch of analytics.channelRows) {
    assert.equal(typeof ch.id, 'string');
    const key = `${ch.platform}::${ch.id}`;
    assert.equal(seen.has(key), false, `Duplicate profile key ${key}`);
    seen.add(key);
    assert.notEqual(ch.brand, 'Guatemala - santa catarina');
  }
});

check('Closed period ends at last closed GT day and compares non-overlapping previous windows', () => {
  for (const periodDays of [7, 30, 90]) {
    const a = computeAnalytics(snapshot, { periodDays });
    assert.equal(a.dayCount, periodDays);
    assert.equal(a.endDate, '2026-12-16');
    assert.equal(a.hasComparableHistory, true);
    assert.ok(a.prevEndDate < a.startDate, `Previous end ${a.prevEndDate} must precede ${a.startDate}`);
  }
  const full = computeAnalytics(snapshot, { periodDays: 360 });
  assert.equal(full.hasComparableHistory, false);
  assert.equal(full.waterfall, null);
});

check('30d arithmetic identities: sum(brands) == total, unrounded shares sum 100%', () => {
  const a30 = computeAnalytics(snapshot, { periodDays: 30 });
  const brandEngSum = a30.brandStats.reduce((s, b) => s + b.engagement, 0);
  const brandPostsSum = a30.brandStats.reduce((s, b) => s + b.posts, 0);
  assert.equal(brandEngSum, a30.kpis.totalEngagement);
  assert.equal(brandPostsSum, a30.kpis.totalPosts);

  const shareSum = a30.brandStats.reduce((s, b) => s + (b.ecosystemSharePct || 0), 0);
  assert.ok(Math.abs(shareSum - 100) < 1e-9, `Expected shares sum 100, got ${shareSum}`);
  assert.ok(a30.kpis.totalPosts > 0 && a30.kpis.totalEngagement > 0);
});

check('Siero 30d internal split sums 100%, TikTok has 43 posts and zero October contamination', () => {
  const siero = computeAnalytics(snapshot, {
    periodDays: 30,
    selectedBrands: ['Oficiales Sebastian Siero'],
  });
  assert.equal(siero.channelRows.length, 4);
  const totalEng = siero.kpis.totalEngagement;
  const platSum = siero.channelRows.reduce((s, c) => s + c.window.engagement, 0);
  assert.equal(platSum, totalEng);
  const pctSum = siero.channelRows.reduce((s, c) => s + (c.window.engagement / totalEng) * 100, 0);
  assert.ok(Math.abs(pctSum - 100) < 1e-9);

  const tiktok = siero.channelRows.find((c) => c.platform === 'tiktok');
  assert.ok(tiktok);
  assert.equal(tiktok.window.posts, 43);

  const sieroTikTokPosts = computeAnalytics(snapshot, {
    periodDays: 30,
    selectedBrands: ['Oficiales Sebastian Siero'],
    selectedPlatform: 'tiktok',
  }).filteredPosts;
  assert.ok(sieroTikTokPosts.length > 0);
  for (const p of sieroTikTokPosts) {
    assert.ok(p.date >= '2026-11-17' && p.date <= '2026-12-16', `Out-of-range post date ${p.date}`);
  }
});

check('Municipalidad 30d groups main Facebook + Transpinula into Facebook total', () => {
  const muni = computeAnalytics(snapshot, {
    periodDays: 30,
    selectedBrands: ['Municipalidad Santa Catarina'],
  });
  assert.equal(muni.channelRows.length, 5);
  const fbChannels = muni.channelRows.filter((c) => c.platform === 'facebook');
  assert.equal(fbChannels.length, 2);
  const fbGrouped = muni.platformMix.find((p) => p.platform === 'facebook');
  assert.ok(fbGrouped);
  assert.equal(
    fbGrouped.engagement,
    fbChannels.reduce((s, c) => s + c.window.engagement, 0)
  );
});

check('Sin Siero ni Municipalidad dual denominators and Medios Regionales zero state', () => {
  const nonCoreGroup = BRAND_QUICK_GROUPS.find((g) => g.id === 'NON_CORE');
  assert.ok(nonCoreGroup);
  const nonCore = computeAnalytics(snapshot, {
    periodDays: 30,
    selectedBrands: nonCoreGroup.brands,
  });
  assert.equal(nonCore.brandStats.length, 7);
  const selShareSum = nonCore.brandStats.reduce((s, b) => s + (b.selectionSharePct || 0), 0);
  assert.ok(Math.abs(selShareSum - 100) < 1e-9);
  assert.ok(nonCore.kpis.selectionShareOfEcosystemPct < 20);

  const reg = computeAnalytics(snapshot, {
    periodDays: 30,
    selectedBrands: ['Medios Regionales'],
  });
  assert.equal(reg.channelRows.length, 11);
  assert.equal(reg.kpis.totalPosts, 0);
  assert.equal(reg.kpis.totalEngagement, 0);
  assert.equal(reg.kpis.avgEngagementPerPost, null);
  assert.equal(reg.peakDay, null);
  assert.equal(reg.brandStats[0].selectionSharePct, null);
});

check('7d vs preceding 7d Waterfall closes algebraically without error', () => {
  const a7 = computeAnalytics(snapshot, { periodDays: 7 });
  assert.ok(a7.waterfall);
  const w = a7.waterfall;
  const reconstructed =
    w.baseTotal + (w.siero?.delta || 0) + (w.muni?.delta || 0) + w.othersDelta;
  assert.equal(reconstructed, w.endTotal);
  assert.equal(w.baseTotal + w.netDelta, w.endTotal);
});

check('Dec 13 GT timezone alignment & cross-platform Carrozas clustering avoids double count', () => {
  const a30 = computeAnalytics(snapshot, { periodDays: 30 });
  const carrozaPosts = a30.filteredPosts.filter((p) =>
    (p.caption || '').toLowerCase().includes('las carrozas de santa catarina pinula son otro nivel')
  );
  assert.equal(carrozaPosts.length, 2, 'Expected both Carrozas versions in 30d top posts');
  for (const cp of carrozaPosts) {
    assert.equal(cp.date, '2026-12-13', `Expected 2026-12-13 GT date for ${cp.permalink}, got ${cp.date}`);
  }
  const singleSumPosts = carrozaPosts.reduce((s, p) => s + p.engagement, 0);
  const grouped = a30.editorialPieces.find(
    (g) =>
      g.versions.length === 2 &&
      (g.lead?.caption || '').toLowerCase().includes('las carrozas de santa catarina pinula son otro nivel')
  );
  assert.ok(grouped, 'Expected Carrozas grouped into one 2-version editorial piece');
  assert.equal(grouped.engagement, singleSumPosts);

  const farandula = a30.filteredPosts.find((p) => (p.caption || '').includes('Bernardo Arévalo'));
  if (farandula) {
    assert.equal(farandula.relevance, 'Otro asunto');
  }
  const scoped = computeAnalytics(snapshot, { periodDays: 30, contentScope: 'pertinent' });
  assert.ok(scoped.filteredPosts.length < a30.filteredPosts.length);
  assert.ok(scoped.kpis.totalEngagement <= a30.kpis.totalEngagement);
});

check('Formatters & Metric privacy checks', () => {
  assert.equal(formatExact(290600), '290,600'.replace(',', '.'));
  assert.equal(formatSharePct(null), '—');
  assert.equal(formatSharePct(0), '0 %');
  assert.equal(formatSharePct(0.067), '<0,1 %');
  assert.equal(formatSharePct(3.74), '3,7 %');
  assert.equal(formatSignedPp(-7.5), '−7,5 pp');
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('17–23 nov, 2026'), '"17–23 nov, 2026"');

  const a30 = computeAnalytics(snapshot, { periodDays: 30 });
  for (const d of a30.dailySeries) {
    assert.equal('reach' in d, false);
    assert.equal('impressions' in d, false);
  }
});

check('Advanced Pro mode (brandRadar, dayHourGrid, DataScience) works across normal and empty selections', () => {
  const a30 = computeAnalytics(snapshot, { periodDays: 30 });
  assert.equal(a30.dayHourGrid.length, 168);
  assert.ok(a30.brandRadar.length >= 1);
  const ds30 = computeDataScienceInsights(a30);
  assert.ok(ds30 && ds30.concentration && ds30.spc && ds30.regression);
  const allInsightText = ds30.insights.map((i) => `${i.tag} ${i.headline} ${i.diagnosis}`).join(' ');
  assert.equal(allInsightText.includes('ROI de Contenido'), false);
  assert.equal(allInsightText.includes('Control Estadístico de Procesos'), false);

  const reg = computeAnalytics(snapshot, { periodDays: 30, selectedBrands: ['Medios Regionales'] });
  assert.equal(reg.dayHourGrid.length, 168);
  const dsReg = computeDataScienceInsights(reg);
  assert.ok(dsReg && dsReg.spc);
});

check('Excluding Sebastian Siero recalculates totals across all 8 remaining brands cleanly', () => {
  const full = computeAnalytics(snapshot, { periodDays: 30 });
  const withoutSieroBrands = full.allBrandStats.map((b) => b.name).filter((n) => n !== SIERO_BRAND_KEY);
  assert.equal(withoutSieroBrands.length, 8);
  const ex = computeAnalytics(snapshot, { periodDays: 30, selectedBrands: withoutSieroBrands });
  assert.equal(ex.brandStats.length, 8);
  assert.equal(ex.brandStats.some((b) => b.name === SIERO_BRAND_KEY), false);
  const sieroEco = full.allBrandStats.find((b) => b.name === SIERO_BRAND_KEY);
  assert.equal(ex.kpis.totalEngagement + sieroEco.engagement, full.kpis.totalEngagement);
  assert.equal(ex.kpis.totalPosts + sieroEco.posts, full.kpis.totalPosts);
  const shareSum = ex.brandStats.reduce((s, b) => s + (b.selectionSharePct || 0), 0);
  assert.ok(Math.abs(shareSum - 100) < 1e-9);
});

console.log(`\nAll ${passed} acceptance assertions passed.`);
