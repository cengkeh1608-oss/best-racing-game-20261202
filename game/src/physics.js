// physics.js — arcade car physics with a grip model: velocity is split into
// forward and lateral parts, lateral slide is damped by grip (weather lowers
// it, drifting lowers it further and banks nitro). Off-track runoff drags,
// barriers scrape speed off. AI drives the same physics with a lookahead
// steering controller that brakes for curvature.

import { nearestSample, lateralOffset, LAP_WEATHER, TOTAL_LAPS } from "./track.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function stepCar(car, input, track, dt, raceTime) {
  const weather = LAP_WEATHER[Math.min(car.lap, TOTAL_LAPS) - 1];
  const fx = Math.cos(car.heading), fy = Math.sin(car.heading);
  let vf = car.vx * fx + car.vy * fy;              // forward speed
  let vl = -car.vx * fy + car.vy * fx;             // lateral slide
  const speed = Math.hypot(car.vx, car.vy);

  const steer = clamp(input.steer || 0, -1, 1);
  const steerAuthority = clamp(Math.abs(vf) / 60, 0, 1);
  car.heading += steer * car.steerRate * steerAuthority * dt * (vf < 0 ? -1 : 1);

  car.drifting = !!input.drift && Math.abs(vf) > 70;
  let grip = weather.grip * (car.drifting ? 0.34 : 1.0);
  if (car.drifting) {
    car.driftChain += dt;
    car.nitro = clamp(car.nitro + dt * 26, 0, 100);
  } else {
    car.driftChain = 0;
  }

  const boosting = input.nitro && car.nitro > 1;
  if (boosting) car.nitro = clamp(car.nitro - dt * 42, 0, 100);
  car.boosting = boosting;

  const throttle = input.throttle || 0;
  const top = car.topSpeed * (boosting ? 1.28 : 1);
  if (throttle > 0) vf += car.accel * (boosting ? 1.9 : 1) * throttle * dt * clamp(1 - vf / top, 0, 1);
  if (throttle < 0) vf += (vf > 4 ? -260 : -70) * dt;
  vf -= vf * 0.16 * dt;                            // rolling drag
  vl -= vl * clamp(grip * 9, 0, 1) * dt * 6;       // lateral grip kill

  car.vx = fx * vf - fy * vl;
  car.vy = fy * vf + fx * vl;

  // Storm gusts shove every car sideways on the bridge sector (samples 58-78%).
  if (weather.gust) {
    const frac = car.sampleIdx / track.count;
    if (frac > 0.58 && frac < 0.78) {
      const gust = Math.sin(raceTime * 0.9 + car.wobble * 6) * 46;
      const s = track.samples[car.sampleIdx];
      car.vx += s.nx * gust * dt;
      car.vy += s.ny * gust * dt;
      car.gust = gust;
    } else car.gust = 0;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  car.sampleIdx = nearestSample(track, car.x, car.y, car.sampleIdx);
  const lat = lateralOffset(track, car.sampleIdx, car.x, car.y);
  car.offTrack = Math.abs(lat) > track.halfWidth;
  if (car.offTrack) {
    const drag = Math.exp(-1.5 * dt);
    car.vx *= drag; car.vy *= drag;
  }
  const barrier = track.halfWidth + 26;
  car.scrape = 0;
  if (Math.abs(lat) > barrier) {
    const s = track.samples[car.sampleIdx];
    const sign = Math.sign(lat);
    car.x = s.x + s.nx * barrier * sign;
    car.y = s.y + s.ny * barrier * sign;
    car.vx *= 0.55; car.vy *= 0.55;
    car.scrape = 1;
  }

  updateProgress(car, track, raceTime);
  return speed;
}

function updateProgress(car, track, raceTime) {
  const m = track.count;
  let delta = car.sampleIdx - car.prevSampleIdx;
  if (delta > m / 2) delta -= m;
  if (delta < -m / 2) delta += m;
  car.prevSampleIdx = car.sampleIdx;
  car.progress += delta;
  const newLap = Math.min(TOTAL_LAPS, Math.floor(car.progress / m) + 1);
  if (newLap > car.lap) {
    car.lap = newLap;
    car.lapFlash = raceTime;
  }
  if (car.progress >= TOTAL_LAPS * m && !car.finished) {
    car.finished = true;
    car.finishTime = raceTime;
    car.lap = TOTAL_LAPS;
  }
}

export function aiInput(car, track, cars, leaderProgress) {
  const m = track.count;
  const speed = Math.hypot(car.vx, car.vy);
  const look = Math.round(14 + speed * 0.11);
  const targetIdx = (car.sampleIdx + look) % m;
  const t = track.samples[targetIdx];
  const lane = car.laneBias + Math.sin(car.progress * 0.004 + car.wobble * 9) * 16;
  const tx = t.x + t.nx * lane, ty = t.y + t.ny * lane;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  let diff = desired - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  // Brake for the sharpest curvature in the next stretch: early braking wins.
  let worst = 0;
  for (let k = 4; k < 46; k += 4) {
    worst = Math.max(worst, track.samples[(car.sampleIdx + k) % m].curve);
  }
  const weather = LAP_WEATHER[Math.min(car.lap, TOTAL_LAPS) - 1];
  let targetSpeed = car.topSpeed * clamp(1.15 - worst * (2.4 - car.def.aggression * 0.5), 0.34, 1) * (0.86 + weather.grip * 0.14);
  // Mild catch-up cap keeps the whole field close for a whole race.
  const gap = leaderProgress - car.progress;
  targetSpeed *= clamp(1 + gap * 0.00045, 0.94, 1.10);

  const input = { steer: clamp(diff * 2.4, -1, 1), throttle: 1, drift: false, nitro: false };
  if (speed > targetSpeed * 1.04) input.throttle = -1;
  else if (speed > targetSpeed * 0.97) input.throttle = 0.25;
  if (worst > 0.62 && speed > 150 && car.def.aggression > 0.6) input.drift = true;
  if (car.nitro > 55 && worst < 0.2) input.nitro = true;

  // Gentle avoidance: lift off when glued to another car's tail.
  for (const other of cars) {
    if (other === car) continue;
    const d = Math.hypot(other.x - car.x, other.y - car.y);
    if (d < 44 && other.progress > car.progress) { input.throttle = Math.min(input.throttle, 0.35); input.steer += (car.laneBias >= 0 ? -0.55 : 0.55); }
  }
  return input;
}

export function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 34) {
        const push = (34 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        a.vx *= 0.86; a.vy *= 0.86; b.vx *= 0.86; b.vy *= 0.86;
        a.bump = 1; b.bump = 1;
      }
    }
  }
}
