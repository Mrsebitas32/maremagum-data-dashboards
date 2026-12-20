import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
function getFlag(name, fallback = null) {
  const idx = argv.indexOf(name);
  if (idx !== -1 && argv[idx + 1]) return argv[idx + 1];
  return fallback;
}

const positionalPath = argv.find((a, idx) => !a.startsWith('--') && (idx === 0 || !argv[idx - 1].startsWith('--')));
const LOG_PATH =
  positionalPath ||
  process.env.TRANSCRIPT_LOG_PATH ||
  path.resolve('logs', 'transcript_full.jsonl');
const OUT_PATH = path.resolve('public', 'data', 'ecosistema.json');
const TARGET_START_MS = Number(getFlag('--start-ms', process.env.SNAPSHOT_START_MS || 1766448000000));
const TARGET_END_MS = getFlag('--end-ms', process.env.SNAPSHOT_END_MS || '')
  ? Number(getFlag('--end-ms', process.env.SNAPSHOT_END_MS))
  : null;
const LAST_CLOSED_DAY = getFlag('--last-closed-day', process.env.SNAPSHOT_LAST_CLOSED_DAY || '2026-12-16');

if (!fs.existsSync(LOG_PATH)) {
  console.error(
    `Error: no se encontró el archivo de entrada JSONL en "${LOG_PATH}".\n` +
      'Pasa la ruta como argumento: node scripts/build_snapshot.mjs <ruta-transcript_full.jsonl>\n' +
      'o define la variable de entorno TRANSCRIPT_LOG_PATH.'
  );
  process.exit(1);
}

const lines = fs
  .readFileSync(LOG_PATH, 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l));

function stripMetaPrefix(content) {
  if (typeof content !== 'string') return '';
  const idx = content.indexOf('Completed At:');
  if (idx !== -1) {
    const nl = content.indexOf('\n', idx);
    if (nl !== -1) content = content.slice(nl + 1);
  }
  const trimmed = content.trim();
  const match = trimmed.match(/saved to:\s*file:\/\/\/([^\s]+)/i);
  if (match) {
    const filePath = match[1].replace(/\//g, path.sep);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf8').trim();
    }
  }
  if (trimmed.startsWith('Duration:')) {
    const nl = trimmed.indexOf('\n');
    if (nl !== -1) return trimmed.slice(nl + 1).trim();
  }
  return trimmed;
}

function parseProfileData(text) {
  const result = { summary: null, columns: [], rows: [] };
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith('SUMMARY ')) {
      try {
        const obj = JSON.parse(t.slice('SUMMARY '.length));
        result.summary = obj.summary?.[0] ?? null;
      } catch {}
    } else if (t.startsWith('COLUMNS ')) {
      try {
        result.columns = JSON.parse(t.slice('COLUMNS '.length));
      } catch {}
    } else if (t.startsWith('[')) {
      try {
        result.rows.push(JSON.parse(t));
      } catch {}
    }
  }
  return result;
}

function mapPlatform(profileType = '') {
  if (profileType.startsWith('facebook')) return 'facebook';
  if (profileType.startsWith('instagram')) return 'instagram';
  if (profileType.startsWith('tiktok')) return 'tiktok';
  if (profileType.startsWith('twitter')) return 'twitter';
  return profileType;
}

/** Convert ISO UTC timestamp to America/Guatemala (permanent UTC-6) YYYY-MM-DD civil date. */
function toGuatemalaDate(iso) {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return String(iso).slice(0, 10);
  const gt = new Date(ms - 6 * 3600 * 1000);
  return gt.toISOString().slice(0, 10);
}

let profilesRaw = [];
let brandsRaw = [];
let dateContext = null;
const profileDataMap = new Map();
const postsSummaryMap = new Map();
const topPostsByUid = new Map(); // uid -> merged post by platform::id

for (let i = 0; i < lines.length; i++) {
  const entry = lines[i];
  if (!Array.isArray(entry.tool_calls) || entry.tool_calls.length === 0) continue;

  const calls = entry.tool_calls;
  const stepsRoot = path.resolve(path.dirname(LOG_PATH), '..', 'steps');
  const firstResp = lines[i + 1];
  const baseStep = typeof firstResp?.step_index === 'number' ? firstResp.step_index : null;
  const respByStep = new Map();
  if (baseStep !== null) {
    for (let j = i + 1; j < lines.length; j++) {
      const r = lines[j];
      if (Array.isArray(r.tool_calls) || r.role === 'user') break;
      if (typeof r.step_index === 'number') respByStep.set(r.step_index, r.content);
    }
  }

  for (let k = 0; k < calls.length; k++) {
    const tc = calls[k];
    let rawContent = null;
    if (baseStep !== null) {
      const expectedStep = baseStep + k;
      const stepFile = path.join(stepsRoot, String(expectedStep), 'output.txt');
      if (respByStep.has(expectedStep)) {
        rawContent = respByStep.get(expectedStep);
      } else if (fs.existsSync(stepFile)) {
        rawContent = fs.readFileSync(stepFile, 'utf8');
      }
    } else {
      const respEntry = lines[i + 1 + k];
      if (respEntry && typeof respEntry.content === 'string') rawContent = respEntry.content;
    }
    if (typeof rawContent !== 'string') continue;
    if (tc.name !== 'call_mcp_tool') continue;

    const toolName = tc.args?.ToolName;
    const args = tc.args?.Arguments || {};
    const payload = stripMetaPrefix(rawContent);
    if (!payload) continue;

    if (toolName === 'socialinsider_list_profiles') {
      try {
        const parsed = JSON.parse(payload);
        if (Array.isArray(parsed) && parsed[0]?.profiles) {
          profilesRaw = parsed[0].profiles;
        }
      } catch {}
    } else if (toolName === 'socialinsider_list_brands') {
      try {
        const parsed = JSON.parse(payload);
        if (Array.isArray(parsed)) {
          brandsRaw = parsed;
        }
      } catch {}
    } else if (toolName === 'socialinsider_get_date_context') {
      try {
        dateContext = JSON.parse(payload);
      } catch {}
    } else if (toolName === 'socialinsider_get_profile_data') {
      if (args.date?.start === TARGET_START_MS && (!TARGET_END_MS || args.date?.end === TARGET_END_MS)) {
        const key = `${mapPlatform(args.profile_type)}::${String(args.id)}`;
        profileDataMap.set(key, parseProfileData(payload));
      }
    } else if (toolName === 'socialinsider_get_posts_summary') {
      if (args.date?.start === TARGET_START_MS && (!TARGET_END_MS || args.date?.end === TARGET_END_MS)) {
        try {
          const parsed = JSON.parse(payload);
          const key = `${mapPlatform(args.profile_type)}::${String(args.id)}`;
          postsSummaryMap.set(key, parsed);
        } catch {}
      }
    } else if (toolName === 'socialinsider_get_top_posts') {
      if (!TARGET_END_MS || args.date?.end === TARGET_END_MS) {
        try {
        const parsed = JSON.parse(payload);
        const platform = mapPlatform(args.profile_type);
        const profileKey = `${platform}::${String(args.id)}`;
        for (const post of parsed.posts || []) {
          const pid = String(post.id);
          const uid = `${platform}::${pid}`;
          topPostsByUid.set(uid, {
            uid,
            id: pid,
            profile_key: profileKey,
            platform,
            profile_type: args.profile_type,
            created_time: post.created_time || '',
            date: toGuatemalaDate(post.created_time),
            type: post.type || 'post',
            caption: post.caption || '',
            engagement: post.engagement || 0,
            post_engagement_rate: post.post_engagement_rate || 0,
            likes: post.likes ?? null,
            comments: post.comments ?? null,
            shares: post.shares ?? null,
            video_views: post.video_views ?? null,
            permalink: post.permalink || '',
            picture: post.picture || '',
            hashtags: post.hashtags || [],
          });
        }
        } catch {}
      }
    }
  }
}

// Exclude parent group if ever present in brandsRaw
const cleanBrands = brandsRaw.filter(
  (b) => b.brandname && b.brandname !== 'Guatemala - santa catarina'
);

// Build unique profile -> brand lookup by platform::string(id)
const profileBrandMap = new Map();
for (const b of cleanBrands) {
  for (const p of b.profiles || []) {
    const key = `${mapPlatform(p.profile_type)}::${String(p.id)}`;
    profileBrandMap.set(key, b.brandname);
  }
}

// Deduplicate profiles by platform::string(id)
const seenProfileKeys = new Set();
const uniqueProfilesRaw = [];
for (const p of profilesRaw) {
  const key = `${mapPlatform(p.profile_type)}::${String(p.id)}`;
  if (seenProfileKeys.has(key)) continue;
  seenProfileKeys.add(key);
  uniqueProfilesRaw.push(p);
}

const profiles = uniqueProfilesRaw.map((p) => {
  const platform = mapPlatform(p.profile_type);
  const id = String(p.id);
  const key = `${platform}::${id}`;
  const brand = profileBrandMap.get(key) || 'Sin marca';
  const pd = profileDataMap.get(key) || { summary: null, columns: [], rows: [] };
  const ps = postsSummaryMap.get(key) || null;
  const cols = pd.columns;
  const colIdx = Object.fromEntries(cols.map((c, idx) => [c, idx]));

  // Keep daily civil dates exactly as returned; exclude trailing unclosed day beyond LAST_CLOSED_DAY
  const daily = pd.rows
    .filter((r) => r[colIdx.date] && r[colIdx.date] <= LAST_CLOSED_DAY)
    .map((r) => {
      const getVal = (name) => {
        const idx = colIdx[name];
        if (idx === undefined) return null;
        return r[idx];
      };
      const followersRaw = getVal('followers');
      const likesRaw = platform === 'facebook' ? getVal('reactions') : getVal('likes');
      const sharesRaw = platform === 'instagram' ? getVal('reposts') : getVal('shares');
      return {
        date: r[colIdx.date],
        followers: followersRaw,
        posts: getVal('posts') ?? 0,
        engagement: getVal('engagement') ?? 0,
        likes: likesRaw,
        comments: getVal('comments'),
        shares: sharesRaw,
        saves: getVal('saves'),
        video_views: getVal('video_views'),
      };
    });

  return {
    key,
    id,
    name: p.name,
    brand,
    platform,
    profile_type: p.profile_type,
    profile_pic: p.profile_pic,
    profile_added: p.profile_added,
    summary: pd.summary,
    posts_summary: ps,
    daily,
  };
});

const profileByKey = new Map(profiles.map((p) => [p.key, p]));
const allPosts = [];
for (const post of topPostsByUid.values()) {
  const prof = profileByKey.get(post.profile_key);
  if (!prof) continue;
  allPosts.push({
    ...post,
    profile_name: prof.name,
    profile_pic: prof.profile_pic,
    brand: prof.brand,
  });
}
allPosts.sort((a, b) => b.engagement - a.engagement);

const allDailyDates = profiles[0]?.daily?.map((d) => d.date) || [];

const snapshot = {
  generated_at: new Date().toISOString(),
  extraction_type: 'static_snapshot',
  last_closed_day: allDailyDates[allDailyDates.length - 1] || LAST_CLOSED_DAY,
  coverage_start: allDailyDates[0] || '',
  coverage_days: allDailyDates.length,
  project: 'Guatemala - santa catarina',
  timezone: 'America/Guatemala',
  server_date_context: dateContext,
  brands: cleanBrands.map((b) => ({
    name: b.brandname,
    profile_keys: Array.from(
      new Set((b.profiles || []).map((p) => `${mapPlatform(p.profile_type)}::${String(p.id)}`))
    ),
  })),
  profiles,
  top_posts: allPosts,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(snapshot, null, 2), 'utf8');

console.log('Snapshot generated:', OUT_PATH);
console.log('Brands:', snapshot.brands.length);
console.log('Profiles:', snapshot.profiles.length);
console.log('Daily span:', snapshot.coverage_start, '->', snapshot.last_closed_day, `(${snapshot.coverage_days}d)`);
console.log('Top posts merged:', snapshot.top_posts.length);
