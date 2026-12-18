import { $ } from "../GalleryKit/workshop.js";
import { accelerometer, screenGravity } from "../GalleryKit/motion.js";
import {
  levels
} from "./levels.js";

const canvas = $("board"),
  ctx = canvas.getContext("2d"),
  radius = 0.21,
  keys = new Set();
const arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
let controllerX = 0, controllerY = 0;
let level = 0,
  map, x, y, vx, vy, goal, start, won, valid;
let tilt = false,
  requested = false,
  acceleration = [0, 0],
  ticket = 0;
const sensor = accelerometer(sample => {
  acceleration = screenGravity(sample);
  wake();
}, stopTilt);

function stopTilt(message) {
  ticket++;
  tilt = requested = false;
  acceleration = [0, 0];
  $("tilt").textContent = "Use tilt";
  $("tilt").disabled = !canTilt;
  if (message) $("status").textContent = message;
}
let canTilt = false;

function loadLevel() {
  map = levels[level];
  won = false;
  valid = false;
  keys.clear();
  vx = vy = 0;
  const width = map?.[0]?.length;
  if (!width || !map.every(row => row.length === width && /^[#.SG]+$/.test(row)) ||
    map.join("").split("S").length !== 2 || map.join("").split("G").length !== 2) {
    $("status").textContent = "Check levels.js. Use equal row lengths, one start S, and one goal G.";
    $("next").disabled = true;
    return;
  }
  const locate = symbol => [map.find(row => row.includes(symbol)).indexOf(symbol) + 0.5,
    map.findIndex(row => row.includes(symbol)) + 0.5
  ];
  start = locate("S");
  goal = locate("G");
  [x, y] = start;
  valid = true;
  canvas.width = width * 60;
  canvas.height = map.length * 60;
  $("next").disabled = true;
  $("status").textContent = "Level " + (level + 1) + " of " + levels.length + ". Roll to the green flag.";
  draw();
}
// Check the circle against nearby wall rectangles. Resolve each axis separately so the
// marble can slide along a wall instead of sticking after a diagonal impact.
function blocked(nx, ny) {
  for (let row = Math.floor(ny - radius); row <= Math.floor(ny + radius); row++) {
    for (let col = Math.floor(nx - radius); col <= Math.floor(nx + radius); col++) {
      if (map[row]?.[col] && map[row][col] !== "#") continue;
      const dx = nx - Math.max(col, Math.min(nx, col + 1));
      const dy = ny - Math.max(row, Math.min(ny, row + 1));
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  return false;
}

function step(dt) {
  if (!valid || won) return;
  // Use one steering source at a time so combining tilt and a stick cannot double the speed.
  const manual = keys.size > 0, stick = !!(controllerX || controllerY);
  const dx = manual ? Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft")) :
    stick ? controllerX : tilt ? acceleration[0] * 2 : 0;
  const dy = manual ? Number(keys.has("ArrowDown")) - Number(keys.has("ArrowUp")) :
    stick ? controllerY : tilt ? acceleration[1] * 2 : 0;
  const friction = Math.exp(-6 * dt),
    limit = v => Math.abs(v) < .004 ? 0 : Math.max(-5, Math.min(5, v));
  vx = limit((vx + dx * 26 * dt) * friction);
  vy = limit((vy + dy * 26 * dt) * friction);
  if (!blocked(x + vx * dt, y)) x += vx * dt;
  else vx = 0;
  if (!blocked(x, y + vy * dt)) y += vy * dt;
  else vy = 0;
  if (Math.hypot(x - goal[0], y - goal[1]) < 0.34) {
    won = true;
    vx = vy = 0;
    keys.clear();
    $("next").disabled = false;
    $("next").textContent = level + 1 === levels.length ? "Play first level" : "Next level";
    $("status").textContent = "Goal reached! " + (level + 1 === levels.length ? "You finished both mazes." :
      "Try the next maze.");
  }
}

function draw() {
  if (!valid) return;
  const tile = 60;
  ctx.fillStyle = "#eac58d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  map.forEach((row, j) => [...row].forEach((v, i) => {
    const left = i * tile,
      top = j * tile;
    if (v === "#") {
      ctx.fillStyle = "#694934";
      ctx.fillRect(left, top, tile, tile);
      ctx.fillStyle = "#996e46";
      ctx.fillRect(left + 2, top + 2, tile - 4, tile - 5);
      ctx.fillStyle = "#a77a4e";
      ctx.fillRect(left + 6, top + 9 + (j + i) % 3 * 6, tile - 12, 2);
    } else if (v === "S") {
      ctx.strokeStyle = "#42748a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(left + 30, top + 30, 18, 0, Math.PI * 2);
      ctx.stroke();
    } else if (v === "G") {
      ctx.fillStyle = "#27694d";
      ctx.fillRect(left + 22, top + 10, 4, 39);
      ctx.beginPath();
      ctx.moveTo(left + 25, top + 10);
      ctx.lineTo(left + 47, top + 18);
      ctx.lineTo(left + 25, top + 27);
      ctx.fill();
    }
  }));
  const cx = x * tile,
    cy = y * tile,
    r = radius * tile;
  const brass = ctx.createRadialGradient(cx - r / 3, cy - r / 2, 1, cx, cy, r);
  brass.addColorStop(0, "#fff8da");
  brass.addColorStop(.42, "#f3d576");
  brass.addColorStop(1, "#806027");
  ctx.fillStyle = brass;
  ctx.strokeStyle = "#614d2b";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function advance(ms) {
  const frames = Math.ceil(ms / (1000 / 120));
  for (let i = 0; i < frames; i++) step(ms / (1000 * frames));
  draw();
}
let last = 0,
  frame = 0;

function wake() {
  if (!frame && !document.hidden && !won) frame = requestAnimationFrame(animate);
}

function animate(now) {
  frame = 0;
  if (!document.hidden && !won && (keys.size || controllerX || controllerY || vx || vy || (tilt && Math.hypot(...acceleration) > .02))) {
    advance(last ? Math.min(50, now - last) : 1000 / 60);
    last = now;
    wake();
  } else last = 0;
}
for (const button of document.querySelectorAll("[data-key]")) {
  const key = button.dataset.key;
  button.onpointerdown = e => {
    if (e.button !== 0) return;
    button.setPointerCapture(e.pointerId);
    keys.add(key);
    wake();
  };
  button.onlostpointercapture = () => keys.delete(key);
  // An assistive or keyboard activation without a pointer gives one short nudge.
  button.onclick = e => {
    if (!e.detail) {
      keys.add(key);
      advance(150);
      keys.delete(key);
      wake();
    }
  };
}
window.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (arrows.includes(e.key)) {
    e.preventDefault();
    keys.add(e.key);
    wake();
  }
  if (e.key.toLowerCase() === "f" && !e.repeat && !$("fullscreen").hidden) $("fullscreen").click();
});
window.addEventListener("keyup", e => keys.delete(e.key));
window.addEventListener("blur", () => keys.clear());
document.addEventListener("visibilitychange", () => {
  keys.clear();
  last = 0;
});
$("restart").onclick = loadLevel;
$("next").onclick = () => {
  level = (level + 1) % levels.length;
  $("next").textContent = "Next level";
  loadLevel();
};
$("tilt").onclick = async () => {
  if (tilt) {
    await sensor.stop();
    stopTilt("Tilt off. Use the arrows or a gamepad.");
    return;
  }
  if (requested) return;
  requested = true;
  const turn = ++ticket;
  $("tilt").disabled = true;
  try {
    if (!await sensor.start() || turn !== ticket) return;
    tilt = true;
    $("tilt").textContent = "Stop tilt";
    $("status").textContent = "Tilt gently to steer.";
  } catch (error) {
    if (turn === ticket) stopTilt(error.message || String(error));
  } finally {
    if (turn === ticket) {
      requested = false;
      $("tilt").disabled = !canTilt;
    }
  }
};
const full = window.HTMLtoApp?.fullscreen;
if (full?.getState && full.enter && full.exit) {
  const button = $("fullscreen");
  function showState(active) {
    button.textContent = active ? "Exit full screen" : "Full screen";
  }
  // A pinned launch may already be full screen before this module loads.
  let receivedChange = false;
  window.addEventListener("htmltoapp-fullscreenchange", ({detail}) => {
    receivedChange = true;
    showState(detail.fullscreen);
  });
  // A split workspace has one native control shared by both panes.
  window.HTMLtoApp.device?.getCapabilities?.().then(async capabilities => {
    if (!capabilities.fullscreen) return;
    const active = await full.getState();
    if (!receivedChange) showState(active);
    button.hidden = false;
  }).catch(error => console.warn(error));
  button.onclick = async () => {
    try {
      if (await full.getState()) await full.exit();
      else await full.enter();
    } catch (error) {
      $("status").textContent = error.message || String(error);
    }
  };
}
loadLevel();
galleryGamepad({
  vector(x, y) {
    if (x === controllerX && y === controllerY) return;
    controllerX = x;
    controllerY = y;
    wake();
  },
  confirm() { if (won) $("next").click(); },
  connected(on) {
    $("pad-status").textContent = on ? "Gamepad connected. Use the left stick or D-pad to steer." :
      "Pair a gamepad and press a button. Steer with its left stick or D-pad.";
  }
});
// These hooks use the same model and physics as the visible board.
window.advanceTime = advance;
window.render_game_to_text = () => JSON.stringify({
  level: level + 1,
  mode: won ? "won" : "playing",
  valid,
  map,
  goal,
  origin: "top left, x right and y down, units are tiles",
  player: {
    x,
    y,
    vx,
    vy,
    radius
  }
});
canTilt = await sensor.available();
$("tilt").hidden = !canTilt;
$("tilt").disabled = !canTilt;
$("tilt-guide").hidden = !canTilt;
$("tilt-note").hidden = canTilt;
