import {
  $
} from "../GalleryKit/workshop.js";
import {
  steps,
  steepSeconds
} from "./recipe.js";

const main = document.querySelector("main"),
  key = "foldout-recipe.v1";
let step = 0,
  left = steepSeconds,
  deadline = 0;
const message = text => {
  $("status").textContent = text;
};
// Save an absolute deadline so the timer catches up after the player sleeps.
try {
  const s = JSON.parse(localStorage.getItem(key));
  if (s?.version === 1 && Number.isInteger(s.step) && s.step >= 0 && s.step < steps.length &&
    Number.isFinite(s.left) && s.left >= 0 && s.left <= steepSeconds && Number.isFinite(s.deadline) && s.deadline >= 0
  ) {
    ({
      step,
      left,
      deadline
    } = s);
  }
} catch {
  message("Saved progress is unavailable. You can still follow this recipe.");
}

function persist() {
  try {
    localStorage.setItem(key, JSON.stringify({
      version: 1,
      step,
      left,
      deadline
    }));
  } catch {
    message("This device could not save your place. The timer still works while open.");
  }
}

function showStep() {
  const [part, title, method] = steps[step];
  $("counter").textContent = (step + 1) + " of " + steps.length + "  /  " + part;
  $("step-name").textContent = title;
  $("method").textContent = method;
  $("back").disabled = !step;
  $("next").disabled = step === steps.length - 1;
  $("jump").value = String(step);
}
for (const [i, s] of steps.entries()) $("jump").add(new Option(s[0], String(i)));

function go(to) {
  step = Math.max(0, Math.min(steps.length - 1, to));
  showStep();
  persist();
}
$("back").onclick = () => go(step - 1);
$("next").onclick = () => go(step + 1);
$("jump").onchange = () => go(Number($("jump").value));

function seconds() {
  return deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : left;
}

function clock() {
  const s = seconds();
  $("time").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  if (deadline && !s) {
    deadline = left = 0;
    message("Time is up. Your tea is ready to strain.");
    persist();
  }
  $("timer").textContent = deadline ? "Pause timer" : (!left || left === steepSeconds ? "Start timer" :
    "Resume timer");
}
$("timer").onclick = () => {
  if (deadline) {
    left = seconds();
    deadline = 0;
    message("Timer paused.");
  } else {
    deadline = Date.now() + (left || steepSeconds) * 1000;
    message("Timer running. You can read the other steps.");
  }
  clock();
  persist();
};
$("reset").onclick = () => {
  deadline = 0;
  left = steepSeconds;
  clock();
  message("Timer reset.");
  persist();
};
setInterval(clock, 250);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) clock();
});

// Division and occlusion rectangles are in player points. Don't infer a hinge from a wide screen.
function layout(info) {
  if (info?.platform) $("watch-guide").hidden = !["iphone", "ipad"].includes(info.platform);
  delete main.dataset.fold;
  if (!info?.width || !info.height) return;
  const w = innerWidth,
    h = innerHeight;
  for (const r of info.reservedRegions || []) {
    const x = r.x * w / info.width,
      y = r.y * h / info.height,
      rw = r.width * w / info.width,
      rh = r.height * h / info.height;
    const across = rh >= h * 0.65 && x >= 96 && w - (x + rw) >= 96;
    const down = rw >= w * 0.65 && y >= 96 && h - (y + rh) >= 96;
    if (!across && !down) continue;
    main.style.setProperty("--before", (across ? x : y) + "px");
    main.style.setProperty("--band", Math.max(2, across ? rw : rh) + "px");
    main.dataset.fold = across ? "across" : "down";
    return;
  }
  // Some folded layouts report an angle but no physical division. Give each page
  // half of the available space without treating that midpoint as a measured hinge.
  if (info.hinge?.status === "partiallyOpen") {
    main.style.setProperty("--before", "50%");
    main.style.setProperty("--band", "0px");
    main.dataset.fold = w > h ? "across" : "down";
  }
}
const device = window.HTMLtoApp?.device;
if (device?.getInfo) {
  let revision = 0;
  window.addEventListener("htmltoapp-devicechange", e => {
    revision++;
    layout(e.detail);
  });
  const request = revision;
  device.getInfo().then(info => {
    if (request === revision) layout(info);
  }).catch(() => {});
}
showStep();
clock();
