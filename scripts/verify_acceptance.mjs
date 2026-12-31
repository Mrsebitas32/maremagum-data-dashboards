import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeAnalytics } from '../src/utils/analytics.js';
import { computeDataScienceInsights } from '../src/utils/dataScience.js';
import {
  answerWithDeterministicEngine,
  buildBrumAiContext,
  getSuggestedQuestions,
} from '../src/utils/brumAiEngine.js';
import brumAiHandler from '../netlify/functions/brum-ai.mjs';
import { escapeCsvCell, OFFICIAL_BRAND_KEYS, ALTERNATE_BRAND_KEYS, SIERO_BRAND_KEY } from '../src/utils/formatters.js';
import { BRAND_QUICK_GROUPS, formatExact, formatSharePct, formatSignedPp } from '../src/utils/formatters.js';
import {
  detectLockedSegment,
  sanitizeSelectedBrandsForSegment,
  scopeSnapshotBySegment,
} from '../src/utils/segmentScope.js';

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
    assert.equal(a.endDate, '2026-12-30');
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

check('Siero 30d internal split sums 100%, TikTok has 45 posts and zero out-of-window contamination', () => {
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
  assert.equal(tiktok.window.posts, 45);

  const sieroTikTokPosts = computeAnalytics(snapshot, {
    periodDays: 30,
    selectedBrands: ['Oficiales Sebastian Siero'],
    selectedPlatform: 'tiktok',
  }).filteredPosts;
  assert.ok(sieroTikTokPosts.length > 0);
  for (const p of sieroTikTokPosts) {
    assert.ok(p.date >= '2026-12-01' && p.date <= '2026-12-30', `Out-of-range post date ${p.date}`);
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

check('Sin Siero ni Municipalidad dual denominators and Medios Regionales 30d + zero state', () => {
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
  assert.equal(reg.kpis.totalPosts, 27);
  assert.equal(reg.kpis.totalEngagement, 79);

  const regEmpty = computeAnalytics(snapshot, {
    periodDays: 'custom',
    customStart: '2026-12-01',
    customEnd: '2026-12-15',
    selectedBrands: ['Medios Regionales'],
  });
  assert.equal(regEmpty.channelRows.length, 11);
  assert.equal(regEmpty.kpis.totalPosts, 0);
  assert.equal(regEmpty.kpis.totalEngagement, 0);
  assert.equal(regEmpty.kpis.avgEngagementPerPost, null);
  assert.equal(regEmpty.peakDay, null);
  assert.equal(regEmpty.brandStats[0].selectionSharePct, null);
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

  const reg = computeAnalytics(snapshot, {
    periodDays: 'custom',
    customStart: '2026-12-01',
    customEnd: '2026-12-15',
    selectedBrands: ['Medios Regionales'],
  });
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

check('Oficiales / Institucionales (6 brands, 20 channels) vs Alternas (3 brands, 20 channels) partition completes ecosystem cleanly', () => {
  assert.equal(OFFICIAL_BRAND_KEYS.length, 6);
  assert.equal(ALTERNATE_BRAND_KEYS.length, 3);
  const full = computeAnalytics(snapshot, { periodDays: 30 });
  const off = computeAnalytics(snapshot, { periodDays: 30, selectedBrands: OFFICIAL_BRAND_KEYS });
  const alt = computeAnalytics(snapshot, { periodDays: 30, selectedBrands: ALTERNATE_BRAND_KEYS });
  assert.equal(off.channelRows.length, 20);
  assert.equal(alt.channelRows.length, 20);
  assert.equal(off.kpis.totalEngagement + alt.kpis.totalEngagement, full.kpis.totalEngagement);
  assert.equal(off.kpis.totalPosts + alt.kpis.totalPosts, full.kpis.totalPosts);

  const ctxOff = buildBrumAiContext({
    snapshot,
    analytics: off,
    activeTab: 'overview',
    periodDays: 30,
    selectedBrands: OFFICIAL_BRAND_KEYS,
  });
  assert.ok(ctxOff.active_view.brands_label.includes('Cuentas Oficiales'));
  const ctxAlt = buildBrumAiContext({
    snapshot,
    analytics: alt,
    activeTab: 'overview',
    periodDays: 30,
    selectedBrands: ALTERNATE_BRAND_KEYS,
  });
  assert.ok(ctxAlt.active_view.brands_label.includes('Cuentas Alternas'));
});

check('BRUM AI grounded context & deterministic answers respect filters, universe vs sample, and unavailable metrics', () => {
  const a30 = computeAnalytics(snapshot, { periodDays: 30 });
  const ctx30 = buildBrumAiContext({
    snapshot,
    analytics: a30,
    activeTab: 'trends',
    periodDays: 30,
  });
  assert.equal(ctx30.universe_kpis.total_engagement, 333309);
  assert.equal(ctx30.universe_kpis.total_posts, 607);
  assert.equal(ctx30.sample_metrics.sample_posts_count, 510);
  assert.equal(ctx30.active_view.siero_excluded, false);
  assert.equal(ctx30.capabilities_and_limits.reach, false);
  assert.equal(ctx30.capabilities_and_limits.impressions, false);
  assert.equal(ctx30.capabilities_and_limits.realtime, false);

  const reachAns = answerWithDeterministicEngine('¿Cuál fue el alcance e impresiones?', ctx30);
  assert.equal(reachAns.title, 'Métrica no disponible en esta extracción');
  assert.ok(reachAns.sections[0].text.includes('no están disponibles'));

  const realtimeAns = answerWithDeterministicEngine('¿Esto se actualiza en tiempo real?', ctx30);
  assert.equal(realtimeAns.title, 'Modo de actualización de datos');
  assert.ok(realtimeAns.sections[0].text.includes('2026-12-30'));

  const paidAns = answerWithDeterministicEngine('¿Cuánto invertimos en pauta y sentimiento?', ctx30);
  const allDeterministicStr = JSON.stringify([reachAns, realtimeAns, paidAns]);
  assert.equal(/socialinsider|brand24|apify|octoparse/i.test(allDeterministicStr), false);

  const sieroAns = answerWithDeterministicEngine('¿Qué cambia cuando excluimos a Sebastián Siero?', ctx30);
  assert.ok(sieroAns.sections.some((s) => (s.items || []).some((i) => i.includes('64.806'))));

  const withoutSieroBrands = a30.allBrandStats.map((b) => b.name).filter((n) => n !== SIERO_BRAND_KEY);
  const exAnalytics = computeAnalytics(snapshot, { periodDays: 30, selectedBrands: withoutSieroBrands });
  const ctxNoSiero = buildBrumAiContext({
    snapshot,
    analytics: exAnalytics,
    activeTab: 'channels',
    periodDays: 30,
    selectedBrands: withoutSieroBrands,
  });
  assert.equal(ctxNoSiero.active_view.siero_excluded, true);
  assert.equal(ctxNoSiero.universe_kpis.total_engagement, 64806);
  const summaryNoSiero = answerWithDeterministicEngine('Resumen ejecutivo', ctxNoSiero);
  assert.ok(summaryNoSiero.sections[0].text.includes('64.806'));
  assert.ok(summaryNoSiero.scopeNote.includes('Sin Sebastián Siero'));

  const suggTrends = getSuggestedQuestions('trends', ctx30);
  assert.ok(suggTrends.some((q) => q.includes('picos diarios')));
});

await (async () => {
  const prevOpenAi = process.env.OPENAI_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const a30 = computeAnalytics(snapshot, { periodDays: 30 });
    const ctx30 = buildBrumAiContext({ snapshot, analytics: a30, periodDays: 30 });

    const getRes = await brumAiHandler(new Request('http://localhost/.netlify/functions/brum-ai', { method: 'GET' }));
    assert.equal(getRes.status, 200);
    const getBody = await getRes.json();
    assert.equal(getBody.configured, false);

    const postUnconf = await brumAiHandler(
      new Request('http://localhost/.netlify/functions/brum-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: 'Resumen', context: ctx30 }),
      })
    );
    assert.equal(postUnconf.status, 503);
    const unconfBody = await postUnconf.json();
    assert.equal(unconfBody.code, 'PROVIDER_NOT_CONFIGURED');

    const putRes = await brumAiHandler(new Request('http://localhost/.netlify/functions/brum-ai', { method: 'PUT' }));
    assert.equal(putRes.status, 405);

    const badOriginRes = await brumAiHandler(
      new Request('http://localhost/.netlify/functions/brum-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example.com' },
        body: JSON.stringify({ question: 'Resumen', context: ctx30 }),
      })
    );
    assert.equal(badOriginRes.status, 403);

    const oversizedRes = await brumAiHandler(
      new Request('http://localhost/.netlify/functions/brum-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': '50000' },
        body: JSON.stringify({ question: 'Resumen', context: ctx30 }),
      })
    );
    assert.equal(oversizedRes.status, 413);

    // Verify Gemini header auth (x-goog-api-key, no ?key= in URL) & prompt isolation with mocked fetch
    process.env.GEMINI_API_KEY = 'dummy-test-key';
    const origFetch = globalThis.fetch;
    let capturedUrl = '';
    let capturedHeaders = {};
    let capturedBody = null;
    globalThis.fetch = async (url, init) => {
      capturedUrl = String(url);
      capturedHeaders = init?.headers || {};
      capturedBody = JSON.parse(init?.body || '{}');
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: 'Resumen test',
                      sections: [{ label: 'Hallazgo principal', text: '293.343 interacciones.' }],
                      followUps: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };
    try {
      const okRes = await brumAiHandler(
        new Request('https://siero.dashboardsbrum.digital/.netlify/functions/brum-ai', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Origin: 'https://siero.dashboardsbrum.digital',
          },
          body: JSON.stringify({ question: 'Resumen', context: ctx30 }),
        })
      );
      assert.equal(okRes.status, 200);
      assert.equal(capturedUrl.includes('?key='), false, 'API key must not appear in URL query string');
      assert.equal(capturedHeaders['x-goog-api-key'], 'dummy-test-key');
      const sysText = capturedBody?.systemInstruction?.parts?.[0]?.text || '';
      const usrText = capturedBody?.contents?.[0]?.parts?.[0]?.text || '';
      const sampleCap = ctx30.top_posts[0]?.caption_preview?.slice(0, 25) || '';
      if (sampleCap) {
        assert.equal(sysText.includes(sampleCap), false, 'External captions must not live inside systemInstruction');
        assert.ok(usrText.includes(sampleCap), 'External captions must live inside user data block');
      }
      assert.ok(usrText.includes('<GROUNDED_DATA_JSON>'), 'Grounded context must live in delimited user data block');
    } finally {
      globalThis.fetch = origFetch;
      delete process.env.GEMINI_API_KEY;
    }

    // Ensure no API keys leaked into src/ or VITE_ variables
    const srcFiles = fs.readdirSync(path.join(rootDir, 'src'), { recursive: true })
      .filter((f) => /\.(js|jsx)$/.test(f));
    for (const rel of srcFiles) {
      const content = fs.readFileSync(path.join(rootDir, 'src', rel), 'utf8');
      assert.equal(/VITE_.*(OPENAI|GEMINI|API_KEY)/i.test(content), false, `Forbidden VITE key in src/${rel}`);
    }

    passed += 1;
    console.log('PASS: BRUM AI serverless endpoint guards (503, 405, 403 origin, 413 payload, x-goog-api-key header & prompt isolation)');
  } finally {
    if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
  }
})();

check('Dedicated isolated links (/oficiales and /alternas) scope brands, channels and posts cleanly without altering root /', () => {
  assert.equal(detectLockedSegment('/'), null);
  assert.equal(detectLockedSegment('/oficiales'), 'oficiales');
  assert.equal(detectLockedSegment('/oficiales/'), 'oficiales');
  assert.equal(detectLockedSegment('/alternas'), 'alternas');
  assert.equal(detectLockedSegment('/alternas/'), 'alternas');
  assert.equal(detectLockedSegment('/', '?vista=oficiales'), 'oficiales');
  assert.equal(detectLockedSegment('/', '?vista=alternas'), 'alternas');

  const rootSnap = scopeSnapshotBySegment(snapshot, null);
  assert.equal(rootSnap.brands.length, 9);
  assert.equal(rootSnap.profiles.length, 40);

  const offSnap = scopeSnapshotBySegment(snapshot, 'oficiales');
  assert.equal(offSnap.brands.length, 6);
  assert.equal(offSnap.profiles.length, 20);
  assert.equal(offSnap.brands.every((b) => OFFICIAL_BRAND_KEYS.includes(b.name)), true);
  assert.equal(offSnap.top_posts.every((p) => OFFICIAL_BRAND_KEYS.includes(p.brand)), true);
  const offAnalytics = computeAnalytics(offSnap, { periodDays: 30 });
  assert.equal(offAnalytics.brandStats.length, 6);
  assert.equal(offAnalytics.channelRows.length, 20);
  const offShareSum = offAnalytics.brandStats.reduce((s, b) => s + (b.ecosystemSharePct || 0), 0);
  assert.ok(Math.abs(offShareSum - 100) < 1e-9);
  const offDs = computeDataScienceInsights(offAnalytics);
  assert.ok(offDs);
  const offAi = buildBrumAiContext({ snapshot: offSnap, analytics: offAnalytics });
  assert.equal(offAi.brands.every((b) => OFFICIAL_BRAND_KEYS.includes(b.name)), true);

  const altSnap = scopeSnapshotBySegment(snapshot, 'alternas');
  assert.equal(altSnap.brands.length, 3);
  assert.equal(altSnap.profiles.length, 20);
  assert.equal(altSnap.brands.every((b) => ALTERNATE_BRAND_KEYS.includes(b.name)), true);
  assert.equal(altSnap.top_posts.every((p) => ALTERNATE_BRAND_KEYS.includes(p.brand)), true);
  const altAnalytics = computeAnalytics(altSnap, { periodDays: 30 });
  assert.equal(altAnalytics.brandStats.length, 3);
  assert.equal(altAnalytics.channelRows.length, 20);
  const altShareSum = altAnalytics.brandStats.reduce((s, b) => s + (b.ecosystemSharePct || 0), 0);
  assert.ok(Math.abs(altShareSum - 100) < 1e-9);
  const altDs = computeDataScienceInsights(altAnalytics);
  assert.ok(altDs);
  const altAi = buildBrumAiContext({ snapshot: altSnap, analytics: altAnalytics });
  assert.equal(altAi.brands.every((b) => ALTERNATE_BRAND_KEYS.includes(b.name)), true);

  assert.equal(sanitizeSelectedBrandsForSegment(['Fandoms'], 'oficiales'), null);
  assert.deepEqual(sanitizeSelectedBrandsForSegment(['Fandoms', 'ANAM Guatemala'], 'alternas'), ['Fandoms']);
});

console.log(`\nAll ${passed} acceptance assertions passed.`);
