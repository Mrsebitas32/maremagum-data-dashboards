import {
  BRAND_META,
  classifyNarrative,
  classifyRelevance,
  FORMAT_FAMILY,
  FORMAT_LABELS,
  formatDateShort,
  isPertinentTag,
  normalizeCaptionSignature,
} from './formatters.js';

export function getWindowDates(allDates, periodDays) {
  if (!allDates.length) return [];
  if (periodDays >= allDates.length) return allDates;
  return allDates.slice(allDates.length - periodDays);
}

export function getWeekStart(isoDate) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function computeMedian(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Normalizes selectedBrands parameter:
 * null / 'ALL' / [] -> null (all brands active)
 * string -> [string]
 * array -> array of brand strings
 */
export function normalizeSelectedBrands(selectedBrands) {
  if (!selectedBrands || selectedBrands === 'ALL') return null;
  if (Array.isArray(selectedBrands)) {
    return selectedBrands.length === 0 ? null : selectedBrands;
  }
  return [selectedBrands];
}

/**
 * Group cross-platform editorial versions without double-counting,
 * merging auto/manual piece groups & topic overrides.
 */
export function buildEditorialPieces(posts, manualOverrides = {}) {
  const clusters = new Map();
  for (const post of posts) {
    const manualGroup = manualOverrides.groups?.[post.uid];
    const sig = normalizeCaptionSignature(post.caption);
    const autoGroupKey =
      manualGroup ||
      (sig.length >= 22 ? `sig::${post.brand}::${sig}` : `single::${post.uid}`);

    if (!clusters.has(autoGroupKey)) {
      clusters.set(autoGroupKey, []);
    }
    clusters.get(autoGroupKey).push(post);
  }

  const pieces = [];
  for (const [groupKey, versions] of clusters.entries()) {
    const sorted = [...versions].sort((a, b) => (b.engagement || 0) - (a.engagement || 0));
    const lead = sorted[0];
    const platforms = Array.from(new Set(sorted.map((v) => v.platform)));
    const narratives = Array.from(new Set(sorted.map((v) => v.narrative)));
    const totalEng = sorted.reduce((s, v) => s + (v.engagement || 0), 0);
    const totalLikes = sorted.every((v) => v.likes !== null && v.likes !== undefined)
      ? sorted.reduce((s, v) => s + v.likes, 0)
      : null;
    const totalComments = sorted.every((v) => v.comments !== null && v.comments !== undefined)
      ? sorted.reduce((s, v) => s + v.comments, 0)
      : null;
    const totalShares = sorted.every((v) => v.shares !== null && v.shares !== undefined)
      ? sorted.reduce((s, v) => s + v.shares, 0)
      : null;
    const totalViews = sorted.some((v) => v.video_views !== null && v.video_views !== undefined)
      ? sorted.reduce((s, v) => s + (v.video_views || 0), 0)
      : null;

    pieces.push({
      groupKey,
      lead,
      versions: sorted,
      versionCount: sorted.length,
      platforms,
      narratives,
      hasNarrativeMismatch: narratives.length > 1,
      unifiedNarrative: manualOverrides.pieceNarratives?.[groupKey] || lead.narrative,
      engagement: totalEng,
      likes: totalLikes,
      comments: totalComments,
      shares: totalShares,
      video_views: totalViews,
      date: lead.date,
      brand: lead.brand,
      profile_name: lead.profile_name,
    });
  }

  return pieces.sort((a, b) => b.engagement - a.engagement);
}

/**
 * Single shared calculation engine for KPIs, Donut, Double Bars, Waterfall,
 * Trends, Channels Matrix, Contents, and Formats/Topics.
 */
export function computeAnalytics(
  snapshot,
  {
    periodDays = 30,
    customStart = '',
    customEnd = '',
    selectedBrands = null,
    selectedPlatform = 'ALL',
    contentScope = 'activity', // 'activity' | 'pertinent'
    manualOverrides = {},
  } = {}
) {
  if (!snapshot) return null;

  // Deduplicate profiles cleanly and exclude parent project name if ever present
  const seenKeys = new Set();
  const baseProfiles = [];
  for (const p of snapshot.profiles || []) {
    if (p.brand === 'Guatemala - santa catarina') continue;
    const key = `${p.platform}::${String(p.id)}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    baseProfiles.push({ ...p, id: String(p.id), key });
  }

  const allDates = (baseProfiles[0]?.daily || [])
    .map((d) => d.date)
    .filter((d) => d && (!snapshot.last_closed_day || d <= snapshot.last_closed_day));

  let activeDates;
  if (periodDays === 'custom' && customStart && customEnd) {
    const lo = customStart <= customEnd ? customStart : customEnd;
    const hi = customStart <= customEnd ? customEnd : customStart;
    activeDates = allDates.filter((d) => d >= lo && d <= hi);
    if (!activeDates.length) activeDates = getWindowDates(allDates, 30);
  } else {
    activeDates = getWindowDates(allDates, Number(periodDays) || 30);
  }

  const activeDateSet = new Set(activeDates);
  const startDate = activeDates[0] || '';
  const endDate = activeDates[activeDates.length - 1] || '';
  const minDate = allDates[0] || '';
  const maxDate = allDates[allDates.length - 1] || '';
  const dayCount = activeDates.length;

  // Non-overlapping previous period window (same number of days immediately prior)
  const startIdx = allDates.indexOf(startDate);
  const hasComparableHistory = startIdx >= dayCount && dayCount > 0;
  const prevDates = hasComparableHistory ? allDates.slice(startIdx - dayCount, startIdx) : [];
  const prevDateSet = new Set(prevDates);
  const prevStartDate = prevDates[0] || '';
  const prevEndDate = prevDates[prevDates.length - 1] || '';

  const brandFilterList = normalizeSelectedBrands(selectedBrands);
  const isBrandActive = (brandName) => !brandFilterList || brandFilterList.includes(brandName);

  // Deduplicate & annotate ALL top posts in date/platform window (respecting manual overrides)
  const seenPostUids = new Set();
  const ecosystemWindowPosts = [];
  for (const post of snapshot.top_posts || []) {
    const uid = `${post.platform}::${String(post.id)}`;
    if (seenPostUids.has(uid)) continue;
    seenPostUids.add(uid);

    if (selectedPlatform !== 'ALL' && post.platform !== selectedPlatform) continue;
    if (startDate && post.date < startDate) continue;
    if (endDate && post.date > endDate) continue;

    const autoNarrative = classifyNarrative(post.caption);
    const narrative = manualOverrides.narratives?.[uid] || autoNarrative;
    const autoRelevance = classifyRelevance(post);
    const relevance = manualOverrides.relevance?.[uid] || autoRelevance;
    const reviewStatus =
      manualOverrides.reviewStatus?.[uid] ||
      (relevance === 'Por revisar' ? 'Pendiente' : 'Automática');

    if (contentScope === 'pertinent' && !isPertinentTag(relevance)) continue;

    ecosystemWindowPosts.push({
      ...post,
      id: String(post.id),
      uid,
      narrative,
      autoNarrative,
      relevance,
      autoRelevance,
      reviewStatus,
      formatLabel: FORMAT_LABELS[post.type] || post.type || 'Post',
      formatFamily: FORMAT_FAMILY[post.type] || 'Otros',
    });
  }

  // Ecosystem-wide baseline (respects platform + date + contentScope, BEFORE brand filter)
  const platformProfiles = baseProfiles.filter(
    (p) => selectedPlatform === 'ALL' || p.platform === selectedPlatform
  );

  // Precompute per-profile stats across current & previous windows
  const allChannelRows = platformProfiles.map((p) => {
    // In 'pertinent' scope, aggregate strictly from pertinent posts of that profile
    if (contentScope === 'pertinent') {
      const pPosts = ecosystemWindowPosts.filter((x) => x.profile_key === p.key);
      const engagement = pPosts.reduce((s, x) => s + (x.engagement || 0), 0);
      const posts = pPosts.length;
      const likes = pPosts.reduce((s, x) => s + (x.likes || 0), 0);
      const comments = pPosts.reduce((s, x) => s + (x.comments || 0), 0);
      const shares = pPosts.reduce((s, x) => s + (x.shares || 0), 0);
      const hasViews = pPosts.some((x) => x.video_views !== null && x.video_views !== undefined);
      const video_views = hasViews ? pPosts.reduce((s, x) => s + (x.video_views || 0), 0) : null;

      // Keep followers from daily rows
      const windowRows = p.daily.filter((r) => activeDateSet.has(r.date));
      let firstFollowers = null;
      let lastFollowers = null;
      for (const r of windowRows) {
        if (r.followers !== null && r.followers !== undefined) {
          if (firstFollowers === null) firstFollowers = r.followers;
          lastFollowers = r.followers;
        }
      }
      const followersEnd = lastFollowers ?? p.summary?.followers_end?.value ?? null;
      const followersStart = firstFollowers ?? followersEnd;
      const followersChange =
        followersEnd !== null && followersStart !== null ? followersEnd - followersStart : null;
      const followersGrowthPct =
        followersStart && followersStart > 0 && followersChange !== null
          ? (followersChange / followersStart) * 100
          : null;

      const daily = activeDates.map((date) => {
        const dayPosts = pPosts.filter((x) => x.date === date);
        return {
          date,
          engagement: dayPosts.reduce((s, x) => s + (x.engagement || 0), 0),
          posts: dayPosts.length,
          video_views: dayPosts.some((x) => x.video_views !== null)
            ? dayPosts.reduce((s, x) => s + (x.video_views || 0), 0)
            : null,
          followers: windowRows.find((w) => w.date === date)?.followers ?? null,
        };
      });

      const weekMap = new Map();
      for (const r of daily) {
        const wk = getWeekStart(r.date);
        weekMap.set(wk, (weekMap.get(wk) || 0) + r.engagement);
      }
      const sparkline = Array.from(weekMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([week, value]) => ({ week, value }));

      const avgEngPerPost = posts > 0 ? engagement / posts : null;
      const engRate =
        followersEnd && followersEnd > 0 && avgEngPerPost !== null
          ? (avgEngPerPost * 100) / followersEnd
          : null;

      return {
        ...p,
        window: {
          engagement,
          posts,
          likes,
          comments,
          shares,
          video_views,
          hasVideoViews: hasViews,
          followersEnd,
          followersStart,
          followersChange,
          followersGrowthPct,
          avgEngPerPost,
          engRate,
          prevEngagement: null,
          prevPosts: null,
          deltaEngagement: null,
          deltaEngagementPct: null,
          sparkline,
          daily,
          hasCoverage: windowRows.length > 0,
        },
      };
    }

    // Standard 'activity' scope: strictly from daily civil aggregates
    const windowRows = p.daily.filter((r) => activeDateSet.has(r.date));
    const prevRows = hasComparableHistory ? p.daily.filter((r) => prevDateSet.has(r.date)) : [];

    let engagement = 0;
    let posts = 0;
    let likes = 0;
    let comments = 0;
    let shares = 0;
    let video_views = 0;
    let hasVideoViews = false;
    let firstFollowers = null;
    let lastFollowers = null;

    for (const r of windowRows) {
      engagement += r.engagement || 0;
      posts += r.posts || 0;
      if (r.likes !== null && r.likes !== undefined) likes += r.likes;
      if (r.comments !== null && r.comments !== undefined) comments += r.comments;
      if (r.shares !== null && r.shares !== undefined) shares += r.shares;
      if (r.video_views !== null && r.video_views !== undefined) {
        hasVideoViews = true;
        video_views += r.video_views;
      }
      if (r.followers !== null && r.followers !== undefined) {
        if (firstFollowers === null) firstFollowers = r.followers;
        lastFollowers = r.followers;
      }
    }

    let prevEngagement = null;
    let prevPosts = null;
    if (hasComparableHistory) {
      prevEngagement = 0;
      prevPosts = 0;
      for (const r of prevRows) {
        prevEngagement += r.engagement || 0;
        prevPosts += r.posts || 0;
      }
    }

    const isFullCoverageWindow =
      allDates.length > 0 && dayCount >= allDates.length && p.summary?.followers_end?.value !== undefined;

    const followersEnd = isFullCoverageWindow
      ? p.summary.followers_end.value
      : lastFollowers ?? p.summary?.followers_end?.value ?? null;

    const followersStart = isFullCoverageWindow
      ? p.summary?.followers_start?.value ?? followersEnd
      : firstFollowers ?? followersEnd;

    const followersChange =
      isFullCoverageWindow && p.summary?.followers_net_change !== undefined
        ? p.summary.followers_net_change
        : followersEnd !== null && followersStart !== null
          ? followersEnd - followersStart
          : null;

    const followersGrowthPct =
      followersStart && followersStart > 0 && followersChange !== null
        ? (followersChange / followersStart) * 100
        : null;

    const avgEngPerPost = posts > 0 ? engagement / posts : null;
    const engRate =
      followersEnd && followersEnd > 0 && avgEngPerPost !== null
        ? (avgEngPerPost * 100) / followersEnd
        : null;

    const deltaEngagement = prevEngagement !== null ? engagement - prevEngagement : null;
    const deltaEngagementPct =
      prevEngagement !== null && prevEngagement > 0 ? (deltaEngagement / prevEngagement) * 100 : null;

    const weekMap = new Map();
    for (const r of windowRows) {
      const wk = getWeekStart(r.date);
      weekMap.set(wk, (weekMap.get(wk) || 0) + (r.engagement || 0));
    }
    const sparkline = Array.from(weekMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([week, value]) => ({ week, value }));

    return {
      ...p,
      window: {
        engagement,
        posts,
        likes,
        comments,
        shares,
        video_views: hasVideoViews ? video_views : null,
        hasVideoViews,
        followersEnd,
        followersStart,
        followersChange,
        followersGrowthPct,
        avgEngPerPost,
        engRate,
        prevEngagement,
        prevPosts,
        deltaEngagement,
        deltaEngagementPct,
        sparkline,
        daily: windowRows,
        hasCoverage: windowRows.length > 0,
      },
    };
  });

  // Ecosystem totals (before brand selection, after platform/date/scope)
  const ecosystemEngagement = allChannelRows.reduce((s, c) => s + c.window.engagement, 0);
  const ecosystemPosts = allChannelRows.reduce((s, c) => s + c.window.posts, 0);
  const ecosystemPrevEngagement = hasComparableHistory
    ? allChannelRows.reduce((s, c) => s + (c.window.prevEngagement || 0), 0)
    : null;
  const ecosystemPrevPosts = hasComparableHistory
    ? allChannelRows.reduce((s, c) => s + (c.window.prevPosts || 0), 0)
    : null;

  // Filtered channels (selected brands)
  const channelRows = allChannelRows
    .filter((c) => isBrandActive(c.brand))
    .map((c) => ({ ...c }));

  const totalEngagement = channelRows.reduce((s, c) => s + c.window.engagement, 0);
  const totalPosts = channelRows.reduce((s, c) => s + c.window.posts, 0);

  // Enrich channels with selectionSharePct & ecosystemSharePct & pp delta
  for (const c of channelRows) {
    c.window.selectionSharePct = totalEngagement > 0 ? (c.window.engagement / totalEngagement) * 100 : null;
    c.window.ecosystemSharePct = ecosystemEngagement > 0 ? (c.window.engagement / ecosystemEngagement) * 100 : null;
    c.window.postsSharePct = totalPosts > 0 ? (c.window.posts / totalPosts) * 100 : null;
    c.window.sharePpDiff =
      c.window.selectionSharePct !== null && c.window.postsSharePct !== null
        ? c.window.selectionSharePct - c.window.postsSharePct
        : null;
  }

  const prevTotalEngagement = hasComparableHistory
    ? channelRows.reduce((s, c) => s + (c.window.prevEngagement || 0), 0)
    : null;
  const prevTotalPosts = hasComparableHistory
    ? channelRows.reduce((s, c) => s + (c.window.prevPosts || 0), 0)
    : null;

  const deltaEngagement = prevTotalEngagement !== null ? totalEngagement - prevTotalEngagement : null;
  const deltaEngagementPct =
    prevTotalEngagement !== null && prevTotalEngagement > 0
      ? (deltaEngagement / prevTotalEngagement) * 100
      : null;

  const deltaPosts = prevTotalPosts !== null ? totalPosts - prevTotalPosts : null;
  const deltaPostsPct =
    prevTotalPosts !== null && prevTotalPosts > 0 ? (deltaPosts / prevTotalPosts) * 100 : null;

  const totalFollowers = channelRows.reduce((s, c) => s + (c.window.followersEnd || 0), 0);
  const followersCoverageCount = channelRows.filter((c) => c.window.followersEnd !== null).length;
  const totalFollowersChange = channelRows.reduce((s, c) => s + (c.window.followersChange || 0), 0);
  const followersStartSum = totalFollowers - totalFollowersChange;
  const totalFollowersGrowthPct =
    followersStartSum > 0 ? (totalFollowersChange / followersStartSum) * 100 : null;

  const avgEngagementPerPost = totalPosts > 0 ? totalEngagement / totalPosts : null;
  const prevAvgEngPerPost =
    prevTotalPosts !== null && prevTotalPosts > 0 && prevTotalEngagement !== null
      ? prevTotalEngagement / prevTotalPosts
      : null;
  const deltaAvgEngPerPostPct =
    avgEngagementPerPost !== null && prevAvgEngPerPost !== null && prevAvgEngPerPost > 0
      ? ((avgEngagementPerPost - prevAvgEngPerPost) / prevAvgEngPerPost) * 100
      : null;

  const videoChannels = channelRows.filter((c) => c.window.hasVideoViews);
  const totalVideoViews = videoChannels.length
    ? videoChannels.reduce((s, c) => s + (c.window.video_views || 0), 0)
    : null;

  // Brand aggregations (over all 9 ecosystem brands AND filtered selection)
  const brandOrder = (snapshot.brands || []).map((b) => b.name);
  const buildBrandStats = (rows, denomEng, denomPosts, ecoEng, ecoPosts) => {
    const map = new Map();
    for (const bName of brandOrder) {
      const meta = BRAND_META[bName] || { short: bName, color: '#64748b' };
      map.set(bName, {
        name: bName,
        short: meta.short,
        color: meta.color,
        avatarUrl: null,
        profiles: 0,
        activeProfiles: 0,
        posts: 0,
        prevPosts: hasComparableHistory ? 0 : null,
        engagement: 0,
        prevEngagement: hasComparableHistory ? 0 : null,
        followers: 0,
        followersChange: 0,
        videoViews: 0,
        platforms: new Set(),
      });
    }
    for (const ch of rows) {
      const b = map.get(ch.brand);
      if (!b) continue;
      if (!b.avatarUrl && ch.profile_pic) b.avatarUrl = ch.profile_pic;
      b.profiles += 1;
      if (ch.window.posts > 0) b.activeProfiles += 1;
      b.posts += ch.window.posts;
      b.engagement += ch.window.engagement;
      if (hasComparableHistory) {
        b.prevPosts += ch.window.prevPosts || 0;
        b.prevEngagement += ch.window.prevEngagement || 0;
      }
      b.followers += ch.window.followersEnd || 0;
      b.followersChange += ch.window.followersChange || 0;
      b.videoViews += ch.window.video_views || 0;
      b.platforms.add(ch.platform);
    }

    return Array.from(map.values())
      .map((b) => {
        const selectionSharePct = denomEng > 0 ? (b.engagement / denomEng) * 100 : null;
        const ecosystemSharePct = ecoEng > 0 ? (b.engagement / ecoEng) * 100 : null;
        const postsSharePct = denomPosts > 0 ? (b.posts / denomPosts) * 100 : null;
        const ppDiff =
          selectionSharePct !== null && postsSharePct !== null
            ? selectionSharePct - postsSharePct
            : null;
        const prevEcoShare =
          hasComparableHistory && ecosystemPrevEngagement && ecosystemPrevEngagement > 0
            ? (b.prevEngagement / ecosystemPrevEngagement) * 100
            : null;
        return {
          ...b,
          platforms: Array.from(b.platforms),
          sharePct: selectionSharePct ?? 0,
          selectionSharePct,
          ecosystemSharePct,
          postsSharePct,
          ppDiff,
          deltaEngagement: b.prevEngagement !== null ? b.engagement - b.prevEngagement : null,
          deltaPp:
            ecosystemSharePct !== null && prevEcoShare !== null
              ? ecosystemSharePct - prevEcoShare
              : null,
          avgPerPost: b.posts > 0 ? b.engagement / b.posts : null,
        };
      })
      .sort((a, b) => b.engagement - a.engagement);
  };

  const allBrandStats = buildBrandStats(
    allChannelRows,
    ecosystemEngagement,
    ecosystemPosts,
    ecosystemEngagement,
    ecosystemPosts
  );
  const brandStats = buildBrandStats(
    channelRows,
    totalEngagement,
    totalPosts,
    ecosystemEngagement,
    ecosystemPosts
  ).filter((b) => isBrandActive(b.name));

  // Daily series (no zero-fill for missing dates; respects filtered brands & scope)
  const dailySeries = activeDates.map((date) => {
    const entry = {
      date,
      engagement: 0,
      posts: 0,
      video_views: 0,
      followers: 0,
    };
    for (const bName of brandOrder) {
      entry[`brand_${bName}_engagement`] = 0;
      entry[`brand_${bName}_posts`] = 0;
      entry[`brand_${bName}_video_views`] = 0;
    }
    return entry;
  });

  const dateIndex = new Map(dailySeries.map((d, idx) => [d.date, idx]));
  for (const ch of channelRows) {
    let lastKnownFol = ch.window.followersStart || 0;
    for (const r of ch.window.daily) {
      const idx = dateIndex.get(r.date);
      if (idx === undefined) continue;
      const d = dailySeries[idx];
      d.engagement += r.engagement || 0;
      d.posts += r.posts || 0;
      d.video_views += r.video_views || 0;
      if (r.followers !== null && r.followers !== undefined) lastKnownFol = r.followers;
      d.followers += lastKnownFol;

      d[`brand_${ch.brand}_engagement`] += r.engagement || 0;
      d[`brand_${ch.brand}_posts`] += r.posts || 0;
      d[`brand_${ch.brand}_video_views`] += r.video_views || 0;
    }
  }

  // Weekly series tracking exact active days inside each calendar week (detects incomplete weeks)
  const weeklyMap = new Map();
  for (const d of dailySeries) {
    const wk = getWeekStart(d.date);
    if (!weeklyMap.has(wk)) {
      const row = {
        date: wk,
        firstDate: d.date,
        lastDate: d.date,
        daysInBucket: 0,
        engagement: 0,
        posts: 0,
        video_views: 0,
      };
      for (const bName of brandOrder) {
        row[`brand_${bName}_engagement`] = 0;
        row[`brand_${bName}_posts`] = 0;
        row[`brand_${bName}_video_views`] = 0;
      }
      weeklyMap.set(wk, row);
    }
    const w = weeklyMap.get(wk);
    w.lastDate = d.date;
    w.daysInBucket += 1;
    w.engagement += d.engagement;
    w.posts += d.posts;
    w.video_views += d.video_views;
    for (const bName of brandOrder) {
      w[`brand_${bName}_engagement`] += d[`brand_${bName}_engagement`];
      w[`brand_${bName}_posts`] += d[`brand_${bName}_posts`];
      w[`brand_${bName}_video_views`] += d[`brand_${bName}_video_views`];
    }
  }
  const weeklySeries = Array.from(weeklyMap.values()).map((w) => ({
    ...w,
    isIncomplete: w.daysInBucket < 7,
    rangeLabel:
      w.firstDate === w.lastDate
        ? formatDateShort(w.firstDate)
        : `${formatDateShort(w.firstDate)}–${formatDateShort(w.lastDate)}`,
  }));

  // Peak day: strictly null when no day has > 0 engagement (never invent 0 peak)
  const bestDay = dailySeries.reduce(
    (best, cur) => (cur.engagement > (best?.engagement ?? 0) ? cur : best),
    null
  );
  const peakDay = bestDay && bestDay.engagement > 0 ? bestDay : null;

  // Filtered top posts (respects selectedBrands too!)
  const filteredPosts = ecosystemWindowPosts.filter((p) => isBrandActive(p.brand));
  const editorialPieces = buildEditorialPieces(filteredPosts, manualOverrides);

  // Format stats (full inventory for full coverage activity, or sample otherwise)
  const isFullCoverage = allDates.length > 0 && dayCount >= allDates.length && contentScope === 'activity';
  const formatAgg = new Map();
  if (isFullCoverage) {
    for (const ch of channelRows) {
      for (const item of ch.posts_summary?.by_type || []) {
        const key = item.type;
        if (!formatAgg.has(key)) {
          formatAgg.set(key, {
            type: key,
            label: FORMAT_LABELS[key] || key,
            family: FORMAT_FAMILY[key] || 'Otros',
            count: 0,
            total_engagement: 0,
            platforms: new Set(),
          });
        }
        const f = formatAgg.get(key);
        f.count += item.count || 0;
        f.total_engagement += item.total_engagement || 0;
        f.platforms.add(ch.platform);
      }
    }
  } else {
    for (const post of filteredPosts) {
      const key = post.type || 'post';
      if (!formatAgg.has(key)) {
        formatAgg.set(key, {
          type: key,
          label: FORMAT_LABELS[key] || key,
          family: FORMAT_FAMILY[key] || 'Otros',
          count: 0,
          total_engagement: 0,
          platforms: new Set(),
        });
      }
      const f = formatAgg.get(key);
      f.count += 1;
      f.total_engagement += post.engagement || 0;
      f.platforms.add(post.platform);
    }
  }

  const formatStats = Array.from(formatAgg.values())
    .map((f) => ({
      ...f,
      platforms: Array.from(f.platforms),
      avg_engagement: f.count > 0 ? f.total_engagement / f.count : null,
    }))
    .sort((a, b) => (b.avg_engagement || 0) - (a.avg_engagement || 0));

  // Platform mix
  const platformMixMap = new Map();
  for (const ch of channelRows) {
    if (!platformMixMap.has(ch.platform)) {
      platformMixMap.set(ch.platform, {
        platform: ch.platform,
        profiles: 0,
        followers: 0,
        posts: 0,
        engagement: 0,
        video_views: 0,
      });
    }
    const pm = platformMixMap.get(ch.platform);
    pm.profiles += 1;
    pm.followers += ch.window.followersEnd || 0;
    pm.posts += ch.window.posts;
    pm.engagement += ch.window.engagement;
    pm.video_views += ch.window.video_views || 0;
  }
  const platformMix = Array.from(platformMixMap.values()).sort((a, b) => b.engagement - a.engagement);

  // Narrative breakdown with Median, Mean, Top-3 share, and sample engagement
  const narrativeMap = new Map();
  for (const post of filteredPosts) {
    const n = post.narrative;
    if (!narrativeMap.has(n)) narrativeMap.set(n, []);
    narrativeMap.get(n).push(post);
  }
  const totalSampleEng = filteredPosts.reduce((s, p) => s + (p.engagement || 0), 0);
  const narrativeStats = Array.from(narrativeMap.entries())
    .map(([name, postsList]) => {
      const vals = postsList.map((p) => p.engagement || 0);
      const sortedDesc = [...vals].sort((a, b) => b - a);
      const engagement = vals.reduce((s, v) => s + v, 0);
      const count = vals.length;
      const median = computeMedian(vals);
      const avgEngagement = count > 0 ? engagement / count : null;
      const top3Sum = sortedDesc.slice(0, Math.min(3, count)).reduce((s, v) => s + v, 0);
      const top3SharePct = engagement > 0 ? (top3Sum / engagement) * 100 : null;
      return {
        name,
        count,
        engagement,
        sharePct: filteredPosts.length > 0 ? (count / filteredPosts.length) * 100 : 0,
        engSharePct: totalSampleEng > 0 ? (engagement / totalSampleEng) * 100 : null,
        avgEngagement,
        median,
        top3SharePct,
        lowSample: count <= 3,
      };
    })
    .sort((a, b) => (b.median || 0) - (a.median || 0));

  // Waterfall Comparison: Current active period vs Preceding non-overlapping period
  let waterfall = null;
  if (hasComparableHistory) {
    const activeBrandDeltas = brandStats.map((b) => ({
      name: b.name,
      short: b.short,
      color: b.color,
      prev: b.prevEngagement || 0,
      curr: b.engagement,
      delta: b.deltaEngagement || 0,
    }));
    const sieroObj = activeBrandDeltas.find((b) => b.name === 'Oficiales Sebastian Siero');
    const muniObj = activeBrandDeltas.find((b) => b.name === 'Municipalidad Santa Catarina');
    const others = activeBrandDeltas.filter(
      (b) => b.name !== 'Oficiales Sebastian Siero' && b.name !== 'Municipalidad Santa Catarina'
    );
    waterfall = {
      prevLabel: `${formatDateShort(prevStartDate)}–${formatDateShort(prevEndDate)}`,
      currLabel: `${formatDateShort(startDate)}–${formatDateShort(endDate)}`,
      baseTotal: prevTotalEngagement,
      endTotal: totalEngagement,
      netDelta: deltaEngagement,
      changePct: deltaEngagementPct,
      siero: sieroObj || null,
      muni: muniObj || null,
      others,
      othersDelta: others.reduce((s, x) => s + x.delta, 0),
    };
  }

  // Median of sample posts
  const sampleMedian = computeMedian(filteredPosts.map((p) => p.engagement || 0));

  // 7 x 24 Day-Hour heatmap grid in America/Guatemala (UTC-6) + brandRadar for Advanced mode
  const DAYS_GT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const dayHourGrid = [];
  for (let dIdx = 0; dIdx < 7; dIdx++) {
    for (let h = 0; h < 24; h++) {
      dayHourGrid.push({ dayIdx: dIdx, day: DAYS_GT[dIdx], hour: h, engagement: 0, posts: 0 });
    }
  }
  for (const p of filteredPosts) {
    if (!p.created_time) continue;
    const ts = Date.parse(p.created_time);
    if (Number.isNaN(ts)) continue;
    const gt = new Date(ts - 6 * 3600 * 1000);
    const hour = gt.getUTCHours();
    const dayIdx = (gt.getUTCDay() + 6) % 7;
    const cell = dayHourGrid[dayIdx * 24 + hour];
    if (cell) {
      cell.engagement += p.engagement || 0;
      cell.posts += 1;
    }
  }

  const maxBrandEng = Math.max(...brandStats.map((b) => b.engagement || 0), 1);
  const maxBrandFol = Math.max(...brandStats.map((b) => b.followers || 0), 1);
  const maxBrandPosts = Math.max(...brandStats.map((b) => b.posts || 0), 1);
  const maxBrandAvg = Math.max(...brandStats.map((b) => b.avgPerPost || 0), 1);
  const maxBrandVid = Math.max(...brandStats.map((b) => b.videoViews || 0), 1);
  const brandRadar = brandStats
    .filter((b) => b.posts > 0 || b.engagement > 0)
    .map((b) => ({
      name: b.name,
      short: b.short,
      color: b.color,
      scores: {
        Interacciones: Math.round(((b.engagement || 0) / maxBrandEng) * 100),
        Audiencia: Math.round(((b.followers || 0) / maxBrandFol) * 100),
        Volumen: Math.round(((b.posts || 0) / maxBrandPosts) * 100),
        Eficiencia: Math.round(((b.avgPerPost || 0) / maxBrandAvg) * 100),
        Video: Math.round(((b.videoViews || 0) / maxBrandVid) * 100),
      },
    }));

  // Spikes (> mean + 1.8 * SD)
  const engValues = dailySeries.map((d) => d.engagement);
  const meanEng = engValues.length ? engValues.reduce((a, b) => a + b, 0) / engValues.length : 0;
  const sdEng = Math.sqrt(
    engValues.length ? engValues.reduce((a, v) => a + (v - meanEng) ** 2, 0) / engValues.length : 0
  );
  const spikeThreshold = meanEng + 1.8 * sdEng;
  const spikes = dailySeries
    .filter((d) => d.engagement > 0 && d.engagement >= spikeThreshold)
    .sort((a, b) => b.engagement - a.engagement)
    .slice(0, 5);

  return {
    startDate,
    endDate,
    minDate,
    maxDate,
    dayCount,
    hasComparableHistory,
    prevStartDate,
    prevEndDate,
    activeDates,
    selectedPlatform,
    contentScope,
    brandFilterList,
    channelRows,
    allChannelRows,
    brandStats,
    allBrandStats,
    dailySeries,
    weeklySeries,
    spikes,
    peakDay,
    filteredPosts,
    editorialPieces,
    totalSampleEngagement: totalSampleEng,
    sampleCoveragePct: totalPosts > 0 ? (filteredPosts.length / totalPosts) * 100 : null,
    sampleMedian,
    formatStats,
    formatSourceIsFull: isFullCoverage,
    platformMix,
    narrativeStats,
    brandRadar,
    dayHourGrid,
    waterfall,
    kpis: {
      totalEngagement,
      prevTotalEngagement,
      deltaEngagement,
      deltaEngagementPct,
      totalPosts,
      prevTotalPosts,
      deltaPosts,
      deltaPostsPct,
      ecosystemEngagement,
      ecosystemPosts,
      selectionShareOfEcosystemPct:
        ecosystemEngagement > 0 ? (totalEngagement / ecosystemEngagement) * 100 : null,
      totalFollowers,
      followersCoverageCount,
      totalFollowersChange,
      totalFollowersGrowthPct,
      avgEngagementPerPost,
      prevAvgEngPerPost,
      deltaAvgEngPerPostPct,
      totalVideoViews,
      videoCoverageCount: videoChannels.length,
      activeChannelCount: channelRows.filter((c) => c.window.posts > 0).length,
      totalChannelCount: channelRows.length,
    },
  };
}
