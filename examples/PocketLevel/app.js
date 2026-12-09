import { $ } from "../GalleryKit/workshop.js";
import { accelerometer, screenGravity } from "../GalleryKit/motion.js";

const radians = Math.PI / 180;
let mode = "idle",
  current = null,
  reference = [0, 0],
  calibrated = false,
  inside = false;
let available = false,
  hasHaptics = false;
const sensor = accelerometer(sample => {
  const axes = screenGravity(sample);
  // A stationary accelerometer sees gravity. Filter hand tremor before computing the slope.
  const angles = axes.map((value, i) => Math.atan2(value, Math.hypot(axes[1 - i], sample.z)) / radians);
  current = current ? angles.map((v, i) => current[i] * 0.75 + v * 0.25) : angles;
  render();
}, message => {
  reset();
  $("status").textContent = message;
});

function controls() {
  $("zero").disabled = !current;
  $("start").disabled = !available || mode === "live" || mode === "starting";
  $("stop").disabled = mode !== "live";
  for (const id of ["across", "along"]) $(id).disabled = ["live", "starting"].includes(mode);
}

function reset() {
  mode = "idle";
  current = null;
  reference = [0, 0];
  calibrated = inside = false;
  $("reading").textContent = "Waiting for a reading";
  $("bubble").style.left = $("bubble").style.top = "50%";
  controls();
}

function render() {
  const [x, y] = current.map((v, i) => v - reference[i]);
  const distance = Math.hypot(x, y),
    scale = 39 / Math.max(20, distance);
  $("bubble").style.left = (50 + x * scale) + "%";
  $("bubble").style.top = (50 + y * scale) + "%";
  // Hysteresis prevents repeated taps when a reading hovers around the target.
  const matches = distance < (inside ? 1.4 : 0.8);
  if (calibrated && matches && !inside && mode === "live" && hasHaptics)
    window.HTMLtoApp.haptics.impact().catch(() => {});
  inside = matches;
  $("reading").textContent = (mode === "practice" ? "Practice | " : "") +
    "Across " + x.toFixed(1) + "°  ·  Along " + y.toFixed(1) + "°" +
    (calibrated && matches ? "  ·  Match" : "");
  controls();
}
$("start").onclick = async () => {
  reset();
  mode = "starting";
  controls();
  $("status").textContent = "Requesting motion access...";
  try {
    if (!await sensor.start()) return;
    mode = "live";
    controls();
    $("status").textContent = "Rest the device flat and tap Set zero here.";
  } catch (error) {
    reset();
    $("status").textContent = error.message || String(error);
  }
};
$("stop").onclick = async () => {
  await sensor.stop();
  reset();
  $("status").textContent = "Sensor stopped.";
};
$("zero").onclick = () => {
  if (!current) return;
  reference = [...current];
  calibrated = inside = true;
  render();
  $("status").textContent = "Reference set. Keep the same device orientation to compare slopes.";
};

function practice() {
  if (mode === "live" || mode === "starting") return;
  mode = "practice";
  current = [Number($("across").value), Number($("along").value)];
  $("status").textContent = available ? "Practice only. Move a slider to compare two slopes." :
    "These sliders simulate tilt. Live measurements need a physical device with an accelerometer.";
  render();
}
$("practice").ontoggle = () => {
  if ($("practice").open && mode === "idle") practice();
};
$("across").oninput = $("along").oninput = practice;
available = await sensor.available();
hasHaptics = typeof window.HTMLtoApp?.haptics?.impact === "function" &&
  Boolean((await window.HTMLtoApp.device?.getInfo?.().catch(() => null))?.capabilities?.haptics);
controls();
$("status").textContent = available ? "Start the sensor when the device is resting on a surface." :
  "No accelerometer available. Try the practice sliders or use a physical device.";
if (!available) $("practice").open = true;
