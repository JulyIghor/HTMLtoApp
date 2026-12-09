import {
  $
} from "../GalleryKit/workshop.js";
import {
  kit
} from "./kit.js";

const size = 64,
  key = "pocket-beat-pads.v1"; // 4 bars of 4 beats, split into sixteenths.
const pattern = Array.from({
  length: size
}, () => new Set());
let ac, noise, master, mode = "idle",
  start = 0,
  next = 0,
  clock = 0,
  epoch = 0,
  arming = false;
let saveAllowed = true;
let backing = null;
const pads = [],
  lamps = [],
  flashes = [];
const say = text => {
  $("status").textContent = text;
};
const duration = () => 60 / Number($("tempo").value) / 4;
try {
  const raw = localStorage.getItem(key);
  if (raw) {
    const data = JSON.parse(raw);
    if (data.version !== 1 || !Array.isArray(data.steps) || data.steps.length !== size ||
      !data.steps.every(a => Array.isArray(a) && a.every(n => Number.isInteger(n) && n >= 0 && n < kit.length)))
      throw Error();
    data.steps.forEach((a, i) => a.forEach(n => pattern[i].add(n)));
    if ([75, 100, 125].includes(data.tempo)) $("tempo").value = String(data.tempo);
    if (pattern.some(slot => slot.size)) say("Your loop is ready. Tap Play loop or add another layer.");
  }
} catch {
  saveAllowed = false;
  say("The stored loop is unavailable. You can play without overwriting it.");
}

function store() {
  if (!saveAllowed) return;
  try {
    localStorage.setItem(key, JSON.stringify({
      version: 1,
      tempo: Number($("tempo").value),
      steps: pattern.map(s => [...s])
    }));
  } catch {
    say("Local storage is unavailable. Your loop still works for this session.");
  }
}

function controls() {
  const hasNotes = pattern.some(s => s.size);
  $("play").disabled = !hasNotes || mode !== "idle" || arming;
  $("clear").disabled = !hasNotes || mode !== "idle" || arming;
  $("record").disabled = mode !== "idle" || arming;
  $("tempo").disabled = mode !== "idle" || arming;
  $("stop").disabled = mode === "idle" && !arming;
  $("record").textContent = hasNotes ? "Add a layer" : "Record four bars";
}
async function audio() {
  // Open the audio context inside a real pad or transport gesture, never on page load.
  if (!ac) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw Error("This device has no Web Audio output.");
    ac = new Audio();
    master = ac.createGain();
    master.gain.value = 0.55;
    master.connect(ac.destination);
    noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.5), ac.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== "running") await ac.resume();
}

function voice(index, time) {
  const v = kit[index],
    env = ac.createGain();
  let source, filter;
  if (v.wave === "noise") {
    source = ac.createBufferSource();
    source.buffer = noise;
    filter = ac.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(v.from, time);
    filter.frequency.exponentialRampToValueAtTime(v.to, time + v.decay);
    source.connect(filter);
    filter.connect(env);
  } else {
    source = ac.createOscillator();
    source.type = v.wave;
    source.frequency.setValueAtTime(v.from, time);
    source.frequency.exponentialRampToValueAtTime(v.to, time + v.decay);
    source.connect(env);
  }
  env.connect(master);
  env.gain.setValueAtTime(.001, time);
  env.gain.exponentialRampToValueAtTime(.55, time + .004);
  env.gain.exponentialRampToValueAtTime(.001, time + v.decay);
  source.onended = () => {
    source.disconnect();
    filter?.disconnect();
    env.disconnect();
  };
  source.start(time);
  source.stop(time + v.decay + .01);
}

function flash(i) {
  pads[i].classList.add("hit");
  clearTimeout(flashes[i]);
  flashes[i] = setTimeout(() => pads[i].classList.remove("hit"), 100);
}
async function hit(i) {
  const turn = epoch;
  try {
    await audio();
    if (document.hidden || turn !== epoch) return;
    voice(i, ac.currentTime);
    flash(i);
    if (mode === "record") {
      const slot = Math.max(0, Math.min(size - 1, Math.round((ac.currentTime - start) / duration())));
      pattern[slot].add(i);
      lamps[Math.floor(slot / 4)].classList.add("used");
      store();
    }
  } catch (error) {
    say(error.message || String(error));
  }
}
kit.forEach((v, i) => {
  const b = document.createElement("button");
  b.textContent = v.name;
  b.style.setProperty("--pad", v.color);
  b.onpointerdown = e => {
    if (e.button === 0) {
      e.preventDefault();
      void hit(i);
    }
  };
  b.onclick = e => {
    if (e.detail === 0) void hit(i);
  }; // Keyboard and assistive activation.
  $("pads").append(b);
  pads.push(b);
});
window.addEventListener("keydown", e => {
  if (!e.repeat && !e.metaKey && !e.ctrlKey && /^[1-4]$/.test(e.key) && e.target.tagName !== "SELECT") {
    e.preventDefault();
    void hit(Number(e.key) - 1);
  }
});
for (let i = 0; i < 16; i++) {
  const lamp = document.createElement("span");
  lamp.setAttribute("aria-hidden", "true");
  lamp.classList.toggle("used", pattern.slice(i * 4, i * 4 + 4).some(s => s.size));
  lamps.push(lamp);
  $("bars").append(lamp);
}

function stop(message) {
  epoch++;
  arming = false;
  clearInterval(clock);
  mode = "idle";
  backing = null;
  lamps.forEach(l => l.classList.remove("now"));
  controls();
  if (message) say(message);
}

function tick() {
  if (mode === "idle" || !ac) return;
  const step = duration(),
    elapsed = Math.max(0, Math.floor((ac.currentTime - start) / step));
  if (mode === "record" && elapsed >= size) {
    if (!pattern.some(s => s.size)) {
      stop("No hits recorded. Try again and tap the pads.");
      return;
    }
    mode = "play";
    say("Loop playing. Drum over it, or stop to add another recorded layer.");
    controls();
  }
  lamps.forEach((l, i) => l.classList.toggle("now", i === Math.floor((elapsed % size) / 4)));
  // Schedule on the audio clock, not the drawing timer. Skip missed ticks after interruptions.
  next = Math.max(next, elapsed);
  while (start + next * step < ac.currentTime + .075) {
    const time = Math.max(ac.currentTime, start + next * step);
    // During a take, only schedule the previous layer. A new tap already played
    // live and must not echo at the next quantized tick.
    const track = backing && next < size ? backing : pattern;
    track[next % size].forEach(i => voice(i, time));
    next++;
  }
}
async function transport(request) {
  if (arming || mode !== "idle") return;
  arming = true;
  const turn = ++epoch;
  controls();
  try {
    await audio();
    if (turn !== epoch || document.hidden) return;
    mode = request;
    backing = request === "record" ? pattern.map(slot => [...slot]) : null;
    arming = false;
    start = ac.currentTime;
    next = 0;
    controls();
    say(mode === "record" ? "Recording four bars. Tap the pads now." :
      "Loop playing. Tap any pad to play over it.");
    tick();
    clock = setInterval(tick, 25);
  } catch (error) {
    if (turn === epoch) stop(error.message || String(error));
  }
}
$("record").onclick = () => transport("record");
$("play").onclick = () => transport("play");
$("stop").onclick = () => stop("Stopped. Recorded hits are kept.");
$("tempo").onchange = store;
$("clear").onclick = () => {
  const dialog = $("confirm-clear");
  dialog.returnValue = "";
  dialog.showModal();
};
$("confirm-clear").onclose = e => {
  if (e.target.returnValue !== "clear") return;
  pattern.forEach(s => s.clear());
  lamps.forEach(l => l.classList.remove("used"));
  say("Loop cleared. Tap Record four bars for a new take.");
  store();
  controls();
};

function leave() {
  stop("Playback stopped.");
  if (ac) ac.suspend().catch(() => {});
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) leave();
});
window.addEventListener("pagehide", leave);
controls();
