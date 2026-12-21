import { insideShore, alongShore } from "./shore.js";

// Distances are in lake units, angles clockwise from north, times in seconds.
const HALF_X = 24, HALF_Z = 18;
const HULL = 0.8;
const SWIM_SPACE = 2 * HULL;
const HOME_RADIUS = 2.8;
const PICKUP = 1.48;
const HIT_RADIUS = HULL + 0.29;
const HORN_RANGE = 6.5;
const PULSE = 1.25;
const SPACING = 0.86;
const SAMPLE = 0.35;
const TAU = Math.PI * 2;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const bearing = (from, to) => Math.atan2(to.x - from.x, from.z - to.z);

function turn(angle, target, limit) {
  const delta = target - angle;
  return angle + clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -limit, limit);
}

function randomStream(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clear(map, x, z, radius) {
  if (Math.abs(x) > HALF_X - radius || Math.abs(z) > HALF_Z - radius) return false;
  if (map.shore && !insideShore(map.shore, x, z, radius)) return false;
  for (const island of map.islands) {
    if ((x - island.x) ** 2 + (z - island.z) ** 2 < (radius + island.r) ** 2) return false;
  }
  return true;
}

// Flood out from the dock. Leave enough extra room that even the midpoint
// of an edge between two valid cells clears a circular shore.
function reachableWater(map) {
  const cols = HALF_X * 4 + 1;
  const cells = new Array(cols * (HALF_Z * 4 + 1));
  let start = -1, nearest = Infinity;
  for (let i = 0; i < cells.length; i++) {
    const x = (i % cols) / 2 - HALF_X;
    const z = Math.floor(i / cols) / 2 - HALF_Z;
    if (!clear(map, x, z, HULL + 0.05)) continue;
    const point = { x, z };
    cells[i] = point;
    const d = distance(point, map.home);
    if (d < nearest) {
      nearest = d;
      start = i;
    }
  }
  if (nearest > HOME_RADIUS) throw new RangeError("No navigable water at home");
  const queue = [start], water = [cells[start]];
  cells[start] = null;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    for (const next of [i - 1, i + 1, i - cols, i + cols]) {
      if (!cells[next]) continue;
      water.push(cells[next]);
      queue.push(next);
      cells[next] = null;
    }
  }
  return water;
}

function spawnBoats(map, water, boats) {
  const players = [];
  for (const skin of boats) {
    const target = {
      x: map.home.x + (players.length - (boats.length - 1) / 2) * 2.25,
      z: map.home.z - 1.5
    };
    let best, bestCost = Infinity;
    for (const point of water) {
      let cost = distance(target, point);
      if (cost >= bestCost) continue;
      if (players.some(p => distance(p, point) < 2)) cost += 100;
      // Prefer a clear first run, even if it means shifting a lane slightly.
      for (let dz = 0.5; dz <= 5.5; dz += 0.5) {
        if (!clear(map, point.x, point.z - dz, HULL + 0.05)) {
          cost += 6 - dz;
          break;
        }
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = point;
      }
    }
    // Give a stationary boat room for a first train called in by the horn.
    const wake = [{ ...best }];
    for (let z = best.z + SAMPLE; clear(map, best.x, z, HULL); z += SAMPLE) {
      wake.push({ x: best.x, z });
    }
    players.push({
      ...best, a: 0, speed: 0, skin, trail: [], score: 0, horn: 0,
      hornHeld: false, bumpDelay: 0, wake
    });
  }
  return players;
}

function spawnDucks(g, water) {
  const random = randomStream(g.map.seed);
  const gold = g.mode === "treasure";
  function place(point, separation) {
    if (g.players.some(p => distance(point, p) < 2.3)) return;
    if (g.ducks.some(d => distance(point, d) < separation)) return;
    g.ducks.push({ id: g.ducks.length, ...point, a: random() * TAU, gold });
  }
  for (const p of g.players) {
    for (let dz = 0.5; dz <= 5.5; dz += 0.5) {
      const z = p.z - dz;
      if (!clear(g.map, p.x, z, SWIM_SPACE)) break;
      if (dz === 3 || (!gold && dz === 5.5)) place({ x: p.x, z }, 1.5);
    }
  }
  for (let i = water.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [water[i], water[j]] = [water[j], water[i]];
  }
  // Relax spacing on crowded maps without rejection sampling forever.
  for (const gap of [gold ? 5 : 1.9, 1.1, 0.6]) {
    for (const point of water) {
      // Don't lure the player right against a bank. On very small scans,
      // use the remaining boat-accessible water only as a last resort.
      if (distance(point, g.map.home) > 4 &&
          (gap === 0.6 || clear(g.map, point.x, point.z, SWIM_SPACE))) place(point, gap);
      if (g.ducks.length === g.total) return;
    }
  }
  throw new RangeError("Not enough connected water for the flock");
}

export function createGame(map, mode, boats) {
  const water = reachableWater(map);
  const g = {
    map, mode, time: 0, players: spawnBoats(map, water, boats),
    ducks: [], done: false, hitBy: null, total: mode === "treasure" ? 10 : 100
  };
  spawnDucks(g, water);
  return g;
}

// Project onto the shore, retaining the tangential part of the movement.
// If two shores pinch together, keep the previous safe position.
function move(map, body, dx, dz, radius) {
  let x = body.x + dx, z = body.z + dz;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (clear(map, x, z, radius)) {
      body.x = x;
      body.z = z;
      return attempt !== 0;
    }
    x = clamp(x, radius - HALF_X, HALF_X - radius);
    z = clamp(z, radius - HALF_Z, HALF_Z - radius);
    if (map.shore) [x,z] = alongShore(map.shore, x, z, radius);
    for (const island of map.islands) {
      const d = Math.hypot(x - island.x, z - island.z);
      if (d >= island.r + radius) continue;
      if (!d) return true;
      const scale = (island.r + radius + 0.0001) / d;
      x = island.x + (x - island.x) * scale;
      z = island.z + (z - island.z) * scale;
    }
  }
  return true;
}

function drive(g, i, input, dt, events) {
  const p = g.players[i];
  p.horn = Math.max(0, p.horn - dt);
  p.bumpDelay = Math.max(0, p.bumpDelay - dt);
  if (input.horn && !p.hornHeld) {
    p.horn = PULSE;
    events.push({ type: "horn", player: i, count: 1 });
  }
  p.hornHeld = !!input.horn;

  let gas = clamp(input.gas || 0, 0, 1);
  if (Number.isFinite(input.heading)) {
    p.a = turn(p.a, input.heading, 3.8 * dt);
    // Don't accelerate away from the stick while making a U-turn.
    gas *= Math.max(0.15, Math.cos(input.heading - p.a));
  } else {
    p.a += clamp(input.steer || 0, -1, 1) * 3.1 * dt;
  }
  const target = gas * 7.6;
  p.speed += (target - p.speed) * (1 - Math.exp(-4.5 * dt));
  if (!gas && Math.abs(p.speed) < 0.01) p.speed = 0;
  const travel = p.speed * dt;
  const hit = move(g.map, p, Math.sin(p.a) * travel, -Math.cos(p.a) * travel, HULL);
  if (hit && !p.bumpDelay && Math.abs(p.speed) > 1) {
    events.push({ type: "bump", player: i, count: 1 });
    p.bumpDelay = 0.65;
    p.speed *= 0.55;
  }
}

function separateBoats(g) {
  for (let i = 0; i < g.players.length; i++) {
    const a = g.players[i];
    for (let j = 0; j < i; j++) {
      const b = g.players[j];
      const d = distance(a, b);
      if (d >= HULL * 2) continue;
      const push = HULL - d / 2;
      const dx = d ? (a.x - b.x) * push / d : push;
      const dz = d ? (a.z - b.z) * push / d : 0;
      move(g.map, a, dx, dz, HULL);
      move(g.map, b, -dx, -dz, HULL);
    }
  }
}

// A horn shouldn't tow a duck across dry land.
function openChannel(map, duck, boat, length) {
  const dx = boat.x - duck.x, dz = boat.z - duck.z;
  if (map.shore) {
    const steps = Math.ceil(length / 0.35);
    for (let i = 1; i < steps; i++) {
      if (!insideShore(map.shore, duck.x + dx*i/steps, duck.z + dz*i/steps, HULL)) return false;
    }
  }
  for (const island of map.islands) {
    const t = clamp(((island.x - duck.x) * dx + (island.z - duck.z) * dz) /
      (length * length), 0, 1);
    const x = duck.x + dx * t, z = duck.z + dz * t;
    if ((x - island.x) ** 2 + (z - island.z) ** 2 < (island.r + HULL) ** 2) return false;
  }
  return true;
}

function swim(g, duck, dt) {
  let owner = -1, closest = Infinity;
  for (let i = 0; i < g.players.length; i++) {
    const p = g.players[i];
    const d = distance(duck, p);
    if (d >= closest) continue;
    if (d <= PICKUP || (p.horn > 0 && d <= HORN_RANGE && openChannel(g.map, duck, p, d))) {
      owner = i;
      closest = d;
    }
  }
  if (closest <= PICKUP) return owner;
  if (owner >= 0) {
    const p = g.players[owner];
    duck.a = turn(duck.a, bearing(duck, p), 9 * dt);
    const ratio = Math.min(1, 5.5 * dt / closest);
    move(g.map, duck, (p.x - duck.x) * ratio, (p.z - duck.z) * ratio, HULL);
    if (distance(duck, p) <= PICKUP) return owner;
  } else {
    // Small lazy circles leave the flock scattered even on long idle runs.
    duck.a += (duck.id % 2 ? 1 : -1) * 0.48 * dt;
    const drift = (0.22 + 0.09 * Math.sin(g.time * 2 + duck.id)) * dt;
    // After a horn has drawn a duck near the boat, let it drift back
    // naturally instead of snapping straight out to the wider margin.
    const margin = clear(g.map, duck.x, duck.z, SWIM_SPACE) ? SWIM_SPACE : HULL;
    if (move(g.map, duck, Math.sin(duck.a) * drift, -Math.cos(duck.a) * drift, margin)) {
      duck.a += Math.PI / 2;
    }
  }
  return -1;
}

// Keep a distance-sampled wake even when the boat has no passengers yet.
// New arrivals join at the front. Older ducks slide back along the same
// route instead of cutting corners or jumping to the far end of the train.
function follow(g, p, dt) {
  const wake = p.wake;
  if (distance(p, wake[0]) >= SAMPLE) {
    wake.unshift({ x: p.x, z: p.z });
    if (wake.length > Math.ceil((g.total * SPACING + 2) / SAMPLE)) wake.pop();
  }

  let near = p, far = wake[0], index = 0;
  let start = 0, length = distance(near, far);
  for (let i = 0; i < p.trail.length; i++) {
    const duck = p.trail[i];
    duck.lag = Math.min(1.5 + SPACING * i, (duck.lag ?? 0) + 5 * dt);
    while (index + 1 < wake.length && start + length < duck.lag) {
      start += length;
      near = far;
      far = wake[++index];
      length = distance(near, far);
    }
    const t = length ? Math.min(1, (duck.lag - start) / length) : 0;
    const x = near.x + (far.x - near.x) * t;
    const z = near.z + (far.z - near.z) * t;
    const gap = Math.hypot(x - duck.x, z - duck.z);
    if (gap > 15 * dt) {
      const scale = 15 * dt / gap;
      move(g.map, duck, (x - duck.x) * scale, (z - duck.z) * scale, 0.45);
    } else {
      duck.x = x;
      duck.z = z;
    }
    duck.a = turn(duck.a, length ? bearing(far, near) : p.a, 8 * dt);
    // Pickups swim through the hull to take their place behind it. They
    // become obstacles only after clearing the stern for the first time.
    if (!duck.inLine && duck.lag >= 1.5 && distance(p, duck) > HIT_RADIUS + 0.2) {
      duck.inLine = true;
    }
  }
}

function hitBoat(players) {
  for (const captain of players) {
    for (const duck of captain.trail) {
      if (!duck.inLine) continue;
      const index = players.findIndex(boat => distance(boat, duck) <= HIT_RADIUS);
      if (index !== -1) return index;
    }
  }
  return null;
}

export function step(g, inputs = [], dt = 1 / 60) {
  const events = [];
  if (g.done || !(dt > 0)) return events;
  dt = Math.min(dt, 1 / 20);
  g.time += dt;
  g.players.forEach((p, i) => drive(g, i, inputs[i] || {}, dt, events));
  separateBoats(g);
  // Test before moving the train or banking a rescue, including at the dock.
  g.hitBy = hitBoat(g.players);
  if (g.hitBy !== null) {
    g.done = true;
    return [{ type: "finish", player: g.hitBy, count: 0 }];
  }

  const caught = g.players.map(() => 0);
  let free = 0;
  for (const duck of g.ducks) {
    const owner = swim(g, duck, dt);
    if (owner === -1) {
      g.ducks[free++] = duck;
    } else {
      duck.lag = 0;
      g.players[owner].trail.unshift(duck);
      caught[owner]++;
    }
  }
  g.ducks.length = free;

  g.players.forEach((p, player) => {
    if (caught[player]) events.push({ type: "catch", player, count: caught[player] });
    if (p.trail.length && distance(p, g.map.home) <= HOME_RADIUS) {
      const count = p.trail.length;
      p.score += count;
      p.trail.length = 0;
      events.push({ type: "rescue", player, count });
    }
    follow(g, p, dt);
  });

  if (!free && g.players.every(p => !p.trail.length)) {
    g.done = true;
    let player = 0;
    if (g.mode === "race") {
      for (let i = 1; i < g.players.length; i++) {
        if (g.players[i].score > g.players[player].score) player = i;
      }
    } else {
      player = events[events.length - 1]?.player ?? 0;
    }
    events.push({ type: "finish", player, count: g.total });
  }
  return events;
}
