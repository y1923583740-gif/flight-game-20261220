"use strict";
/* render.js — scene composition: world, objectives and aircraft in flight;
   the title / mission-board screen; pause veil; and the debrief scorecard. */

FG.drawGoldRing = function drawGoldRing(ctx, plane, obj, isNext, t) {
  const s = FG.projectPoint(plane, obj.x, obj.y, obj.altFt);
  if (!s) return;
  const r = Math.max(14, obj.radiusM * s.scale);
  if (s.x < -r * 2 || s.x > 1280 + r * 2 || s.y < -r * 2 || s.y > 720 + r * 2) return;
  const pulse = isNext ? 1 + Math.sin(t * 5) * 0.045 : 1;
  /* glow halo, thick gold torus, bright inner rim, sparkle studs */
  const halo = ctx.createRadialGradient(s.x, s.y, r * 0.6, s.x, s.y, r * 1.45);
  halo.addColorStop(0, "rgba(255,190,40,0)");
  halo.addColorStop(0.78, isNext ? "rgba(255,190,40,.5)" : "rgba(255,190,40,.18)");
  halo.addColorStop(1, "rgba(255,190,40,0)");
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(s.x, s.y, r * 1.45 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = isNext || obj.done ? 1 : 0.5;
  ctx.strokeStyle = obj.done ? "#5df08a" : "#ffb02e";
  ctx.lineWidth = Math.max(7, r * 0.17);
  ctx.beginPath(); ctx.arc(s.x, s.y, r * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#fff3c4"; ctx.lineWidth = Math.max(2.5, r * 0.055);
  ctx.beginPath(); ctx.arc(s.x, s.y, r * pulse - Math.max(5, r * 0.1), 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 8; i++) {
    const a = t * 1.6 + i * Math.PI / 4;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * r * pulse, s.y + Math.sin(a) * r * pulse,
      Math.max(2.5, r * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (isNext && r > 42) {
    ctx.fillStyle = "#ffffff"; ctx.font = "900 " + Math.round(Math.min(54, r * 0.42)) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 8;
    ctx.fillText(String(obj.n), s.x, s.y + Math.min(54, r * 0.42) * 0.36);
    ctx.shadowBlur = 0;
  }
};

FG.drawDropTarget = function drawDropTarget(ctx, plane, obj, isNext, t) {
  const s = FG.projectPoint(plane, obj.x, obj.y, obj.altFt);
  if (!s) return;
  const r = Math.max(16, obj.radiusM * s.scale);
  ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1, 0.34);
  ctx.strokeStyle = obj.done ? "#5df08a" : "#ffd76a";
  ctx.lineWidth = Math.max(6, r * 0.1) / 0.34 * 0.34 + 5;
  for (const frac of [1, 0.66, 0.34]) {
    ctx.beginPath(); ctx.arc(0, 0, r * frac, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = isNext ? "rgba(255,176,46,.35)" : "rgba(255,215,106,.18)";
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  /* light pillar so the circle reads from altitude */
  const grad = ctx.createLinearGradient(0, s.y - 260, 0, s.y);
  grad.addColorStop(0, "rgba(255,215,106,0)"); grad.addColorStop(1, "rgba(255,215,106,.5)");
  ctx.fillStyle = grad;
  ctx.fillRect(s.x - Math.max(4, r * 0.09), s.y - 260, Math.max(8, r * 0.18), 260);
  if (isNext) {
    ctx.fillStyle = "#fff"; ctx.font = "900 40px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,.65)"; ctx.shadowBlur = 8;
    ctx.fillText("DROP " + obj.n, s.x, s.y - 278 + Math.sin(t * 4) * 5);
    ctx.shadowBlur = 0;
  }
};

FG.drawFlightScene = function drawFlightScene(ctx, state, t) {
  const mission = FG.MISSIONS[state.missionIndex];
  FG.drawSkyAndPeaks(ctx, state.plane, mission.storm);
  FG.drawValleyFloor(ctx, state.plane, mission.storm, t);
  FG.drawRunway(ctx, state.plane);
  const next = FG.currentObjective(state);
  /* far objectives first so the next one paints on top */
  const ordered = [...state.objectives].sort((a, b) =>
    FG.objectiveDistanceM(state.plane, b) - FG.objectiveDistanceM(state.plane, a));
  for (const obj of ordered) {
    if (obj.kind === "ring") FG.drawGoldRing(ctx, state.plane, obj, obj === next, t);
    if (obj.kind === "drop") FG.drawDropTarget(ctx, state.plane, obj, obj === next, t);
  }
  for (const sack of state.sacks) {
    const s = FG.projectPoint(state.plane, sack.x, sack.y, sack.altFt);
    if (!s) continue;
    const w = Math.max(6, 16 * s.scale);
    ctx.fillStyle = "#b98a4e";
    ctx.beginPath(); ctx.roundRect(s.x - w / 2, s.y - w / 2, w, w * 1.25, w * 0.3); ctx.fill();
    ctx.strokeStyle = "#7a5426"; ctx.lineWidth = 2; ctx.stroke();
  }
  /* speed streaks at the frame edges when fast */
  if (state.plane.speedKt > 150) {
    ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const y = (i * 173 + t * 1400) % 720;
      const x = i % 2 ? 30 + (i * 37) % 120 : 1130 + (i * 41) % 120;
      ctx.moveTo(x, y); ctx.lineTo(x, y + 64);
    }
    ctx.stroke();
  }
  FG.drawAircraft(ctx, state.plane, t);
  FG.drawHud(ctx, state, t);
};

FG.drawTitleScreen = function drawTitleScreen(ctx, state, t) {
  FG.drawSkyAndPeaks(ctx, state.plane, false);
  FG.drawValleyFloor(ctx, state.plane, false, t);
  FG.drawRunway(ctx, state.plane);
  const demo = { kind: "ring", n: 3, x: state.plane.x, y: state.plane.y + 1500, altFt: state.plane.altFt, radiusM: 95, done: false };
  FG.drawGoldRing(ctx, state.plane, demo, true, t);
  FG.drawAircraft(ctx, state.plane, t, { x: 975, y: 565, scale: 0.8 });

  ctx.fillStyle = "rgba(8,18,34,.72)";
  ctx.beginPath(); ctx.roundRect(34, 30, 640, 660, 26); ctx.fill();
  ctx.strokeStyle = "rgba(140,220,255,.8)"; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffb02e"; ctx.font = "900 76px system-ui, sans-serif";
  ctx.fillText("EMBERWING", 66, 122);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText("RIDGE & RIVER", 68, 172);
  ctx.fillStyle = "#cfe9ff"; ctx.font = "600 24px system-ui, sans-serif";
  ctx.fillText("Three sorties over one wild valley.", 68, 212);

  FG.MISSIONS.forEach((m, i) => {
    const y = 238 + i * 104;
    const chosen = i === state.missionIndex;
    ctx.fillStyle = chosen ? "rgba(255,176,46,.92)" : "rgba(255,255,255,.13)";
    ctx.beginPath(); ctx.roundRect(62, y, 584, 90, 16); ctx.fill();
    ctx.strokeStyle = chosen ? "#fff3c4" : "rgba(255,255,255,.4)"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = chosen ? "#3a2400" : "#ffffff";
    ctx.font = "900 34px system-ui, sans-serif";
    ctx.fillText((i + 1) + "  " + m.name, 86, y + 42);
    ctx.font = "700 23px system-ui, sans-serif";
    ctx.fillStyle = chosen ? "#5a3c00" : "#ffd76a";
    ctx.fillText(m.tag, 86, y + 74);
  });

  ctx.fillStyle = "#ffffff"; ctx.font = "700 25px system-ui, sans-serif";
  ctx.fillText("W/S throttle · ← → bank · ↑ ↓ pitch · mouse stick", 68, 584);
  ctx.fillText("SPACE drop mail · P pause · R restart · M mute", 68, 620);
  ctx.fillStyle = "#5df08a"; ctx.font = "900 33px system-ui, sans-serif";
  ctx.fillText("ENTER or click a mission — fly!", 68, 668);
};

FG.drawDebriefScreen = function drawDebriefScreen(ctx, state, t) {
  FG.drawFlightScene(ctx, state, t);
  ctx.fillStyle = "rgba(6,14,28,.66)"; ctx.fillRect(0, 0, 1280, 720);
  const won = state.outcome === "won";
  const grade = FG.gradeSortie(state, won);
  ctx.fillStyle = "rgba(10,24,44,.94)";
  ctx.beginPath(); ctx.roundRect(290, 70, 700, 580, 28); ctx.fill();
  ctx.strokeStyle = won ? "#ffb02e" : "#ff5c39"; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = won ? "#ffd76a" : "#ff8a70"; ctx.font = "900 62px system-ui, sans-serif";
  ctx.fillText(won ? "SORTIE COMPLETE" : "SORTIE LOST", 640, 158);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 32px system-ui, sans-serif";
  ctx.fillText(FG.MISSIONS[state.missionIndex].name + " — " + grade.title, 640, 206);
  /* giant grade letter in a laurel ring */
  ctx.strokeStyle = "#ffb02e"; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(640, 318, 82, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffb02e"; ctx.font = "900 128px system-ui, sans-serif";
  ctx.fillText(grade.letter, 640, 364);
  const rows = [
    ["Objectives", FG.objectivesDone(state) + " / " + state.objectives.length],
    ["Flight score", state.score.toLocaleString("en-US")],
    ["Fuel left", Math.round(state.plane.fuel) + "%"],
    ["Hull left", Math.round(state.plane.hull) + "%"],
    ["Time", Math.floor(state.timeSec / 60) + ":" + String(Math.floor(state.timeSec % 60)).padStart(2, "0")],
    ["FINAL SCORE", (state.finalScore || state.score).toLocaleString("en-US")]
  ];
  rows.forEach(([label, value], i) => {
    const y = 472 + i * 0; /* two-column grid below the grade */
    const col = i % 3, row = Math.floor(i / 3);
    const x = 400 + col * 240, yy = 458 + row * 72;
    void y;
    ctx.fillStyle = "#7fd8ff"; ctx.font = "800 22px system-ui, sans-serif";
    ctx.fillText(label.toUpperCase(), x, yy);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 38px system-ui, sans-serif";
    ctx.fillText(value, x, yy + 42);
  });
  ctx.fillStyle = "#5df08a"; ctx.font = "900 34px system-ui, sans-serif";
  ctx.fillText("ENTER fly again · ESC mission board", 640, 626);
};

FG.drawPauseVeil = function drawPauseVeil(ctx) {
  ctx.fillStyle = "rgba(6,14,28,.62)"; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff"; ctx.font = "900 84px system-ui, sans-serif";
  ctx.fillText("PAUSED", 640, 340);
  ctx.fillStyle = "#cfe9ff"; ctx.font = "700 32px system-ui, sans-serif";
  ctx.fillText("P resume · R restart sortie · ESC mission board", 640, 404);
};
