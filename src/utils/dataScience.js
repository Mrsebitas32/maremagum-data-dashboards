import {
  ALTERNATE_BRAND_KEYS,
  BRAND_META,
  PLATFORM_META,
  formatDateShort,
} from './formatters.js';

const MONTHS_ES_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function fmtMonthLabel(ym) {
  const [y, m] = String(ym || '').split('-');
  const mon = MONTHS_ES_SHORT[Number(m) - 1] || m;
  return `${mon} ${String(y || '').slice(-2)}`;
}

/**
 * Detects structural changes in publishing distribution vs. actual engagement across time
 * (especially the H2 expansion of alternate brands: Medios Nacionales + Fandoms).
 */
export function computeEcosystemShift(analytics) {
  if (!analytics) return null;
  const { dailySeries = [], brandStats = [] } = analytics;
  if (!dailySeries.length) return null;

  const selectedBrandNames = new Set(brandStats.map((b) => b.name));
  const activeAltBrands = ALTERNATE_BRAND_KEYS.filter((k) => selectedBrandNames.has(k));
  const hasOfficial = brandStats.some((b) => !ALTERNATE_BRAND_KEYS.includes(b.name));
  if (!activeAltBrands.length || !hasOfficial) return null;

  const isLongWindow = dailySeries.length >= 120;
  let points = [];

  if (isLongWindow) {
    // Group by calendar month (YYYY-MM)
    const monthMap = new Map();
    for (const d of dailySeries) {
      const ym = d.date.slice(0, 7);
      if (!monthMap.has(ym)) monthMap.set(ym, []);
      monthMap.get(ym).push(d);
    }
    for (const [ym, days] of Array.from(monthMap.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
      // Skip tiny boundary fragments (< 7 days) so monthly shares aren't skewed by 4-day tails
      if (days.length < 7) continue;
      let totalPosts = 0;
      let totalEng = 0;
      let altPosts = 0;
      let altEng = 0;
      let mnPosts = 0;
      let mnEng = 0;
      let fnPosts = 0;
      let fnEng = 0;
      for (const d of days) {
        totalPosts += d.posts || 0;
        totalEng += d.engagement || 0;
        for (const ab of activeAltBrands) {
          altPosts += d[`brand_${ab}_posts`] || 0;
          altEng += d[`brand_${ab}_engagement`] || 0;
        }
        mnPosts += d['brand_Medios Nacionales_posts'] || 0;
        mnEng += d['brand_Medios Nacionales_engagement'] || 0;
        fnPosts += d['brand_Fandoms_posts'] || 0;
        fnEng += d['brand_Fandoms_engagement'] || 0;
      }
      points.push({
        key: ym,
        label: fmtMonthLabel(ym),
        rangeLabel: `${fmtMonthLabel(ym)} (${days.length}d)`,
        daysCount: days.length,
        totalPosts,
        totalEng,
        altPosts,
        altEng,
        altPostsPct: totalPosts > 0 ? Number(((altPosts / totalPosts) * 100).toFixed(1)) : 0,
        altEngPct: totalEng > 0 ? Number(((altEng / totalEng) * 100).toFixed(1)) : 0,
        mnPosts,
        mnEng,
        fnPosts,
        fnEng,
      });
    }
  } else {
    const buckets = buildTimeBuckets(dailySeries);
    points = buckets.map((b) => {
      let totalPosts = 0;
      let totalEng = 0;
      let altPosts = 0;
      let altEng = 0;
      let mnPosts = 0;
      let mnEng = 0;
      let fnPosts = 0;
      let fnEng = 0;
      for (const d of b.days) {
        totalPosts += d.posts || 0;
        totalEng += d.engagement || 0;
        for (const ab of activeAltBrands) {
          altPosts += d[`brand_${ab}_posts`] || 0;
          altEng += d[`brand_${ab}_engagement`] || 0;
        }
        mnPosts += d['brand_Medios Nacionales_posts'] || 0;
        mnEng += d['brand_Medios Nacionales_engagement'] || 0;
        fnPosts += d['brand_Fandoms_posts'] || 0;
        fnEng += d['brand_Fandoms_engagement'] || 0;
      }
      return {
        key: b.startDate,
        label: b.label,
        rangeLabel: b.rangeLabel,
        daysCount: b.days.length,
        totalPosts,
        totalEng,
        altPosts,
        altEng,
        altPostsPct: totalPosts > 0 ? Number(((altPosts / totalPosts) * 100).toFixed(1)) : 0,
        altEngPct: totalEng > 0 ? Number(((altEng / totalEng) * 100).toFixed(1)) : 0,
        mnPosts,
        mnEng,
        fnPosts,
        fnEng,
      };
    });
  }

  if (points.length < 2) return null;

  // Detect biggest single-step structural jump in Alternate publishing share
  let breakIdx = Math.floor(points.length / 2);
  let maxJumpPp = -Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const jump = points[i].altPostsPct - points[i - 1].altPostsPct;
    if (jump > maxJumpPp) {
      maxJumpPp = jump;
      breakIdx = i;
    }
  }
  const hasClearBreak = isLongWindow && maxJumpPp >= 12;
  const splitIdx = hasClearBreak ? breakIdx : Math.floor(points.length / 2);

  const sumGroup = (arr) => {
    const totalPosts = arr.reduce((s, p) => s + p.totalPosts, 0);
    const totalEng = arr.reduce((s, p) => s + p.totalEng, 0);
    const altPosts = arr.reduce((s, p) => s + p.altPosts, 0);
    const altEng = arr.reduce((s, p) => s + p.altEng, 0);
    const mnPosts = arr.reduce((s, p) => s + p.mnPosts, 0);
    const mnEng = arr.reduce((s, p) => s + p.mnEng, 0);
    const fnPosts = arr.reduce((s, p) => s + p.fnPosts, 0);
    const fnEng = arr.reduce((s, p) => s + p.fnEng, 0);
    const monthsCount = Math.max(arr.length, 1);
    return {
      totalPosts,
      totalEng,
      altPosts,
      altEng,
      altPostsPct: totalPosts > 0 ? Number(((altPosts / totalPosts) * 100).toFixed(1)) : 0,
      altEngPct: totalEng > 0 ? Number(((altEng / totalEng) * 100).toFixed(1)) : 0,
      mnPosts,
      mnEng,
      mnAvg: mnPosts > 0 ? Math.round(mnEng / mnPosts) : 0,
      mnPerMonth: Math.round(mnPosts / monthsCount),
      fnPosts,
      fnEng,
      fnAvg: fnPosts > 0 ? Math.round(fnEng / fnPosts) : 0,
      fnPerMonth: Math.round(fnPosts / monthsCount),
    };
  };

  const before = sumGroup(points.slice(0, splitIdx));
  const after = sumGroup(points.slice(splitIdx));
  const full = sumGroup(points);
  const peakAltPoint = [...points].sort((a, b) => b.altPostsPct - a.altPostsPct)[0] || null;
  const breakPoint = hasClearBreak ? points[breakIdx] : null;

  const evalPhase = hasClearBreak ? after : full;
  const fnVsMnMultiple =
    evalPhase.mnAvg > 0 && evalPhase.fnAvg > 0
      ? Number((evalPhase.fnAvg / evalPhase.mnAvg).toFixed(1))
      : null;

  const altShareGapPp = Number((evalPhase.altPostsPct - evalPhase.altEngPct).toFixed(1));

  return {
    isLongWindow,
    hasClearBreak,
    breakLabel: breakPoint?.label || null,
    breakJumpPp: Number(maxJumpPp.toFixed(1)),
    peakAltPoint,
    before,
    after,
    full,
    evalPhase,
    fnVsMnMultiple,
    altShareGapPp,
    series: points,
  };
}

/**
 * Group a daily list into readable time buckets (daily for <=14d, 3-5d blocks for 30d, weekly/biweekly for longer)
 * so every insight chart stays clean, scannable, and faithful to the active window.
 */
function buildTimeBuckets(dailySeries) {
  const n = dailySeries.length;
  if (n === 0) return [];
  const bucketSize = n <= 14 ? 1 : n <= 45 ? 3 : n <= 110 ? 7 : n <= 200 ? 14 : 30;
  const buckets = [];
  for (let i = 0; i < n; i += bucketSize) {
    const slice = dailySeries.slice(i, i + bucketSize);
    const startDate = slice[0].date;
    const endDate = slice[slice.length - 1].date;
    const label =
      bucketSize === 1
        ? formatDateShort(startDate)
        : `${formatDateShort(startDate)}`;
    const rangeLabel =
      startDate === endDate
        ? formatDateShort(startDate)
        : `${formatDateShort(startDate)} – ${formatDateShort(endDate)}`;
    buckets.push({
      startDate,
      endDate,
      label,
      rangeLabel,
      days: slice,
      dateSet: new Set(slice.map((d) => d.date)),
    });
  }
  return buckets;
}

/**
 * Computes statistical diagnostics internally while exposing executive, client-ready
 * insights and real time-series evolutions for every single insight.
 */
export function computeDataScienceInsights(analytics) {
  if (!analytics) return null;
  const {
    brandStats = [],
    channelRows = [],
    dailySeries = [],
    filteredPosts = [],
    formatStats = [],
    kpis = {},
  } = analytics;

  const buckets = buildTimeBuckets(dailySeries);

  // 1. Ecosystem Concentration Metrics (HHI, Gini, Entropy — kept internally for audit)
  const activeBrands = brandStats.filter((b) => b.engagement > 0);
  const totalBrandEng = activeBrands.reduce((s, b) => s + b.engagement, 0);

  let hhi = 0;
  let shannon = 0;
  for (const b of activeBrands) {
    const share = totalBrandEng > 0 ? b.engagement / totalBrandEng : 0;
    const sharePct = share * 100;
    hhi += sharePct * sharePct;
    if (share > 0) shannon -= share * Math.log2(share);
  }
  const maxEntropy = activeBrands.length > 1 ? Math.log2(activeBrands.length) : 1;
  const normalizedEntropy = activeBrands.length > 1 ? (shannon / maxEntropy) * 100 : 0;

  const sortedVals = brandStats.map((b) => b.engagement).sort((a, b) => a - b);
  const nB = sortedVals.length;
  const sumB = sortedVals.reduce((s, v) => s + v, 0);
  let gini = 0;
  if (nB > 0 && sumB > 0) {
    let weightedSum = 0;
    for (let i = 0; i < nB; i++) weightedSum += (i + 1) * sortedVals[i];
    gini = (2 * weightedSum) / (nB * sumB) - (nB + 1) / nB;
  }

  const topBrand = brandStats[0] || null;
  const topSharePct = Number((topBrand?.sharePct ?? topBrand?.selectionSharePct ?? 0).toFixed(1));
  const restSharePct = Number(Math.max(0, 100 - topSharePct).toFixed(1));

  const concentrationLabel =
    topSharePct >= 70
      ? 'Dependencia crítica'
      : topSharePct >= 55
        ? 'Dependencia moderada-alta'
        : 'Distribución equilibrada';

  // Time-series for Insight #1: Leader % vs Rest % across time buckets
  const leaderBrandKey = topBrand ? `brand_${topBrand.name}_engagement` : null;
  const concentrationSeries = buckets.map((bk) => {
    const totalEng = bk.days.reduce((s, d) => s + (d.engagement || 0), 0);
    const leaderEng = leaderBrandKey
      ? bk.days.reduce((s, d) => s + (d[leaderBrandKey] || 0), 0)
      : 0;
    const restEng = Math.max(0, totalEng - leaderEng);
    const leaderPct = totalEng > 0 ? Number(((leaderEng / totalEng) * 100).toFixed(1)) : 0;
    const restPct = totalEng > 0 ? Number((100 - leaderPct).toFixed(1)) : 0;
    return {
      label: bk.label,
      rangeLabel: bk.rangeLabel,
      startDate: bk.startDate,
      endDate: bk.endDate,
      leaderPct,
      restPct,
      leaderEng,
      restEng,
      totalEng,
    };
  });

  const nonZeroConc = concentrationSeries.filter((p) => p.totalEng > 0);
  const concMid = Math.max(1, Math.floor(nonZeroConc.length / 2));
  const concFirstAvg = nonZeroConc.length
    ? nonZeroConc.slice(0, concMid).reduce((s, p) => s + p.leaderPct, 0) / concMid
    : topSharePct;
  const concSecondSlice = nonZeroConc.slice(concMid);
  const concSecondAvg = concSecondSlice.length
    ? concSecondSlice.reduce((s, p) => s + p.leaderPct, 0) / concSecondSlice.length
    : topSharePct;
  const concTrendPp = Number((concSecondAvg - concFirstAvg).toFixed(1));

  // 2. Daily Stability & Viral Days (internal Z-score / MAD; human-facing multiplier vs normal day)
  const vals = dailySeries.map((d) => d.engagement || 0);
  const nD = vals.length;
  const mean = nD ? vals.reduce((a, b) => a + b, 0) / nD : 0;
  const sd = nD ? Math.sqrt(vals.reduce((a, v) => a + (v - mean) ** 2, 0) / nD) : 0;

  const sortedDaily = [...vals].sort((a, b) => a - b);
  const median = nD ? sortedDaily[Math.floor(nD / 2)] : 0;
  const absDevs = vals.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
  const mad = nD ? absDevs[Math.floor(nD / 2)] : 0;

  const ucl2 = mean + 2 * sd;
  const ucl3 = mean + 3 * sd;

  const spcSeries = dailySeries.map((d) => {
    const v = d.engagement || 0;
    const zScore = sd > 0 ? (v - mean) / sd : 0;
    const modZ = mad > 0 ? (0.6745 * (v - median)) / mad : zScore;
    const isAnomaly = zScore >= 2.0 && v > 0;
    const ratioToMean = mean > 0 ? Number((v / mean).toFixed(1)) : 0;
    const matchedPost = filteredPosts.find((p) => p.date === d.date);
    return {
      date: d.date,
      shortDate: formatDateShort(d.date),
      engagement: v,
      posts: d.posts || 0,
      mean: Math.round(mean),
      ucl2: Math.round(ucl2),
      ucl3: Math.round(ucl3),
      zScore: Number(zScore.toFixed(2)),
      modZ: Number(modZ.toFixed(2)),
      ratioToMean,
      isAnomaly,
      driverPost: matchedPost || null,
    };
  });

  const anomalies = spcSeries
    .filter((d) => d.isAnomaly)
    .sort((a, b) => b.engagement - a.engagement)
    .slice(0, 6);

  // 3. Volume vs Average per Post (internal OLS + real time-series cadence vs avg per post)
  const activeChannels = channelRows.filter(
    (c) => c.window.posts > 0 && c.window.engagement > 0 && c.window.avgEngPerPost !== null
  );
  const xs = activeChannels.map((c) => c.window.posts);
  const ys = activeChannels.map((c) => c.window.avgEngPerPost);
  const nC = activeChannels.length;

  let pearsonR = 0;
  let rSquared = 0;
  let slope = 0;
  let intercept = 0;
  if (nC >= 3) {
    const mx = xs.reduce((a, b) => a + b, 0) / nC;
    const my = ys.reduce((a, b) => a + b, 0) / nC;
    let num = 0;
    let denX = 0;
    let denY = 0;
    for (let i = 0; i < nC; i++) {
      const dx = xs[i] - mx;
      const dy = ys[i] - my;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    pearsonR = denX > 0 && denY > 0 ? num / Math.sqrt(denX * denY) : 0;
    rSquared = pearsonR * pearsonR;
    slope = denX > 0 ? num / denX : 0;
    intercept = my - slope * mx;
  }

  const maxScatterX = Math.max(...xs, 1);
  const regressionPoints = activeChannels.map((c) => ({
    key: c.key,
    name: c.name,
    brandShort: BRAND_META[c.brand]?.short || c.brand,
    color: BRAND_META[c.brand]?.color || '#6366f1',
    platform: PLATFORM_META[c.platform]?.label || c.platform,
    posts: c.window.posts,
    avgEngPerPost: Math.round(c.window.avgEngPerPost),
    predicted: Math.max(0, Math.round(intercept + slope * c.window.posts)),
    rawChannel: c,
  }));

  // Time-series for Insight #3: Volume (posts) vs Avg Engagement per Post over time
  const cadenceSeries = buckets.map((bk) => {
    const posts = bk.days.reduce((s, d) => s + (d.posts || 0), 0);
    const engagement = bk.days.reduce((s, d) => s + (d.engagement || 0), 0);
    const avgPerPost = posts > 0 ? Math.round(engagement / posts) : 0;
    return {
      label: bk.label,
      rangeLabel: bk.rangeLabel,
      posts,
      engagement,
      avgPerPost,
    };
  });

  // Time-series for Insight #2: Video/Reel vs Imagen/Carrusel average per post over time
  const isVideoLike = (t = '') => /reel|video/i.test(String(t));
  const formatTimeSeries = buckets.map((bk) => {
    let vidPosts = 0;
    let vidEng = 0;
    let imgPosts = 0;
    let imgEng = 0;
    for (const p of filteredPosts) {
      if (!p.date || !bk.dateSet.has(p.date)) continue;
      if (isVideoLike(p.type)) {
        vidPosts += 1;
        vidEng += p.engagement || 0;
      } else {
        imgPosts += 1;
        imgEng += p.engagement || 0;
      }
    }
    return {
      label: bk.label,
      rangeLabel: bk.rangeLabel,
      videoAvg: vidPosts > 0 ? Math.round(vidEng / vidPosts) : 0,
      imageAvg: imgPosts > 0 ? Math.round(imgEng / imgPosts) : 0,
      videoPosts: vidPosts,
      imagePosts: imgPosts,
    };
  });

  const videoWinBuckets = formatTimeSeries.filter((b) => b.videoPosts > 0 && b.videoAvg >= b.imageAvg).length;
  const activeFormatBuckets = formatTimeSeries.filter((b) => b.videoPosts > 0 || b.imagePosts > 0).length;

  // 4. Consistent Performance Ranking (Empirical Bayes internally; plain "Rendimiento sostenido" externally)
  const priorAvg = kpis.avgEngagementPerPost || 100;
  const shrinkageWeight = 20;

  const bayesianChannels = activeChannels
    .map((c) => {
      const n = c.window.posts;
      const rawAvg = c.window.avgEngPerPost;
      const ebScore = (n * rawAvg + shrinkageWeight * priorAvg) / (n + shrinkageWeight);
      const totalL = c.window.likes || 0;
      const viralityRatio = totalL > 0 ? ((c.window.shares || 0) / totalL) * 100 : 0;
      const debateRatio = totalL > 0 ? ((c.window.comments || 0) / totalL) * 100 : 0;
      return {
        key: c.key,
        name: c.name,
        platform: c.platform,
        brand: c.brand,
        brandShort: BRAND_META[c.brand]?.short || c.brand,
        color: BRAND_META[c.brand]?.color || '#6366f1',
        posts: n,
        rawAvg: Math.round(rawAvg),
        ebScore: Math.round(ebScore),
        viralityRatio: Number(viralityRatio.toFixed(1)),
        debateRatio: Number(debateRatio.toFixed(1)),
        engagement: c.window.engagement,
        rawChannel: c,
      };
    })
    .sort((a, b) => b.ebScore - a.ebScore);

  // Time-series for Insight #5: Active accounts count & share-virality % across time buckets
  const activationSeries = buckets.map((bk) => {
    let activeAccounts = 0;
    let totalLikes = 0;
    let totalShares = 0;
    for (const ch of channelRows) {
      let postedInBucket = false;
      for (const row of ch.daily || []) {
        if (!bk.dateSet.has(row.date)) continue;
        if ((row.posts || 0) > 0) postedInBucket = true;
        totalLikes += row.likes || 0;
        totalShares += row.shares || 0;
      }
      if (postedInBucket) activeAccounts += 1;
    }
    const shareRatePct = totalLikes > 0 ? Number(((totalShares / totalLikes) * 100).toFixed(1)) : 0;
    return {
      label: bk.label,
      rangeLabel: bk.rangeLabel,
      activeAccounts,
      inactiveAccounts: Math.max(0, channelRows.length - activeAccounts),
      shareRatePct,
      totalShares,
    };
  });

  // 5. Temporal Momentum (2nd half vs 1st half of active period per brand)
  const midIdx = Math.floor(dailySeries.length / 2);
  const firstHalf = dailySeries.slice(0, midIdx);
  const secondHalf = dailySeries.slice(midIdx);

  const brandMomentum = brandStats
    .map((b) => {
      const key = `brand_${b.name}_engagement`;
      const sum1 = firstHalf.reduce((s, d) => s + (d[key] || 0), 0);
      const sum2 = secondHalf.reduce((s, d) => s + (d[key] || 0), 0);
      const deltaPct = sum1 > 0 ? ((sum2 - sum1) / sum1) * 100 : sum2 > 0 ? 100 : 0;
      const status = deltaPct >= 15 ? 'Acelerando' : deltaPct <= -15 ? 'Desacelerando' : 'Estable';
      return {
        name: b.name,
        short: b.short,
        color: b.color,
        avatarUrl: b.avatarUrl,
        sum1,
        sum2,
        deltaPct: Number(deltaPct.toFixed(1)),
        status,
        total: b.engagement,
      };
    })
    .filter((b) => b.total > 0)
    .sort((a, b) => b.deltaPct - a.deltaPct);

  // 6. Executive, Jargon-Free Insights (every single one paired with its time-series chart & clear recommendation)
  const topFmt = formatStats[0];
  const worstFmt = formatStats[formatStats.length - 1];
  const topEB = bayesianChannels[0];
  const topViral = [...bayesianChannels].sort((a, b) => b.viralityRatio - a.viralityRatio)[0];
  const topAccel = brandMomentum[0];
  const zeroPostCount = channelRows.filter((c) => c.window.posts === 0).length;
  const activeTotalCount = channelRows.length - zeroPostCount;

  const cadenceVerdict =
    pearsonR >= 0.3
      ? {
          short: 'Publicar más suma',
          pill: 'Efecto positivo',
          headline: 'Publicar con constancia está elevando la respuesta promedio por post',
          diagnosis: `Las cuentas que sostienen un ritmo frecuente logran mantener o mejorar su promedio de interacciones por publicación.${
            topEB ? ` La cuenta más consistente del periodo es ${topEB.name}, con ${topEB.ebScore.toLocaleString('es-ES')} interacciones sostenidas por post en ${topEB.posts} publicaciones.` : ''
          }`,
          action: 'Mantén una cadencia estable en las cuentas con mejor respuesta y evita concentrar todo el volumen en un solo día.',
        }
      : pearsonR <= -0.2
        ? {
            short: 'Riesgo de saturación',
            pill: 'Cuidar frecuencia',
            headline: 'Publicar más cantidad no está aumentando el impacto promedio',
            diagnosis: 'En el periodo actual, aumentar el número de publicaciones coincide con caídas en el promedio por post, señal de posible saturación o contenido poco diferenciado.',
            action: 'Prioriza calidad sobre cantidad: reduce publicaciones de relleno y concentra producción en piezas con mayor retención.',
          }
        : {
            short: 'Calidad pesa más',
            pill: 'Depende del contenido',
            headline: 'La respuesta depende más del tema y formato que de publicar en volumen',
            diagnosis: `Publicar más seguido no garantiza automáticamente mayor promedio por post.${
              topEB ? ` La cuenta más consistente es ${topEB.name} (${topEB.ebScore.toLocaleString('es-ES')} inter./post sostenidos en ${topEB.posts} pub.).` : ''
            }`,
            action: 'Enfócate en replicar los temas que disparan conversación antes de subir la frecuencia diaria.',
          };

  const insights = [];

  if (topBrand) {
    const shareText = topSharePct.toFixed(1).replace('.', ',');
    const restText = restSharePct.toFixed(1).replace('.', ',');
    const severity =
      topSharePct >= 70
        ? { label: 'Criticidad alta', tone: 'rose' }
        : topSharePct >= 55
          ? { label: 'Atención', tone: 'amber' }
          : { label: 'Equilibrado', tone: 'emerald' };
    const trendPhrase =
      concTrendPp >= 4
        ? `Además, su peso subió +${concTrendPp.toFixed(1).replace('.', ',')} pp en la segunda mitad del periodo.`
        : concTrendPp <= -4
          ? `Buena señal: su dependencia bajó ${Math.abs(concTrendPp).toFixed(1).replace('.', ',')} pp en la segunda mitad del periodo.`
          : 'Esta concentración se ha mantenido prácticamente constante durante todo el periodo.';

    insights.push({
      id: 'concentration',
      chartType: 'concentration',
      tag: 'Dependencia del líder',
      tone: severity.tone,
      severity: severity.label,
      trendDelta: concTrendPp,
      metric: `${shareText} % en 1 marca · Resto ${restText} %`,
      headline: `${topBrand.short} concentra el ${shareText} % de toda la conversación`,
      diagnosis: `Hoy casi 8 de cada 10 interacciones dependen de una sola figura, mientras las otras ${Math.max(1, brandStats.length - 1)} marcas se reparten el ${restText} %. ${trendPhrase}`,
      action: `Sugerencia: fortalece vocerías secundarias (${brandStats[1]?.short || 'Municipalidad SCP'} y ${brandStats[2]?.short || 'Fandoms'}) con contenido propio de gestión y comunidad para reducir el riesgo de depender de un solo canal.`,
    });
  }

  if (
    topFmt &&
    worstFmt &&
    topFmt.type !== worstFmt.type &&
    topFmt.avg_engagement != null &&
    worstFmt.avg_engagement != null
  ) {
    const mult = worstFmt.avg_engagement > 0 ? topFmt.avg_engagement / worstFmt.avg_engagement : 0;
    const consistencyNote =
      activeFormatBuckets > 0
        ? `En ${videoWinBuckets} de ${activeFormatBuckets} tramos del periodo el formato Video/Reel superó a Imagen/Carrusel.`
        : '';
    insights.push({
      id: 'format-roi',
      chartType: 'formats',
      tag: 'Rendimiento por formato',
      tone: 'teal',
      severity: mult >= 3 ? 'Ventaja clara' : 'Oportunidad',
      metric: `${topFmt.label} rinde ${mult.toFixed(1).replace('.', ',')}× más`,
      headline: `${topFmt.label} promedia ${Math.round(topFmt.avg_engagement).toLocaleString('es-ES')} inter./post frente a ${Math.round(worstFmt.avg_engagement).toLocaleString('es-ES')} en ${worstFmt.label}`,
      diagnosis: `El video corto lidera la respuesta de la audiencia frente a piezas estáticas. ${consistencyNote}`,
      action: `Sugerencia: prioriza ${topFmt.label} para anuncios de obra, seguridad y comunidad, y reserva ${worstFmt.label} para avisos rápidos o galerías de servicio.`,
    });
  }

  insights.push({
    id: 'cadence-ols',
    chartType: 'cadence',
    tag: 'Ritmo vs. Impacto',
    tone: 'amber',
    severity: cadenceVerdict.pill,
    metric: cadenceVerdict.short,
    headline: cadenceVerdict.headline,
    diagnosis: cadenceVerdict.diagnosis,
    action: `Sugerencia: ${cadenceVerdict.action}`,
  });

  if (anomalies.length > 0) {
    const bestAnom = anomalies[0];
    const dayWord = anomalies.length === 1 ? 'día viral' : 'días virales';
    insights.push({
      id: 'anomaly',
      chartType: 'stability',
      tag: 'Picos virales y estabilidad',
      tone: 'purple',
      severity: `${bestAnom.ratioToMean.toFixed(1).replace('.', ',')}× un día normal`,
      metric: `${anomalies.length} ${dayWord} · Pico ${formatDateShort(bestAnom.date)}`,
      headline: `${anomalies.length === 1 ? '1 día rompió' : `${anomalies.length} días rompieron`} el techo habitual de conversación`,
      diagnosis: `Un día normal promedia ${Math.round(mean).toLocaleString('es-ES')} interacciones, pero el ${formatDateShort(bestAnom.date)} escaló a ${bestAnom.engagement.toLocaleString('es-ES')} (${bestAnom.ratioToMean.toFixed(1).replace('.', ',')} veces más).${
        bestAnom.driverPost ? ` Detonante principal: "${(bestAnom.driverPost.caption || '').slice(0, 82)}…"` : ''
      }`,
      action: 'Sugerencia: haz clic en los puntos dorados del gráfico para auditar qué pieza disparó el pico y replicar ese gancho visual en semanas tranquilas.',
    });
  }

  if (topViral || topAccel || zeroPostCount > 0) {
    insights.push({
      id: 'momentum-gaps',
      chartType: 'activation',
      tag: 'Cuentas activas y viralidad',
      tone: 'emerald',
      severity: zeroPostCount >= 10 ? 'Capacidad dormida' : 'Cobertura activa',
      metric: `${activeTotalCount}/${channelRows.length} activas · ${zeroPostCount} sin actividad`,
      headline: topViral
        ? `${topViral.name} lidera en compartidos (${topViral.viralityRatio} % de sus me gusta), pero ${zeroPostCount} canales están inactivos`
        : `${zeroPostCount} de ${channelRows.length} canales monitoreados no publicaron en el periodo`,
      diagnosis: `${
        topAccel
          ? `${topAccel.short} muestra la mayor aceleración reciente (${topAccel.deltaPct >= 0 ? '+' : ''}${topAccel.deltaPct} % frente a la primera mitad). `
          : ''
      }Al mismo tiempo, ${zeroPostCount} cuentas del ecosistema llevan el periodo completo en silencio, dejando alcance sin aprovechar.`,
      action: 'Sugerencia: audita en «Canales» qué cuentas institucionales o aliadas están dormidas y define una meta mínima de 2 publicaciones semanales para amplificar los contenidos más compartibles.',
    });
  }

  const ecosystemShift = computeEcosystemShift(analytics);

  if (ecosystemShift && ecosystemShift.evalPhase.altPosts > 0) {
    const { isLongWindow, hasClearBreak, breakLabel, before, after, evalPhase, fnVsMnMultiple, peakAltPoint } =
      ecosystemShift;
    const postShareTxt = evalPhase.altPostsPct.toFixed(1).replace('.', ',');
    const engShareTxt = evalPhase.altEngPct.toFixed(1).replace('.', ',');
    const beforePostTxt = before.altPostsPct.toFixed(1).replace('.', ',');

    const headline = hasClearBreak
      ? `Desde ${breakLabel}, las cuentas alternas saltaron de ${beforePostTxt} % a ${postShareTxt} % de las publicaciones, pero solo captan ${engShareTxt} % de las interacciones`
      : `Las cuentas alternas generan el ${postShareTxt} % de las publicaciones, pero solo el ${engShareTxt} % de las interacciones`;

    const efficiencyLine =
      fnVsMnMultiple && fnVsMnMultiple >= 1.5
        ? `En esa etapa, Fandoms promedia ${evalPhase.fnAvg.toLocaleString('es-ES')} inter./post (${evalPhase.fnPosts} posts), rindiendo ${fnVsMnMultiple.toFixed(1).replace('.', ',')}× más por publicación que Medios Nacionales (${evalPhase.mnAvg.toLocaleString('es-ES')} inter./post en ${evalPhase.mnPosts} posts).`
        : `Medios Nacionales sumó ${evalPhase.mnPosts} publicaciones (${evalPhase.mnAvg.toLocaleString('es-ES')} inter./post) y Fandoms ${evalPhase.fnPosts} publicaciones (${evalPhase.fnAvg.toLocaleString('es-ES')} inter./post).`;

    const windowTip = !isLongWindow
      ? ' Cambia el filtro superior a «1 año» para ver el punto de quiebre histórico desde agosto.'
      : peakAltPoint
        ? ` El pico de producción alterna llegó a ${peakAltPoint.altPostsPct.toFixed(1).replace('.', ',')} % en ${peakAltPoint.label}.`
        : '';

    insights.push({
      id: 'ecosystem-shift',
      chartType: 'ecosystem-shift',
      tag: 'Cambio en la distribución',
      tone: 'indigo',
      severity: hasClearBreak ? `Quiebre en ${breakLabel}` : 'Volumen vs. impacto',
      metric: `${postShareTxt} % posts · ${engShareTxt} % inter.`,
      headline,
      diagnosis: `${efficiencyLine}${windowTip}`,
      action:
        fnVsMnMultiple && fnVsMnMultiple >= 1.5
          ? 'Sugerencia: ya se logró desconcentrar quién publica; ahora prioriza calidad y ganchos visuales estilo Fandoms en lugar de aumentar más volumen plano en páginas de medios alternos.'
          : 'Sugerencia: revisa qué formatos de las cuentas alternas generan mayor respuesta para convertir su alto volumen de publicación en audiencia real.',
    });
  }

  return {
    concentration: {
      hhi: Math.round(hhi),
      gini: Number(gini.toFixed(2)),
      normalizedEntropy: Number(normalizedEntropy.toFixed(1)),
      label: concentrationLabel,
      topSharePct,
      restSharePct,
      topBrandShort: topBrand?.short || 'Líder',
      trendPp: concTrendPp,
      series: concentrationSeries,
    },
    spc: {
      mean: Math.round(mean),
      median: Math.round(median),
      sd: Math.round(sd),
      mad: Math.round(mad),
      ucl2: Math.round(ucl2),
      ucl3: Math.round(ucl3),
      series: spcSeries,
      anomalies,
    },
    regression: {
      pearsonR: Number(pearsonR.toFixed(2)),
      rSquared: Number((rSquared * 100).toFixed(1)),
      slope: Number(slope.toFixed(2)),
      intercept: Number(intercept.toFixed(1)),
      maxScatterX,
      points: regressionPoints,
      verdict: cadenceVerdict,
      cadenceSeries,
    },
    formatTimeSeries,
    activationSeries,
    ecosystemShift,
    bayesianChannels,
    brandMomentum,
    insights,
  };
}
