// input.js — keyboard and on-screen button state, sampled once per frame.

export const keys = { up: false, down: false, left: false, right: false, drift: false, nitro: false };

const KEYMAP = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  Space: "drift", ShiftLeft: "drift", ShiftRight: "drift",
  KeyF: "nitro",
};

export function bindInput(onAction) {
  window.addEventListener("keydown", (e) => {
    const k = KEYMAP[e.code];
    if (k) { keys[k] = true; e.preventDefault(); }
    if (e.code === "Enter") onAction("start");
    if (e.code === "KeyP") onAction("pause");
    if (e.code === "KeyR") onAction("restart");
  });
  window.addEventListener("keyup", (e) => {
    const k = KEYMAP[e.code];
    if (k) { keys[k] = false; e.preventDefault(); }
  });
  const bindButton = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => { keys[key] = true; e.preventDefault(); });
    el.addEventListener("pointerup", () => { keys[key] = false; });
    el.addEventListener("pointerleave", () => { keys[key] = false; });
  };
  bindButton("btn-left", "left");
  bindButton("btn-right", "right");
  bindButton("btn-drift", "drift");
  bindButton("btn-nitro", "nitro");
}

export function playerInput() {
  return {
    steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
    throttle: keys.up ? 1 : keys.down ? -1 : 0,
    drift: keys.drift,
    nitro: keys.nitro,
  };
}
