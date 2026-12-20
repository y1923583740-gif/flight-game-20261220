"use strict";
/* hud.js — the lit instrument layer: giant ALT / SPD / HDG readouts, compass
   tape, fuel and hull bars, mission banner, nav arrow and valley minimap.
   Everything is sized to stay readable in a shrunken screenshot. */

FG.hudPanel = function hudPanel(ctx, x, y, w, h, r) {
  ctx.fillStyle = "rgba(10,22,38,.78)";
  ctx.strokeStyle = "rgba(140,220,255,.85)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r || 14); ctx.fill(); ctx.stroke();
};

FG.drawInstrumentCluster = function drawInstrumentCluster(ctx, state) {
  const plane = state.plane;
  const boxes = [
    { label: "ALT · FT", value: Math.round(plane.altFt).toLocaleString("en-US"), x: 22 },
    { label: "SPD · KT", value: String(Math.round(plane.speedKt)), x: 202 },
    { label: "HDG · DEG", value: String(Math.round(plane.heading)).padStart(3, "0") + "°", x: 382 }
  ];
  for (const b of boxes) {
    FG.hudPanel(ctx, b.x, 22, 168, 96);
    ctx.fillStyle = "#7fd8ff"; ctx.font = "800 24px system-ui, sans-serif";
    ctx.textAlign = "left"; ctx.fillText(b.label, b.x + 16, 56);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 50px system-ui, sans-serif";
    ctx.fillText(b.value, b.x + 14, 108);
  }
  /* vertical-speed needle beside ALT */
  const vs = Math.max(-1, Math.min(1, plane.vyFpm / 1600));
  ctx.fillStyle = vs >= 0 ? "#5df08a" : "#ff9a5c";
  ctx.beginPath();
  ctx.moveTo(176, 66 - vs * 30); ctx.lineTo(163, 78 - vs * 30); ctx.lineTo(189, 78 - vs * 30);
  ctx.closePath(); ctx.fill();
};

FG.drawCompassTape = function drawCompassTape(ctx, plane) {
  const cx = 712;
  FG.hudPanel(ctx, cx - 150, 22, 300, 62);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx - 150, 22, 300, 62, 14); ctx.clip();
  ctx.textAlign = "center";
  for (let d = -75; d <= 75; d += 15) {
    const h = ((Math.round(plane.heading / 15) * 15 + d) % 360 + 360) % 360;
    const sx = cx + (((h - plane.heading + 540) % 360) - 180) * 3.4;
    ctx.fillStyle = "#cfe9ff";
    ctx.fillRect(sx - 1.5, 70, 3, 10);
    if (h % 30 !== 0) continue;   /* numerals every 30 degrees: 33, N, 3, 6... */
    const label = h === 0 ? "N" : h === 90 ? "E" : h === 180 ? "S" : h === 270 ? "W" : String(h / 10);
    ctx.fillStyle = "NESW".includes(label) ? "#ffd76a" : "#cfe9ff";
    ctx.font = "900 32px system-ui, sans-serif";
    ctx.fillText(label, sx, 62);
  }
  ctx.restore();
  ctx.fillStyle = "#ff5c39";
  ctx.beginPath(); ctx.moveTo(cx, 90); ctx.lineTo(cx - 13, 72); ctx.lineTo(cx + 13, 72); ctx.closePath(); ctx.fill();
};

FG.drawMissionBanner = function drawMissionBanner(ctx, state) {
  const mission = FG.MISSIONS[state.missionIndex];
  const done = FG.objectivesDone(state), total = state.objectives.length;
  const obj = FG.currentObjective(state);
  let text = mission.tag;
  if (obj && obj.kind === "ring") text = "RING " + obj.n + " / " + total;
  if (obj && obj.kind === "drop") text = "MAIL DROP " + obj.n + " / " + total + " · SACKS " + state.sacksLeft;
  if (obj && obj.kind === "land") text = "FINAL · RUNWAY 36";
  if (!obj) text = "ALL OBJECTIVES DONE";
  const w = 600;
  FG.hudPanel(ctx, 640 - w / 2, 128, w, 60);
  ctx.fillStyle = "#ffd76a"; ctx.font = "900 37px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(text, 600, 170);
  if (obj) {
    const distKm = (FG.objectiveDistanceM(state.plane, obj) / 1000).toFixed(1);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillText(distKm + " km", 640 + w / 2 - 70, 169);
  }
  void done;
};

FG.drawFuelHullBars = function drawFuelHullBars(ctx, state) {
  const bars = [
    { label: "FUEL", value: state.plane.fuel, y: 578, color: "#ffb02e" },
    { label: "HULL", value: state.plane.hull, y: 628, color: "#5df08a" }
  ];
  for (const b of bars) {
    FG.hudPanel(ctx, 26, b.y, 330, 44);
    ctx.fillStyle = "#cfe9ff"; ctx.font = "900 26px system-ui, sans-serif"; ctx.textAlign = "left";
    ctx.fillText(b.label, 42, b.y + 32);
    ctx.fillStyle = "rgba(255,255,255,.18)";
    ctx.beginPath(); ctx.roundRect(132, b.y + 11, 196, 22, 8); ctx.fill();
    const frac = Math.max(0, Math.min(1, b.value / 100));
    ctx.fillStyle = frac < 0.25 ? "#ff4444" : b.color;
    if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(132, b.y + 11, 196 * frac, 22, 8); ctx.fill(); }
    ctx.fillStyle = "#fff"; ctx.font = "900 24px system-ui, sans-serif";
    ctx.fillText(Math.round(b.value) + "%", 286, b.y + 32);
  }
  /* throttle lever readout */
  FG.hudPanel(ctx, 26, 494, 330, 44);
  ctx.fillStyle = "#cfe9ff"; ctx.font = "900 26px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("THR", 42, 526);
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.beginPath(); ctx.roundRect(132, 505, 196, 22, 8); ctx.fill();
  ctx.fillStyle = "#7fd8ff";
  ctx.beginPath(); ctx.roundRect(132, 505, 196 * state.plane.throttle, 22, 8); ctx.fill();
};

FG.drawScoreClock = function drawScoreClock(ctx, state) {
  FG.hudPanel(ctx, 1280 - 316, 22, 290, 96);
  ctx.fillStyle = "#7fd8ff"; ctx.font = "800 24px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("SCORE", 1280 - 292, 56);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 50px system-ui, sans-serif";
  ctx.fillText(state.score.toLocaleString("en-US"), 1280 - 292, 108);
  const mm = Math.floor(state.timeSec / 60), ss = Math.floor(state.timeSec % 60);
  ctx.fillStyle = "#ffd76a"; ctx.font = "900 34px system-ui, sans-serif"; ctx.textAlign = "right";
  ctx.fillText(mm + ":" + String(ss).padStart(2, "0"), 1280 - 48, 66);
};

FG.drawNavArrowAndMap = function drawNavArrowAndMap(ctx, state) {
  const plane = state.plane, obj = FG.currentObjective(state);
  /* minimap: valley outline, river, runway, town, objectives, plane wedge */
  const mx = 1280 - 252, my = 470, mw = 226, mh = 226;
  FG.hudPanel(ctx, mx, my, mw, mh);
  const toMap = (wx, wy) => [mx + mw / 2 + wx / 55, my + mh - 18 - (wy + 3200) / 62];
  ctx.strokeStyle = "#35c4e8"; ctx.lineWidth = 5; ctx.beginPath();
  for (let wy = -3000; wy <= 9500; wy += 500) {
    const [px, py] = toMap(Math.sin(wy / 1500) * 1500 + 700, wy);
    wy === -3000 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = "#ffd76a";
  const [tx, ty] = toMap(FG.WORLD.town.x, FG.WORLD.town.y);
  ctx.beginPath(); ctx.arc(tx, ty, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  const [rx, ry] = toMap(FG.WORLD.runway.x, FG.WORLD.runway.y);
  ctx.fillRect(rx - 4, ry - 16, 8, 32);
  for (const o of state.objectives) {
    const [ox, oy] = toMap(o.x, o.y);
    ctx.fillStyle = o.done ? "#5df08a" : "#ffb02e";
    ctx.beginPath(); ctx.arc(ox, oy, o === obj ? 9 : 6, 0, Math.PI * 2); ctx.fill();
    if (o === obj) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke(); }
  }
  const [px, py] = toMap(plane.x, plane.y);
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.heading * Math.PI / 180);
  ctx.fillStyle = "#ff5c39";
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 5); ctx.lineTo(-10, 11);
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = "#cfe9ff"; ctx.font = "800 20px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("VALLEY MAP", mx + 14, my + 28);

  if (!obj) return;
  /* big steering arrow under the banner points at the objective */
  const bearing = (Math.atan2(obj.x - plane.x, obj.y - plane.y) * 180 / Math.PI + 360) % 360;
  const rel = ((bearing - plane.heading + 540) % 360) - 180;
  ctx.save(); ctx.translate(640, 232); ctx.rotate(rel * Math.PI / 180);
  ctx.fillStyle = "#ffb02e"; ctx.strokeStyle = "#7a3c00"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(22, 12); ctx.lineTo(7, 12); ctx.lineTo(7, 30);
  ctx.lineTo(-7, 30); ctx.lineTo(-7, 12); ctx.lineTo(-22, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
};

FG.drawWarnings = function drawWarnings(ctx, state, t) {
  const plane = state.plane;
  let warn = null;
  if (plane.stalled) warn = "STALL — NOSE DOWN, ADD POWER";
  else if (plane.fuel <= 12) warn = "LOW FUEL";
  else if (plane.altFt < 850 && plane.vyFpm < -900) warn = "SINK RATE — PULL UP";
  if (warn && Math.sin(t * 9) > -0.35) {
    ctx.fillStyle = "rgba(180,20,20,.88)";
    ctx.beginPath(); ctx.roundRect(640 - 330, 272, 660, 62, 14); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "900 36px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(warn, 640, 314);
  }
  if (state.flashT > 0 && state.flash) {
    ctx.fillStyle = "rgba(12,60,34,.9)";
    ctx.beginPath(); ctx.roundRect(640 - 360, 196, 720, 56, 14); ctx.fill();
    ctx.fillStyle = "#b6ffd2"; ctx.font = "900 36px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(state.flash, 640, 235);
  }
};

FG.drawHud = function drawHud(ctx, state, t) {
  FG.drawInstrumentCluster(ctx, state);
  FG.drawCompassTape(ctx, state.plane);
  FG.drawScoreClock(ctx, state);
  FG.drawMissionBanner(ctx, state);
  FG.drawNavArrowAndMap(ctx, state);
  FG.drawFuelHullBars(ctx, state);
  FG.drawWarnings(ctx, state, t);
  ctx.fillStyle = "rgba(10,22,38,.78)";
  ctx.beginPath(); ctx.roundRect(640 - 372, 676, 744, 38, 12); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = "700 21px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("W/S throttle · ←→ bank · ↑↓ pitch · SPACE drop · P pause · R restart",
    640, 702);
};
