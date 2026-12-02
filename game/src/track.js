// track.js — Stormfront Circuit geometry: a closed Catmull-Rom spline through
// harbour control points, sampled into centreline points with tangent, normal,
// curvature and sector data. Everything else (physics, AI, rendering) reads
// the samples built here.

export const TRACK_NAME = "Stormfront Circuit";
export const TRACK_WIDTH = 150;          // asphalt width in world units
export const SAMPLE_COUNT = 720;         // centreline samples around the lap
export const TOTAL_LAPS = 3;

// Control points trace a memorable S: harbour straight, hairpin, esses,
// bridge straight over the water, final sweep back to the start gantry.
const CONTROL_POINTS = [
  [420, 1180], [760, 1240], [1120, 1210], [1420, 1080], [1560, 880],
  [1460, 660], [1220, 560], [980, 640], [820, 820], [700, 1010],
  [470, 1060], [300, 900], [330, 640], [560, 430], [900, 360],
  [1260, 380], [1580, 300], [1880, 380], [2050, 620], [1980, 900],
  [1720, 1080], [1400, 1280], [980, 1360], [560, 1320],
];

export const SECTORS = [
  { name: "Harbour Straight", from: 0.0 },
  { name: "Gull Hairpin", from: 0.18 },
  { name: "The Esses", from: 0.38 },
  { name: "Bridge Straight", from: 0.58 },
  { name: "Final Sweep", from: 0.8 },
];

// Weather per lap: the storm front is the twist. Grip drops in the rain and
// lap 3 adds sideways gusts on the bridge sector.
export const LAP_WEATHER = [
  { label: "LAP 1 · DRY", grip: 1.0, rain: 0, gust: 0 },
  { label: "LAP 2 · RAIN", grip: 0.72, rain: 1, gust: 0 },
  { label: "LAP 3 · STORM", grip: 0.82, rain: 1, gust: 1 },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const samples = [];
  const per = Math.floor(SAMPLE_COUNT / n);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / per);
      samples.push({ x, y });
    }
  }
  const m = samples.length;
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 1 + m) % m], b = samples[(i + 1) % m];
    let tx = b.x - a.x, ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    samples[i].tx = tx; samples[i].ty = ty;
    samples[i].nx = -ty; samples[i].ny = tx;
    samples[i].angle = Math.atan2(ty, tx);
  }
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 3 + m) % m].angle, b = samples[(i + 3) % m].angle;
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = Math.abs(d);
    samples[i].turn = d;
  }
  // Start line sits at sample 0; grid slots step backwards along the spline.
  return { samples, count: m, width: TRACK_WIDTH, halfWidth: TRACK_WIDTH / 2 };
}

export function nearestSample(track, x, y, hint) {
  const m = track.count;
  let best = hint, bestD = Infinity;
  for (let k = -30; k <= 30; k++) {
    const i = ((hint + k) % m + m) % m;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function lateralOffset(track, idx, x, y) {
  const s = track.samples[idx];
  return (x - s.x) * s.nx + (y - s.y) * s.ny;
}

export function sectorAt(frac) {
  let name = SECTORS[0].name;
  for (const s of SECTORS) if (frac >= s.from) name = s.name;
  return name;
}

export function worldBounds(track) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of track.samples) {
    if (s.x < minX) minX = s.x; if (s.x > maxX) maxX = s.x;
    if (s.y < minY) minY = s.y; if (s.y > maxY) maxY = s.y;
  }
  return { minX, minY, maxX, maxY };
}
