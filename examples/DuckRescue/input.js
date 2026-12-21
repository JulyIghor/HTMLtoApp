const keys = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "KeyW", "KeyS", "KeyA", "KeyD", "Space"]);
const limit = value => Math.max(-1, Math.min(1, value));
const byId = id => document.getElementById(id);

// Screen coordinates point down. The simulation measures clockwise from north.
function course(x, y, deadzone, range) {
  const length = Math.hypot(x, y);
  if (length > deadzone) return { heading: Math.atan2(x, -y), gas: Math.min(1, length / range) };
}

function gamepad() {
  let pads;
  try {
    pads = navigator.getGamepads?.();
  } catch {
    return; // The host can restrict controller access.
  }
  for (const pad of pads || []) {
    if (!pad || pad.connected === false) continue;
    const down = i => Number(!!pad.buttons[i]?.pressed);
    const aim = course(down(15) - down(14), down(13) - down(12), 0, 1)
      || course(pad.axes[0], pad.axes[1], 0.2, 1);
    const gas = pad.buttons[7]?.value || 0;
    const horn = !!down(0);
    if (aim || horn || gas > 0.05) {
      return { aim, horn, gas: gas > 0.05 ? limit(gas) : 0 };
    }
  }
}

export class Pilot {
  constructor(api, caps, notify) {
    this.motion = caps?.accelerometer && api?.motion;
    this.notify = notify;
    this.active = true;
    this.keys = new Set();
    this.pointers = new Map();
    this.reset();

    window.addEventListener("keydown", e => {
      if (!this.active || !keys.has(e.code) || e.metaKey || e.ctrlKey || e.altKey ||
          e.target.closest?.("input, textarea, select, [contenteditable], dialog")) return;
      e.preventDefault();
      if (e.repeat || this.keys.has(e.code)) return;
      this.keys.add(e.code);
      if (e.code === "Space") this.pulse();
    });
    window.addEventListener("keyup", e => this.keys.delete(e.code));
    window.addEventListener("pointerdown", e => {
      const control = e.target.closest?.("#wheel, #sea, #go, #horn");
      if (!this.active || e.button !== 0 || !control || this.pointers.has(control.id)) return;
      e.preventDefault();
      control.setPointerCapture(e.pointerId);
      this.pointers.set(control.id, e.pointerId);
      if (control.id !== "sea") control.classList.add("pressed");
      if (control.id === "horn") this.pulse();
      this.move(e);
    });
    window.addEventListener("pointermove", e => this.move(e));
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
      window.addEventListener(event, e => {
        for (const [id, pointer] of this.pointers) {
          if (pointer === e.pointerId) this.release(id);
        }
      });
    }
    window.addEventListener("blur", () => this.reset());
    window.addEventListener("resize", () => this.reset());
    const suspend = () => { this.reset(); this.stopTilt(); };
    window.addEventListener("pagehide", suspend);
    document.addEventListener("visibilitychange", () => { if (document.hidden) suspend(); });
    window.addEventListener("htmltoapp-focuschange", e => { if (!e.detail.focused) suspend(); });
    window.addEventListener("htmltoapp-devicechange", e => {
      this.orientation = e.detail.interfaceOrientation;
    });
    window.addEventListener("htmltoapp-motion", e => this.sample(e.detail));
    window.addEventListener("htmltoapp-motionerror", e => {
      if (!this.tilt && !this.starting) return;
      this.running = false; // The bridge already stopped the failed stream.
      this.stopTilt();
      notify(e.detail?.message || "Tilt stopped. Use the wheel or try again.");
    });
    api?.device?.getInfo?.().then(info => {
      this.orientation ??= info.interfaceOrientation;
    }).catch(() => {}); // Fall back to screen orientation.
  }

  move(e) {
    if (this.pointers.get("sea") === e.pointerId) {
      const box = byId("sea").getBoundingClientRect();
      this.sea = course(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height * 0.54, 5, 36);
      // A mouse has only one pointer. On touch, only Go controls speed.
      if (this.sea && e.pointerType !== "mouse") this.sea.gas = 0;
      return;
    }
    if (this.pointers.get("wheel") !== e.pointerId) return;
    // Grab the rim to rotate it. Grab the hub for a short sideways thumb drag.
    if (!this.grab) {
      const box = byId("wheel").getBoundingClientRect();
      const r = box.width / 2, cx = box.left + r, cy = box.top + r;
      const x = e.clientX - cx, y = e.clientY - cy;
      this.grab = {cx,cy,r, start:e.clientX, slide:Math.hypot(x,y)<r*.5, angle:Math.atan2(y,x)};
      return;
    }
    const g = this.grab;
    if (g.slide) {
      this.turnWheel((e.clientX - g.start) / (g.r * .78));
      return;
    }
    const x = e.clientX - g.cx, y = e.clientY - g.cy;
    // Crossing the hub must not snap the wheel to the opposite lock.
    if (Math.hypot(x,y) < g.r*.24) { g.angle = undefined; return; }
    const angle = Math.atan2(y,x);
    if (g.angle !== undefined) {
      const delta = angle - g.angle;
      this.turnWheel(this.wheel + Math.atan2(Math.sin(delta),Math.cos(delta)) / (Math.PI * .4));
    }
    g.angle = angle;
  }

  turnWheel(value) {
    if (this.wheel === limit(value)) return;
    this.wheel = limit(value);
    const wheel = byId("wheel");
    wheel.style.setProperty("--turn", this.wheel * 72 + "deg");
    wheel.setAttribute("aria-valuenow", Math.round(this.wheel * 100));
  }

  release(id) {
    const control = byId(id);
    const pointer = this.pointers.get(id);
    this.pointers.delete(id);
    if (id !== "sea") control?.classList.remove("pressed");
    if (control?.hasPointerCapture(pointer)) control.releasePointerCapture(pointer);
    if (id === "wheel") {
      this.grab = undefined;
      this.turnWheel(0);
    }
    if (id === "sea") this.sea = undefined;
  }

  pulse() {
    const now = performance.now();
    // The simulation needs a low frame between successive horn taps.
    this.hornGap = this.lastHorn;
    this.hornUntil = now + 150;
    this.repeatAt = now + 1350;
  }

  read() {
    if (!this.active || document.hidden) return { gas: 0, steer: 0, horn: false };
    const pad = gamepad();
    const held = this.keys.has("Space") || this.pointers.has("horn") || pad?.horn;
    const now = performance.now();
    if ((pad?.horn && !this.padHorn) || (held && now >= this.repeatAt)) this.pulse();
    this.padHorn = pad?.horn;
    const horn = !this.hornGap && now < this.hornUntil;
    this.hornGap = false;
    this.lastHorn = horn;
    byId("horn")?.classList.toggle("pressed", !!held);
    const down = (arrow, key) => Number(this.keys.has(arrow) || this.keys.has(key));
    const x = down("ArrowRight", "KeyD") - down("ArrowLeft", "KeyA");
    const y = down("ArrowDown", "KeyS") - down("ArrowUp", "KeyW");
    const wheelKeys = document.activeElement === byId("wheel") && !this.grab;
    if ((wheelKeys || this.keyTurn) && !this.grab) {
      this.keyTurn = wheelKeys && !!x;
      this.turnWheel(this.keyTurn ? x : 0);
    }
    const steering = this.grab || wheelKeys;
    const aim = steering ? undefined : this.sea || course(x, y, 0, 1) || pad?.aim;
    const gas = this.pointers.has("go") ? 1 :
      pad?.gas || (steering ? Math.max(0, -y) : aim?.gas || 0);
    byId("go").classList.toggle("pressed", gas > 0);
    return { gas, steer: steering ? this.wheel : aim ? 0 : this.steer, heading: aim?.heading, horn };
  }

  reset() {
    this.keys.clear();
    for (const id of this.pointers.keys()) this.release(id);
    this.hornUntil = this.repeatAt = this.steer = 0;
    this.padHorn = this.hornGap = this.lastHorn = false;
    this.keyTurn = false;
    this.turnWheel(0);
    byId("horn")?.classList.remove("pressed");
    byId("go")?.classList.remove("pressed");
    this.neutral = undefined;
  }

  setActive(active) {
    this.active = active;
    if (!active) {
      this.reset();
      this.stopTilt();
    }
  }

  sample(data) {
    if (!this.tilt || data?.sensor !== "accelerometer") return;
    // Project gravity onto screen-right, recalibrating after each rotation.
    const angle = window.screen?.orientation?.angle ?? window.orientation ?? 0;
    const axis = { portrait: 0, landscapeRight: 90, landscapeLeft: 270,
      portraitUpsideDown: 180 }[this.orientation] ?? (angle + 360) % 360;
    const value = [data.x, -data.y, -data.x, data.y][axis / 90];
    if (!Number.isFinite(value)) return;
    if (axis !== this.axis || this.neutral === undefined) {
      this.axis = axis;
      this.neutral = value;
    }
    const delta = value - this.neutral;
    this.steer = Math.abs(delta) <= 0.04 ? 0 : limit((delta - Math.sign(delta) * 0.04) / 0.32);
  }

  get tilt() { return !!this.running; }

  async toggleTilt() {
    if (this.tilt || this.starting) {
      await this.stopTilt();
      return false;
    }
    if (!this.active || this.busy) return false;
    if (typeof this.motion?.start !== "function" || typeof this.motion.stop !== "function") {
      this.notify("Tilt is unavailable. Use the wheel to steer.");
      return false;
    }
    this.busy = this.starting = true;
    try {
      await this.motion.start("accelerometer", 30);
      // A pause may have cancelled the request while permission was pending.
      if (!this.starting) await this.motion.stop();
      else {
        this.reset();
        this.running = true;
        byId("wheel").hidden = true;
      }
    } catch (error) {
      this.notify(error?.message || "Could not enable tilt. Use the wheel to steer.");
    } finally {
      this.busy = this.starting = false;
    }
    return this.tilt;
  }

  async stopTilt() {
    this.starting = false;
    byId("wheel").hidden = false;
    this.neutral = undefined;
    this.steer = 0;
    if (!this.tilt) return;
    this.running = false;
    this.busy = true;
    try {
      await this.motion.stop();
    } catch (error) {
      this.notify(error?.message || "Could not stop tilt.");
    } finally {
      this.busy = false;
    }
  }
}
