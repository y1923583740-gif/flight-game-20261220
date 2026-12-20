"use strict";
/* main.js — EMBERWING game shell: state machine (title / flying / paused /
   debrief), keyboard + mouse-stick input, the frame loop, deterministic
   screenshot poses (?shot=cover|landing|title|debrief) and a debug readout. */

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");

const state = {
  screen: "title",            /* title | fly | pause | debrief */
  missionIndex: 0,
  plane: FG.newPlane(FG.MISSIONS[0].start),
  objectives: FG.buildObjectives("rings"),
  sacks: [], sacksLeft: 0,
  score: 0, finalScore: 0, timeSec: 0,
  flash: "", flashT: 0, outcome: null,
  mouseStick: false, mouseRoll: 0, mousePitch: 0
};
const keys = new Set();
let lastHornAt = 0;

function startMission(index) {
  state.missionIndex = index;
  const mission = FG.MISSIONS[index];
  state.plane = FG.newPlane(mission.start);
  state.objectives = FG.buildObjectives(mission.id);
  state.sacks = [];
  state.sacksLeft = mission.id === "cargo" ? 7 : 0;
  state.score = 0; state.finalScore = 0; state.timeSec = 0;
  state.flash = mission.tag; state.flashT = 2.6;
  state.outcome = null;
  state.screen = "fly";
  FG.Audio.ensureEngineAudio();
}

function endSortie(won, reason) {
  state.outcome = won ? "won" : "lost";
  state.endReason = reason || "";
  FG.gradeSortie(state, won);
  state.screen = "debrief";
  if (won) FG.Audio.fanfare(); else FG.Audio.crashNoise();
}

function readInput(dt) {
  const input = { pitch: 0, roll: 0, throttleDelta: 0, windKt: 0 };
  if (keys.has("arrowleft") || keys.has("a")) input.roll -= 1;
  if (keys.has("arrowright") || keys.has("d")) input.roll += 1;
  if (keys.has("arrowup")) input.pitch += 1;
  if (keys.has("arrowdown")) input.pitch -= 1;
  if (keys.has("w") || keys.has("shift")) input.throttleDelta += 1;
  if (keys.has("s") || keys.has("control")) input.throttleDelta -= 1;
  if (state.mouseStick && input.roll === 0 && input.pitch === 0) {
    input.roll = state.mouseRoll;
    input.pitch = state.mousePitch;
  }
  if (FG.MISSIONS[state.missionIndex].storm) {
    const t = performance.now() / 1000;
    input.windKt = Math.sin(t * 0.7) * 14 + Math.sin(t * 2.3) * 7;  /* gusting crosswind */
    input.roll += Math.sin(t * 1.9) * 0.14;                          /* turbulence nudges */
  }
  void dt;
  return input;
}

function stepGame(dt, nowSec) {
  if (state.screen !== "fly") return;
  const plane = state.plane;
  if (state.flashT > 0) state.flashT -= dt;

  if (plane.onGround) {
    /* Ground roll: throttle to take off again, brake to a stop to end it. */
    const input = readInput(dt);
    plane.throttle = Math.max(0, Math.min(1, plane.throttle + input.throttleDelta * dt * 0.55));
    plane.speedKt += (plane.throttle * 40 - plane.speedKt * 0.35 - 6) * dt;
    plane.heading = (plane.heading + input.roll * 14 * dt + 360) % 360;
    const hdg = plane.heading * Math.PI / 180, ms = plane.speedKt * 0.5144;
    plane.x += Math.sin(hdg) * ms * dt; plane.y += Math.cos(hdg) * ms * dt;
    state.timeSec += dt;
    if (plane.speedKt > 82 && input.pitch > 0.3) {
      plane.onGround = false; plane.altFt += 30; plane.vyFpm = 500;
      state.flash = "AIRBORNE AGAIN"; state.flashT = 1.8;
    } else if (plane.speedKt < 4) {
      endSortie(FG.objectivesDone(state) === state.objectives.length, "rolled to a stop");
    }
    FG.Audio.updateEngineAndWind(plane, true);
    return;
  }

  FG.stepFlight(plane, readInput(dt), dt);
  const event = FG.stepMission(state, dt);
  if (event === "ring" || event === "drop-hit") FG.Audio.ringChime();
  if (event === "drop-miss") FG.Audio.thump();
  if (event === "scrape") FG.Audio.scrape();
  if (event === "landed") {
    FG.Audio.thump();
    if (FG.objectivesDone(state) === state.objectives.length) endSortie(true, "touchdown");
    else { state.flash = "DOWN SAFE — THROTTLE UP TO FLY ON"; state.flashT = 3; }
  }
  if (event === "crashed") { endSortie(false, "crashed"); return; }

  const mission = FG.MISSIONS[state.missionIndex];
  if (mission.id !== "storm" && FG.objectivesDone(state) === state.objectives.length) {
    endSortie(true, "objectives complete");
    return;
  }
  if (mission.id === "cargo" && state.sacksLeft <= 0 &&
      state.sacks.every(s => s.landed) &&
      FG.objectivesDone(state) < state.objectives.length) {
    endSortie(false, "out of mail sacks");
    return;
  }
  if (plane.stalled && nowSec - lastHornAt > 0.85) {
    FG.Audio.stallHorn(); lastHornAt = nowSec;
  }
  FG.Audio.updateEngineAndWind(plane, true);
}

function drawFrame(nowSec) {
  if (state.screen === "title") FG.drawTitleScreen(ctx, state, nowSec);
  else if (state.screen === "debrief") FG.drawDebriefScreen(ctx, state, nowSec);
  else {
    FG.drawFlightScene(ctx, state, nowSec);
    if (state.screen === "pause") FG.drawPauseVeil(ctx);
  }
}

/* ---------- input wiring ---------- */
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
  keys.add(key === " " ? "space" : key);
  FG.Audio.ensureEngineAudio();
  if (key === "m") FG.Audio.muted = !FG.Audio.muted;
  if (state.screen === "title") {
    if (key === "1" || key === "2" || key === "3") state.missionIndex = Number(key) - 1;
    if (key === "enter") startMission(state.missionIndex);
  } else if (state.screen === "fly") {
    if (key === "p") state.screen = "pause";
    if (key === "r") startMission(state.missionIndex);
    if (key === "escape") { state.screen = "title"; state.mouseStick = false; }
    if (key === " " && FG.MISSIONS[state.missionIndex].id === "cargo" && state.sacksLeft > 0) {
      FG.dropMailSack(state);
      FG.Audio.dropWhistle();
    }
  } else if (state.screen === "pause") {
    if (key === "p" || key === "enter") state.screen = "fly";
    if (key === "r") startMission(state.missionIndex);
    if (key === "escape") state.screen = "title";
  } else if (state.screen === "debrief") {
    if (key === "enter" || key === "r") startMission(state.missionIndex);
    if (key === "escape") state.screen = "title";
  }
});
window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  keys.delete(key === " " ? "space" : key);
});

canvas.addEventListener("pointerdown", (e) => {
  FG.Audio.ensureEngineAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * 1280;
  const y = (e.clientY - rect.top) / rect.height * 720;
  if (state.screen === "title") {
    for (let i = 0; i < 3; i++) {
      const cardY = 238 + i * 104;
      if (x >= 62 && x <= 646 && y >= cardY && y <= cardY + 90) { startMission(i); return; }
    }
    startMission(state.missionIndex);
    return;
  }
  if (state.screen === "debrief") { startMission(state.missionIndex); return; }
  state.mouseStick = true;   /* click the sky: mouse becomes the stick */
});
canvas.addEventListener("pointermove", (e) => {
  if (!state.mouseStick) return;
  const rect = canvas.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width * 2 - 1;
  const ny = (e.clientY - rect.top) / rect.height * 2 - 1;
  state.mouseRoll = Math.max(-1, Math.min(1, nx * 1.5));
  state.mousePitch = Math.max(-1, Math.min(1, -ny * 1.5));
});

/* ---------- deterministic screenshot poses ---------- */
function poseForScreenshot(name) {
  if (name === "cover") {
    startMission(0);
    state.objectives[0].done = true; state.objectives[1].done = true;
    Object.assign(state.plane, { x: 500, y: 2080, altFt: 3050, heading: 0,
      speedKt: 134, pitch: 4, roll: -19, throttle: 0.82, fuel: 78, hull: 92, vyFpm: 640 });
    state.score = 2450; state.timeSec = 74; state.flash = ""; state.flashT = 0;
  } else if (name === "landing") {
    startMission(2);
    Object.assign(state.plane, { x: 0, y: 3520, altFt: 990, heading: 0,
      speedKt: 84, pitch: -5, roll: 5, throttle: 0.38, fuel: 41, hull: 88, vyFpm: -460 });
    state.score = 1200; state.timeSec = 96; state.flash = ""; state.flashT = 0;
  } else if (name === "title") {
    state.screen = "title"; state.missionIndex = 0;
    Object.assign(state.plane, { x: 0, y: -900, altFt: 2650, heading: 6,
      speedKt: 121, pitch: 3, roll: -15, throttle: 0.7, fuel: 100, hull: 100 });
  } else if (name === "debrief") {
    startMission(0);
    state.objectives.forEach(o => { o.done = true; });
    Object.assign(state.plane, { x: 0, y: 8100, altFt: 4050, heading: 0,
      speedKt: 128, pitch: 2, roll: -10, throttle: 0.66, fuel: 63, hull: 91, vyFpm: 300 });
    state.score = 6850; state.timeSec = 187;
    state.outcome = "won"; FG.gradeSortie(state, true);
    state.screen = "debrief"; state.flash = ""; state.flashT = 0;
  } else {
    return false;
  }
  state.shotPose = name;      /* physics frozen; only the paint animates */
  return true;
}

/* Debug readout for automated play-testing. */
window.__debugState = function __debugState() {
  const obj = FG.currentObjective(state);
  return {
    screen: state.screen,
    mission: FG.MISSIONS[state.missionIndex].id,
    score: state.score,
    objectivesDone: FG.objectivesDone(state),
    objectivesTotal: state.objectives.length,
    nextObjective: obj ? obj.kind + " " + obj.n : null,
    fuel: Math.round(state.plane.fuel),
    hull: Math.round(state.plane.hull),
    alt: Math.round(state.plane.altFt),
    spd: Math.round(state.plane.speedKt),
    hdg: Math.round(state.plane.heading),
    x: Math.round(state.plane.x), y: Math.round(state.plane.y)
  };
};
window.__emberwingState = () => state;

const shotName = new URLSearchParams(location.search).get("shot");
if (shotName) poseForScreenshot(shotName);

let lastMs = performance.now();
function frameLoop(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  if (!state.shotPose) stepGame(dt, nowMs / 1000);
  drawFrame(nowMs / 1000);
  window.__shotReady = true;
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
