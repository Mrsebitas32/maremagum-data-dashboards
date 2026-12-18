import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Layers, MapPin, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { GUATEMALA_DEPTS, GUATEMALA_METRO_MUNIS, SCP_COORDS } from '../data/guatemalaGeo';
import { formatExact, formatSharePct } from '../utils/formatters';

const HIGHLAND_ELEVATION = new Map([
  ['Guatemala', 0.42],
  ['Sacatepéquez', 0.34],
  ['Chimaltenango', 0.32],
  ['Quetzaltenango', 0.3],
  ['Totonicapán', 0.32],
  ['Sololá', 0.3],
  ['Huehuetenango', 0.28],
  ['San Marcos', 0.27],
  ['Quiché', 0.25],
  ['Alta Verapaz', 0.22],
  ['Baja Verapaz', 0.24],
  ['Jalapa', 0.24],
  ['El Progreso', 0.21],
  ['Zacapa', 0.18],
  ['Chiquimula', 0.2],
  ['Santa Rosa', 0.18],
  ['Jutiapa', 0.18],
  ['Izabal', 0.13],
  ['Escuintla', 0.13],
  ['Suchitepéquez', 0.15],
  ['Retalhuleu', 0.14],
  ['Petén', 0.12],
]);

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeRgb([r, g, b], factor) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r * factor)}, ${clamp(g * factor)}, ${clamp(b * factor)})`;
}

function pointInPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export default function Guatemala3DMap({ analytics, dark = false, compact = false }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  const [focusMode, setFocusMode] = useState('country'); // 'country' | 'metro'
  const [autoRotate, setAutoRotate] = useState(compact);
  const [hoveredFeature, setHoveredFeature] = useState(null);

  const camRef = useRef({
    yaw: -0.14,
    pitch: 0.78,
    zoom: 1,
    targetZoom: 1,
    targetYaw: -0.14,
    targetPitch: 0.78,
    dragging: false,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const hitFacesRef = useRef([]);

  const scpFeature = useMemo(
    () => GUATEMALA_METRO_MUNIS.find((m) => m.name === 'Santa Catarina Pinula') || null,
    []
  );

  // Switch between full Guatemala and Metropolitan / Santa Catarina Pinula zoom
  const switchFocus = (nextMode) => {
    setFocusMode(nextMode);
    setHoveredFeature(null);
    if (nextMode === 'metro') {
      camRef.current.targetYaw = -0.12;
      camRef.current.targetPitch = 0.82;
      camRef.current.targetZoom = 1.04;
    } else {
      camRef.current.targetYaw = -0.14;
      camRef.current.targetPitch = 0.78;
      camRef.current.targetZoom = 1.0;
    }
  };

  const resetCamera = () => {
    camRef.current.targetYaw = focusMode === 'metro' ? -0.12 : -0.14;
    camRef.current.targetPitch = focusMode === 'metro' ? 0.82 : 0.78;
    camRef.current.targetZoom = 1;
    setAutoRotate(false);
  };

  const adjustZoom = (delta) => {
    camRef.current.targetZoom = Math.max(0.75, Math.min(1.85, camRef.current.targetZoom + delta));
  };

  // Precompute normalized geometry bounds for both views
  const boundsCountry = useMemo(() => {
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const d of GUATEMALA_DEPTS) {
      for (const ring of d.rings) {
        for (const [lon, lat] of ring) {
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
      }
    }
    return {
      cx: (minLon + maxLon) / 2,
      cy: (minLat + maxLat) / 2,
      span: Math.max(maxLon - minLon, maxLat - minLat),
    };
  }, []);

  const boundsMetro = useMemo(() => {
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const m of GUATEMALA_METRO_MUNIS) {
      for (const ring of m.rings) {
        for (const [lon, lat] of ring) {
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
      }
    }
    return {
      cx: (minLon + maxLon) / 2,
      cy: (minLat + maxLat) / 2,
      span: Math.max(maxLon - minLon, maxLat - minLat),
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    let startTime = performance.now();

    const activeBounds = focusMode === 'metro' ? boundsMetro : boundsCountry;

    const renderFrame = (now) => {
      const elapsed = (now - startTime) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = container.clientWidth || (compact ? 420 : 640);
      const height = compact
        ? Math.max(182, Math.min(208, Math.round(width * 0.45)))
        : Math.max(360, Math.min(440, Math.round(width * 0.62)));

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Smooth camera interpolation + gentle orbit
      const cam = camRef.current;
      if (autoRotate && !cam.dragging) {
        cam.targetYaw += compact ? 0.0028 : 0.0022;
      }
      cam.yaw += (cam.targetYaw - cam.yaw) * 0.12;
      cam.pitch += (cam.targetPitch - cam.pitch) * 0.12;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.12;

      // Clear & atmospheric radial background
      ctx.clearRect(0, 0, width, height);
      const bgGrad = ctx.createRadialGradient(
        width * 0.52,
        height * 0.45,
        20,
        width * 0.5,
        height * 0.5,
        width * 0.72
      );
      if (dark) {
        bgGrad.addColorStop(0, '#241636');
        bgGrad.addColorStop(0.6, '#150d22');
        bgGrad.addColorStop(1, '#0b0713');
      } else {
        bgGrad.addColorStop(0, '#ffffff');
        bgGrad.addColorStop(0.6, '#f4effa');
        bgGrad.addColorStop(1, '#e8e0f3');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const baseScale =
        Math.min(width, height) *
        (compact ? (focusMode === 'metro' ? 0.74 : 0.66) : focusMode === 'metro' ? 0.64 : 0.56) *
        cam.zoom;
      const cosY = Math.cos(cam.yaw);
      const sinY = Math.sin(cam.yaw);
      const cosP = Math.cos(cam.pitch);
      const sinP = Math.sin(cam.pitch);
      const fov = 5.2;

      // Project geographic (lon, lat, elev) into 2D screen space + true camera depth
      // Positive ny = south (foreground, closer to camera => smaller depth => larger persp)
      const project = (lon, lat, z = 0) => {
        const nx = ((lon - activeBounds.cx) / activeBounds.span) * 1.95 * Math.cos((activeBounds.cy * Math.PI) / 180);
        const ny = -((lat - activeBounds.cy) / activeBounds.span) * 1.95;

        const rx = nx * cosY - ny * sinY;
        const ry = nx * sinY + ny * cosY;

        const ty = ry * cosP - z * sinP;
        const tz = -ry * sinP - z * cosP;

        const persp = fov / Math.max(1.4, fov + tz * 0.55);
        return {
          x: width * 0.5 + rx * baseScale * persp,
          y: height * (focusMode === 'metro' ? 0.57 : 0.56) + ty * baseScale * persp,
          depth: tz,
          persp,
        };
      };

      // Subtle 3D reference coordinate grid floor
      ctx.strokeStyle = dark ? 'rgba(167, 139, 250, 0.08)' : 'rgba(104, 44, 124, 0.07)';
      ctx.lineWidth = 1;
      for (let g = -2; g <= 2; g += 0.5) {
        const lonLine = activeBounds.cx + (g * activeBounds.span) / 2.2;
        const p1 = project(lonLine, activeBounds.cy - activeBounds.span * 0.65, -0.02);
        const p2 = project(lonLine, activeBounds.cy + activeBounds.span * 0.65, -0.02);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        const latLine = activeBounds.cy + (g * activeBounds.span) / 2.2;
        const p3 = project(activeBounds.cx - activeBounds.span * 0.75, latLine, -0.02);
        const p4 = project(activeBounds.cx + activeBounds.span * 0.75, latLine, -0.02);
        ctx.beginPath();
        ctx.moveTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.stroke();
      }

      // Build extrudable prism records
      const featuresToDraw = [];
      if (focusMode === 'country') {
        for (const dept of GUATEMALA_DEPTS) {
          const isGuateDept = dept.name === 'Guatemala';
          const zTop = isGuateDept ? 0.16 : (HIGHLAND_ELEVATION.get(dept.name) || 0.16) * 0.28;
          const colorHex = isGuateDept ? '#682C7C' : dark ? '#3b2b54' : '#d8cfe6';
          for (const ring of dept.rings) {
            featuresToDraw.push({
              name: isGuateDept ? 'Depto. de Guatemala' : dept.name,
              kind: 'dept',
              ring,
              center: dept.center,
              zTop,
              colorHex,
              isHero: false,
            });
          }
        }
        // Always superimpose Santa Catarina Pinula hero 3D tower in country view!
        if (scpFeature) {
          for (const ring of scpFeature.rings) {
            featuresToDraw.push({
              name: 'Santa Catarina Pinula',
              kind: 'scp',
              ring,
              center: [SCP_COORDS.lon, SCP_COORDS.lat],
              zTop: 0.24,
              colorHex: '#008991',
              isHero: true,
            });
          }
        }
      } else {
        for (const muni of GUATEMALA_METRO_MUNIS) {
          const isScp = muni.name === 'Santa Catarina Pinula';
          const isCap = muni.name === 'Guatemala';
          const isNeighbor = muni.name === 'San José Pinula' || muni.name === 'Fraijanes';
          const zTop = isScp ? 0.24 : isCap ? 0.13 : isNeighbor ? 0.08 : 0.05;
          const colorHex = isScp
            ? '#008991'
            : isCap
              ? '#682C7C'
              : dark
                ? '#36284c'
                : '#ddd4eb';
          for (const ring of muni.rings) {
            featuresToDraw.push({
              name: muni.name === 'Guatemala' ? 'Ciudad de Guatemala' : muni.name,
              kind: isScp ? 'scp' : 'muni',
              ring,
              center: muni.center,
              zTop,
              colorHex,
              isHero: isScp,
            });
          }
        }
      }

      // Compute projected bases & tops + depth sort back-to-front (largest depth = farthest first)
      const projectedList = featuresToDraw.map((feat) => {
        const basePts = feat.ring.map(([lon, lat]) => project(lon, lat, 0));
        const topPts = feat.ring.map(([lon, lat]) => project(lon, lat, feat.zTop));
        const centerProj = project(feat.center[0], feat.center[1], feat.zTop);
        const avgDepth =
          basePts.reduce((s, p) => s + p.depth, 0) / Math.max(basePts.length, 1) -
          (feat.isHero ? 0.15 : 0);
        return { ...feat, basePts, topPts, centerProj, avgDepth };
      });

      projectedList.sort((a, b) => b.avgDepth - a.avgDepth);

      const newHitFaces = [];

      // Draw each prism (drop shadow -> side walls -> top face)
      for (const item of projectedList) {
        const isHovered = hoveredFeature && hoveredFeature === item.name;
        const baseRgb = hexToRgb(isHovered && !item.isHero ? '#8b5cf6' : item.colorHex);

        // Side walls sorted by wall depth
        const walls = [];
        for (let i = 0; i < item.basePts.length - 1; i++) {
          const b0 = item.basePts[i];
          const b1 = item.basePts[i + 1];
          const t0 = item.topPts[i];
          const t1 = item.topPts[i + 1];
          const depth = (b0.depth + b1.depth + t0.depth + t1.depth) * 0.25;
          const dx = t1.x - t0.x;
          const dy = t1.y - t0.y;
          // Screen-space directional shading factor
          const len = Math.hypot(dx, dy) || 1;
          const lightDot = (dx / len) * 0.55 + (dy / len) * 0.45;
          const shade = Math.max(0.42, Math.min(0.92, 0.65 + lightDot * 0.24));
          walls.push({ b0, b1, t0, t1, depth, shade });
        }
        walls.sort((a, b) => b.depth - a.depth);

        for (const w of walls) {
          ctx.beginPath();
          ctx.moveTo(w.b0.x, w.b0.y);
          ctx.lineTo(w.b1.x, w.b1.y);
          ctx.lineTo(w.t1.x, w.t1.y);
          ctx.lineTo(w.t0.x, w.t0.y);
          ctx.closePath();
          ctx.fillStyle = shadeRgb(baseRgb, w.shade);
          ctx.fill();
        }

        // Top face
        ctx.beginPath();
        item.topPts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fillStyle = item.isHero
          ? '#00A3AD'
          : isHovered
            ? shadeRgb(baseRgb, 1.15)
            : shadeRgb(baseRgb, 1.0);
        ctx.fill();

        ctx.lineWidth = item.isHero ? 2.2 : isHovered ? 1.6 : 0.9;
        ctx.strokeStyle = item.isHero
          ? '#F2BB39'
          : isHovered
            ? '#00C2D6'
            : dark
              ? 'rgba(226, 232, 240, 0.22)'
              : 'rgba(104, 44, 124, 0.28)';
        ctx.stroke();

        newHitFaces.push({
          name: item.name,
          kind: item.kind,
          pts2d: item.topPts.map((p) => [p.x, p.y]),
        });
      }

      hitFacesRef.current = newHitFaces;

      // Geographic reference labels in Metro view
      if (focusMode === 'metro') {
        const refNames = new Set(['Ciudad de Guatemala', 'Mixco', 'San José Pinula', 'Fraijanes', 'Villa Nueva']);
        for (const item of projectedList) {
          if (!refNames.has(item.name)) continue;
          ctx.font = '600 10.5px "Open Sans", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = dark ? 'rgba(226, 232, 240, 0.78)' : 'rgba(41, 32, 53, 0.75)';
          ctx.fillText(item.name, item.centerProj.x, item.centerProj.y + 3);
        }
      }

      // Draw animated 3D Beacon & Sonar Ripple over Santa Catarina Pinula
      const scpZTop = 0.24;
      const scpSurface = project(SCP_COORDS.lon, SCP_COORDS.lat, scpZTop);
      const scpBeamTop = project(SCP_COORDS.lon, SCP_COORDS.lat, scpZTop + 0.18);

      // Pulsing rings on SCP top
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const phase = (elapsed * 0.65 + rIdx * 0.5) % 1;
        const rad = (10 + phase * 34) * scpSurface.persp;
        ctx.beginPath();
        ctx.ellipse(
          scpSurface.x,
          scpSurface.y,
          rad,
          rad * Math.max(0.35, Math.sin(cam.pitch) * 0.85),
          0,
          0,
          Math.PI * 2
        );
        ctx.strokeStyle = `rgba(242, 187, 57, ${(1 - phase) * 0.85})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Vertical beacon light beam
      const beamGrad = ctx.createLinearGradient(scpSurface.x, scpSurface.y, scpBeamTop.x, scpBeamTop.y);
      beamGrad.addColorStop(0, '#F2BB39');
      beamGrad.addColorStop(1, 'rgba(0, 194, 214, 0.15)');
      ctx.beginPath();
      ctx.moveTo(scpSurface.x, scpSurface.y);
      ctx.lineTo(scpBeamTop.x, scpBeamTop.y);
      ctx.strokeStyle = beamGrad;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Glowing Pin Sphere
      ctx.beginPath();
      ctx.arc(scpBeamTop.x, scpBeamTop.y, compact ? 5.5 : 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#F2BB39';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Callout Pill Label for Santa Catarina Pinula
      const badgeText = compact ? 'Santa Catarina Pinula' : 'Santa Catarina Pinula';
      ctx.font = compact ? '700 10px "Open Sans", system-ui, sans-serif' : '700 11.5px "Open Sans", system-ui, sans-serif';
      const tw = ctx.measureText(badgeText).width;
      const bw = tw + (compact ? 14 : 20);
      const bh = compact ? 19 : 24;
      const bx = Math.max(8, Math.min(width - bw - 8, scpBeamTop.x - bw / 2));
      const by = Math.max(8, scpBeamTop.y - bh - (compact ? 8 : 12));

      ctx.fillStyle = 'rgba(41, 32, 53, 0.92)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 7);
      ctx.fill();
      ctx.strokeStyle = '#F2BB39';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx + bw / 2, by + bh / 2);

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [focusMode, autoRotate, hoveredFeature, dark, compact, boundsCountry, boundsMetro, scpFeature]);

  // Mouse / Touch Drag 3D Orbit + Hover detection
  const handlePointerDown = (e) => {
    const cam = camRef.current;
    cam.dragging = true;
    cam.moved = false;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    setAutoRotate(false);
  };

  const handlePointerMove = (e) => {
    const cam = camRef.current;
    if (cam.dragging) {
      const dx = e.clientX - cam.lastX;
      const dy = e.clientY - cam.lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) cam.moved = true;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      cam.targetYaw += dx * 0.008;
      cam.targetPitch = Math.max(0.42, Math.min(1.25, cam.targetPitch + dy * 0.006));
      return;
    }

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    // Check front-most hit face (reverse of painted back-to-front list)
    let found = null;
    for (let i = hitFacesRef.current.length - 1; i >= 0; i--) {
      const face = hitFacesRef.current[i];
      if (pointInPoly(x, y, face.pts2d)) {
        found = face.name;
        break;
      }
    }
    setHoveredFeature(found);
  };

  const handlePointerUp = () => {
    const cam = camRef.current;
    if (cam.dragging && !cam.moved && hoveredFeature) {
      if (
        focusMode === 'country' &&
        (hoveredFeature === 'Depto. de Guatemala' || hoveredFeature === 'Santa Catarina Pinula')
      ) {
        switchFocus('metro');
      } else if (focusMode === 'metro' && hoveredFeature === 'Santa Catarina Pinula') {
        switchFocus('country');
      }
    }
    cam.dragging = false;
  };

  const sieroBrand = analytics?.brandStats?.find((b) => b.name === 'Oficiales Sebastian Siero');
  const muniBrand = analytics?.brandStats?.find((b) => b.name === 'Municipalidad Santa Catarina');

  if (compact) {
    return (
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-2xl border border-[#E5E0EB] shadow-inner dark:border-slate-800"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            camRef.current.dragging = false;
            setHoveredFeature(null);
          }}
          className={`block w-full touch-none select-none ${
            hoveredFeature ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
          }`}
        />

        {/* Top-left hover / region pill */}
        <div className="pointer-events-none absolute left-2.5 top-2.5">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#292035]/80 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
            <Compass className="h-3 w-3 text-[#F2BB39]" />
            {hoveredFeature || (focusMode === 'country' ? 'Guatemala · 3D' : 'Área Metropolitana')}
          </span>
        </div>

        {/* Top-right compact switcher País | SCP + Play/Pause */}
        <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
          <div className="flex rounded-lg bg-white/90 p-0.5 text-[10px] font-bold shadow-xs ring-1 ring-[#E5E0EB] backdrop-blur-xs dark:bg-slate-900/90 dark:ring-slate-700">
            <button
              type="button"
              onClick={() => switchFocus('country')}
              className={`rounded-md px-2 py-0.5 transition ${
                focusMode === 'country'
                  ? 'bg-[#682C7C] text-white'
                  : 'text-[#635C72] dark:text-slate-300'
              }`}
            >
              País
            </button>
            <button
              type="button"
              onClick={() => switchFocus('metro')}
              className={`rounded-md px-2 py-0.5 transition ${
                focusMode === 'metro'
                  ? 'bg-[#008991] text-white'
                  : 'text-[#635C72] dark:text-slate-300'
              }`}
            >
              SCP
            </button>
          </div>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            title={autoRotate ? 'Pausar giro 3D' : 'Girar mapa 3D'}
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/90 text-[#682C7C] shadow-xs ring-1 ring-[#E5E0EB] backdrop-blur-xs hover:bg-white dark:bg-slate-900/90 dark:text-teal-300 dark:ring-slate-700"
          >
            {autoRotate ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
        </div>

        {/* Bottom-left minimal legend */}
        <div className="pointer-events-none absolute bottom-2 left-2.5 flex items-center gap-2.5 rounded-lg bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-[#292035] backdrop-blur-xs dark:bg-slate-900/85 dark:text-slate-200">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-xs bg-[#00A3AD] ring-1 ring-[#F2BB39]" />
            Santa Catarina Pinula
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-xs bg-[#682C7C]" />
            Guatemala
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#E5E0EB] bg-white p-5 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#008991]" />
            <h2 className="font-display text-lg font-bold text-[#292035] dark:text-white">
              Mapa Territorial 3D · Guatemala y Santa Catarina Pinula
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#635C72] dark:text-slate-400">
            Arrastra para rotar e inclinar en 3D · haz clic en Departamento de Guatemala o alterna entre vista nacional y área metropolitana
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Vista País vs Enfoque Santa Catarina Pinula */}
          <div className="flex rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-0.5 text-xs font-bold dark:border-slate-800 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => switchFocus('country')}
              className={`rounded-lg px-3 py-1 transition ${
                focusMode === 'country'
                  ? 'bg-[#682C7C] text-white shadow-xs'
                  : 'text-[#635C72] dark:text-slate-300'
              }`}
            >
              Guatemala (22 deptos.)
            </button>
            <button
              type="button"
              onClick={() => switchFocus('metro')}
              className={`rounded-lg px-3 py-1 transition ${
                focusMode === 'metro'
                  ? 'bg-[#008991] text-white shadow-xs'
                  : 'text-[#635C72] dark:text-slate-300'
              }`}
            >
              Enfoque Santa Catarina Pinula
            </button>
          </div>

          {/* 3D Camera controls */}
          <div className="flex items-center gap-1 rounded-xl border border-[#E5E0EB] bg-[#F7F6FA] p-1 dark:border-slate-800 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => adjustZoom(0.18)}
              title="Acercar"
              className="rounded-lg p-1 text-[#635C72] hover:bg-white hover:text-[#292035] dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(-0.18)}
              title="Alejar"
              className="rounded-lg p-1 text-[#635C72] hover:bg-white hover:text-[#292035] dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              title={autoRotate ? 'Pausar rotación 3D' : 'Activar rotación 3D'}
              className="rounded-lg p-1 text-[#635C72] hover:bg-white hover:text-[#292035] dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={resetCamera}
              title="Reiniciar cámara 3D"
              className="rounded-lg p-1 text-[#635C72] hover:bg-white hover:text-[#292035] dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Interactive 3D Canvas */}
        <div
          ref={containerRef}
          className="relative overflow-hidden rounded-2xl border border-[#E5E0EB] dark:border-slate-800 lg:col-span-8"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              camRef.current.dragging = false;
              setHoveredFeature(null);
            }}
            className={`block w-full touch-none select-none ${
              hoveredFeature ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
            }`}
          />

          {/* Top-left Hover & Orientation Badge */}
          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#292035]/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
              <Compass className="h-3.5 w-3.5 text-[#F2BB39]" />
              {hoveredFeature || (focusMode === 'country' ? 'República de Guatemala' : 'Depto. de Guatemala')}
            </span>
          </div>

          {/* Bottom-left Color Legend */}
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-xl bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-[#292035] shadow-xs backdrop-blur-xs dark:bg-slate-900/90 dark:text-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#00A3AD] ring-1 ring-[#F2BB39]" />
              Santa Catarina Pinula
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#682C7C]" />
              {focusMode === 'country' ? 'Depto. de Guatemala' : 'Ciudad de Guatemala'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#d8cfe6] dark:bg-[#3b2b54]" />
              {focusMode === 'country' ? 'Otros departamentos' : 'Municipios vecinos'}
            </span>
          </div>
        </div>

        {/* Factual Geographic & Ecosystem Summary */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E0EB] bg-[#F7F6FA]/70 p-4 dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-4">
          <div className="space-y-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#008991]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#008991] dark:text-teal-300">
                <MapPin className="h-3 w-3" />
                Epicentro del monitoreo
              </span>
              <h3 className="mt-2 font-display text-base font-bold text-[#292035] dark:text-white">
                Santa Catarina Pinula, Guatemala
              </h3>
              <p className="text-xs text-[#635C72] dark:text-slate-400">
                Coordenadas: 14.57° N, 90.50° O · Región Metropolitana
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-white p-3 ring-1 ring-[#E5E0EB] dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
                  Interacciones filtro
                </p>
                <p className="mt-1 font-display text-lg font-extrabold tabular-nums text-[#682C7C] dark:text-white">
                  {formatExact(analytics?.kpis?.totalEngagement || 0)}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3 ring-1 ring-[#E5E0EB] dark:bg-slate-900 dark:ring-slate-800">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#635C72] dark:text-slate-400">
                  Cuentas activas
                </p>
                <p className="mt-1 font-display text-lg font-extrabold tabular-nums text-[#008991] dark:text-teal-300">
                  {analytics?.kpis?.activeChannelCount || 0} / {analytics?.kpis?.totalChannelCount || 0}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl bg-white p-3 text-xs ring-1 ring-[#E5E0EB] dark:bg-slate-900 dark:ring-slate-800">
              <p className="flex items-center gap-1.5 font-bold text-[#292035] dark:text-white">
                <Layers className="h-3.5 w-3.5 text-[#682C7C] dark:text-purple-300" />
                Actores municipales y locales clave
              </p>
              <div className="flex items-center justify-between text-[#635C72] dark:text-slate-300">
                <span>Sebastián Siero (Oficiales)</span>
                <strong className="tabular-nums text-[#292035] dark:text-white">
                  {sieroBrand ? `${formatExact(sieroBrand.engagement)} (${formatSharePct(sieroBrand.selectionSharePct)})` : 'Excluida / 0'}
                </strong>
              </div>
              <div className="flex items-center justify-between text-[#635C72] dark:text-slate-300">
                <span>Municipalidad SCP</span>
                <strong className="tabular-nums text-[#292035] dark:text-white">
                  {muniBrand ? `${formatExact(muniBrand.engagement)} (${formatSharePct(muniBrand.selectionSharePct)})` : 'Excluida / 0'}
                </strong>
              </div>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-[#635C72] dark:text-slate-400">
            Nota: el tablero mide actividad digital de los perfiles monitoreados alrededor de Santa Catarina Pinula y medios nacionales; las métricas sociales no segmentan ubicación exacta de cada usuario.
          </p>
        </div>
      </div>
    </div>
  );
}
