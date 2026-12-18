import {
  $,
  savePNG
} from "../GalleryKit/workshop.js";

const W = 480,
  H = 320,
  MAX_FRAMES = 24,
  MAX_POINTS = 24000;
const key = "flipbook-studio.v1",
  paper = $("paper"),
  ctx = paper.getContext("2d");
const output = window.HTMLtoApp;
const saveToFile = !!output?.android;
// Android's native image save and a regular download both open the document picker.
$("photos").hidden = typeof output?.photos?.saveImage !== "function";
$("share").hidden = typeof output?.share?.file !== "function";
if (saveToFile && !$("photos").hidden) {
  $("photos").textContent = "Save PNG strip";
  $("save").hidden = true;
}
let frames = [
    []
  ],
  selected = 0,
  drawing = null,
  pointer = null,
  timer = 0,
  preview = 0;
let keepDraft = true,
  pending = false,
  points = 0;

// Store strokes rather than screenshots so Undo stays possible after reopening the project.
try {
  const raw = localStorage.getItem(key);
  if (raw) {
    const data = JSON.parse(raw),
      inks = Array.from($("ink").options, o => o.value);
    if (data.version !== 1 || !Array.isArray(data.frames) || !data.frames.length || data.frames.length > MAX_FRAMES ||
      !data.frames.every(frame => Array.isArray(frame) && frame.every(s => inks.includes(s.ink) &&
        Array.isArray(s.xy) && s.xy.length && s.xy.length % 2 === 0 && s.xy.every(Number.isFinite)))) throw Error();
    const count = data.frames.flat().reduce((sum, s) => sum + s.xy.length / 2, 0);
    if (count > MAX_POINTS) throw Error();
    frames = data.frames;
    points = count;
    selected = frames.length - 1;
    $("status").textContent = "Reopened your drawing. Choose a frame to continue.";
  }
} catch {
  keepDraft = false;
  $("status").textContent =
    "The saved draft is unavailable. It will not be overwritten. Save your work as a PNG strip.";
}

function persist() {
  if (!keepDraft) {
    $("status").textContent = "Local draft unavailable. Use Save PNG strip to keep this drawing.";
    return;
  }
  try {
    localStorage.setItem(key, JSON.stringify({
      version: 1,
      frames
    }));
  } catch {
    $("status").textContent = "Local storage is full or unavailable. Save a PNG strip to keep your work.";
  }
}

function strokes(context, frame, opacity = 1) {
  context.save();
  context.globalAlpha = opacity;
  context.lineWidth = 5;
  context.lineCap = context.lineJoin = "round";
  for (const {
      ink,
      xy
    }
    of frame) {
    context.strokeStyle = context.fillStyle = ink;
    if (xy.length === 2) {
      context.beginPath();
      context.arc(xy[0], xy[1], 2.5, 0, Math.PI * 2);
      context.fill();
    } else {
      context.beginPath();
      context.moveTo(xy[0], xy[1]);
      for (let i = 2; i < xy.length; i += 2) context.lineTo(xy[i], xy[i + 1]);
      context.stroke();
    }
  }
  context.restore();
}

function paint(context, index, onion) {
  context.fillStyle = "#fff8e9";
  context.fillRect(0, 0, W, H);
  if (onion && index) strokes(context, frames[index - 1], 0.19);
  strokes(context, frames[index]);
}

function draw() {
  paint(ctx, timer ? preview : selected, !timer);
}

function thumbnail(index) {
  const mini = $("frames").children[index].firstChild,
    c = mini.getContext("2d");
  c.setTransform(mini.width / W, 0, 0, mini.height / H, 0, 0);
  paint(c, index, false);
}

function controls() {
  $("add").disabled = !!timer || frames.length >= MAX_FRAMES;
  $("undo").disabled = !!timer || !frames[selected].length;
  $("remove").disabled = !!timer || frames.length < 2;
  $("play").disabled = frames.length < 2;
  $("play").textContent = timer ? "Stop" : "Play";
  $("save").disabled = !!timer || pending || !points;
  $("photos").disabled = $("share").disabled = $("save").disabled;
  Array.from($("frames").children).forEach((b, i) => {
    b.disabled = !!timer;
    b.setAttribute("aria-pressed", String(i === (timer ? preview : selected)));
  });
}

function addThumbnail(index) {
  const b = document.createElement("button"),
    mini = document.createElement("canvas");
  mini.width = 96;
  mini.height = 64;
  mini.setAttribute("aria-hidden", "true");
  b.append(mini, String(index + 1));
  b.setAttribute("aria-label", "Frame " + (index + 1));
  b.onclick = () => {
    finish();
    selected = index;
    draw();
    controls();
    $("status").textContent = "Editing frame " + (index + 1) + ".";
  };
  $("frames").append(b);
  thumbnail(index);
}

function addPoint(e) {
  if (!drawing || points >= MAX_POINTS) return;
  const box = paper.getBoundingClientRect();
  const x = Math.round(Math.max(0, Math.min(W, (e.clientX - box.left) * W / box.width)));
  const y = Math.round(Math.max(0, Math.min(H, (e.clientY - box.top) * H / box.height)));
  const a = drawing.xy;
  if (a.length && Math.hypot(x - a[a.length - 2], y - a[a.length - 1]) < 2) return;
  a.push(x, y);
  points++;
  draw();
}
paper.onpointerdown = e => {
  if (timer || pointer !== null || e.button !== 0) return;
  if (points >= MAX_POINTS) {
    $("status").textContent = "This flipbook is full. Undo a stroke or save the strip.";
    return;
  }
  pointer = e.pointerId;
  paper.setPointerCapture(pointer);
  drawing = {
    ink: $("ink").value,
    xy: []
  };
  frames[selected].push(drawing);
  addPoint(e);
};
paper.onpointermove = e => {
  if (e.pointerId === pointer) addPoint(e);
};

function finish() {
  if (!drawing) return;
  drawing = null;
  pointer = null;
  thumbnail(selected);
  controls();
  persist();
}
paper.onpointerup = e => {
  if (e.pointerId === pointer) {
    addPoint(e);
    finish();
  }
};
paper.onlostpointercapture = paper.onpointercancel = e => {
  if (e.pointerId === pointer) finish();
};
$("undo").onclick = () => {
  finish();
  const s = frames[selected].pop();
  if (s) points -= s.xy.length / 2;
  draw();
  thumbnail(selected);
  controls();
  persist();
};
$("remove").onclick = () => {
  const dialog = $("confirm-delete");
  if (dialog.open) return;
  finish();
  dialog.returnValue = "";
  dialog.showModal();
};
$("confirm-delete").onclose = e => {
  if (e.target.returnValue !== "delete" || frames.length < 2) return;
  const [removed] = frames.splice(selected, 1);
  points -= removed.reduce((n, stroke) => n + stroke.xy.length / 2, 0);
  selected = Math.min(selected, frames.length - 1);
  $("frames").replaceChildren();
  frames.forEach((_, i) => addThumbnail(i));
  draw();
  controls();
  $("status").textContent = "Frame deleted.";
  persist();
};
$("add").onclick = () => {
  finish();
  if (frames.length >= MAX_FRAMES) return;
  selected = frames.length;
  frames.push([]);
  addThumbnail(selected);
  draw();
  controls();
  $("frames").lastChild.scrollIntoView({
    block: "nearest",
    inline: "nearest"
  });
  $("status").textContent = "Frame " + (selected + 1) + ". Trace the previous pose or draw something new.";
  persist();
};

function stop() {
  clearInterval(timer);
  timer = 0;
  draw();
  controls();
}

function play() {
  finish();
  preview = 0;
  timer = setInterval(() => {
    preview = (preview + 1) % frames.length;
    draw();
    controls();
  }, 1000 / Number($("fps").value));
  draw();
  controls();
  $("status").textContent = "Playing " + frames.length + " frames.";
}
$("play").onclick = () => {
  if (timer) {
    stop();
    $("status").textContent = "Playback stopped.";
  } else play();
};
$("fps").onchange = () => {
  if (timer) {
    stop();
    play();
  }
};
async function exportStrip(action) {
  finish();
  pending = true;
  controls();
  $("status").textContent = "Preparing the strip...";
  try {
    // Scale the horizontal strip to stay within mobile canvas limits, even at 24 frames.
    const strip = document.createElement("canvas");
    strip.width = 160 * frames.length;
    strip.height = 106;
    const c = strip.getContext("2d");
    frames.forEach((_, i) => {
      c.setTransform(160 / W, 0, 0, 106 / H, i * 160, 0);
      paint(c, i, false);
    });
    if (action === "save") {
      await savePNG(strip, "Flipbook-strip.png");
      $("status").textContent = "Choose where to save the PNG strip.";
    } else {
      const png = await new Promise((resolve, reject) =>
        strip.toBlob(blob => blob ? resolve(blob) : reject(Error("Could not create the strip.")), "image/png"));
      const completed = action === "photos"
        ? await output.photos.saveImage(png, "Flipbook-strip.png")
        : await output.share.file(png, "Flipbook-strip.png");
      $("status").textContent = !completed ? "Cancelled." : action === "share" ? "Strip shared." :
        saveToFile ? "PNG strip saved." : "Strip saved to Photos.";
    }
  } catch (error) {
    $("status").textContent = error.message || String(error);
  } finally {
    pending = false;
    controls();
  }
}
for (const action of ["save", "photos", "share"]) $(action).onclick = () => exportStrip(action);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    finish();
    stop();
  }
});
frames.forEach((_, i) => addThumbnail(i));
draw();
controls();
