import { insideShore, maxCorners, validOutline } from "./shore.js";

// Keep the wire vocabulary closed. No scan metadata or simulation history
// travels with a frame. Distances use hundredths, time and headings thousandths.
const modes = ["rescue", "race", "treasure"];
const skins = ["tug", "sub", "hover", "pirate", "turbo"];
const costumes = ["plain", "sailor", "flower", "pirate", "crown"];
const kinds = ["palm", "light", "rock", "fort", "falls", "chair", "sofa", "table", "bed", "door"];
const fields = ["t", "round", "seat", "style", "paused", "far", "mode", "time",
  "map", "players", "ducks", "hitBy"];

const centi = n => Math.round(n * 100);
const milli = n => Math.round(n * 1000);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const tuple = (row, size) => Array.isArray(row) && row.length === size;
const point = (x, z) => integer(x, -2400, 2400) && integer(z, -1800, 1800);
const pose = (x, z, a) => point(x, z) && integer(a, -3142, 3142);

function packDuck(d) {
  return [d.id, centi(d.x), centi(d.z), milli(wrap(d.a))];
}

// Even with worst-case signs and digits, 100 duck tuples cost <= 2300 ASCII
// bytes in total, whether free or in trails. A room adds at most 450 bytes.
export function pack(g, round, seat, style, paused, far) {
  const { seed, home, islands, shore } = g.map;
  return {
    t: "frame", round, seat, style, paused, far, mode: g.mode, time: milli(g.time), hitBy: g.hitBy,
    map: [seed, centi(home.x), centi(home.z), islands.map(i =>
      [i.kind, centi(i.x), centi(i.z), centi(i.r), centi(wrap(i.angle ?? 0))]),
      ...(shore ? [shore.map(([x,z]) => [centi(x),centi(z)])] : [])],
    players: g.players.map(p => [
      p.skin, centi(p.x), centi(p.z), milli(wrap(p.a)),
      centi(p.speed), milli(p.horn), p.score, p.trail.map(packDuck)
    ]),
    ducks: g.ducks.map(packDuck)
  };
}

// Only retain the most recent valid frame's map. The seed alone doesn't
// identify geometry, and the caller may mutate or discard the packet.
let lastMap, lastKey;

function readMap(row) {
  if (!tuple(row, 4) && !tuple(row, 5)) return null;
  const [seed, hx, hz, rows, corners] = row;
  if (row.length === 5 && (!Array.isArray(corners) || corners.length > maxCorners ||
      !corners.every(p => tuple(p,2) && point(p[0],p[1])))) return null;
  if (!integer(seed, 0, 0xffffffff) || !point(hx, hz) ||
      !Array.isArray(rows) || rows.length > 15) return null;
  for (const island of rows) {
    if (!tuple(island, 5)) return null;
    const [kind, x, z, r, angle] = island;
    if (!kinds.includes(kind) || !point(x, z) ||
        !integer(r, 100, 320) || !integer(angle, -314, 314)) return null;
  }
  const key = JSON.stringify(row);
  if (key === lastKey) return lastMap;
  const shore = corners?.map(([x,z]) => Object.freeze([x/100, z/100]));
  if (shore && (!validOutline(shore) || !insideShore(shore, hx/100, hz/100, 2.8))) return null;
  const islands = rows.map(([kind, x, z, r, angle]) => Object.freeze({
    kind, x: x / 100, z: z / 100, r: r / 100, angle: angle / 100
  }));
  lastKey = key;
  lastMap = Object.freeze({
    seed, home: Object.freeze({ x: hx / 100, z: hz / 100 }),
    islands: Object.freeze(islands), ...(shore && { shore: Object.freeze(shore) })
  });
  return lastMap;
}

export function unpack(packet) {
  if (!packet || typeof packet !== "object" || Array.isArray(packet) ||
      Object.keys(packet).length !== fields.length ||
      !fields.every(key => Object.hasOwn(packet, key))) return null;
  const { t, round, seat, style, paused, far, mode, time, players } = packet;
  if (t !== "frame" || !integer(round, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(time, 0, Number.MAX_SAFE_INTEGER) || !modes.includes(mode) ||
      !costumes.includes(style) || typeof paused !== "boolean" || typeof far !== "boolean" ||
      !Array.isArray(players) || !integer(players.length, 1, 4) ||
      !integer(seat, 0, players.length - 1)) return null;

  // All ducks in treasure mode are gold. Every original duck must be
  // accounted for exactly once, either by ID or by a rescue score.
  const gold = mode === "treasure";
  const total = gold ? 10 : 100;
  const seen = new Set();
  function readDucks(rows) {
    if (!Array.isArray(rows) || rows.length > total - seen.size) return null;
    const ducks = [];
    for (const row of rows) {
      if (!tuple(row, 4)) return null;
      const [id, x, z, a] = row;
      if (!integer(id, 0, total - 1) || seen.has(id) || !pose(x, z, a)) return null;
      seen.add(id);
      ducks.push({ id, x: x / 100, z: z / 100, a: a / 1000, gold });
    }
    return ducks;
  }

  const ducks = readDucks(packet.ducks);
  if (!ducks) return null;
  const boats = [];
  let rescued = 0;
  for (const row of players) {
    if (!tuple(row, 8)) return null;
    const [skin, x, z, a, speed, horn, score, passengers] = row;
    if (!skins.includes(skin) || !pose(x, z, a) || !integer(speed, -420, 760) ||
        !integer(horn, 0, 1250) || !integer(score, 0, total)) return null;
    const trail = readDucks(passengers);
    if (!trail) return null;
    rescued += score;
    boats.push({ skin, x: x / 100, z: z / 100, a: a / 1000,
      speed: speed / 100, horn: horn / 1000, score, trail });
  }
  if (rescued + seen.size !== total) return null;
  const map = readMap(packet.map);
  if (!map) return null;
  const { hitBy } = packet;
  if (hitBy !== null && (!integer(hitBy, 0, boats.length - 1) || !boats.some(p=>p.trail.length))) return null;
  const g = { map, mode, time: time / 1000, players: boats, ducks, total, hitBy,
    done: hitBy !== null || rescued === total };
  return { g, round, seat, style, paused, far };
}

// Use the incoming membership and scores, but follow a duck by ID even
// when a pickup moved it between lists or shifted the whole trail back.
export function smooth(previousG, incomingG, fraction) {
  if (!previousG || fraction >= 1) return incomingG;
  if (fraction <= 0) return previousG;
  const oldDucks = [];
  for (const d of previousG.ducks) oldDucks[d.id] = d;
  for (const p of previousG.players) {
    for (const d of p.trail) oldDucks[d.id] = d;
  }

  const mix = (a, b) => a + (b - a) * fraction;
  function move(from, to) {
    if (!from) return to;
    return {
      ...to, x: mix(from.x, to.x), z: mix(from.z, to.z),
      a: from.a + wrap(to.a - from.a) * fraction
    };
  }
  const duck = d => move(oldDucks[d.id], d);
  const players = incomingG.players.map((p, i) => {
    const old = previousG.players[i];
    if (!old) return p;
    return {
      ...move(old, p), speed: mix(old.speed, p.speed),
      // A fresh horn pulse starts at full strength and then decays.
      horn: p.horn > old.horn ? p.horn : mix(old.horn, p.horn),
      trail: p.trail.map(duck)
    };
  });
  return {
    ...incomingG, time: mix(previousG.time, incomingG.time),
    players, ducks: incomingG.ducks.map(duck)
  };
}
