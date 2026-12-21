import * as THREE from './three.module.js';

const PI = Math.PI;
const HALF = PI / 2;
const sides = [-1, 1];
const paint = [0xff4929, 0x18afff, 0x9950ff, 0x16db9e];
const ivory = 0xfff8dd, white = 0xffffff, navy = 0x17345a, ink = 0x201c32;
const ocean = 0x1166bc, glass = 0x48e0f7, brass = 0xffb51b, lemon = 0xffe844;
const coral = 0xff3850, orange = 0xff7919, pink = 0xff8072;

// Meshes belong to their toy. The underlying molds and finishes are shared.
const finishes = new Map();
function finish(color) {
  if (!finishes.has(color)) {
    finishes.set(color, new THREE.MeshStandardMaterial({
      color,
      roughness: color === ink || color === glass ? 0.18 : 0.34,
      metalness: color === brass ? 0.23 : 0
    }));
  }
  return finishes.get(color);
}

function place(parent, item, x, y, z, pitch = 0, yaw = 0, roll = 0) {
  item.position.set(x, y, z);
  item.rotation.set(pitch, yaw, roll, 'YXZ');
  parent.add(item);
  return item;
}

function part(parent, mold, color, x, y, z, rx, ry, rz, ...angles) {
  const mesh = new THREE.Mesh(mold, finish(color));
  mesh.scale.set(rx, ry, rz);
  return place(parent, mesh, x, y, z, ...angles);
}

const sphere = new THREE.SphereGeometry(1, 16, 10);
const oval = new THREE.SphereGeometry(1, 10, 6);
const bead = new THREE.SphereGeometry(1, 8, 5);
const cylinder = new THREE.CylinderGeometry(1, 1, 2, 12);
const hoop = new THREE.TorusGeometry(1, 0.25, 6, 16);
const cord = new THREE.TorusGeometry(1, 0.12, 5, 16);

function dot(parent, color, x, y, z, r) {
  return part(parent, bead, color, x, y, z, r, r, r);
}

function ring(parent, mold, color, x, y, z, r, ...angles) {
  return part(parent, mold, color, x, y, z, r, r, r, ...angles);
}

// Cross sections run from the underside to the top, in radius/height pairs.
function turn(profile, segments = 20) {
  return new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments);
}

const bun = turn([[0, -1], [0.78, -1], [0.95, -0.72], [1, 0],
  [0.95, 0.72], [0.78, 1], [0, 1]], 16);
const peak = new THREE.ConeGeometry(1, 2, 8);

function sailor(head) {
  const hat = place(head, new THREE.Group(), 0.012, 0.299, 0.022, 0.1, 0, -0.13);
  part(hat, bun, navy, 0, 0, 0, 0.246, 0.061, 0.227);
  part(hat, cylinder, ocean, 0, -0.003, 0, 0.251, 0.02, 0.235);
  part(hat, bun, white, 0, 0.093, 0, 0.299, 0.088, 0.274);
  part(hat, oval, ocean, 0, 0.184, 0, 0.058, 0.031, 0.058);
  // Anchor pin and two ribbon ends, readable from opposite sides.
  ring(hat, hoop, brass, 0, 0.135, -0.269, 0.024);
  part(hat, cylinder, brass, 0, 0.076, -0.277, 0.011, 0.044, 0.011);
  for (const s of sides) {
    part(hat, bead, brass, s * 0.028, 0.05, -0.274, 0.04, 0.013, 0.012, 0, s * 0.12, s * 0.54);
    part(hat, oval, ocean, s * 0.077, -0.081, 0.248, 0.046, 0.145, 0.02, -0.52, 0, s * 0.54);
  }
}

function crown(head) {
  const hat = place(head, new THREE.Group(), 0, 0.3, 0.025, 0.1, 0, 0.12);
  part(hat, bun, brass, 0, 0, 0, 0.215, 0.069, 0.215);
  ring(hat, cord, lemon, 0, -0.031, 0, 0.207, HALF);
  for (let i = 0; i < 6; i++) {
    const point = place(hat, new THREE.Group(), 0, 0, 0, 0, i * PI / 3);
    part(point, peak, brass, 0, 0.114, -0.17, 0.112, 0.109, 0.057, -0.26);
    dot(point, lemon, 0, 0.221, -0.198, 0.031);
    part(point, bead, i % 2 ? glass : coral, 0, 0.041, -0.213, 0.033, 0.043, 0.02);
  }
}

function skull(parent, y, z, scale) {
  const badge = place(parent, new THREE.Group(), 0, y, z);
  badge.scale.setScalar(scale);
  part(badge, oval, ivory, 0, 0.012, 0, 0.092, 0.075, 0.026);
  part(badge, bead, ivory, 0, -0.042, 0, 0.059, 0.045, 0.023);
  for (const s of sides) {
    part(badge, bead, ink, s * 0.035, 0.008, -0.024, 0.02, 0.025, 0.009);
  }
}

function pirateHat(head) {
  const hat = place(head, new THREE.Group(), 0, 0.298, 0, 0.11, 0, -0.12);
  part(hat, bun, coral, 0, -0.023, 0, 0.251, 0.061, 0.228);
  part(hat, oval, ink, 0, 0.063, 0, 0.252, 0.151, 0.218);
  part(hat, bun, ink, 0, 0.041, 0, 0.381, 0.043, 0.283);
  for (const s of sides) {
    part(hat, oval, brass, 0, 0.113, s * 0.21, 0.275, 0.155, 0.052);
    part(hat, oval, ink, 0, 0.095, s * 0.226, 0.28, 0.15, 0.055);
  }
  skull(hat, 0.137, -0.278, 0.92);
}

function flower(head) {
  const bloom = place(head, new THREE.Group(), -0.225, 0.246, -0.073, -0.56, -0.22, 0.67);
  part(bloom, oval, 0x27c675, -0.115, -0.03, 0, 0.133, 0.032, 0.063, 0, 0.42);
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * PI / 5;
    part(bloom, oval, 0xff448e, 0.096 * Math.sin(a), 0, 0.096 * Math.cos(a),
      0.071, 0.044, 0.1, -0.25, a);
  }
  dot(bloom, lemon, 0, 0.038, 0, 0.064);
}

function duckHead(parent, style, yellow) {
  const head = place(parent, new THREE.Group(), 0, 0.576, -0.121, 0.065);
  part(head, sphere, yellow, 0, 0, 0, 0.359, 0.33, 0.323);

  // Tip the bill up slightly and leave a dark orange smile between the lips.
  part(head, oval, orange, 0, -0.116, -0.333, 0.138, 0.048, 0.111, 0.11);
  part(head, oval, 0xb84116, 0, -0.092, -0.35, 0.151, 0.031, 0.116, 0.09);
  part(head, oval, 0xff8c19, 0, -0.063, -0.342, 0.173, 0.058, 0.137, 0.1);
  for (const s of sides) {
    part(head, bead, 0xd85b1d, s * 0.05, -0.007, -0.395, 0.013, 0.007, 0.018);
    const eye = place(head, new THREE.Group(), s * 0.18, 0.043, -0.273, 0.14, -s * 0.53);
    part(eye, oval, ink, 0, 0, 0, 0.065, 0.079, 0.036);
    dot(eye, white, 0.017, 0.03, -0.031, 0.02);
    part(head, oval, pink, s * 0.246, -0.055, -0.225, 0.068, 0.036, 0.019, -0.17, -s * 0.72);
  }

  if (style === 'sailor') sailor(head);
  else if (style === 'crown') crown(head);
  else if (style === 'pirate') pirateHat(head);
  else {
    part(head, oval, yellow, 0, 0.336, 0.011, 0.072, 0.143, 0.068, 0.51, 0, -0.29);
    part(head, bead, yellow, -0.068, 0.332, 0.035, 0.056, 0.1, 0.054, 0.8, 0, 0.35);
    if (style === 'flower') flower(head);
  }
}

export function duck(style = 'plain', gold = false) {
  const toy = new THREE.Group();
  const yellow = gold ? brass : 0xffdc29;
  const wing = gold ? lemon : 0xffea60;
  part(toy, sphere, yellow, 0, 0.168, 0.05, 0.351, 0.263, 0.445);
  part(toy, oval, yellow, 0, 0.299, 0.393, 0.171, 0.106, 0.21, -0.72);
  for (const s of sides) {
    part(toy, oval, wing, s * 0.313, 0.223, 0.089, 0.099, 0.145, 0.247, -0.27, -s * 0.19);
    part(toy, bead, wing, s * 0.306, 0.277, 0.237, 0.082, 0.081, 0.151, -0.56, -s * 0.17);
  }
  duckHead(toy, style, yellow);
  return toy;
}

const hull = turn([[0, -1], [0.64, -1], [0.78, -0.8], [0.97, 0.46],
  [1, 0.75], [0.96, 1], [0, 1]], 24);

function deck(boat, color, width, length, rim = navy, floor = ivory) {
  part(boat, hull, color, 0, 0.085, 0, width, 0.242, length);
  part(boat, bun, rim, 0, 0.232, 0, width + 0.015, 0.049, length + 0.018);
  part(boat, bun, floor, 0, 0.32, 0, width * 0.95, 0.049, length * 0.95);
}

function fenders(boat, width) {
  for (const s of sides) {
    for (const end of sides) {
      const tire = place(boat, new THREE.Group(), s * width, 0.195, end * 0.4,
        0, s * HALF - end * s * 0.22);
      ring(tire, hoop, navy, 0, 0, 0, 0.14);
      ring(tire, cord, ivory, 0, 0, 0.03, 0.128);
      part(tire, cylinder, brass, 0, 0.145, 0, 0.031, 0.051, 0.036);
    }
  }
}

function lifebuoy(boat, x, y, z, radius, pitch) {
  const buoy = place(boat, new THREE.Group(), x, y, z, pitch);
  ring(buoy, hoop, ivory, 0, 0, 0, radius);
  for (let i = 0; i < 4; i++) {
    const a = i * HALF;
    part(buoy, cylinder, coral, Math.sin(a) * radius, Math.cos(a) * radius, 0,
      radius * 0.285, radius * 0.29, radius * 0.285, 0, 0, HALF - a);
  }
}

function captain(boat, y, z, style = 'sailor') {
  const pilot = place(boat, new THREE.Group(), 0, y, z);
  pilot.scale.setScalar(0.66);
  part(pilot, oval, lemon, 0, 0.105, 0, 0.29, 0.27, 0.27);
  duckHead(pilot, style, 0xffdc29);
  ring(boat, cord, navy, 0, y, z, 0.226, HALF);
}

function tug(boat, color) {
  deck(boat, color, 0.635, 1.132);
  fenders(boat, 0.615);
  // Pilothouse with a continuous wraparound windshield.
  part(boat, bun, ivory, 0, 0.488, -0.16, 0.425, 0.166, 0.5);
  part(boat, bun, navy, 0, 0.594, -0.16, 0.432, 0.117, 0.507);
  part(boat, bun, glass, 0, 0.61, -0.16, 0.437, 0.084, 0.513);
  for (const s of sides) {
    part(boat, cylinder, ivory, s * 0.32, 0.607, -0.499, 0.035, 0.124, 0.035);
    dot(boat, s < 0 ? coral : 0x00ce7f, s * 0.386, 0.766, -0.18, 0.05);
  }
  part(boat, bun, color, 0, 0.732, -0.16, 0.467, 0.069, 0.556);
  captain(boat, 0.796, -0.108);
  const stack = place(boat, new THREE.Group(), 0, 0.361, 0.565, 0.12);
  part(stack, cylinder, color, 0, 0.274, 0, 0.16, 0.31, 0.16);
  part(stack, cylinder, ivory, 0, 0.4, 0, 0.166, 0.058, 0.166);
  part(stack, bun, navy, 0, 0.585, 0, 0.195, 0.079, 0.195);
  part(stack, cylinder, ink, 0, 0.661, 0, 0.13, 0.008, 0.13);
  lifebuoy(boat, 0, 0.49, 0.885, 0.154, -0.44);
  part(boat, bun, brass, 0, 0.404, -0.859, 0.101, 0.064, 0.101);
}

function submarine(boat, color) {
  part(boat, sphere, color, 0, 0.183, -0.082, 0.604, 0.436, 1.066);
  part(boat, bun, navy, 0, 0.114, -0.082, 0.619, 0.052, 1.078);
  for (const s of sides) {
    for (let i = -1; i <= 1; i++) {
      const port = place(boat, new THREE.Group(), s * (0.55 - 0.049 * i * i),
        0.352, -0.082 + i * 0.411, -0.49, s * (HALF - i * 0.25));
      ring(port, hoop, brass, 0, 0, 0, 0.121);
      part(port, oval, navy, 0, 0, 0, 0.115, 0.115, 0.036);
      part(port, oval, glass, 0, 0, 0.022, 0.084, 0.084, 0.03);
    }
    part(boat, oval, brass, s * 0.386, 0.147, 0.774, 0.322, 0.066, 0.152, 0, -s * 0.34);
  }
  part(boat, oval, color, 0, 0.302, 0.907, 0.094, 0.285, 0.201, 0.39);
  part(boat, cylinder, navy, 0, 0.181, 0.986, 0.149, 0.144, 0.149, HALF);
  ring(boat, hoop, brass, 0, 0.181, 1.119, 0.119);
  part(boat, bun, ivory, 0, 0.624, -0.079, 0.346, 0.188, 0.412);
  part(boat, bun, color, 0, 0.789, -0.079, 0.367, 0.065, 0.424);
  captain(boat, 0.844, -0.121, 'plain');
  // Offset the periscope so the pilot is visible from astern.
  const scope = place(boat, new THREE.Group(), -0.242, 0.477, 0.365, 0, 0.56);
  part(scope, cylinder, brass, 0, 0.365, 0, 0.074, 0.405, 0.074);
  dot(scope, brass, 0, 0.768, 0, 0.074);
  part(scope, cylinder, brass, 0, 0.768, -0.089, 0.074, 0.089, 0.074, HALF);
  part(scope, cylinder, navy, 0, 0.768, -0.197, 0.102, 0.059, 0.102, HALF);
  part(scope, oval, glass, 0, 0.768, -0.253, 0.073, 0.073, 0.034);
}

function windshield(boat, y, z) {
  part(boat, bun, navy, 0, y, z, 0.367, 0.085, 0.24, 0.32);
  part(boat, oval, glass, 0, y + 0.031, z, 0.35, 0.173, 0.211, 0.47);
}

function hovercraft(boat, color) {
  part(boat, bun, navy, 0, 0.084, 0, 0.68, 0.207, 1.14);
  part(boat, bun, ink, 0, 0.068, 0, 0.69, 0.059, 1.15);
  part(boat, bun, ivory, 0, 0.256, 0, 0.634, 0.073, 1.078);
  part(boat, bun, color, 0, 0.332, 0, 0.608, 0.099, 1.022);
  windshield(boat, 0.466, -0.545);
  captain(boat, 0.429, -0.086, 'plain');
  for (const s of sides) {
    part(boat, oval, lemon, s * 0.408, 0.418, -0.311, 0.051, 0.027, 0.271, 0, -s * 0.25);
    const fan = place(boat, new THREE.Group(), s * 0.304, 0.659, 0.601, 0, s * 0.092);
    part(fan, bun, navy, 0, -0.205, 0, 0.143, 0.113, 0.151);
    ring(fan, hoop, color, 0, 0, 0, 0.24);
    ring(fan, cord, ivory, 0, 0, 0.042, 0.213);
    for (let i = 0; i < 3; i++) {
      const a = i * 2 * PI / 3;
      part(fan, bead, navy, -Math.sin(a) * 0.112, Math.cos(a) * 0.112, 0,
        0.056, 0.089, 0.026, 0, 0, a + 0.3);
    }
    dot(fan, brass, 0, 0, 0, 0.068);
  }
}

function pirateShip(boat, color) {
  const wood = 0x944021;
  deck(boat, color, 0.635, 1.132, brass, color);
  fenders(boat, 0.615);
  part(boat, bun, 0xef9c42, 0, 0.363, 0, 0.493, 0.037, 0.942);
  for (const s of sides) {
    part(boat, cylinder, wood, s * 0.181, 0.394, 0, 0.011, 0.711, 0.011, HALF);
    for (const end of sides) {
      part(boat, bun, brass, s * 0.46, 0.367, end * 0.445, 0.056, 0.045, 0.056);
    }
  }
  captain(boat, 0.407, -0.37, 'pirate');
  part(boat, cylinder, wood, 0, 0.94, 0.36, 0.054, 0.56, 0.054);
  dot(boat, brass, 0, 1.5, 0.36, 0.077);
  part(boat, peak, color, 0.192, 1.409, 0.36, 0.1, 0.198, 0.06, 0.38, 0, -HALF);
  const sail = place(boat, new THREE.Group(), 0, 0.961, 0.36, 0, -0.21);
  part(sail, cylinder, wood, 0, 0.288, 0, 0.042, 0.621, 0.042, 0, 0, HALF);
  part(sail, bun, color, 0, 0, 0, 0.551, 0.307, 0.102);
  part(sail, bun, ink, 0, 0.02, 0, 0.563, 0.245, 0.119);
  for (const s of sides) {
    dot(sail, brass, s * 0.621, 0.288, 0, 0.055);
    const emblem = place(sail, new THREE.Group(), 0, 0.07, s * 0.117, 0, s > 0 ? PI : 0);
    skull(emblem, 0, 0, 1.55);
    for (const sign of sides) {
      part(emblem, cylinder, ivory, 0, -0.164, 0, 0.019, 0.178, 0.019, 0, 0, HALF + sign * 0.33);
    }
  }
  lifebuoy(boat, 0, 0.441, 0.687, 0.164, HALF);
}

function turbo(boat, color) {
  deck(boat, ivory, 0.459, 1.132, navy, color);
  for (const s of sides) {
    const pod = place(boat, new THREE.Group(), 0.437 * s, 0.186, 0.029, 0, s * 0.107);
    part(pod, bun, navy, 0, -0.11, 0, 0.166, 0.169, 0.947);
    part(pod, sphere, color, 0, 0.068, 0, 0.187, 0.205, 1.042);
    part(pod, oval, ivory, 0, 0.18, -0.086, 0.055, 0.102, 0.828);
    part(pod, cylinder, navy, 0, 0.051, 0.908, 0.141, 0.148, 0.141, HALF);
    ring(pod, hoop, glass, 0, 0.051, 1.061, 0.106);
    part(pod, cylinder, navy, 0, 0.307, 0.682, 0.052, 0.238, 0.067, 0.28);
  }
  part(boat, bun, color, 0, 0.763, 0.807, 0.665, 0.071, 0.153, 0.12);
  part(boat, bun, ivory, 0, 0.764, 0.807, 0.156, 0.076, 0.156, 0.12);
  part(boat, oval, ivory, 0, 0.348, -0.703, 0.111, 0.046, 0.374);
  windshield(boat, 0.414, -0.396);
  captain(boat, 0.372, 0.083, 'plain');
}

export function boat(skin = 'tug', player = 0) {
  const toy = new THREE.Group();
  const color = paint[player] ?? paint[0];
  switch (skin) {
    case 'sub': submarine(toy, color); break;
    case 'hover': hovercraft(toy, color); break;
    case 'pirate': pirateShip(toy, color); break;
    case 'turbo': turbo(toy, color); break;
    default: tug(toy, color);
  }
  return toy;
}
