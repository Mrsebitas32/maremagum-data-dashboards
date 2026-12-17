import { BRAND_META, PLATFORM_META } from './formatters.js';

/**
 * Computes statistical, econometric, and empirical-Bayes Data Science diagnostics
 * dynamically from the active analytics window.
 */
export function computeDataScienceInsights(analytics) {
  if (!analytics) return null;
  const { brandStats = [], channelRows = [], dailySeries = [], filteredPosts = [], formatStats = [], kpis = {} } = analytics;

  // 1. Ecosystem Concentration Metrics (HHI, Gini, Normalized Shannon Entropy)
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

  // Gini across all brands (sorted ascending)
  const sortedVals = brandStats.map((b) => b.engagement).sort((a, b) => a - b);
  const nB = sortedVals.length;
  const sumB = sortedVals.reduce((s, v) => s + v, 0);
  let gini = 0;
  if (nB > 0 && sumB > 0) {
    let weightedSum = 0;
    for (let i = 0; i < nB; i++) weightedSum += (i + 1) * sortedVals[i];
    gini = (2 * weightedSum) / (nB * sumB) - (nB + 1) / nB;
  }

  const concentrationLabel =
    hhi >= 2500
      ? 'Concentración muy alta'
      : hhi >= 1500
        ? 'Concentración moderada'
        : 'Distribución diversificada';

  // 2. Descriptive Peak & Outlier Reference (Z-score + Modified Z / MAD; non-Gaussian heavy-tailed series)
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
    const matchedPost = filteredPosts.find((p) => p.date === d.date);
    return {
      date: d.date,
      engagement: v,
      posts: d.posts || 0,
      mean: Math.round(mean),
      ucl2: Math.round(ucl2),
      ucl3: Math.round(ucl3),
      zScore: Number(zScore.toFixed(2)),
      modZ: Number(modZ.toFixed(2)),
      isAnomaly,
      driverPost: matchedPost || null,
    };
  });

  const anomalies = spcSeries
    .filter((d) => d.isAnomaly)
    .sort((a, b) => b.zScore - a.zScore)
    .slice(0, 6);

  // 3. Exploratory OLS Linear Association: Cadence (posts) vs Average per Post (descriptive only; heterogeneous platforms)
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

  // 4. Empirical Bayes Ranking (eliminates small-N bias) & Virality/Debate Ratios
  const priorAvg = kpis.avgEngagementPerPost || 100;
  const shrinkageWeight = 20; // m = 20 posts confidence prior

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

  // 6. Explicit Prescriptive Insights (Evidence -> Statistical Diagnosis -> Strategic Action)
  const topBrand = brandStats[0];
  const topFmt = formatStats[0];
  const worstFmt = formatStats[formatStats.length - 1];
  const topEB = bayesianChannels[0];
  const topViral = [...bayesianChannels].sort((a, b) => b.viralityRatio - a.viralityRatio)[0];
  const topAccel = brandMomentum[0];
  const zeroPostCount = channelRows.filter((c) => c.window.posts === 0).length;

  const insights = [];

  if (topBrand) {
    const shareText = (topBrand.sharePct ?? 0).toFixed(1).replace('.', ',');
    insights.push({
      id: 'concentration',
      tag: 'Cálculo descriptivo · Concentración',
      tone: hhi >= 2500 ? 'rose' : 'indigo',
      metric: `HHI ${Math.round(hhi).toLocaleString('es-ES')} · Gini ${gini.toFixed(2)}`,
      headline: `${topBrand.short} concentra el ${shareText} % de las interacciones de la selección`,
      diagnosis: `La entropía normalizada de la selección es ${normalizedEntropy.toFixed(0)} % (sobre un máximo teórico de 100 % si todas las marcas participaran igual). Un HHI elevado sugiere alta dependencia respecto a una sola marca.`,
      action: `Hipótesis editorial: evaluar la distribución hacia cuentas institucionales o temáticas (${brandStats[1]?.short || 'Municipalidad'} y ${brandStats[2]?.short || 'Fandoms'}) si el objetivo es diversificar fuentes de conversación.`,
    });
  }

  if (topFmt && worstFmt && topFmt.type !== worstFmt.type && topFmt.avg_engagement != null && worstFmt.avg_engagement != null) {
    const mult = worstFmt.avg_engagement > 0 ? topFmt.avg_engagement / worstFmt.avg_engagement : 0;
    insights.push({
      id: 'format-roi',
      tag: 'Muestra descriptiva · Formatos',
      tone: 'teal',
      metric: `${mult.toFixed(1).replace('.', ',')}× promedio muestral`,
      headline: `En la muestra, ${topFmt.label} promedia ${Math.round(topFmt.avg_engagement).toLocaleString('es-ES')} inter./pub. frente a ${Math.round(worstFmt.avg_engagement).toLocaleString('es-ES')} en ${worstFmt.label}`,
      diagnosis: `Comparativa descriptiva sobre las publicaciones visibles en el corte. El promedio por formato mezcla redes distintas y puede verse elevado por picos virales aislados; consulta mediana y dispersión en «Formatos y Temas».`,
      action: `Interpretación cautelosa: antes de reasignar producción hacia ${topFmt.label}, valida si el promedio se repite en publicaciones típicas (mediana) y dentro de la misma red.`,
    });
  }

  insights.push({
    id: 'cadence-ols',
    tag: 'Asociación exploratoria · OLS',
    tone: 'amber',
    metric: `Pearson r = ${pearsonR.toFixed(2)} · R² = ${(rSquared * 100).toFixed(0)} %`,
    headline:
      pearsonR < 0.2
        ? 'No se observa asociación lineal fuerte entre cantidad de publicaciones y promedio/pub.'
        : 'Se observa asociación lineal positiva en el corte actual (no implica causalidad)',
    diagnosis: `Cálculo exploratorio entre canales activos de distintas redes y audiencias (r = ${pearsonR.toFixed(2)}, R² = ${(rSquared * 100).toFixed(0)} %).${topEB ? ` En la estimación suavizada por tamaño muestral (Bayes Empírico, m = 20), encabeza ${topEB.name} (${topEB.ebScore.toLocaleString('es-ES')} pts estimados).` : ''}`,
    action: `Advertencia metodológica: esta recta no controla diferencias de plataforma ni de seguidores; úsala solo como exploración descriptiva junto con el detalle por canal.`,
  });

  if (anomalies.length > 0) {
    const bestAnom = anomalies[0];
    insights.push({
      id: 'anomaly',
      tag: 'Anomalía descriptiva · Z-Score',
      tone: 'purple',
      metric: `Z = +${bestAnom.zScore}σ · ${bestAnom.date}`,
      headline: `${anomalies.length} días superan la banda de referencia μ + 2σ`,
      diagnosis: `El pico máximo del ${bestAnom.date} alcanzó +${bestAnom.zScore} desviaciones sobre la media diaria (${Math.round(mean).toLocaleString('es-ES')} inter.). Al ser series asimétricas, +2σ identifica días atípicos de forma descriptiva y no constituye control estadístico gaussiano.${bestAnom.driverPost ? ` Publicación destacada de esa fecha: "${(bestAnom.driverPost.caption || '').slice(0, 85)}…"` : ''}`,
      action: `Audita el panel del día para verificar qué cuentas y formatos concentraron la actividad registrada en esas fechas.`,
    });
  }

  if (topViral || topAccel || zeroPostCount > 0) {
    insights.push({
      id: 'momentum-gaps',
      tag: 'Cálculo descriptivo · Cobertura',
      tone: 'emerald',
      metric: topAccel ? `${topAccel.short}: ${topAccel.deltaPct >= 0 ? '+' : ''}${topAccel.deltaPct} %` : `${zeroPostCount} sin pub.`,
      headline: topViral
        ? `${topViral.name} registra la razón compartidos/me gusta más alta (${topViral.viralityRatio} %) y ${zeroPostCount} perfiles no registran publicaciones`
        : `${zeroPostCount} canales monitoreados no registran publicaciones en el periodo`,
      diagnosis: `${topAccel ? `Comparando 2ª mitad vs. 1ª mitad del periodo, ${topAccel.short} varía ${topAccel.deltaPct >= 0 ? '+' : ''}${topAccel.deltaPct} % (${topAccel.status}). ` : ''}Existen ${zeroPostCount} perfiles sin publicaciones registradas en la ventana actual; los ratios Shares/Likes no son directamente comparables entre redes distintas.`,
      action: `Revisa en «Canales y Marcas» qué perfiles tienen cobertura confirmada con 0 publicaciones frente a perfiles fuera de actividad.`,
    });
  }

  return {
    concentration: {
      hhi: Math.round(hhi),
      gini: Number(gini.toFixed(2)),
      normalizedEntropy: Number(normalizedEntropy.toFixed(1)),
      label: concentrationLabel,
      topSharePct: topBrand?.sharePct || 0,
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
    },
    bayesianChannels,
    brandMomentum,
    insights,
  };
}
