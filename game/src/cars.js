// cars.js — the eight-car field: distinct silhouettes, colours and AI
// personalities. AI pace is set by braking skill and corner commitment, so
// the field stays close without rubber-band cheating beyond a mild cap.

export const CAR_DEFS = [
  { name: "YOU",    driver: "You",        color: "#ffd23f", accent: "#1b1b1b", shape: "wedge",  skill: 1.0,  aggression: 0.5,  player: true },
  { name: "KESTREL", driver: "M. Kestrel", color: "#ff5964", accent: "#ffffff", shape: "coupe",  skill: 0.99,  aggression: 0.85 },
  { name: "ORCA",    driver: "J. Orca",    color: "#35a7ff", accent: "#0b2a4a", shape: "wedge",  skill: 0.985, aggression: 0.6 },
  { name: "BADGER",  driver: "T. Badger",  color: "#6bf178", accent: "#123d16", shape: "buggy",  skill: 0.98,  aggression: 0.9 },
  { name: "VIPER",   driver: "S. Viper",   color: "#b388ff", accent: "#2a1052", shape: "coupe",  skill: 0.975, aggression: 0.7 },
  { name: "OTTER",   driver: "R. Otter",   color: "#ffb35c", accent: "#5a2e00", shape: "buggy",  skill: 0.97,  aggression: 0.45 },
  { name: "FALCON",  driver: "A. Falcon",  color: "#4de3c2", accent: "#063a30", shape: "wedge",  skill: 0.965, aggression: 0.55 },
  { name: "MULE",    driver: "D. Mule",    color: "#f2f2f2", accent: "#8a1f1f", shape: "hauler", skill: 0.96,  aggression: 0.35 },
];

export function makeCar(def, gridSlot, track) {
  const back = 14 + gridSlot * 11;
  const idx = ((track.count - back) % track.count + track.count) % track.count;
  const s = track.samples[idx];
  const lane = (gridSlot % 2 === 0 ? -1 : 1) * track.halfWidth * 0.42;
  return {
    def,
    x: s.x + s.nx * lane,
    y: s.y + s.ny * lane,
    heading: s.angle,
    vx: 0, vy: 0,
    sampleIdx: idx,
    prevSampleIdx: idx,
    lap: 1,
    progress: idx - track.count,
    sectorFlags: 0,
    finished: false,
    finishTime: 0,
    nitro: 0,
    drifting: false,
    driftChain: 0,
    offTrack: false,
    scrape: 0,
    topSpeed: 330 * def.skill,
    accel: 150 * (0.92 + def.skill * 0.1),
    steerRate: 2.5,
    wobble: (gridSlot * 37 % 10) / 10,
    laneBias: lane * 0.4,
  };
}

export function carSpeedKmh(car) {
  return Math.round(Math.hypot(car.vx, car.vy) * 0.92);
}

export function rankCars(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
