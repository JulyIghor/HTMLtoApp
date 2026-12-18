import {
  $
} from "../GalleryKit/workshop.js";
import {
  kit
} from "./kit.js";

const size = 64,
  key = "pocket-beat-pads.v1"; // 4 bars of 4 beats, split into sixteenths.
const emptyLoop = () => Array.from({ length: size }, () => new Map());
const pattern = emptyLoop(); // Pad index to velocity, at most four hits per step.
const hitCount = steps => steps.reduce((sum, step) => sum + step.size, 0);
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

function setTempo(bpm) {
  if (!Number.isInteger(bpm) || bpm < 30 || bpm > 300) return;
  const menu = $("tempo");
  if (menu.options.length > 3) menu.remove(3);
  if (![75, 100, 125].includes(bpm)) menu.add(new Option(bpm + " BPM", String(bpm)));
  menu.value = String(bpm);
}

// Standard MIDI file, format 0. The first note in each family is the
// General MIDI sound we write for the corresponding pad in kit.js.
const drums = [[36, 35], [38, 40], [42, 44, 46], [45, 41, 43, 47, 48, 50]];
const midiLimit = 256 * 1024;

export function encodeMIDI(steps, bpm) {
  if (steps.length !== size || !hitCount(steps) || !Number.isInteger(bpm) || bpm < 30 || bpm > 300)
    throw Error("Record a loop before exporting.");
  const ppq = 480, step = ppq / 4;
  const tempo = Math.round(60000000 / bpm);
  const name = new TextEncoder().encode("Pocket Beat Pads");
  const track = [
    0, 0xff, 3, name.length, ...name,
    0, 0xff, 0x58, 4, 4, 2, 24, 8, // 4/4
    0, 0xff, 0x51, 3, tempo >> 16, tempo >> 8 & 255, tempo & 255
  ];
  let last = 0;
  function event(tick, ...bytes) {
    const delta = tick - last; // Four bars fit in a two-byte variable-length quantity.
    if (delta >= 128) track.push(128 | delta >> 7);
    track.push(delta & 127, ...bytes);
    last = tick;
  }
  steps.forEach((slot, i) => {
    // Emit simultaneous hits together, then release before the next step.
    for (const [pad, velocity] of slot) event(i * step, 0x99, drums[pad][0], velocity);
    for (const pad of slot.keys()) event(i * step + step / 2, 0x89, drums[pad][0], 0);
  });
  event(size * step, 0xff, 0x2f, 0); // Keep trailing rests when looped in a DAW.
  return Uint8Array.of(
    77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, ppq >> 8, ppq & 255,
    77, 84, 114, 107, 0, 0, track.length >> 8, track.length & 255, ...track
  );
}

export function decodeMIDI(bytes) {
  const invalid = () => { throw Error("Choose a complete, valid MIDI file."); };
  if (!(bytes instanceof Uint8Array) || bytes.length > midiLimit) invalid();
  const steps = emptyLoop();
  let pos = 0, end = bytes.length, bpm = 120, events = 0;
  // Every read, including each continuation byte, stays in its own chunk.
  function read(count) {
    if (pos + count > end) invalid();
    let value = 0;
    for (let i = 0; i < count; i++) value = value * 256 + bytes[pos++];
    return value;
  }
  function variable() {
    let value = 0;
    for (let i = 0; i < 4; i++) {
      const byte = read(1);
      value = value * 128 + (byte & 127);
      if (byte < 128) return value;
    }
    invalid();
  }

  if (read(4) !== 0x4d546864 || read(4) !== 6) invalid(); // MThd
  const format = read(2), tracks = read(2), ppq = read(2);
  if (format > 1 || !tracks || tracks > 32 || (format === 0 && tracks !== 1) || !ppq || ppq > 0x7fff)
    throw Error("Choose a type 0 or 1 MIDI file with beat timing and up to 32 tracks.");

  for (let t = 0; t < tracks; t++) {
    end = bytes.length;
    if (read(4) !== 0x4d54726b) invalid(); // MTrk
    const length = read(4);
    if (length > end - pos) invalid();
    end = pos + length;
    let tick = 0, running = 0;
    while (true) {
      if (++events > 32768) throw Error("Choose a shorter MIDI sequence.");
      tick += variable();
      let status = read(1);
      if (status < 128) {
        if (!running) invalid();
        pos--;
        status = running;
      }
      running = status < 0xf0 ? status : 0;
      if (!running) {
        if (status !== 0xff && status !== 0xf0 && status !== 0xf7) invalid();
        const type = status === 0xff ? read(1) : -1;
        const count = variable();
        if (type > 127 || count > end - pos) invalid();
        if (type === 0x2f) {
          if (count || pos !== end) invalid();
          break;
        }
        if (type === 0x51) {
          if (count !== 3) invalid();
          const tempo = read(3);
          if (!tempo) invalid();
          if (!tick) bpm = Math.round(60000000 / tempo);
        } else {
          if (type === 0x58 && tick < ppq * 16 &&
              (count !== 4 || bytes[pos] !== 4 || bytes[pos + 1] !== 2))
            throw Error("Choose a loop in 4/4 time.");
          pos += count; // Never interpret text, SysEx or other opaque payloads.
        }
        continue;
      }

      const note = read(1);
      const velocity = status >= 0xc0 && status < 0xe0 ? 0 : read(1);
      if (note > 127 || velocity > 127) invalid();
      if (status !== 0x99 || !velocity || tick >= ppq * 16) continue;
      const pad = drums.findIndex(family => family.includes(note));
      if (pad < 0) continue;
      const slot = steps[Math.min(size - 1, Math.round(tick * 4 / ppq))];
      slot.set(pad, Math.max(slot.get(pad) || 0, velocity));
    }
  }
  if (pos !== bytes.length) invalid();
  if (bpm < 30 || bpm > 300) throw Error("Choose a starting tempo between 30 and 300 BPM.");
  if (!hitCount(steps)) throw Error("No matching drum hits on channel 10 in the first four bars.");
  return { steps, bpm };
}

try {
  const raw = localStorage.getItem(key);
  if (raw) {
    if (raw.length > 8192) throw Error();
    const data = JSON.parse(raw);
    if (data.version !== 1 || !Array.isArray(data.steps) || data.steps.length !== size ||
      !data.steps.every(a => Array.isArray(a) && a.length <= kit.length &&
        a.every(n => Number.isInteger(n) && n >= 0 && n < kit.length)))
      throw Error();
    data.steps.forEach((a, i) => a.forEach((n, j) => {
      const v = data.velocities?.[i]?.[j];
      pattern[i].set(n, Number.isInteger(v) && v > 0 && v < 128 ? v : 100);
    }));
    setTempo(data.tempo);
    if (pattern.some(slot => slot.size)) say("Your loop is ready. Choose Play loop or add another layer.");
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
      steps: pattern.map(s => [...s.keys()]),
      velocities: pattern.map(s => [...s.values()])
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
  $("midi").disabled = mode !== "idle" || arming;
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

function voice(index, time, velocity = 100) {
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
  env.gain.exponentialRampToValueAtTime(.55 * velocity / 100, time + .004);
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
      pattern[slot].set(i, 100);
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
  b.setAttribute("aria-keyshortcuts", String(i + 1));
  b.title = v.name + " (" + (i + 1) + ")";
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
  if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && /^[1-4]$/.test(e.key) && e.target.tagName !== "SELECT" &&
    !document.querySelector("dialog[open]")) {
    e.preventDefault();
    void hit(Number(e.key) - 1);
  }
});
for (let i = 0; i < 16; i++) {
  const lamp = document.createElement("span");
  lamp.setAttribute("aria-hidden", "true");
  lamps.push(lamp);
  $("bars").append(lamp);
}

function updateBeats() {
  lamps.forEach((lamp, i) => {
    lamp.classList.toggle("used", pattern.slice(i * 4, i * 4 + 4).some(s => s.size));
  });
}
updateBeats();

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
      stop("No hits recorded. Try again and play the pads.");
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
    track[next % size].forEach((velocity, i) => voice(i, time, velocity));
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
    backing = request === "record" ? pattern.map(slot => new Map(slot)) : null;
    arming = false;
    start = ac.currentTime;
    next = 0;
    controls();
    say(mode === "record" ? "Recording four bars. Play the pads now." :
      "Loop playing. Use any pad to play over it.");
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
  if (dialog.open) return;
  dialog.returnValue = "";
  dialog.showModal();
};
$("confirm-clear").onclose = e => {
  if (e.target.returnValue !== "clear") return;
  pattern.forEach(s => s.clear());
  updateBeats();
  say("Loop cleared. Choose Record four bars for a new take.");
  store();
  controls();
};

const files = $("midi-files"), picker = $("midi-input");
let preview = null, reader = null;

function describe(steps, bpm) {
  const hits = hitCount(steps);
  return hits + (hits === 1 ? " hit" : " hits") + " at " + bpm + " BPM";
}

function result(message, loop = null) {
  preview = loop;
  $("midi-result").textContent = message;
  $("midi-result").hidden = !message;
  $("midi-apply").hidden = !preview;
}

function resetImport() {
  const pending = reader;
  reader = null;
  pending?.abort();
  picker.value = "";
  $("midi-choose").disabled = false;
  result("");
}

$("midi").onclick = () => {
  if (files.open || mode !== "idle" || arming) return;
  resetImport();
  const hasLoop = hitCount(pattern) > 0;
  $("midi-summary").textContent = hasLoop ?
    describe(pattern, $("tempo").value) + ". Export four bars of drum notes on channel 10, without audio." :
    "Record a loop to export it, or choose a MIDI file to get started.";
  $("midi-export").disabled = !hasLoop;
  $("midi-apply").textContent = hasLoop ? "Replace current loop" : "Use loop";
  files.showModal();
};
files.onclose = () => { if (!files.open) resetImport(); };

$("midi-export").onclick = () => {
  if (!files.open || $("midi-export").disabled) return;
  const bpm = Number($("tempo").value);
  const link = document.createElement("a");
  try {
    // Standard downloads use the player's save dialog or browser downloads.
    const blob = new Blob([encodeMIDI(pattern, bpm)], { type: "audio/midi" });
    link.download = "Pocket Beat Pads - " + bpm + " BPM.mid";
    link.href = URL.createObjectURL(blob);
    link.hidden = true;
    files.append(link);
    link.click();
    files.close();
    say("MIDI export requested. Your loop is unchanged.");
  } catch {
    result("Could not create the MIDI file. Try again.");
  } finally {
    link.remove();
    if (link.href) setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
};

$("midi-choose").onclick = () => {
  if (files.open && !reader) picker.click();
};
picker.onchange = () => {
  const file = picker.files[0];
  picker.value = "";
  if (!files.open || !file || reader) return;
  if (!/\.midi?$/i.test(file.name) || !file.size || file.size > midiLimit) {
    result("Choose a .mid or .midi file up to 256 KiB.");
    return;
  }
  result("Reading MIDI file...");
  $("midi-choose").disabled = true;
  const pending = new FileReader();
  reader = pending;
  pending.onloadend = () => {
    if (reader !== pending || !files.open) return;
    reader = null;
    $("midi-choose").disabled = false;
    if (!pending.result) return result("Could not read the MIDI file.");
    try {
      const loop = decodeMIDI(new Uint8Array(pending.result));
      result("New loop with " + describe(loop.steps, loop.bpm) + ".", loop);
    } catch (error) {
      result(error.message);
    }
  };
  pending.readAsArrayBuffer(file);
};

$("midi-apply").onclick = () => {
  if (!files.open || !preview || mode !== "idle" || arming) return;
  pattern.splice(0, size, ...preview.steps);
  setTempo(preview.bpm);
  files.close();
  updateBeats();
  controls();
  say("Loop imported. Choose Play loop or add a layer.");
  store();
};

function leave() {
  stop("Playback stopped.");
  if (ac) ac.suspend().catch(() => {});
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) leave();
});
window.addEventListener("pagehide", () => {
  if (files.open) files.close();
  resetImport();
  leave();
});
controls();
