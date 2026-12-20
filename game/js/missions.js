"use strict";
/* missions.js — three sorties with different goals: thread the gold rings
   over the ridge, drop mail sacks on the town, then land through a storm.
   Owns objective placement, progress checks, scoring and the final grade. */

FG.MISSIONS = [
  {
    id: "rings", name: "RIDGE RING RUN", tag: "THREAD 8 GOLD RINGS",
    brief: "Climb the valley and spear every gold ring in order. Tight banks, honest throttle.",
    start: { x: 0, y: -2600, altFt: 2400, heading: 0, speedKt: 118, throttle: 0.72 },
    storm: false
  },
  {
    id: "cargo", name: "TOWN MAIL DROP", tag: "DROP 4 MAIL SACKS",
    brief: "Swoop low over the rooftops and press SPACE to drop a sack into each lit circle.",
    start: { x: -2600, y: -400, altFt: 1900, heading: 0, speedKt: 105, throttle: 0.62 },
    storm: false
  },
  {
    id: "storm", name: "STORM APPROACH", tag: "LAND ON RUNWAY 36",
    brief: "Gusts shove you sideways and the rain eats the view. Line up, sink gently, touch down soft.",
    start: { x: 900, y: -5200, altFt: 3200, heading: 352, speedKt: 112, throttle: 0.58 },
    storm: true
  }
];

/* Objective layouts, rebuilt fresh each sortie so restarts are clean. */
FG.buildObjectives = function buildObjectives(missionId) {
  if (missionId === "rings") {
    const pts = [[0, 300, 2500], [-700, 1500, 2750], [500, 2700, 3050], [-500, 3900, 3350],
                 [650, 5100, 3200], [-650, 6300, 3550], [350, 7500, 3850], [0, 8700, 4100]];
    return pts.map(([x, y, altFt], i) => ({ kind: "ring", n: i + 1, x, y, altFt, radiusM: 95, done: false }));
  }
  if (missionId === "cargo") {
    const pts = [[-3050, 3050], [-2250, 3650], [-2900, 4300], [-2150, 4750]];
    return pts.map(([x, y], i) => ({ kind: "drop", n: i + 1, x, y, altFt: 430, radiusM: 260, done: false }));
  }
  const rw = FG.WORLD.runway;
  return [{ kind: "land", n: 1, x: rw.x, y: rw.y - rw.length / 2 + 260, altFt: rw.altFt, radiusM: 320, done: false }];
};

FG.currentObjective = function currentObjective(state) {
  return state.objectives.find(o => !o.done) || null;
};
FG.objectivesDone = function objectivesDone(state) {
  return state.objectives.filter(o => o.done).length;
};

/* Distance in metres from the plane to an objective, altitude included. */
FG.objectiveDistanceM = function objectiveDistanceM(plane, obj) {
  const dx = obj.x - plane.x, dy = obj.y - plane.y, dz = (obj.altFt - plane.altFt) * 0.3048;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

/* Per-tick mission logic: ring threading, sack landings, touchdown verdict.
   Returns an event string ("ring", "drop-hit", "landed", "crashed", ...) or null. */
FG.stepMission = function stepMission(state, dt) {
  const plane = state.plane, obj = FG.currentObjective(state);
  state.timeSec += dt;

  /* Falling mail sacks keep their forward speed and drift down. */
  for (const sack of state.sacks) {
    if (sack.landed) continue;
    sack.x += sack.vx * dt; sack.y += sack.vy * dt;
    sack.altFt -= 620 * dt;
    if (sack.altFt <= 430) {
      sack.landed = true;
      const target = FG.currentObjective(state);
      if (target && target.kind === "drop") {
        const d = Math.hypot(sack.x - target.x, sack.y - target.y);
        if (d < target.radiusM) {
          target.done = true;
          state.score += Math.max(250, 1000 - Math.round(d));
          state.flash = "MAIL DELIVERED  +" + Math.max(250, 1000 - Math.round(d));
          state.flashT = 2.4;
          return "drop-hit";
        }
      }
      state.flash = "SACK MISSED THE CIRCLE";
      state.flashT = 2.0;
      return "drop-miss";
    }
  }

  if (obj && obj.kind === "ring") {
    const d = FG.objectiveDistanceM(plane, obj);
    if (d < obj.radiusM + 15) {
      obj.done = true;
      const centred = Math.max(0, 1 - d / (obj.radiusM + 15));
      const pts = 600 + Math.round(centred * 600);
      state.score += pts;
      state.flash = "RING " + obj.n + " THREADED  +" + pts;
      state.flashT = 2.4;
      return "ring";
    }
  }

  /* Ground contact: a landing on the strip, a belly scrape, or a crash. */
  const rw = FG.WORLD.runway;
  const groundFt = 420;
  if (plane.altFt <= groundFt + 6 && plane.vyFpm < 60) {
    const onStrip = Math.abs(plane.x - rw.x) < rw.width / 2 + 26 &&
                    Math.abs(plane.y - rw.y) < rw.length / 2;
    const aligned = Math.min(plane.heading, 360 - plane.heading) < 16;
    const gentle = plane.vyFpm > -620 && plane.speedKt < 118;
    if (onStrip && aligned && gentle) {
      plane.altFt = groundFt + 6; plane.onGround = true;
      const softness = Math.max(0, 1 + plane.vyFpm / 620);
      state.score += 800 + Math.round(softness * 700);
      state.flash = "TOUCHDOWN — GREASED IT";
      if (obj && obj.kind === "land") obj.done = true;
      return "landed";
    }
    if (plane.vyFpm > -420 && plane.speedKt < 105) {
      plane.altFt = groundFt + 6;
      plane.hull -= 26; plane.speedKt *= 0.72; plane.vyFpm = 130;   /* bounce off the dirt */
      state.flash = "ROUGH GROUND — HULL DAMAGED";
      state.flashT = 2.2;
      return plane.hull <= 0 ? "crashed" : "scrape";
    }
    return "crashed";
  }
  if (plane.hull <= 0) return "crashed";
  if (plane.fuel <= 0 && plane.altFt < groundFt + 40) return "crashed";
  return null;
};

/* Drop one mail sack from the belly hatch (cargo mission, SPACE key). */
FG.dropMailSack = function dropMailSack(state) {
  const plane = state.plane;
  const hdg = plane.heading * Math.PI / 180, ms = plane.speedKt * 0.5144;
  state.sacks.push({
    x: plane.x, y: plane.y, altFt: plane.altFt - 12,
    vx: Math.sin(hdg) * ms * 0.92, vy: Math.cos(hdg) * ms * 0.92, landed: false
  });
  state.sacksLeft -= 1;
};

/* Final grade from score, remaining fuel and hull, and the clock. */
FG.gradeSortie = function gradeSortie(state, won) {
  if (!won) return { letter: "—", title: "SORTIE LOST" };
  const total = state.score + Math.round(state.plane.fuel * 6) + Math.round(state.plane.hull * 6)
              - Math.round(state.timeSec * 4);
  state.finalScore = Math.max(0, total);
  if (total >= 8200) return { letter: "S", title: "RIDGE LEGEND" };
  if (total >= 6400) return { letter: "A", title: "VALLEY ACE" };
  if (total >= 4600) return { letter: "B", title: "STEADY HAND" };
  if (total >= 3000) return { letter: "C", title: "BROUGHT HER HOME" };
  return { letter: "D", title: "WALKED AWAY FROM IT" };
};
