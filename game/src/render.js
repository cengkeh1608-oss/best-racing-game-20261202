// render.js — canvas drawing: harbour backdrop, asphalt with kerbs and brake
// markers, chequered start/finish, distinct car silhouettes, drift smoke and
// scrape sparks, rain and lightning, plus a HUD that keeps the road clear:
// lap counter, live position, speed, nitro meter, standings and minimap.

import { LAP_WEATHER, TOTAL_LAPS, sectorAt, worldBounds } from "./track.js";
import { carSpeedKmh, rankCars } from "./cars.js";

export const VIEW_W = 1280;
export const VIEW_H = 720;

function drawCarShape(ctx, car) {
  const { color, accent, shape } = car.def;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(2, 4, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#14181d";
  for (const [wx, wy] of [[11, -10], [11, 10], [-11, -10], [-11, 10]]) ctx.fillRect(wx - 4, wy - 3, 8, 6);
  ctx.fillStyle = color;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (shape === "wedge") {
    ctx.moveTo(20, 0); ctx.lineTo(8, -9); ctx.lineTo(-14, -8); ctx.lineTo(-18, 0); ctx.lineTo(-14, 8); ctx.lineTo(8, 9); ctx.closePath();
  } else if (shape === "coupe") {
    ctx.moveTo(18, -5); ctx.quadraticCurveTo(20, 0, 18, 5); ctx.lineTo(-8, 9); ctx.lineTo(-17, 5); ctx.lineTo(-17, -5); ctx.lineTo(-8, -9); ctx.closePath();
  } else if (shape === "buggy") {
    ctx.rect(-16, -7, 30, 14);
    ctx.moveTo(14, -7); ctx.lineTo(20, 0); ctx.lineTo(14, 7);
  } else {
    ctx.rect(-18, -9, 36, 18);
  }
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(-6, -5, 12, 10);
  ctx.fillStyle = "#dff3ff";
  ctx.fillRect(4, -4, 5, 8);
  ctx.fillStyle = accent;
  ctx.fillRect(-19, -8, 3, 16);
  ctx.restore();
}

function drawTrack(ctx, track, cam) {
  const m = track.count;
  // Water harbour on the south-east, grass elsewhere.
  ctx.fillStyle = "#2e7d46";
  ctx.fillRect(cam.x - VIEW_W, cam.y - VIEW_H, VIEW_W * 2, VIEW_H * 2);
  ctx.fillStyle = "#1d5f8a";
  ctx.beginPath();
  ctx.moveTo(1500, 1500); ctx.lineTo(2400, 1500); ctx.lineTo(2400, 700); ctx.lineTo(2050, 850); ctx.lineTo(1850, 1200); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(1650 + i * 130, 1450 - i * 90);
    ctx.lineTo(1780 + i * 130, 1450 - i * 90);
    ctx.stroke();
  }

  const path = (offset) => {
    ctx.beginPath();
    for (let i = 0; i <= m; i++) {
      const s = track.samples[i % m];
      const x = s.x + s.nx * offset, y = s.y + s.ny * offset;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
  };
  // Kerbs: alternating red/white bands at tight corners.
  for (let i = 0; i < m; i += 2) {
    const s = track.samples[i];
    if (s.curve < 0.35) continue;
    ctx.strokeStyle = (Math.floor(i / 6) % 2 === 0) ? "#e23b3b" : "#f4f4f4";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(s.x + s.nx * (track.halfWidth + 4), s.y + s.ny * (track.halfWidth + 4));
    const s2 = track.samples[(i + 2) % m];
    ctx.lineTo(s2.x + s2.nx * (track.halfWidth + 4), s2.y + s2.ny * (track.halfWidth + 4));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x - s.nx * (track.halfWidth + 4), s.y - s.ny * (track.halfWidth + 4));
    ctx.lineTo(s2.x - s2.nx * (track.halfWidth + 4), s2.y - s2.ny * (track.halfWidth + 4));
    ctx.stroke();
  }
  ctx.strokeStyle = "#39424e";
  ctx.lineWidth = track.width + 14;
  ctx.lineJoin = "round";
  path(0); ctx.stroke();
  ctx.strokeStyle = "#4a5563";
  ctx.lineWidth = track.width;
  path(0); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 22]);
  path(0); ctx.stroke();
  ctx.setLineDash([]);

  // Brake markers before the two hairpins: 100 / 50 boards reward early braking.
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 15px Trebuchet MS, Arial";
  ctx.textAlign = "center";
  for (const frac of [0.155, 0.175, 0.55, 0.57]) {
    const i = Math.floor(frac * m);
    const s = track.samples[i];
    const x = s.x + s.nx * (track.halfWidth + 22), y = s.y + s.ny * (track.halfWidth + 22);
    ctx.fillRect(x - 13, y - 10, 26, 20);
    ctx.fillStyle = "#14202c";
    ctx.fillText(frac === 0.155 || frac === 0.55 ? "100" : "50", x, y + 5);
    ctx.fillStyle = "#ffd23f";
  }

  // Chequered start/finish line + gantry: the finish line that means something.
  const s0 = track.samples[0];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(s0.angle);
  const sq = 12;
  for (let r = 0; r < 2; r++) {
    for (let c = -6; c < 6; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#f5f5f5" : "#151515";
      ctx.fillRect(r * sq - sq, c * sq, sq, sq);
    }
  }
  ctx.fillStyle = "#20303f";
  ctx.fillRect(-8, -track.halfWidth - 34, 16, 14);
  ctx.fillRect(-8, track.halfWidth + 20, 16, 14);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 17px Trebuchet MS, Arial";
  ctx.fillText("STORMFRONT", 0, -track.halfWidth - 38);
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.55;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, state, cam) {
  const weather = LAP_WEATHER[Math.min(state.player.lap, TOTAL_LAPS) - 1];
  if (!weather.rain) return;
  ctx.strokeStyle = "rgba(190,225,255,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = cam.x + ((i * 173 + state.time * 620) % VIEW_W);
    const y = cam.y + ((i * 289 + state.time * 900) % VIEW_H);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
  }
  ctx.stroke();
  if (weather.gust && Math.sin(state.time * 0.7) > 0.93) {
    ctx.fillStyle = "rgba(240,248,255,0.22)";
    ctx.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(8,20,32,0.82)";
  ctx.strokeStyle = "rgba(140,200,255,0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}

function drawHud(ctx, state) {
  const p = state.player;
  const ranked = rankCars(state.cars);
  const pos = ranked.indexOf(p) + 1;
  const weather = LAP_WEATHER[Math.min(p.lap, TOTAL_LAPS) - 1];
  ctx.textAlign = "left";

  panel(ctx, 14, 14, 300, 140);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 34px Trebuchet MS, Arial";
  ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 28, 52);
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "bold 26px Trebuchet MS, Arial";
  ctx.fillText(`POS ${pos}/8`, 28, 86);
  ctx.font = "16px Trebuchet MS, Arial";
  ctx.fillStyle = "#9fc6e8";
  const t = state.raceTime;
  ctx.fillText(`TIME ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}.${Math.floor((t % 1) * 10)}`, 150, 86);
  ctx.fillText(sectorAt(p.sampleIdx / state.track.count), 28, 112);
  ctx.fillStyle = weather.rain ? "#7fd0ff" : "#ffe9a3";
  ctx.font = "bold 16px Trebuchet MS, Arial";
  ctx.fillText(weather.label, 28, 134);

  panel(ctx, VIEW_W - 314, 14, 300, 118);
  ctx.textAlign = "right";
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "bold 44px Trebuchet MS, Arial";
  ctx.fillText(`${carSpeedKmh(p)}`, VIEW_W - 96, 62);
  ctx.font = "bold 18px Trebuchet MS, Arial";
  ctx.fillStyle = "#9fc6e8";
  ctx.fillText("km/h", VIEW_W - 28, 62);
  ctx.textAlign = "left";
  ctx.fillStyle = "#20303f";
  ctx.fillRect(VIEW_W - 296, 78, 264, 16);
  ctx.fillStyle = p.nitro > 55 ? "#ff5964" : "#35a7ff";
  ctx.fillRect(VIEW_W - 296, 78, 264 * (p.nitro / 100), 16);
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "bold 13px Trebuchet MS, Arial";
  ctx.fillText(p.boosting ? "NITRO BOOST!" : p.drifting ? `DRIFT CHAIN ${p.driftChain.toFixed(1)}s` : "NITRO — drift to charge", VIEW_W - 296, 112);

  // Standings, small and off the road.
  panel(ctx, 14, VIEW_H - 196, 196, 182);
  ctx.font = "bold 14px Trebuchet MS, Arial";
  ranked.forEach((car, i) => {
    ctx.fillStyle = car === p ? "#ffd23f" : "#cfe7ff";
    ctx.fillText(`${i + 1}  ${car.def.name}`, 26, VIEW_H - 168 + i * 21);
    ctx.fillStyle = car.def.color;
    ctx.fillRect(150, VIEW_H - 179 + i * 21, 16, 9);
  });

  drawMinimap(ctx, state, ranked);

  if (p.offTrack) {
    ctx.fillStyle = "#ffb35c";
    ctx.font = "bold 20px Trebuchet MS, Arial";
    ctx.textAlign = "center";
    ctx.fillText("OFF TRACK — runoff is slow!", VIEW_W / 2, 44);
  }
  if (p.lapFlash && state.raceTime - p.lapFlash < 2.2 && !p.finished) {
    ctx.fillStyle = "#ffd23f";
    ctx.font = "bold 40px Trebuchet MS, Arial";
    ctx.textAlign = "center";
    ctx.fillText(p.lap === TOTAL_LAPS ? "FINAL LAP — STORM!" : `LAP ${p.lap}`, VIEW_W / 2, 110);
  }
}

function drawMinimap(ctx, state, ranked) {
  const b = worldBounds(state.track);
  const w = 190, h = 150, x0 = VIEW_W - w - 14, y0 = VIEW_H - h - 14;
  panel(ctx, x0, y0, w, h);
  const sx = (x) => x0 + 10 + (x - b.minX) / (b.maxX - b.minX) * (w - 20);
  const sy = (y) => y0 + 10 + (y - b.minY) / (b.maxY - b.minY) * (h - 20);
  ctx.strokeStyle = "#8fb8d8";
  ctx.lineWidth = 5;
  ctx.beginPath();
  state.track.samples.forEach((s, i) => { if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y)); });
  ctx.closePath(); ctx.stroke();
  for (const car of ranked) {
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(sx(car.x), sy(car.y), car === state.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "bold 12px Trebuchet MS, Arial";
  ctx.textAlign = "left";
  ctx.fillText("STORMFRONT CIRCUIT", x0 + 10, y0 + 16);
}

export function render(ctx, state) {
  const p = state.player;
  const lookX = p.x + Math.cos(p.heading) * 90;
  const lookY = p.y + Math.sin(p.heading) * 90;
  const cam = { x: lookX - VIEW_W / 2, y: lookY - VIEW_H / 2 };
  if (state.screen === "title") { cam.x = 120; cam.y = 240; }
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, state.track, cam);
  // Skid marks under the cars.
  ctx.strokeStyle = "rgba(20,20,20,0.5)";
  ctx.lineWidth = 4;
  for (const s of state.skids) {
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
  }
  for (const car of state.cars) drawCarShape(ctx, car);
  drawParticles(ctx, state.particles);
  ctx.restore();
  drawRain(ctx, state, { x: 0, y: 0 });

  if (state.screen === "title") drawTitle(ctx, state);
  else if (state.screen === "countdown") {
    drawHud(ctx, state);
    panel(ctx, VIEW_W / 2 - 320, 18, 640, 64);
    ctx.fillStyle = "#ffd23f";
    ctx.font = "bold 34px Trebuchet MS, Arial";
    ctx.textAlign = "center";
    ctx.fillText("TEMPEST GP — STORMFRONT CIRCUIT", VIEW_W / 2, 60);
    ctx.font = "bold 110px Trebuchet MS, Arial";
    ctx.textAlign = "center";
    const n = Math.ceil(3 - state.countdown);
    ctx.fillText(state.countdown >= 3 ? "GO!" : String(Math.max(1, n)), VIEW_W / 2, VIEW_H / 2);
  } else if (state.screen === "racing" || state.screen === "paused") {
    drawHud(ctx, state);
    if (state.screen === "paused") {
      ctx.fillStyle = "rgba(5,12,20,0.6)";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = "#eaf4ff";
      ctx.font = "bold 54px Trebuchet MS, Arial";
      ctx.textAlign = "center";
      ctx.fillText("PAUSED — P to resume", VIEW_W / 2, VIEW_H / 2);
    }
  } else if (state.screen === "finished") {
    drawHud(ctx, state);
    drawPodium(ctx, state);
  }
}

function drawTitle(ctx, state) {
  panel(ctx, 40, 36, 560, 300);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 58px Trebuchet MS, Arial";
  ctx.fillText("TEMPEST GP", 64, 104);
  ctx.fillStyle = "#eaf4ff";
  ctx.font = "bold 21px Trebuchet MS, Arial";
  ctx.fillText("Stormfront Circuit · 3 laps · 8 cars", 64, 140);
  ctx.font = "17px Trebuchet MS, Arial";
  ctx.fillStyle = "#cfe7ff";
  ctx.fillText("Lap 1 dry. Lap 2 rain slicks the hairpins.", 64, 176);
  ctx.fillText("Lap 3: storm gusts shove you on the bridge.", 64, 202);
  ctx.fillText("Drift (SPACE) to charge nitro. Brake at the", 64, 232);
  ctx.fillText("100 / 50 boards — early braking wins corners.", 64, 258);
  ctx.fillStyle = "#7fd0ff";
  ctx.font = "bold 19px Trebuchet MS, Arial";
  ctx.fillText("ENTER or click START RACE", 64, 300);
  ctx.fillStyle = "#35a7ff";
  ctx.beginPath(); ctx.roundRect(64, 312, 0, 0, 4); ctx.fill();
  ctx.fillStyle = "#174a73";
  ctx.beginPath(); ctx.roundRect(380, 262, 190, 52, 10); ctx.fill();
  ctx.strokeStyle = "#7fd0ff"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px Trebuchet MS, Arial";
  ctx.textAlign = "center";
  ctx.fillText("START RACE", 475, 296);
  ctx.textAlign = "left";
}

function drawPodium(ctx, state) {
  const ranked = rankCars(state.cars);
  const pos = ranked.indexOf(state.player) + 1;
  panel(ctx, VIEW_W / 2 - 330, 90, 660, 470);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "bold 44px Trebuchet MS, Arial";
  ctx.fillText(pos === 1 ? "🏆 YOU WIN THE TEMPEST GP!" : `FINISHED P${pos} OF 8`, VIEW_W / 2, 152);
  ctx.font = "bold 19px Trebuchet MS, Arial";
  ctx.fillStyle = "#eaf4ff";
  ranked.forEach((car, i) => {
    const y = 205 + i * 36;
    ctx.fillStyle = car === state.player ? "#ffd23f" : "#cfe7ff";
    const time = car.finished ? `${Math.floor(car.finishTime / 60)}:${String(Math.floor(car.finishTime % 60)).padStart(2, "0")}.${Math.floor((car.finishTime % 1) * 10)}` : "DNF";
    ctx.fillText(`${i + 1}.  ${car.def.driver}  (${car.def.name})   ${time}`, VIEW_W / 2, y);
  });
  ctx.fillStyle = "#7fd0ff";
  ctx.font = "bold 19px Trebuchet MS, Arial";
  ctx.fillText("R — race again", VIEW_W / 2, 530);
}
