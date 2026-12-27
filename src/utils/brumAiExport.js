import brumLogoAsset from '../assets/brum-logo.png';

/**
 * BRUM AI 3.0 Visual Studio Exporters
 * - exportBrumAiToPdf: Generates an executive Brum-branded A4 print/PDF report with vector SVG charts.
 * - exportBrumAiToPng: Renders a crisp 1200px retina Brum Infographic PNG ready for WhatsApp or slides.
 */

const TONE_HEX = {
  primary: '#662B81',
  teal: '#008991',
  positive: '#10B981',
  warning: '#F59E0B',
  negative: '#F43F5E',
  neutral: '#64748B',
};

const SERIES_COLORS = ['#662B81', '#008991', '#F2BB39', '#10B981', '#EC4899', '#3B82F6', '#64748B'];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBoldHtml(str) {
  return escapeHtml(str).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function stripBold(str) {
  return String(str || '').replace(/\*\*([^*]+)\*\*/g, '$1');
}

function getDateSlug() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveLogoUrl() {
  if (!brumLogoAsset) return '';
  if (brumLogoAsset.startsWith('data:') || /^https?:\/\//i.test(brumLogoAsset)) return brumLogoAsset;
  if (typeof window === 'undefined') return brumLogoAsset;
  try {
    return new URL(brumLogoAsset, window.location.href).href;
  } catch {
    return brumLogoAsset;
  }
}

function buildVisualSvgForPdf(visual) {
  if (!visual || !Array.isArray(visual.items) || visual.items.length < 2) return '';
  const items = visual.items.slice(0, 7);

  if (visual.kind === 'donut') {
    const total = items.reduce((s, it) => s + Math.max(0, Number(it.value) || 0), 0) || 1;
    const r = 46;
    const circ = 2 * Math.PI * r;
    let acc = 0;
    const arcs = items
      .map((it, idx) => {
        const val = Math.max(0, Number(it.value) || 0);
        const frac = val / total;
        const dash = Math.max(1.5, frac * circ);
        const offset = -acc * circ;
        acc += frac;
        const color = idx === 0 ? TONE_HEX[it.tone] || SERIES_COLORS[0] : SERIES_COLORS[idx % SERIES_COLORS.length];
        return `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${color}" stroke-width="18" stroke-dasharray="${dash.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />`;
      })
      .join('');

    const leader = items[0];
    const leaderPct =
      leader?.sharePct !== undefined && leader?.sharePct !== null
        ? `${leader.sharePct.toFixed(1).replace('.', ',')}%`
        : `${((Math.max(0, Number(leader?.value) || 0) / total) * 100).toFixed(1).replace('.', ',')}%`;

    const legendRows = items
      .map((it, idx) => {
        const color = idx === 0 ? TONE_HEX[it.tone] || SERIES_COLORS[0] : SERIES_COLORS[idx % SERIES_COLORS.length];
        const pct =
          it.sharePct !== undefined && it.sharePct !== null
            ? it.sharePct
            : (Math.max(0, Number(it.value) || 0) / total) * 100;
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;border-radius:8px;background:#ffffff;border:1px solid #e6e0ee;margin-bottom:6px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="display:inline-block;width:10px;height:10px;border-radius:999px;background:${color};"></span>
              <span style="font-size:12px;font-weight:700;color:#292035;">${escapeHtml(it.label)}</span>
            </div>
            <div style="font-size:12px;font-weight:800;color:#292035;">
              ${escapeHtml(it.formatted)}
              ${!String(it.formatted || '').includes('%') ? `<span style="margin-left:6px;padding:2px 6px;border-radius:6px;background:#f3eff8;color:#662b81;font-size:11px;">${pct.toFixed(1).replace('.', ',')}%</span>` : ''}
            </div>
          </div>`;
      })
      .join('');

    return `
      <div style="display:flex;align-items:center;gap:22px;">
        <div style="position:relative;width:132px;height:132px;flex-shrink:0;">
          <svg viewBox="0 0 128 128" width="132" height="132" style="transform:rotate(-90deg);">
            <circle cx="64" cy="64" r="${r}" fill="none" stroke="#ece7f2" stroke-width="18" />
            ${arcs}
          </svg>
          <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;">
            <div style="font-size:15px;font-weight:900;color:#292035;">${escapeHtml(leaderPct)}</div>
            <div style="font-size:9px;font-weight:700;color:#635c72;max-width:74px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(leader?.label)}</div>
          </div>
        </div>
        <div style="flex:1;">${legendRows}</div>
      </div>`;
  }

  const maxVal = Math.max(...items.map((it) => Math.max(0, Number(it.value) || 0)), 1);
  return items
    .map((it, idx) => {
      const val = Math.max(0, Number(it.value) || 0);
      const pctW = Math.max(6, Math.round((val / maxVal) * 100));
      const color =
        idx === 0
          ? TONE_HEX[it.tone] || '#662B81'
          : it.tone && it.tone !== 'primary'
            ? TONE_HEX[it.tone] || SERIES_COLORS[idx % SERIES_COLORS.length]
            : SERIES_COLORS[idx % SERIES_COLORS.length];
      const shareBadge =
        it.sharePct !== undefined &&
        it.sharePct !== null &&
        !String(it.formatted || '').includes('%')
          ? `<span style="margin-left:6px;padding:1px 6px;border-radius:6px;background:#f3eff8;color:#662b81;font-size:10.5px;font-weight:800;">${it.sharePct.toFixed(1).replace('.', ',')}%</span>`
          : '';
      return `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:12px;">
            <span style="font-weight:700;color:#292035;"><span style="display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:5px;background:#f3eff8;color:#662b81;font-size:10px;font-weight:800;margin-right:6px;">${idx + 1}</span>${escapeHtml(it.label)}</span>
            <span style="font-weight:800;color:#292035;">${escapeHtml(it.formatted)}${shareBadge}</span>
          </div>
          <div style="height:10px;width:100%;border-radius:999px;background:#ece7f2;overflow:hidden;">
            <div style="height:100%;width:${pctW}%;border-radius:999px;background:${color};"></div>
          </div>
        </div>`;
    })
    .join('');
}

const SECTION_PDF_STYLE = {
  drivers: { border: '#a5f3fc', bg: '#f0fdff', accent: '#00747b' },
  evidence: { border: '#cbd5e1', bg: '#f8fafc', accent: '#334155' },
  diagnosis: { border: '#e9d5ff', bg: '#faf5ff', accent: '#662B81' },
  risk: { border: '#fde68a', bg: '#fffbeb', accent: '#b45309' },
  actions: { border: '#a7f3d0', bg: '#ecfdf5', accent: '#047857' },
};

/**
 * Opens a clean, print-ready Brum Executive PDF briefing window and launches Save as PDF.
 */
export function exportBrumAiToPdf(ans, context) {
  if (!ans || typeof window === 'undefined') return false;
  const popup = window.open('', '_blank', 'width=980,height=820');
  if (!popup) {
    return false;
  }

  const logoUrl = resolveLogoUrl();
  const activeView = context?.active_view || {};
  const scopeSubtitle = [
    activeView.tab_label,
    activeView.period_label,
    activeView.brands_label,
    activeView.selected_platform && activeView.selected_platform !== 'ALL' ? activeView.platform_label : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const cutoff = context?.meta?.last_closed_day || getDateSlug();

  const kpiCardsHtml = (ans.kpis || [])
    .slice(0, 4)
    .map((k) => {
      const dColor =
        k.tone === 'positive' ? '#047857' : k.tone === 'negative' ? '#be123c' : '#635c72';
      return `
        <div style="background:#faf9fc;border:1px solid #e5e0eb;border-radius:12px;padding:12px 14px;">
          <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#635c72;">${escapeHtml(k.label)}</div>
          <div style="margin-top:4px;font-size:20px;font-weight:900;color:#292035;">${escapeHtml(k.value)}</div>
          ${k.delta ? `<div style="margin-top:3px;font-size:11px;font-weight:700;color:${dColor};">${escapeHtml(k.delta)}</div>` : ''}
        </div>`;
    })
    .join('');

  const visualHtml =
    ans.visual && Array.isArray(ans.visual.items) && ans.visual.items.length >= 2
      ? `
        <section style="margin-top:16px;border:1px solid #d9cee8;border-radius:14px;overflow:hidden;page-break-inside:avoid;">
          <div style="background:linear-gradient(90deg,#4B1A66 0%,#662B81 55%,#008991 100%);color:#fff;padding:11px 16px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:13.5px;font-weight:800;">${escapeHtml(ans.visual.title)}</div>
              ${ans.visual.subtitle ? `<div style="font-size:11px;opacity:0.88;margin-top:2px;">${escapeHtml(ans.visual.subtitle)}</div>` : ''}
            </div>
            <span style="background:#F2BB39;color:#292035;padding:3px 9px;border-radius:999px;font-size:9.5px;font-weight:900;text-transform:uppercase;letter-spacing:0.06em;">Visual Brum</span>
          </div>
          ${ans.visual.highlight ? `<div style="background:#f5f0fa;border-bottom:1px solid #e5e0eb;padding:8px 16px;font-size:11.5px;font-weight:700;color:#4B1A66;">✦ ${escapeHtml(ans.visual.highlight)}</div>` : ''}
          <div style="padding:14px 16px;background:#ffffff;">
            ${buildVisualSvgForPdf(ans.visual)}
          </div>
        </section>`
      : '';

  const sectionsHtml = (ans.sections || [])
    .map((sec) => {
      const st = SECTION_PDF_STYLE[sec.type] || SECTION_PDF_STYLE.diagnosis;
      const isActions = sec.type === 'actions';
      const itemsHtml =
        Array.isArray(sec.items) && sec.items.length > 0
          ? `<ul style="margin:8px 0 0;padding:0;list-style:none;">
              ${sec.items
                .map(
                  (item, idx) => `
                  <li style="display:flex;align-items:flex-start;gap:8px;margin-bottom:6px;font-size:12px;line-height:1.45;color:#332b40;">
                    ${
                      isActions
                        ? `<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:999px;background:#059669;color:#fff;font-size:10px;font-weight:800;flex-shrink:0;margin-top:1px;">${idx + 1}</span>`
                        : `<span style="display:inline-block;width:6px;height:6px;border-radius:999px;background:${st.accent};flex-shrink:0;margin-top:6px;"></span>`
                    }
                    <span>${formatBoldHtml(item)}</span>
                  </li>`
                )
                .join('')}
            </ul>`
          : '';
      return `
        <section style="margin-top:12px;border:1px solid ${st.border};background:${st.bg};border-radius:12px;padding:12px 15px;page-break-inside:avoid;">
          <div style="font-size:10.5px;font-weight:900;text-transform:uppercase;letter-spacing:0.07em;color:${st.accent};">${escapeHtml(sec.label)}</div>
          ${sec.text ? `<p style="margin:6px 0 0;font-size:12.5px;line-height:1.5;color:#292035;">${formatBoldHtml(sec.text)}</p>` : ''}
          ${itemsHtml}
        </section>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(ans.title || 'Brief Ejecutivo BRUM AI')}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
      color: #292035;
      background: #ffffff;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 20px;
      background: #1C0B28;
      color: #fff;
      font-size: 12px;
    }
    .toolbar button {
      background: linear-gradient(90deg, #00B4D8, #008991);
      color: #fff;
      border: 0;
      border-radius: 999px;
      padding: 7px 16px;
      font-weight: 800;
      cursor: pointer;
    }
    .sheet {
      max-width: 820px;
      margin: 18px auto 32px;
      padding: 0 18px;
    }
    @media print {
      .toolbar { display: none !important; }
      .sheet { margin: 0; padding: 13mm 14mm; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>BRUM AI · Vista previa de PDF Ejecutivo</strong> (usa "Guardar como PDF")</span>
    <button onclick="window.print()">Guardar / Imprimir PDF</button>
  </div>
  <main class="sheet">
    <header style="border-radius:16px;background:linear-gradient(135deg,#4B1A66 0%,#662B81 55%,#008991 100%);color:#fff;padding:18px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px;">
      <div style="display:flex;align-items:center;gap:14px;">
        ${logoUrl ? `<img src="${logoUrl}" alt="Brum" style="height:38px;width:auto;object-fit:contain;" onerror="this.style.display='none'" />` : ''}
        <div>
          <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:#F2BB39;">Brum · Inteligencia Digital y Estrategia Política</div>
          <h1 style="margin:4px 0 0;font-size:19px;font-weight:900;line-height:1.2;">${escapeHtml(ans.title)}</h1>
        </div>
      </div>
      <div style="text-align:right;font-size:10.5px;opacity:0.92;white-space:nowrap;">
        <div style="font-weight:800;">Corte: ${escapeHtml(cutoff)}</div>
        <div style="margin-top:2px;opacity:0.85;">Informe BRUM AI</div>
      </div>
    </header>

    ${scopeSubtitle ? `<div style="margin-top:10px;font-size:11px;font-weight:700;color:#635c72;padding:6px 12px;background:#f7f6fa;border-radius:8px;border:1px solid #ece7f2;">Alcance activo: ${escapeHtml(scopeSubtitle)}</div>` : ''}

    ${ans.verdict ? `<div style="margin-top:14px;border-left:4px solid #662B81;background:#f7f2fb;padding:12px 16px;border-radius:0 12px 12px 0;font-size:13px;font-weight:600;line-height:1.5;color:#292035;">${formatBoldHtml(ans.verdict)}</div>` : ''}

    ${kpiCardsHtml ? `<div style="margin-top:14px;display:grid;grid-template-columns:repeat(${Math.min(4, Math.max(2, (ans.kpis || []).length))},minmax(0,1fr));gap:10px;">${kpiCardsHtml}</div>` : ''}

    ${visualHtml}
    ${sectionsHtml}

    <footer style="margin-top:18px;padding-top:10px;border-top:1px solid #e5e0eb;display:flex;justify-content:space-between;font-size:10px;color:#635c72;">
      <span>Brum · Comunicación Política y Digital · Inteligencia Estratégica</span>
      <span>${escapeHtml(ans.scopeNote || `Corte verificado al ${cutoff}`)}</span>
    </footer>
  </main>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 350);
    };
  </script>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImageSafe(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Renders a crisp high-DPI 1200px Brum Executive Infographic PNG and downloads it immediately.
 */
export async function exportBrumAiToPng(ans, context) {
  if (!ans || typeof document === 'undefined') return false;

  const W = 1200;
  const PAD = 52;
  const INNER = W - PAD * 2;
  const kpis = (ans.kpis || []).slice(0, 4);
  const visual = ans.visual && Array.isArray(ans.visual.items) && ans.visual.items.length >= 2 ? ans.visual : null;
  const actionSec = (ans.sections || []).find((s) => s.type === 'actions') || (ans.sections || [])[0];
  const takeawayItems = (actionSec?.items || []).slice(0, 4).map(stripBold);

  // Measure height dynamically using a scratch canvas
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  mctx.font = '800 34px Inter, Segoe UI, sans-serif';
  const titleLines = wrapCanvasText(mctx, stripBold(ans.title || 'Infografía Ejecutiva BRUM AI'), INNER - 40);
  mctx.font = '600 20px Inter, Segoe UI, sans-serif';
  const verdictLines = ans.verdict ? wrapCanvasText(mctx, stripBold(ans.verdict), INNER - 52) : [];
  mctx.font = '500 18px Inter, Segoe UI, sans-serif';
  const wrappedTakeaways = takeawayItems.map((it) => wrapCanvasText(mctx, it, INNER - 84));

  const headerH = 148 + Math.max(0, titleLines.length - 1) * 42;
  const verdictH = verdictLines.length ? verdictLines.length * 29 + 38 : 0;
  const kpiH = kpis.length ? 124 : 0;
  const visualH = visual
    ? visual.kind === 'donut'
      ? Math.max(290, visual.items.length * 46 + 110)
      : visual.items.length * 56 + 118
    : 0;
  const takeawayH = wrappedTakeaways.length
    ? wrappedTakeaways.reduce((s, lines) => s + lines.length * 25 + 18, 72)
    : 0;
  const totalH =
    headerH +
    (verdictH ? verdictH + 24 : 0) +
    (kpiH ? kpiH + 24 : 0) +
    (visualH ? visualH + 24 : 0) +
    (takeawayH ? takeawayH + 24 : 0) +
    94;

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = totalH * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Page background
  ctx.fillStyle = '#F7F5FA';
  ctx.fillRect(0, 0, W, totalH);

  // Header Banner
  const headerGrad = ctx.createLinearGradient(0, 0, W, headerH);
  headerGrad.addColorStop(0, '#3C1254');
  headerGrad.addColorStop(0.55, '#662B81');
  headerGrad.addColorStop(1, '#008991');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, W, headerH);

  // Bottom cyan accent strip on header
  ctx.fillStyle = '#00D4E5';
  ctx.fillRect(0, headerH - 4, W, 4);

  // Optional Brum logo
  const logoImg = await loadImageSafe(resolveLogoUrl());
  if (logoImg) {
    const lh = 40;
    const lw = (logoImg.width / Math.max(1, logoImg.height)) * lh;
    ctx.drawImage(logoImg, W - PAD - lw, 26, lw, lh);
  }

  // Brand tag
  ctx.fillStyle = '#F2BB39';
  ctx.font = '800 13px Inter, Segoe UI, sans-serif';
  const activeView = context?.active_view || {};
  const scopeTag = [activeView.period_label, activeView.brands_label].filter(Boolean).join(' · ');
  ctx.fillText(
    `BRUM AI · INFOGRAFÍA EJECUTIVA${scopeTag ? `  ·  ${scopeTag.toUpperCase()}` : ''}`,
    PAD,
    46
  );

  // Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 34px Inter, Segoe UI, sans-serif';
  titleLines.forEach((line, i) => {
    ctx.fillText(line, PAD, 94 + i * 42);
  });

  let y = headerH + 24;

  // Verdict card
  if (verdictLines.length) {
    ctx.fillStyle = '#FFFFFF';
    roundRectPath(ctx, PAD, y, INNER, verdictH, 16);
    ctx.fill();
    ctx.strokeStyle = '#E3DAEE';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#662B81';
    roundRectPath(ctx, PAD, y, 8, verdictH, 4);
    ctx.fill();

    ctx.fillStyle = '#292035';
    ctx.font = '600 20px Inter, Segoe UI, sans-serif';
    verdictLines.forEach((line, i) => {
      ctx.fillText(line, PAD + 28, y + 34 + i * 29);
    });
    y += verdictH + 24;
  }

  // KPI cards
  if (kpis.length) {
    const gap = 16;
    const cardW = (INNER - gap * (kpis.length - 1)) / kpis.length;
    kpis.forEach((k, i) => {
      const cx = PAD + i * (cardW + gap);
      ctx.fillStyle = '#FFFFFF';
      roundRectPath(ctx, cx, y, cardW, kpiH, 16);
      ctx.fill();
      ctx.strokeStyle = '#E5E0EB';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#635C72';
      ctx.font = '800 12px Inter, Segoe UI, sans-serif';
      ctx.fillText(String(k.label || '').toUpperCase().slice(0, 26), cx + 18, y + 30);

      ctx.fillStyle = '#292035';
      ctx.font = '900 30px Inter, Segoe UI, sans-serif';
      ctx.fillText(String(k.value || '').slice(0, 18), cx + 18, y + 72);

      if (k.delta) {
        ctx.fillStyle =
          k.tone === 'positive' ? '#059669' : k.tone === 'negative' ? '#E11D48' : '#635C72';
        ctx.font = '700 14px Inter, Segoe UI, sans-serif';
        ctx.fillText(String(k.delta).slice(0, 28), cx + 18, y + 102);
      }
    });
    y += kpiH + 24;
  }

  // Visual chart card
  if (visual) {
    ctx.fillStyle = '#FFFFFF';
    roundRectPath(ctx, PAD, y, INNER, visualH, 18);
    ctx.fill();
    ctx.strokeStyle = '#D9CEE8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Card header bar
    ctx.fillStyle = '#FAF7FD';
    roundRectPath(ctx, PAD, y, INNER, 64, 18);
    ctx.fill();

    ctx.fillStyle = '#292035';
    ctx.font = '800 20px Inter, Segoe UI, sans-serif';
    ctx.fillText(visual.title.slice(0, 68), PAD + 24, y + 32);

    if (visual.subtitle || visual.highlight) {
      ctx.fillStyle = '#662B81';
      ctx.font = '600 14px Inter, Segoe UI, sans-serif';
      ctx.fillText(String(visual.highlight || visual.subtitle).slice(0, 95), PAD + 24, y + 54);
    }

    const items = visual.items.slice(0, 7);
    if (visual.kind === 'donut') {
      const total = items.reduce((s, it) => s + Math.max(0, Number(it.value) || 0), 0) || 1;
      const cx = PAD + 148;
      const cy = y + 64 + (visualH - 64) / 2;
      const r = 84;
      let startAngle = -Math.PI / 2;
      items.forEach((it, idx) => {
        const frac = Math.max(0, Number(it.value) || 0) / total;
        const endAngle = startAngle + frac * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, startAngle, endAngle);
        ctx.strokeStyle =
          idx === 0 ? TONE_HEX[it.tone] || SERIES_COLORS[0] : SERIES_COLORS[idx % SERIES_COLORS.length];
        ctx.lineWidth = 30;
        ctx.stroke();
        startAngle = endAngle;
      });
      const leader = items[0];
      const leaderPct =
        leader?.sharePct !== undefined && leader?.sharePct !== null
          ? `${leader.sharePct.toFixed(1).replace('.', ',')}%`
          : `${((Math.max(0, Number(leader?.value) || 0) / total) * 100).toFixed(1).replace('.', ',')}%`;
      ctx.fillStyle = '#292035';
      ctx.font = '900 24px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(leaderPct, cx, cy + 4);
      ctx.fillStyle = '#635C72';
      ctx.font = '700 12px Inter, Segoe UI, sans-serif';
      ctx.fillText(String(leader?.label || '').slice(0, 14), cx, cy + 24);
      ctx.textAlign = 'left';

      // Right legend
      const lx = PAD + 295;
      const lw = INNER - 325;
      items.forEach((it, idx) => {
        const ry = y + 86 + idx * 44;
        const color =
          idx === 0 ? TONE_HEX[it.tone] || SERIES_COLORS[0] : SERIES_COLORS[idx % SERIES_COLORS.length];
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(lx + 8, ry + 12, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#292035';
        ctx.font = '700 16px Inter, Segoe UI, sans-serif';
        ctx.fillText(it.label.slice(0, 34), lx + 26, ry + 18);

        const pct =
          it.sharePct !== undefined && it.sharePct !== null
            ? it.sharePct
            : (Math.max(0, Number(it.value) || 0) / total) * 100;
        ctx.textAlign = 'right';
        ctx.font = '800 16px Inter, Segoe UI, sans-serif';
        const donutValStr = String(it.formatted || '').includes('%')
          ? it.formatted
          : `${it.formatted}  (${pct.toFixed(1).replace('.', ',')}%)`;
        ctx.fillText(donutValStr, lx + lw, ry + 18);
        ctx.textAlign = 'left';
      });
    } else {
      const maxVal = Math.max(...items.map((it) => Math.max(0, Number(it.value) || 0)), 1);
      const barAreaW = INNER - 48;
      items.forEach((it, idx) => {
        const ry = y + 86 + idx * 54;
        const color =
          idx === 0
            ? TONE_HEX[it.tone] || '#662B81'
            : it.tone && it.tone !== 'primary'
              ? TONE_HEX[it.tone] || SERIES_COLORS[idx % SERIES_COLORS.length]
              : SERIES_COLORS[idx % SERIES_COLORS.length];

        ctx.fillStyle = '#292035';
        ctx.font = '700 16px Inter, Segoe UI, sans-serif';
        ctx.fillText(`${idx + 1}. ${it.label}`, PAD + 24, ry + 14);

        const rightLabel =
          it.sharePct !== undefined &&
          it.sharePct !== null &&
          !String(it.formatted || '').includes('%')
            ? `${it.formatted}  ·  ${it.sharePct.toFixed(1).replace('.', ',')}%`
            : it.formatted;
        ctx.textAlign = 'right';
        ctx.font = '800 16px Inter, Segoe UI, sans-serif';
        ctx.fillText(rightLabel, PAD + INNER - 24, ry + 14);
        ctx.textAlign = 'left';

        // Track
        ctx.fillStyle = '#ECE7F2';
        roundRectPath(ctx, PAD + 24, ry + 24, barAreaW, 14, 7);
        ctx.fill();

        // Fill
        const fillW = Math.max(14, (Math.max(0, Number(it.value) || 0) / maxVal) * barAreaW);
        ctx.fillStyle = color;
        roundRectPath(ctx, PAD + 24, ry + 24, fillW, 14, 7);
        ctx.fill();
      });
    }
    y += visualH + 24;
  }

  // Key Takeaways / Tactical Actions
  if (wrappedTakeaways.length) {
    ctx.fillStyle = '#FFFFFF';
    roundRectPath(ctx, PAD, y, INNER, takeawayH, 18);
    ctx.fill();
    ctx.strokeStyle = '#A7F3D0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#047857';
    ctx.font = '900 14px Inter, Segoe UI, sans-serif';
    ctx.fillText(String(actionSec?.label || 'ACCIONES PRIORITARIAS').toUpperCase(), PAD + 24, y + 34);

    let ty = y + 64;
    wrappedTakeaways.forEach((lines, idx) => {
      // Numbered circle
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(PAD + 34, ty - 5, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 12px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(idx + 1), PAD + 34, ty - 1);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#292035';
      ctx.font = '500 18px Inter, Segoe UI, sans-serif';
      lines.forEach((ln, li) => {
        ctx.fillText(ln, PAD + 58, ty + li * 25);
      });
      ty += lines.length * 25 + 18;
    });
    y += takeawayH + 24;
  }

  // Footer
  ctx.fillStyle = '#635C72';
  ctx.font = '700 13px Inter, Segoe UI, sans-serif';
  ctx.fillText('Brum · Comunicación Política y Digital · Inteligencia Estratégica', PAD, totalH - 32);
  ctx.textAlign = 'right';
  ctx.fillText(`Corte verificado: ${context?.meta?.last_closed_day || getDateSlug()}`, W - PAD, totalH - 32);

  // Trigger download
  const link = document.createElement('a');
  link.download = `brum-ai-infografia-${getDateSlug()}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
