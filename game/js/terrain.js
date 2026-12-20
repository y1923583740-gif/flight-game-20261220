"use strict";
/* terrain.js — the Ridge & River valley: geography, camera projection,
   and painting sky, snow peaks, river, fields, town lights and the runway. */
window.FG = window.FG || {};

FG.WORLD = {
  runway: { x: 0, y: 5200, heading: 0, length: 1500, width: 90, altFt: 420 },
  town:   { x: -2600, y: 3600, radius: 900 },
  ridgeY: 9000
};

/* Deterministic scatter so the valley looks identical every flight. */
FG.seededScatter = function seededScatter(count, seed, spreadX, spreadY) {
  const pts = []; let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < count; i++) pts.push({ x: (rnd() - 0.5) * spreadX, y: rnd() * spreadY, r: rnd() });
  return pts;
};
FG.townLights = FG.seededScatter(260, 1234567, 1700, 1700)
  .map(p => ({ x: FG.WORLD.town.x + p.x, y: FG.WORLD.town.y + p.y - 850, r: p.r }));
FG.fieldPatches = FG.seededScatter(90, 987654, 15000, 13000);

/* Project a world point into chase-camera screen space.
   Returns null when the point is behind the camera. */
FG.projectPoint = function projectPoint(plane, wx, wy, wAltFt) {
  const hdg = plane.heading * Math.PI / 180;
  const dx = wx - plane.x, dy = wy - plane.y;
  const fwd = dx * Math.sin(hdg) + dy * Math.cos(hdg);
  const right = dx * Math.cos(hdg) - dy * Math.sin(hdg);
  if (fwd < 30) return null;
  const focal = 900;
  const horizonY = 330 + plane.pitch * 4.2;
  return {
    x: 640 + (right / fwd) * focal,
    y: horizonY + ((plane.altFt - wAltFt) * 0.3048 / fwd) * focal,
    scale: focal / fwd, fwd, right
  };
};

FG.drawSkyAndPeaks = function drawSkyAndPeaks(ctx, plane, storm) {
  const sky = ctx.createLinearGradient(0, 0, 0, 430);
  if (storm) { sky.addColorStop(0, "#2c3e5e"); sky.addColorStop(0.65, "#5d7595"); sky.addColorStop(1, "#c9b8a3"); }
  else { sky.addColorStop(0, "#1d5fae"); sky.addColorStop(0.45, "#3f9fd8"); sky.addColorStop(0.8, "#ffd98a"); sky.addColorStop(1, "#ffb35c"); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);

  /* Low sun with a warm halo, fixed to the north-west. */
  const sunX = 640 + ((315 - plane.heading + 540) % 360 - 180) * 6.5;
  const halo = ctx.createRadialGradient(sunX, 300, 10, sunX, 300, 330);
  halo.addColorStop(0, storm ? "rgba(255,230,190,.55)" : "rgba(255,214,120,.95)");
  halo.addColorStop(1, "rgba(255,180,80,0)");
  ctx.fillStyle = halo; ctx.fillRect(0, 0, 1280, 560);
  ctx.fillStyle = storm ? "#e8dcc4" : "#fff3c4";
  ctx.beginPath(); ctx.arc(sunX, 300, storm ? 34 : 46, 0, Math.PI * 2); ctx.fill();

  /* Two parallax ranges: far blue silhouettes, near snow-capped ridge. */
  const horizonY = 330 + plane.pitch * 4.2;
  const ranges = [
    { base: horizonY + 26, amp: 150, color: storm ? "#42597a" : "#5b7fb8", snow: "#dfeaf8", par: 3.2, seed: 7 },
    { base: horizonY + 66, amp: 205, color: storm ? "#31465f" : "#2e5d7c", snow: "#ffffff", par: 6.0, seed: 19 }
  ];
  for (const rg of ranges) {
    const off = plane.heading * rg.par;
    ctx.fillStyle = rg.color; ctx.beginPath(); ctx.moveTo(-40, rg.base + 90);
    const peaks = [];
    for (let i = -1; i <= 10; i++) {
      const px = i * 160 - (off % 160);
      const h = rg.amp * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.39 + rg.seed + Math.floor(off / 160) * 1.7)));
      peaks.push({ x: px, y: rg.base - h });
      ctx.lineTo(px - 86, rg.base); ctx.lineTo(px, rg.base - h); ctx.lineTo(px + 86, rg.base);
    }
    ctx.lineTo(1320, rg.base + 90); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rg.snow;
    for (const p of peaks) {
      ctx.beginPath();
      ctx.moveTo(p.x - 30, p.y + 52); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + 30, p.y + 52);
      ctx.lineTo(p.x + 12, p.y + 40); ctx.lineTo(p.x, p.y + 56); ctx.lineTo(p.x - 13, p.y + 39);
      ctx.closePath(); ctx.fill();
    }
  }
};

FG.drawValleyFloor = function drawValleyFloor(ctx, plane, storm, t) {
  const horizonY = 330 + plane.pitch * 4.2;
  const gnd = ctx.createLinearGradient(0, horizonY, 0, 720);
  if (storm) { gnd.addColorStop(0, "#4a6b52"); gnd.addColorStop(1, "#27402e"); }
  else { gnd.addColorStop(0, "#7fb84e"); gnd.addColorStop(0.5, "#4d9440"); gnd.addColorStop(1, "#2c6e35"); }
  ctx.fillStyle = gnd;
  ctx.beginPath(); ctx.moveTo(0, horizonY + 58); ctx.lineTo(1280, horizonY + 58);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();

  /* Checkerboard farm fields sliding under the wing. */
  const fieldColors = ["#8fce57", "#d9b84a", "#5da244", "#c98f3d", "#76b84b"];
  const sorted = FG.fieldPatches
    .map(p => ({ p, s: FG.projectPoint(plane, p.x, p.y, 400) }))
    .filter(o => o.s && o.s.fwd < 9000).sort((a, b) => b.s.fwd - a.s.fwd);
  for (const { p, s } of sorted) {
    const w = 340 * s.scale, h = 52 * s.scale;
    if (w < 6) continue;
    ctx.fillStyle = fieldColors[Math.floor(p.r * fieldColors.length)];
    ctx.globalAlpha = 0.62;
    ctx.beginPath();
    ctx.moveTo(s.x - w / 2, s.y); ctx.lineTo(s.x + w / 2, s.y);
    ctx.lineTo(s.x + w * 0.72, s.y + h); ctx.lineTo(s.x - w * 0.72, s.y + h);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;

  /* Ground texture: perspective field bands scrolling under the wing, so
     the valley floor reads as farmland instead of a flat green sheet. */
  const bandColors = storm ? ["rgba(255,255,255,.05)", "rgba(0,0,0,.07)"]
                           : ["rgba(255,240,170,.13)", "rgba(20,80,30,.14)"];
  for (let i = 0; i < 9; i++) {
    const frac = ((i / 9) + ((plane.y % 900) / 900) * (1 / 9)) % 1;
    const yTop = horizonY + 58 + Math.pow(frac, 2.1) * (720 - horizonY - 58);
    const yBot = horizonY + 58 + Math.pow(Math.min(1, frac + 1 / 9), 2.1) * (720 - horizonY - 58);
    ctx.fillStyle = bandColors[i % 2];
    ctx.fillRect(0, yTop, 1280, Math.max(1, yBot - yTop));
  }
  ctx.strokeStyle = storm ? "rgba(0,0,0,.16)" : "rgba(24,90,36,.30)";
  ctx.lineWidth = 3; ctx.beginPath();
  for (let i = -6; i <= 6; i++) {
    const bx = 640 + i * 230 - (plane.x % 230);
    ctx.moveTo(640 + i * 34, horizonY + 58);
    ctx.lineTo(bx, 720);
  }
  ctx.stroke();

  /* The bright river: one continuous ribbon winding down the valley. */
  const ribbon = [];
  for (let d = 9500; d > 150; d -= 300) {
    const wy = plane.y + d * Math.cos(plane.heading * Math.PI / 180);
    const wx = Math.sin(wy / 1500) * 1500 + 700;
    const s = FG.projectPoint(plane, wx, wy, 395);
    if (s) ribbon.push({ x: s.x, y: s.y, w: Math.max(3, 130 * s.scale) });
  }
  if (ribbon.length > 2) {
    ctx.fillStyle = storm ? "#7fa8c9" : "#2fb9e8";
    ctx.beginPath();
    ribbon.forEach((p, i) => i ? ctx.lineTo(p.x - p.w, p.y) : ctx.moveTo(p.x - p.w, p.y));
    [...ribbon].reverse().forEach(p => ctx.lineTo(p.x + p.w, p.y));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 2; ctx.beginPath();
    ribbon.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke();
  }

  /* Town rooftops and warm windows near the drop zone. */
  for (const lamp of FG.townLights) {
    const s = FG.projectPoint(plane, lamp.x, lamp.y, 410);
    if (!s || s.fwd > 8000) continue;
    const w = Math.max(2, 46 * s.scale);
    ctx.fillStyle = lamp.r > 0.5 ? "#8a5a44" : "#6e4a3a";
    ctx.fillRect(s.x - w / 2, s.y - w * 0.5, w, w * 0.55);
    ctx.fillStyle = "#ffd76a";
    ctx.fillRect(s.x - w * 0.22, s.y - w * 0.32, Math.max(1.5, w * 0.16), Math.max(1.5, w * 0.16));
  }

  /* Drifting cloud puffs at altitude for speed sensation. */
  ctx.fillStyle = storm ? "rgba(70,84,104,.72)" : "rgba(255,255,255,.92)";
  for (let i = 0; i < 14; i++) {
    const cx = ((i * 331 + t * (storm ? 55 : 14) - plane.heading * 9) % 1500 + 1500) % 1500 - 110;
    const cy = 56 + (i * 53) % 190 + plane.pitch * 3;
    const r = (storm ? 20 : 30) + (i % 4) * (storm ? 9 : 14);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.7, r * 0.55, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.8, cy + 6, r * 1.1, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (storm) { /* slanted rain streaks */
    ctx.strokeStyle = "rgba(210,230,255,.5)"; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = (i * 149 + t * 620) % 1400 - 60, ry = (i * 97 + t * 900) % 760 - 20;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 14, ry + 34);
    }
    ctx.stroke();
  }
};

FG.drawRunway = function drawRunway(ctx, plane) {
  const rw = FG.WORLD.runway;
  const corners = [[-rw.width / 2, -rw.length / 2], [rw.width / 2, -rw.length / 2],
                   [rw.width / 2, rw.length / 2], [-rw.width / 2, rw.length / 2]]
    .map(([ox, oy]) => FG.projectPoint(plane, rw.x + ox, rw.y + oy, rw.altFt));
  if (corners.some(c => !c)) return;
  ctx.fillStyle = "#3b4148";
  ctx.beginPath(); corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.min(4, Math.max(1.5, 5 * corners[0].scale));
  ctx.beginPath(); corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
  ctx.closePath(); ctx.stroke();
  /* Centreline dashes and threshold piano keys. */
  ctx.fillStyle = "#ffffff";
  for (let d = -rw.length / 2 + 90; d < rw.length / 2; d += 170) {
    const a = FG.projectPoint(plane, rw.x, rw.y + d, rw.altFt);
    const b = FG.projectPoint(plane, rw.x, rw.y + d + 80, rw.altFt);
    if (!a || !b) continue;
    ctx.lineWidth = Math.min(7, Math.max(2, 9 * a.scale)); ctx.strokeStyle = "#fff";
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let i = -3; i <= 3; i++) {
    const s = FG.projectPoint(plane, rw.x + i * 11, rw.y - rw.length / 2 + 55, rw.altFt);
    if (!s) continue;
    const w = Math.min(6, Math.max(2, 6 * s.scale)), h = Math.min(20, Math.max(3, 30 * s.scale));
    ctx.fillRect(s.x - w / 2, s.y - h / 2, w, h);
  }
  /* PAPI glide-path lights beside the threshold: two white, two red. */
  for (let i = 0; i < 4; i++) {
    const s = FG.projectPoint(plane, rw.x - rw.width / 2 - 26, rw.y - rw.length / 2 + 240 + i * 4, rw.altFt + 12);
    if (!s) continue;
    ctx.fillStyle = i < 2 ? "#ffffff" : "#ff3b30";
    ctx.beginPath(); ctx.arc(s.x + i * Math.max(5, 15 * s.scale), s.y, Math.min(9, Math.max(3, 11 * s.scale)), 0, Math.PI * 2); ctx.fill();
  }
  /* Approach light barrette row reaching toward the arriving pilot. */
  for (let d = 70; d <= 640; d += 72) {
    const s = FG.projectPoint(plane, rw.x, rw.y - rw.length / 2 - d, rw.altFt + 10);
    if (!s || s.fwd < 400) continue;
    const r = Math.min(6, Math.max(2.5, 8 * s.scale));
    ctx.fillStyle = "#ffffff";
    for (const off of [-22, 0, 22]) {
      ctx.beginPath(); ctx.arc(s.x + off * s.scale, s.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  const thr = FG.projectPoint(plane, rw.x, rw.y - rw.length / 2, rw.altFt + 8);
  if (thr) {
    ctx.fillStyle = "#3dff7a";
    const w = Math.max(8, rw.width * thr.scale);
    ctx.fillRect(thr.x - w / 2, thr.y - 3, w, 6);
  }
  /* Runway edge lamps. */
  ctx.fillStyle = "#ffe28a";
  for (let d = -rw.length / 2; d <= rw.length / 2; d += 190) {
    for (const side of [-1, 1]) {
      const s = FG.projectPoint(plane, rw.x + side * (rw.width / 2 + 8), rw.y + d, rw.altFt + 6);
      if (!s) continue;
      if (s.fwd < 200) continue;
      ctx.beginPath(); ctx.arc(s.x, s.y, Math.min(8, Math.max(2, 8 * s.scale)), 0, Math.PI * 2); ctx.fill();
    }
  }
};
