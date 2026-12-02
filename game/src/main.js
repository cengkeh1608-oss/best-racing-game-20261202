// main.js — TEMPEST GP game state machine: title, countdown, racing, podium.
// Fixed-timestep simulation (60 Hz) decoupled from rendering, a deterministic
// step() hook for automated playtests, and ?shot= modes that stage the four
// screenshots (start grid, lap-1 race, lap-3 storm, podium).

import { buildTrack, TOTAL_LAPS } from "./track.js";
import { CAR_DEFS, makeCar, rankCars } from "./cars.js";
import { stepCar, aiInput, collideCars } from "./physics.js";
import { render, VIEW_W, VIEW_H } from "./render.js";
import { bindInput, playerInput } from "./input.js";
import { initAudio, updateAudio, beep, finishJingle } from "./audio.js";

const STEP = 1 / 60;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

const state = {
  screen: "title",
  track: buildTrack(),
  cars: [],
  player: null,
  raceTime: 0,
  countdown: 0,
  time: 0,
  particles: [],
  skids: [],
  autoplay: false,
  playerSkill: 1.0,
  lastCount: 4,
};

function resetRace() {
  state.cars = CAR_DEFS.map((def, i) => makeCar(def, i, state.track));
  state.player = state.cars[0];
  state.player.topSpeed = 330 * state.playerSkill;
  state.player.def = { ...state.player.def, aggression: state.playerSkill > 1 ? 0.95 : state.playerSkill < 1 ? 0.4 : 0.5 };
  state.raceTime = 0;
  state.countdown = 0;
  state.lastCount = 4;
  state.particles = [];
  state.skids = [];
}

function startRace() {
  resetRace();
  state.screen = "countdown";
  initAudio();
}

function spawnParticles(car) {
  const fx = Math.cos(car.heading), fy = Math.sin(car.heading);
  const rx = car.x - fx * 14, ry = car.y - fy * 14;
  if (car.drifting) {
    state.particles.push({ x: rx, y: ry, size: 5 + Math.random() * 5, life: 0.7, maxLife: 0.7, color: "#cfd8e3" });
    state.skids.push({ x1: car._px ?? rx, y1: car._py ?? ry, x2: rx, y2: ry });
    if (state.skids.length > 900) state.skids.splice(0, 200);
  }
  car._px = rx; car._py = ry;
  if (car.scrape) {
    for (let i = 0; i < 3; i++) state.particles.push({ x: car.x, y: car.y, size: 2.5, life: 0.3, maxLife: 0.3, color: "#ffb35c" });
  }
  if (car.boosting) {
    state.particles.push({ x: rx - fx * 8, y: ry - fy * 8, size: 6, life: 0.25, maxLife: 0.25, color: "#ff5964" });
  }
}

function step(dt) {
  state.time += dt;
  if (state.screen === "countdown") {
    state.countdown += dt;
    const n = Math.ceil(3 - state.countdown);
    if (n !== state.lastCount && n >= 1) { beep(440, 0.12); state.lastCount = n; }
    if (state.countdown >= 3) { state.screen = "racing"; beep(880, 0.25); }
    return;
  }
  if (state.screen !== "racing") return;
  state.raceTime += dt;
  const leaderProgress = Math.max(...state.cars.map((c) => c.progress));
  for (const car of state.cars) {
    let input;
    if (car === state.player && !state.autoplay) input = playerInput();
    else input = aiInput(car, state.track, state.cars, leaderProgress);
    if (!car.finished) stepCar(car, input, state.track, dt, state.raceTime);
    spawnParticles(car);
  }
  collideCars(state.cars);
  state.particles = state.particles.filter((p) => (p.life -= dt) > 0);
  // After the player crosses the line the AI field races on to its own
  // finishes, so the podium shows real times instead of DNFs.
  if (state.player.finished && state.cars.every((c) => c.finished)) {
    state.screen = "finished";
    finishJingle();
  }
  updateAudio(Math.round(Math.hypot(state.player.vx, state.player.vy) * 0.92), state.player.drifting, true);
}

function runSteps(seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) step(STEP);
}

function stageShot(name) {
  state.autoplay = true;
  startRace();
  runSteps(3.05); // through countdown into racing
  if (name === "start") {
    // Cover: the grid on the chequered line, countdown about to drop.
    resetRace();
    state.screen = "countdown";
    state.countdown = 0.4;
    state.autoplay = false;
    return;
  }
  if (name === "play") {
    runSteps(9);
  } else if (name === "twist") {
    let guard = 0;
    while (state.player.lap < TOTAL_LAPS && guard++ < 400) runSteps(1);
    runSteps(6);
  } else if (name === "end") {
    let guard = 0;
    while (state.screen !== "finished" && guard++ < 700) runSteps(1);
  }
}

bindInput((action) => {
  if (action === "start" && (state.screen === "title" || state.screen === "finished")) startRace();
  if (action === "pause" && state.screen === "racing") state.screen = "paused";
  else if (action === "pause" && state.screen === "paused") state.screen = "racing";
  if (action === "restart") startRace();
});
canvas.addEventListener("click", (e) => {
  if (state.screen !== "title") return;
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (VIEW_W / r.width);
  const y = (e.clientY - r.top) * (VIEW_H / r.height);
  if (x >= 380 && x <= 570 && y >= 262 && y <= 314) startRace();
});

let last = performance.now();
let acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (acc >= STEP) { step(STEP); acc -= STEP; }
  render(ctx, state);
  requestAnimationFrame(frame);
}

resetRace();
if (SHOT) {
  stageShot(SHOT);
  render(ctx, state); // frozen frame for screenshots; no rAF loop in shot mode
} else {
  requestAnimationFrame(frame);
}

// Deterministic hooks for automated playtests (not used by human players).
window.__game = {
  state: () => ({
    screen: state.screen,
    raceTime: state.raceTime,
    playerLap: state.player.lap,
    playerFinished: state.player.finished,
    playerPos: rankCars(state.cars).indexOf(state.player) + 1,
    standings: rankCars(state.cars).map((c) => c.def.name),
  }),
  step: (seconds) => runSteps(seconds || STEP),
  start: () => startRace(),
  autoplay: (on, skill) => { state.autoplay = !!on; if (skill) { state.playerSkill = skill; state.player.topSpeed = 330 * skill; state.player.def = { ...state.player.def, aggression: skill > 1 ? 0.95 : 0.4 }; } },
  runUntilFinish: (maxSeconds) => {
    let t = 0;
    while (state.screen !== "finished" && t < (maxSeconds || 600)) { runSteps(1); t += 1; }
    return window.__game.state();
  },
};
