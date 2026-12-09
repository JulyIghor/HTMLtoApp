const native = window.HTMLtoApp;

// Convert Core Motion's device axes to screen axes. Positive x is right, positive y is down.
export function screenGravity(sample, angle = screen.orientation?.angle ?? window.orientation ?? 0) {
  const x = sample.x,
    y = -sample.y;
  switch ((angle % 360 + 360) % 360) {
    case 90:
      return [y, -x];
    case 180:
      return [-x, -y];
    case 270:
      return [-y, x];
    default:
      return [x, y];
  }
}

// Never request consent at startup. Both consumers also offer a touch-only path.
export function accelerometer(onSample, onStop) {
  let active = false,
    generation = 0;
  async function stop() {
    generation++;
    const wasActive = active;
    active = false;
    if (wasActive) await native?.motion?.stop?.().catch(() => {});
  }
  window.addEventListener("htmltoapp-motion", ({
    detail
  }) => {
    if (active && detail.sensor === "accelerometer") onSample(detail);
  });
  window.addEventListener("htmltoapp-motionerror", ({
    detail
  }) => {
    if (active) {
      void stop();
      onStop(detail.message || "Motion stopped.");
    }
  });

  function leave() {
    if (active) {
      void stop();
      onStop("Motion stopped. Start it again when you're ready.");
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) leave();
  });
  window.addEventListener("pagehide", leave);
  return {
    async available() {
      try {
        return typeof native?.device?.getInfo === "function" && typeof native?.motion?.start === "function" &&
          typeof native.motion.stop === "function" && Boolean((await native.device.getInfo()).capabilities.accelerometer);
      } catch {
        return false;
      }
    },
    async start() {
      const ticket = ++generation;
      active = true;
      try {
        await native.motion.start("accelerometer", 24);
      } catch (error) {
        if (ticket === generation) active = false;
        throw error;
      }
      return active && ticket === generation;
    },
    stop
  };
}
