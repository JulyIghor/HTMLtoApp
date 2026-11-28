// The aquarium has no native dependencies. Give it app records and a click handler,
// and it can draw the same school in a browser, in Preview, or in an exported app.
class AquariumTank {
  constructor(onSelect) {
    this.onSelect = onSelect;
    this.school = document.querySelector("#school");
    this.template = document.querySelector("#fish-template");
    this.water = new AquariumWater(document.querySelector("#bubbles"));
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.fish = [];
    this.nextId = 0;
    this.lastFrame = 0;
    this.frame = 0;
  }

  resize() {
    const pond = this.school.getBoundingClientRect();
    this.width = pond.width;
    this.height = pond.height;
    const area = this.width * this.height;
    const capacity = clamp(Math.floor(area / 34000), 3, 12);
    this.fishWidth = Math.min(clamp(Math.sqrt(area / capacity) * 0.68, 80, 170), this.width * 0.42);
    this.school.style.setProperty("--fish-width", this.fishWidth + "px");
    this.water.resize();
    return capacity;
  }

  showApps(apps, direction) {
    const visibleIds = new Set(apps.map((app) => app.id));
    const firstSchool = !this.fish.some(fish => !fish.leaving);
    for (const fish of this.fish) {
      if (fish.leaving || visibleIds.has(fish.app.id)) continue;
      fish.leaving = true;
      fish.removeAt = performance.now() + (this.motion.matches ? 0 : 650);
      fish.targetX = direction > 0 ? -this.fishWidth * 2 : this.width + this.fishWidth * 2;
      fish.targetY = fish.y;
      fish.button.disabled = true;
      fish.button.classList.add("out");
    }
    // Keep existing buttons (and their keyboard focus) when a search or resize retains an app.
    apps.forEach((app, index) => {
      let fish = this.fish.find((item) => !item.leaving && item.app.id === app.id);
      if (!fish) {
        fish = this.createFish(app, direction);
        this.fish.push(fish);
      }
      if (this.motion.matches || firstSchool) {
        const columns = Math.max(
          1,
          Math.ceil(Math.sqrt((apps.length * this.width) / Math.max(1, this.height))),
        );
        const rows = Math.ceil(apps.length / columns);
        const bounds = this.bounds();
        fish.x = clamp((((index % columns) + 0.5) * this.width) / columns, bounds.left, bounds.right);
        fish.y = clamp(
          ((Math.floor(index / columns) + 0.5) * this.height) / rows,
          bounds.top,
          bounds.bottom,
        );
      }
      this.position(fish, 0);
    });
  }

  createFish(app, direction) {
    const palettes = [
      ["#ffe08a", "#ffa23a", "#ff5f4a", "#ff4d6d"],
      ["#9bf0ff", "#2d9cff", "#6a5cff", "#7ee8fa"],
      ["#fff2a0", "#ffc22b", "#ff7a3c", "#ffd86b"],
      ["#b8ffd9", "#27c4a1", "#0f7f8d", "#9bf6c3"],
      ["#ffc2e0", "#ff6fb0", "#b83280", "#ff9ecb"],
      ["#dcc8ff", "#9a6cff", "#4c2fbf", "#c7a6ff"],
      ["#f9ffa0", "#9be15d", "#1fa971", "#f9f871"],
      ["#ffd0c4", "#ff7a7a", "#c0392b", "#ffb3a7"],
    ];
    // Hash the name so an app keeps its colors as the user searches or turns pages.
    const hash = [...app.name].reduce((value, letter) => (value * 31 + letter.charCodeAt(0)) >>> 0, 7);
    const colors = palettes[hash % palettes.length];
    const button = this.template.content.firstElementChild.cloneNode(true);
    ["--light", "--mid", "--shade", "--fin"].forEach((key, index) =>
      button.style.setProperty(key, colors[index]),
    );
    button.style.setProperty("--tail-period", (0.45 + (hash % 7) / 12).toFixed(2) + "s");
    const paintId = "fish-" + this.nextId++;
    button.querySelector("linearGradient").id = paintId;
    button.querySelector("clipPath").id = paintId + "-clip";
    button.querySelector(".fish-body").setAttribute("fill", "url(#" + paintId + ")");
    button.querySelector(".fish-highlights").setAttribute("clip-path", "url(#" + paintId + "-clip)");
    button.setAttribute("aria-label", "Open " + app.name);
    button.querySelector(".label").textContent = app.name;
    const initial = button.querySelector(".initial");
    initial.textContent = ([...app.name][0] || "?").toUpperCase();
    const facing = direction > 0 ? -1 : 1;
    const fish = {
      app,
      button,
      initial,
      image: button.querySelector("img"),
      slot: button.querySelector(".slot"),
      tilt: button.querySelector(".fish-tilt"),
      turn: button.querySelector(".fish-turn"),
      x: direction > 0 ? this.width + this.fishWidth : -this.fishWidth,
      y: randomBetween(this.fishWidth * 0.4, Math.max(this.fishWidth, this.height - this.fishWidth)),
      vx: 0,
      vy: 0,
      direction: facing,
      facing,
      speedFactor: 1,
      speed: this.fishWidth * randomBetween(0.22, 0.42),
      phase: randomBetween(0, Math.PI * 2),
      hovered: false,
      focused: false,
      leaving: false,
    };
    button.onmouseenter = () => {
      fish.hovered = true;
    };
    button.onmouseleave = () => {
      fish.hovered = false;
    };
    button.onfocus = () => {
      fish.focused = true;
    };
    button.onblur = () => {
      fish.focused = false;
    };
    button.onclick = () => this.onSelect(fish);
    this.school.append(button);
    this.chooseDestination(fish, performance.now());
    return fish;
  }

  showIcon(id, url) {
    if (!url) return; // Keep the initial when macOS has no icon for an app.
    for (const fish of this.fish) {
      if (fish.leaving || fish.app.id !== id || fish.image.getAttribute("src") === url) continue;
      fish.image.src = url;
      fish.image.hidden = false;
      fish.initial.hidden = true;
    }
  }

  bounds() {
    const halfWidth = this.fishWidth / 2,
      halfHeight = (this.fishWidth * 0.618) / 2;
    return {
      left: halfWidth + 8,
      right: Math.max(halfWidth + 9, this.width - halfWidth - 8),
      top: halfHeight + 6,
      bottom: Math.max(halfHeight + 7, this.height - halfHeight - 28),
    };
  }

  chooseDestination(fish, now) {
    const bounds = this.bounds();
    fish.targetX = randomBetween(bounds.left, bounds.right);
    fish.targetY = randomBetween(bounds.top, bounds.bottom);
    fish.turnAt = now + randomBetween(3500, 8000);
  }

  swim(fish, seconds, now, bounds) {
    // Slow a fish under the pointer or keyboard focus so it is easier to catch.
    const active = fish.leaving || (!fish.hovered && !fish.focused);
    fish.speedFactor += ((active ? 1 : 0) - fish.speedFactor) * Math.min(1, seconds * 6);
    const dx = fish.targetX - fish.x,
      dy = fish.targetY - fish.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (!fish.leaving && (distance < 30 || now > fish.turnAt)) this.chooseDestination(fish, now);
    const speed = fish.speed * fish.speedFactor * (fish.leaving ? 5 : 1);
    const ease = Math.min(1, seconds * 1.6);
    fish.vx += ((dx / distance) * speed - fish.vx) * ease;
    fish.vy += ((dy / distance) * speed * 0.6 - fish.vy) * ease;
    if (!fish.leaving) {
      // The school steers around its neighbors, then eases back from the tank walls.
      for (const other of this.fish) {
        if (other === fish || other.leaving) continue;
        const awayX = fish.x - other.x,
          awayY = (fish.y - other.y) * 1.6;
        const gap = Math.hypot(awayX, awayY) || 1,
          radius = this.fishWidth * 0.8;
        if (gap >= radius) continue;
        const push = (1 - gap / radius) * this.fishWidth * 4.5 * seconds;
        fish.vx += (awayX / gap) * push;
        fish.vy += (awayY / gap) * push * 0.6;
      }
      fish.vx += (clamp(fish.x, bounds.left, bounds.right) - fish.x) * seconds * 2;
      fish.vy += (clamp(fish.y, bounds.top, bounds.bottom) - fish.y) * seconds * 3;
    }
    fish.x += fish.vx * seconds;
    fish.y += fish.vy * seconds;
    if (Math.abs(fish.vx) > 6) fish.direction = Math.sign(fish.vx);
    fish.facing += (fish.direction - fish.facing) * Math.min(1, seconds * 7);
  }

  position(fish, time) {
    const tilt = clamp((Math.atan2(fish.vy, Math.abs(fish.vx) + 25) * 180) / Math.PI, -20, 20);
    const bob = this.motion.matches ? 0 : Math.sin(time * 1.6 + fish.phase) * 3;
    fish.button.style.transform = `translate3d(${fish.x - this.fishWidth / 2}px, ${fish.y - this.fishWidth * 0.309 + bob}px, 0)`;
    fish.tilt.style.transform = `rotate(${tilt * Math.sign(fish.facing || 1)}deg)`;
    fish.turn.style.transform = `scaleX(${fish.facing})`;
    // Flip the icon back so app artwork and lettering never appear mirrored.
    fish.slot.style.transform = `translate(-50%, -50%) scaleX(${fish.facing})`;
  }

  start() {
    const tick = (now) => {
      const seconds = Math.min(0.05, (now - (this.lastFrame || now)) / 1000);
      this.lastFrame = now;
      const bounds = this.bounds();
      this.fish = this.fish.filter((fish) => {
        if (fish.leaving && now >= fish.removeAt) {
          fish.button.remove();
          return false;
        }
        if (!this.motion.matches) {
          this.swim(fish, seconds, now, bounds);
          this.position(fish, now / 1000);
        }
        return true;
      });
      if (!this.motion.matches) this.water.draw(seconds, now / 1000);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  stop() {
    cancelAnimationFrame(this.frame);
  }
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}
function randomBetween(low, high) {
  return low + Math.random() * (high - low);
}

// Render the scenery once per frame rather than creating a DOM node for every bubble.
class AquariumWater {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.bubbles = [];
  }

  bubble(scattered) {
    return {
      x: Math.random() * this.width,
      y: scattered ? Math.random() * this.height : this.height + 10,
      radius: randomBetween(1.5, 6.5),
      speed: randomBetween(14, 44),
      phase: randomBetween(0, Math.PI * 2),
      speck: Math.random() < 0.35,
    };
  }

  resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    if (this.width === width && this.height === height && this.scale === devicePixelRatio) return;
    this.width = width;
    this.height = height;
    this.scale = devicePixelRatio || 1;
    this.canvas.width = Math.round(width * this.scale);
    this.canvas.height = Math.round(height * this.scale);
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    const count = Math.floor(clamp((width * height) / 20000, 12, 60));
    this.bubbles = Array.from({ length: count }, () => this.bubble(true));
    const plants = document.querySelector("#plants");
    const svgNS = "http://www.w3.org/2000/svg";
    plants.replaceChildren();
    for (let i = 0; i < Math.max(2, Math.floor(width / 150)); i++) {
      const weed = document.createElementNS(svgNS, "svg");
      weed.setAttribute("class", "weed");
      weed.setAttribute("viewBox", "0 0 40 100");
      weed.setAttribute("preserveAspectRatio", "none");
      weed.style.left = randomBetween(2, 96) + "%";
      weed.style.height = clamp(height * randomBetween(0.12, 0.28), 50, 200) + "px";
      weed.style.animationDelay = -randomBetween(0, 4) + "s";
      const stalk = document.createElementNS(svgNS, "path");
      stalk.setAttribute("d", "M20 100C4 76 36 58 20 32S24 6 20 0");
      stalk.setAttribute("fill", "none");
      stalk.setAttribute("stroke", `hsl(${randomBetween(135, 175)}, 55%, ${randomBetween(30, 45)}%)`);
      stalk.setAttribute("stroke-width", "7");
      stalk.setAttribute("stroke-linecap", "round");
      weed.append(stalk);
      plants.append(weed);
    }
    this.draw(0, 0);
  }

  burst(fish) {
    const pond = document.querySelector("#pond").getBoundingClientRect();
    const water = this.canvas.getBoundingClientRect();
    for (let i = 0; i < 14; i++) {
      this.bubbles.push({
        ...this.bubble(false),
        once: true,
        speck: false,
        x: fish.x + pond.left - water.left + randomBetween(-20, 20),
        y: fish.y + pond.top - water.top + randomBetween(-10, 20),
        speed: randomBetween(50, 110),
      });
    }
  }

  draw(seconds, time) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= b.speed * seconds * (b.speck ? 0.3 : 1);
      b.x += Math.sin(time * 1.3 + b.phase) * 15 * seconds;
      if (b.y < -10) {
        if (b.once) {
          this.bubbles.splice(i, 1);
          continue;
        }
        Object.assign(b, this.bubble(false));
      }
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.speck ? b.radius * 0.35 : b.radius, 0, Math.PI * 2);
      ctx.fillStyle = b.speck ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.08)";
      ctx.fill();
      if (!b.speck) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255,255,255,.55)";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.x - b.radius * 0.3, b.y - b.radius * 0.3, b.radius * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,.8)";
        ctx.fill();
      }
    }
  }
}
