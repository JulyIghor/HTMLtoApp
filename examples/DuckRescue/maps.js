import { area, insideShore, alongShore, validOutline } from "./shore.js";

const halfWidth = 24;
const halfDepth = 18;
const frameInset = 2.5;
// Leave two hull widths plus steering room for a boat and its duck line.
const channel = 4;
const round = value => Math.round(value * 100) / 100 || 0;

// RoomPlan exports local dimensions in meters and a column-major world matrix.
function readItems(items) {
  if (!Array.isArray(items)) return [];
  const result = [];
  for (const item of items) {
    const m = item?.transform;
    const d = item?.dimensions;
    if (!Array.isArray(m) || m.length !== 16 || !m.every(Number.isFinite) ||
        !Array.isArray(d) || d.length !== 3 || !d.every(Number.isFinite) ||
        d[0] <= 0 || d[2] < 0 || !Math.hypot(m[0], m[2])) continue;
    result.push({
      x: m[12], z: m[14], width: d[0], depth: d[2],
      yaw: Math.atan2(-m[2], m[0]), category: item.category
    });
  }
  return result;
}

function roomFrame(walls) {
  // A wall can face either way. First find the room axes, then compare
  // the full spans, since the long side may be split into shorter walls.
  const longest = walls.reduce((a, b) => a.width >= b.width ? a : b);
  let yaw = longest.yaw;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const wall of walls) {
    const x = wall.x * c - wall.z * s;
    const z = wall.x * s + wall.z * c;
    const dx = Math.abs(Math.cos(wall.yaw - yaw)) * wall.width / 2;
    const dz = Math.abs(Math.sin(wall.yaw - yaw)) * wall.width / 2;
    minX = Math.min(minX, x - dx);
    maxX = Math.max(maxX, x + dx);
    minZ = Math.min(minZ, z - dz);
    maxZ = Math.max(maxZ, z + dz);
  }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const x = cx * c + cz * s;
  const z = -cx * s + cz * c;
  const w = maxX - minX, h = maxZ - minZ;
  if (h > w) yaw += Math.PI / 2;
  if (yaw > Math.PI / 2) yaw -= Math.PI;
  if (yaw <= -Math.PI / 2) yaw += Math.PI;
  const scale = Math.min(
    2 * (halfWidth - frameInset) / Math.max(w, h),
    2 * (halfDepth - frameInset) / Math.min(w, h)
  );
  return { x, z, yaw, scale };
}

function position(item, frame) {
  const dx = item.x - frame.x, dz = item.z - frame.z;
  const c = Math.cos(frame.yaw), s = Math.sin(frame.yaw);
  return [(dx*c - dz*s)*frame.scale, (dx*s + dz*c)*frame.scale];
}

function wallSegment(item, frame) {
  const [x,z] = position(item, frame);
  const angle = item.yaw - frame.yaw;
  const dx = Math.cos(angle)*item.width*frame.scale/2;
  const dz = -Math.sin(angle)*item.width*frame.scale/2;
  return [[x-dx,z-dz], [x+dx,z+dz]];
}

// Match nearby endpoints, then walk each face in angular order. Taking the
// largest simple loop preserves recesses that a convex hull would fill in.
function perimeter(segments, snap) {
  const nodes = [];
  function endpoint([x,z]) {
    let p = nodes.find(n => Math.hypot(n.x-x, n.z-z) <= snap);
    if (!p) {
      p = {x,z,count:1,next:[],visited:new Set()};
      nodes.push(p);
    } else {
      p.count++;
      p.x += (x-p.x)/p.count;
      p.z += (z-p.z)/p.count;
    }
    return p;
  }
  for (const segment of segments) {
    const [a,b] = segment.map(endpoint);
    if (a === b || a.next.includes(b)) continue;
    a.next.push(b);
    b.next.push(a);
  }
  // Ignore dangling segments such as an interior partition.
  const leaves = nodes.filter(n => n.next.length === 1);
  for (const n of leaves) {
    const other = n.next.pop();
    if (!other) continue;
    other.next.splice(other.next.indexOf(n),1);
    if (other.next.length === 1) leaves.push(other);
  }
  for (const n of nodes) {
    const angle = p => Math.atan2(p.z-n.z, p.x-n.x);
    n.next.sort((a,b) => angle(a)-angle(b));
  }
  let best, largest = 0;
  for (const start of nodes) for (const first of start.next) {
    const path = [];
    let a = start, b = first;
    while (!a.visited.has(b)) {
      a.visited.add(b);
      path.push([round(a.x),round(a.z)]);
      const turn = (b.next.indexOf(a)+1)%b.next.length;
      a = b;
      b = b.next[turn];
    }
    if (path.length < 3) continue;
    simplify(path);
    const size = area(path);
    if (size < 0) path.reverse();
    if (Math.abs(size) <= largest || !validOutline(path)) continue;
    largest = Math.abs(size);
    const origin = path.reduce((a,b) => b[1]<a[1] || (b[1]===a[1] && b[0]<a[0]) ? b : a);
    best = [...path.slice(path.indexOf(origin)), ...path.slice(0,path.indexOf(origin))];
  }
  return best;
}

function simplify(points) {
  for (let i = points.length - 1; i >= 0 && points.length > 3; i--) {
    const [x,z] = points[i];
    const [ax,az] = points[(i+points.length-1)%points.length];
    const [bx,bz] = points[(i+1)%points.length];
    const dx = bx-ax, dz = bz-az;
    const t = ((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz);
    if (t > 0 && t < 1 && Math.hypot(x-ax-t*dx,z-az-t*dz) < 0.18) points.splice(i,1);
  }
}

// A recess can also pinch the water without any furniture. Check the
// shortest crossing from each inward corner to the opposite bank. Don't
// count short wall fragments, adjacent edges or gaps across dry land.
function pinched(shore) {
  for (let i = 0; i < shore.length; i++) {
    const p = shore[i], [x,z] = p;
    const a = shore.at(i-1), b = shore[(i+1)%shore.length];
    const ax = a[0]-x, az = a[1]-z, bx = b[0]-x, bz = b[1]-z;
    if (ax*bz - az*bx <= 0) continue;
    for (let j = 0; j < shore.length; j++) {
      const c = shore.at(j-1), d = shore[j];
      if (c === p || d === p) continue;
      const dx = d[0]-c[0], dz = d[1]-c[1];
      const t = Math.max(0,Math.min(1,((x-c[0])*dx+(z-c[1])*dz)/(dx*dx+dz*dz)));
      const u = c[0]+t*dx-x, v = c[1]+t*dz-z;
      if (u*u+v*v >= channel*channel || ax*u+az*v > 1e-8 || bx*u+bz*v > 1e-8) continue;
      if (insideShore(shore,x+u/2,z+v/2)) return true;
    }
  }
  return false;
}

function kindFor(category) {
  const name = String(category).toLowerCase().split(/[^a-z]/)[0];
  return ["sofa","table","chair","bed"].includes(name) ? name : "rock";
}

function toIsland(item, frame, shore, kind, offset = 0) {
  let [x,z] = position(item,frame);
  const size = kind === 'door' ? item.width : Math.sqrt(item.width * item.depth);
  const r = round(Math.min(3.2, Math.max(1, size * frame.scale / 2)));
  let angle = item.yaw - frame.yaw;
  if (kind === 'door') {
    // Put a little gate just inside the doorway, facing the water.
    x += offset*r*Math.cos(angle);
    z -= offset*r*Math.sin(angle);
    const dx = Math.sin(angle)*(r+0.1), dz = Math.cos(angle)*(r+0.1);
    if (insideShore(shore,x+dx,z+dz)) {
      x += dx; z += dz;
    } else {
      x -= dx; z -= dz;
      angle += Math.PI;
    }
  }
  if (!insideShore(shore,x,z,0.08)) return null;
  // Shift only landmarks that pinch a bank. Allow for rounding when the
  // chart is shared with the TV. Omit anything wedged in a tight corner.
  if (!insideShore(shore,x,z,r+channel+.01)) {
    [x,z] = alongShore(shore,x,z,r+channel+.01);
  }
  x = round(x);
  z = round(z);
  if (!insideShore(shore,x,z,r+channel)) return null;
  return { x,z,r,kind,angle:round(Math.atan2(Math.sin(angle),Math.cos(angle))) };
}

function findHarbor(shore,islands) {
  // Prefer open water on the near shore with a straight route out. Keep
  // the island layout fixed when choosing a dock.
  let home, cost = Infinity;
  for (let z = 13; z >= -13; z -= 0.5) for (let x = -19; x <= 19; x += 0.5) {
    const score = x*x + (z-12)**2;
    if (score >= cost || !insideShore(shore,x,z,3.1) ||
        islands.some(i => Math.hypot(i.x-x, i.z-z) < i.r+3.1)) continue;
    let penalty = 0;
    for (let j = 3; j <= 8; j += 0.5) {
      if (!insideShore(shore,x,z-j,1) ||
          islands.some(i => Math.hypot(i.x-x,i.z-z+j) < i.r+1)) {
        penalty = (9-j)*25;
        break;
      }
    }
    if (score + penalty < cost) {
      cost = score + penalty;
      home = {x,z};
    }
  }
  return home;
}

function selectIslands(candidates) {
  // Start with a large landmark. Among equally sized candidates, prefer
  // open water so the limit doesn't cut off one whole side of a dense room.
  candidates.sort((a, b) => b.r - a.r || a.x - b.x || a.z - b.z ||
    a.angle - b.angle || (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
  const islands = [];
  while (islands.length < 15) {
    let best;
    let bestGap = -Infinity;
    for (const island of candidates) {
      if (best && island.r < best.r) break;
      let gap = Infinity;
      for (const other of islands) {
        const distance = Math.hypot(island.x - other.x, island.z - other.z);
        gap = Math.min(gap, distance - island.r - other.r);
      }
      if (gap >= channel && gap > bestGap) {
        best = island;
        bestGap = gap;
      }
    }
    if (!best) break;
    islands.push(best);
  }
  return islands;
}

function mapSeed(islands) {
  // Hash only the final game geometry, never scan metadata.
  let seed = 2166136261;
  for (const ch of JSON.stringify(islands)) {
    seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  }
  return seed >>> 0;
}

export function fromScan(result) {
  const walls = readItems(result?.walls);
  if (walls.length < 3) throw new Error('Scan again and include every wall and corner.');
  const frame = roomFrame(walls);
  const doors = readItems(result.doors);
  const segments = walls.map(w => wallSegment(w,frame));
  const snap = Math.min(1.7, frame.scale*0.30);
  const shore = perimeter(segments,snap) || perimeter(
    [...segments, ...doors.concat(readItems(result.openings)).map(w => wallSegment(w,frame))],snap
  );
  if (!shore) throw new Error('The walls do not form a lagoon. Scan again and include all the corners.');
  if (pinched(shore)) throw new Error('The walls leave too little room for the ducklings. Scan a more open room.');
  const candidates = [
    // Try the middle and both jambs. The three positions are too close
    // to one another for more than one gate to make the final selection.
    ...doors.flatMap(door => [0,-1,1].map(n => toIsland(door,frame,shore,'door',n))),
    ...readItems(result.objects).filter(item => item.depth > 0)
      .map(item => toIsland(item,frame,shore,kindFor(item.category)))
  ].filter(Boolean);
  const islands = selectIslands(candidates);
  const home = findHarbor(shore,islands);
  if (!home) throw new Error('No room for a dock. Scan again in a more open space.');
  return { home, islands, shore, seed: mapSeed([shore,islands,home]) };
}
