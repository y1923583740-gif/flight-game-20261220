"use strict";
/* aircraft.js — the Emberwing bush plane: flight model (throttle, pitch,
   banked turns, stall, fuel burn, hull damage) and its chase-view portrait. */

FG.newPlane = function newPlane(start) {
  return {
    x: start.x, y: start.y, altFt: start.altFt, heading: start.heading,
    speedKt: start.speedKt, pitch: 0, roll: 0, throttle: start.throttle,
    fuel: 100, hull: 100, vyFpm: 0, stalled: false, onGround: false
  };
};

/* One physics tick. input: {pitch -1..1, roll -1..1, throttleDelta, windKt}. */
FG.stepFlight = function stepFlight(plane, input, dt) {
  const authority = Math.min(1, plane.speedKt / 95);       /* controls bite with speed */
  plane.roll += ((input.roll * 52) - plane.roll) * Math.min(1, dt * 3.4);
  plane.pitch += ((input.pitch * 12) - plane.pitch) * Math.min(1, dt * 2.6);
  plane.throttle = Math.max(0, Math.min(1, plane.throttle + input.throttleDelta * dt * 0.55));

  /* Coordinated turn: bank angle makes the heading swing, faster when slow. */
  const turnRate = Math.tan(plane.roll * Math.PI / 180) * 1091 / Math.max(45, plane.speedKt);
  plane.heading = (plane.heading + turnRate * authority * dt + 360) % 360;

  /* Energy: engine pushes, drag and climbing bleed speed, diving gains it. */
  const thrust = plane.fuel > 0 ? plane.throttle * 46 : 0;  /* dry tank: glider rules */
  const drag = 0.0016 * plane.speedKt * plane.speedKt + Math.abs(plane.roll) * 0.05;
  plane.speedKt += (thrust - drag - plane.pitch * 1.15) * dt;
  plane.speedKt = Math.max(28, Math.min(215, plane.speedKt));

  plane.stalled = plane.speedKt < 58 && !plane.onGround;
  /* Pitch, excess speed and throttle all trade against altitude: chop the
     throttle on final and she settles; firewall it and she climbs away. */
  let climbFpm = (plane.pitch * 82 + (plane.speedKt - 92) * 9
                + (plane.throttle - 0.5) * 430) * authority;
  if (plane.stalled) climbFpm = -1250;                      /* nose drops, wing quits */
  plane.vyFpm += (climbFpm - plane.vyFpm) * Math.min(1, dt * 2.2);
  plane.altFt += plane.vyFpm * dt / 60;

  const ms = plane.speedKt * 0.5144;
  const hdg = plane.heading * Math.PI / 180;
  plane.x += Math.sin(hdg) * ms * dt + (input.windKt || 0) * 0.5144 * dt;
  plane.y += Math.cos(hdg) * ms * dt;
  plane.fuel = Math.max(0, plane.fuel - dt * (0.16 + plane.throttle * 0.55));
  return plane;
};

/* The hero portrait: a big cream-and-ember bush plane from chase view,
   banking with the roll, prop disc spinning, nav lights lit. */
FG.drawAircraft = function drawAircraft(ctx, plane, t, opts) {
  const o = opts || {};
  const cx = o.x != null ? o.x : 640;
  const cy = (o.y != null ? o.y : 545) + plane.pitch * 1.6 + Math.sin(t * 7) * 1.6;
  const s = o.scale || 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * Math.PI / 180 * 0.92);
  ctx.scale(s, s);

  /* soft shadow blob far below sells the altitude */
  ctx.fillStyle = "rgba(20,40,20,.28)";
  ctx.beginPath(); ctx.ellipse(0, 118, 240, 26, 0, 0, Math.PI * 2); ctx.fill();

  const wing = (side) => {
    const g = ctx.createLinearGradient(0, -30, side * 300, 30);
    g.addColorStop(0, "#f6ead2"); g.addColorStop(0.72, "#f2d492"); g.addColorStop(1, "#e4572e");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(side * 26, -34);
    ctx.lineTo(side * 292, -6);            /* leading edge to the tip */
    ctx.quadraticCurveTo(side * 308, 4, side * 292, 20);
    ctx.lineTo(side * 30, 44);             /* trailing edge back in */
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(90,40,20,.45)"; ctx.lineWidth = 3; ctx.stroke();
    /* ember tip band + aileron hinge line */
    ctx.fillStyle = "#e4572e";
    ctx.beginPath();
    ctx.moveTo(side * 238, -13); ctx.lineTo(side * 292, -6);
    ctx.quadraticCurveTo(side * 308, 4, side * 292, 20); ctx.lineTo(side * 238, 27);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(90,40,20,.5)"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(side * 120, 2); ctx.lineTo(side * 286, 12); ctx.stroke();
    /* roundel */
    ctx.fillStyle = "#17617a";
    ctx.beginPath(); ctx.arc(side * 185, 8, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath(); ctx.arc(side * 185, 8, 10, 0, Math.PI * 2); ctx.fill();
  };
  wing(-1); wing(1);

  /* fuselage tapering away to the nose */
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, "#d9c9a8"); body.addColorStop(0.5, "#fdf6e0"); body.addColorStop(1, "#cbb488");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-44, 66);
  ctx.quadraticCurveTo(-40, -30, -17, -118);
  ctx.quadraticCurveTo(0, -140, 17, -118);
  ctx.quadraticCurveTo(40, -30, 44, 66);
  ctx.quadraticCurveTo(0, 86, -44, 66);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,40,20,.4)"; ctx.lineWidth = 3; ctx.stroke();

  /* ember cheatline down both flanks */
  ctx.fillStyle = "#e4572e";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 40, 58); ctx.quadraticCurveTo(side * 34, -24, side * 15, -104);
    ctx.lineTo(side * 24, -100); ctx.quadraticCurveTo(side * 42, -20, side * 45, 52);
    ctx.closePath(); ctx.fill();
  }

  /* glass canopy with a sky reflection streak */
  const glass = ctx.createLinearGradient(0, -112, 0, -28);
  glass.addColorStop(0, "#bfe9ff"); glass.addColorStop(0.55, "#2e7fa8"); glass.addColorStop(1, "#174a66");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-24, -30);
  ctx.quadraticCurveTo(-26, -92, 0, -112);
  ctx.quadraticCurveTo(26, -92, 24, -30);
  ctx.quadraticCurveTo(0, -18, -24, -30);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#5a3a22"; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.beginPath(); ctx.ellipse(-9, -78, 6, 26, 0.25, 0, Math.PI * 2); ctx.fill();

  /* spinning prop disc at the far nose */
  ctx.save(); ctx.translate(0, -128);
  ctx.fillStyle = "rgba(40,40,48,.30)";
  ctx.beginPath(); ctx.ellipse(0, 0, 74, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(30,30,38,.55)"; ctx.lineWidth = 5;
  const blade = t * 46;
  for (let i = 0; i < 3; i++) {
    const a = blade + i * Math.PI * 2 / 3;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 72, Math.sin(a) * 14); ctx.stroke();
  }
  ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  /* tall ember tail fin + tailplane, closest to camera */
  ctx.fillStyle = "#e4572e";
  ctx.beginPath();
  ctx.moveTo(-9, 78); ctx.lineTo(-7, -6); ctx.quadraticCurveTo(0, -26, 8, -6);
  ctx.lineTo(10, 78); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,40,20,.5)"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#ffd76a";
  ctx.beginPath(); ctx.arc(0, 26, 9, 0, Math.PI * 2); ctx.fill();
  const tail = ctx.createLinearGradient(-150, 0, 150, 0);
  tail.addColorStop(0, "#e4572e"); tail.addColorStop(0.5, "#f6ead2"); tail.addColorStop(1, "#e4572e");
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(-148, 74); ctx.lineTo(-30, 52); ctx.lineTo(30, 52); ctx.lineTo(148, 74);
  ctx.lineTo(138, 94); ctx.lineTo(-138, 94); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,40,20,.45)"; ctx.lineWidth = 3; ctx.stroke();

  /* fixed gear legs and fat tundra tyres */
  ctx.strokeStyle = "#4a4a52"; ctx.lineWidth = 8; ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 34, 52); ctx.lineTo(side * 66, 104); ctx.stroke();
    ctx.fillStyle = "#22242a";
    ctx.beginPath(); ctx.ellipse(side * 70, 112, 17, 23, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#9aa3ad";
    ctx.beginPath(); ctx.arc(side * 70, 112, 7, 0, Math.PI * 2); ctx.fill();
  }

  /* lit nav lights: red left, green right, strobing tail */
  const glow = (x, y, color, r) => {
    const gr = ctx.createRadialGradient(x, y, 1, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  glow(-300, 6, "rgba(255,60,50,.95)", 34);
  glow(300, 6, "rgba(60,255,130,.95)", 34);
  if (Math.sin(t * 6) > 0.72) glow(0, 92, "rgba(255,255,255,.95)", 30);
  ctx.restore();
};
