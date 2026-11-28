// A separate canvas keeps the Dock icon independent of the aquarium window's size.
function paintDockFrame(ctx, seconds) {
  const size = 256;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(22, 22, 212, 212, 50);
  else ctx.rect(22, 22, 212, 212);
  ctx.clip();
  // Paint the water from the bright surface down to the dark seabed.
  let gradient = ctx.createLinearGradient(0, 22, 0, 234);
  gradient.addColorStop(0, "#62dbe8");
  gradient.addColorStop(0.35, "#1a98bb");
  gradient.addColorStop(0.72, "#0a5b86");
  gradient.addColorStop(1, "#06344f");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(60 + i * 62, 14);
    ctx.rotate(0.28 + Math.sin(seconds * 0.5 + i) * 0.05);
    gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, "rgba(255,255,255,.35)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(-12, 0, 24, 230);
    ctx.restore();
  }
  // Sand, swaying plants, and bubbles sit behind the fish.
  ctx.fillStyle = "#e3c88c";
  ctx.beginPath();
  ctx.ellipse(128, 262, 150, 48, 0, 0, 6.3);
  ctx.fill();
  ctx.lineCap = "round";
  ctx.lineWidth = 7;
  [
    [62, 52, 0],
    [190, 64, 2],
    [92, 38, 4],
  ].forEach(([x, h, p]) => {
    const s = Math.sin(seconds * 1.6 + p) * 9;
    ctx.strokeStyle = "#2fae7c";
    ctx.beginPath();
    ctx.moveTo(x, 228);
    ctx.bezierCurveTo(x - 8 + s * 0.3, 228 - h * 0.3, x + 10 + s * 0.7, 228 - h * 0.6, x + s, 228 - h);
    ctx.stroke();
  });
  ctx.fillStyle = "rgba(255,255,255,.28)";
  ctx.strokeStyle = "rgba(255,255,255,.7)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const y = 230 - ((seconds * 30 + i * 41) % 200),
      x = 70 + i * 24 + Math.sin(seconds * 2 + i) * 6;
    ctx.beginPath();
    ctx.arc(x, y, 3 + (i % 3) * 2, 0, 6.3);
    ctx.fill();
    ctx.stroke();
  }
  // Turn the whole fish, then rotate only the tail about its hinge.
  const x = 128 + Math.sin(seconds * 0.9) * 36,
    y = 118 + Math.sin(seconds * 1.8) * 8,
    face = Math.tanh(4 * Math.cos(seconds * 0.9));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.rotate(Math.cos(seconds * 1.8) * 0.06);
  ctx.save();
  ctx.translate(-38, 0);
  ctx.rotate(Math.sin(seconds * 9) * 0.35);
  ctx.fillStyle = "#ff5c7a";
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.bezierCurveTo(-14, -16, -30, -30, -44, -34);
  ctx.bezierCurveTo(-36, -8, -36, 8, -44, 34);
  ctx.bezierCurveTo(-30, 30, -14, 16, 4, 0);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#ff8a3d";
  ctx.beginPath();
  ctx.moveTo(-14, -24);
  ctx.bezierCurveTo(-6, -46, 20, -48, 28, -22);
  ctx.fill();
  gradient = ctx.createLinearGradient(0, -31, 0, 31);
  gradient.addColorStop(0, "#ff5f4a");
  gradient.addColorStop(0.5, "#ffa23a");
  gradient.addColorStop(1, "#ffe08a");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, 31, 0, 0, 6.3);
  ctx.fill();
  // Clip the white stripes to the orange ellipse before drawing the eye.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,.92)";
  ctx.fillRect(8, -34, 9, 68);
  ctx.fillRect(-24, -34, 8, 68);
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(32, -8, 6.5, 0, 6.3);
  ctx.fill();
  ctx.fillStyle = "#10243a";
  ctx.beginPath();
  ctx.arc(34, -8, 3.4, 0, 6.3);
  ctx.fill();
  ctx.restore();
  gradient = ctx.createLinearGradient(22, 22, 130, 130);
  gradient.addColorStop(0, "rgba(255,255,255,.28)");
  gradient.addColorStop(0.5, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();
}

async function animateAquariumDock(dock) {
  if (typeof dock?.isAvailable !== "function" || typeof dock.setIcon !== "function") return;
  try {
    if (!(await dock.isAvailable())) return;
  } catch {
    return;
  } // Preview never changes the host's Dock.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let timer,
    stopped = false,
    failures = 0;
  function stop() {
    stopped = true;
    clearTimeout(timer);
  }
  window.addEventListener("pagehide", stop, { once: true });
  async function paint() {
    if (stopped) return;
    try {
      paintDockFrame(ctx, motion.matches ? 0 : performance.now() / 1000);
      await dock.setIcon(canvas);
      failures = 0;
    } catch {
      if (++failures > 5) return;
    }
    // Schedule after the bridge replies. A busy Dock never builds up a queue of frames.
    if (!stopped && !motion.matches) timer = setTimeout(paint, 125);
  }
  await paint();
}
