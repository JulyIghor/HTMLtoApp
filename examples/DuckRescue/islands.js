import * as THREE from './three.module.js';

const TAU = 2 * Math.PI;
const navy = 0x193661, cream = 0xfff6df, coral = 0xff354e, gold = 0xffb42b;
const leaf = 0x39c649, lime = 0x99e538, jade = 0x099d64;
const slate = 0x555d9a, iris = 0x8483cb, lilac = 0xb3b1ee;
const sand = 0xffcb57, honey = 0xee9036, timber = 0x924733;
const white = 0xffffff, aqua = 0x45e2ff;
const sides = [-1, 1];

const paints = new Map();
const sphere = new THREE.SphereGeometry(1, 8, 5);
const stone = new THREE.DodecahedronGeometry(1);
const cube = new THREE.BoxGeometry();
const drums = new Map();

function part(group, shape, color, x, y, z, sx = 1, sy = sx, sz = sx) {
  if (!paints.has(color)) {
    paints.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.52 }));
  }
  const mesh = new THREE.Mesh(shape, paints.get(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  group.add(mesh);
  return mesh;
}

function branch(parent, x, y, z, scale = 1) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.scale.setScalar(scale);
  parent.add(group);
  return group;
}

// Only fixed profiles are cached. Seed variation is applied to transforms.
function drum(group, color, x, z, bottom, top, radius, rim = radius, facets = 16) {
  const key = [radius, rim, facets].join('/');
  if (!drums.has(key)) drums.set(key, new THREE.CylinderGeometry(rim, radius, 1, facets));
  return part(group, drums.get(key), color, x, (bottom + top) / 2, z, 1, top - bottom, 1);
}

function shore(group, beach) {
  // The waterline is the widest ring and matches the unit collision circle.
  drum(group, beach ? honey : slate, 0, 0, -0.12, 0, 0.92, 1, 24);
  drum(group, beach ? sand : iris, 0, 0, 0, 0.11, 1, 0.91, 24);
  drum(group, beach ? 0xffe48a : lime, 0, 0, 0.11, 0.18, 0.91, 0.8, 24);
}

function bush(group, x, y, z, size) {
  const shrub = branch(group, x, y, z, size);
  part(shrub, sphere, jade, -0.55, 0.18, 0, 0.62, 0.61, 0.7);
  part(shrub, sphere, leaf, 0.18, 0.42, -0.12, 0.8, 0.91, 0.8);
  part(shrub, sphere, lime, 0.39, 0.2, 0.42, 0.61, 0.55, 0.58);
}

function blossom(group, x, y, z, color, size, pitch = 0.85) {
  const flower = branch(group, x, y, z, size);
  flower.rotation.x = pitch;
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5;
    part(flower, sphere, color, 0.57 * Math.sin(a), 0, 0.57 * Math.cos(a),
      0.42, 0.26, 0.53).rotation.y = a;
  }
  part(flower, sphere, gold, 0, 0.24, 0, 0.42);
}

// Fold a thin segmented box along its spine, pinching the sides into leaflets.
function frond(rise, drop) {
  const shape = new THREE.BoxGeometry(2, 1, 1, 2, 1, 8);
  const p = shape.attributes.position;
  const widths = [0.03, 0.14, 0.2, 0.13, 0.21, 0.16, 0.1, 0.08, 0.006];
  for (let i = 0; i < p.count; i++) {
    const t = p.getZ(i) + 0.5;
    const x = p.getX(i) * widths[Math.round(t * 8)];
    const arch = rise * t - drop * t * t;
    p.setXYZ(i, x, arch - 0.42 * Math.abs(x) + 0.032 * p.getY(i), t);
  }
  shape.computeVertexNormals();
  return shape;
}

const lowerLeaves = frond(0.96, 1.24);
const upperLeaves = frond(1.2, 0.95);

function palm(group, x, z, size, lean, twist) {
  const tree = branch(group, x, 0.15, z, size);
  const bend = t => lean * t * (1.8 - t);
  for (let i = 0; i < 7; i++) {
    const start = bend(i / 7), end = bend((i + 1) / 7);
    const width = 1 - i * 0.065;
    const center = (i + 0.5) * 0.18;
    const half = Math.hypot(end - start, 0.18) / 2 + 0.025;
    const segment = drum(tree, i % 2 ? 0xc46a32 : 0xe4873a, (start + end) / 2, 0,
      center - half, center + half, 0.102, 0.127, 9);
    segment.rotation.z = Math.atan2(start - end, 0.18);
    segment.scale.x = segment.scale.z = width;
  }
  const crown = branch(tree, bend(1), 1.26, 0);
  for (let i = 0; i < 6; i++) {
    const a = twist + i * TAU / 6;
    part(crown, lowerLeaves, i % 2 ? jade : leaf, 0, 0, 0, 0.82).rotation.y = a;
    part(crown, upperLeaves, i % 2 ? leaf : lime, 0, 0.02, 0, 0.61).rotation.y = a + TAU / 12;
  }
  for (const s of sides) part(crown, sphere, timber, s * 0.106, -0.078, 0.062, 0.114);
  part(crown, sphere, 0xba5e2d, 0, -0.14, 0.15, 0.09);
}

function beach(group, variation) {
  palm(group, 0.09, -0.21, 1, -0.41, variation);
  palm(group, 0.26, 0.11, 0.63, 0.55, -variation);
  bush(group, -0.21, 0.18, -0.49, 0.2);
  blossom(group, -0.27, 0.35, -0.62, coral, 0.11, -0.85);
  for (const s of sides) {
    bush(group, s * 0.48, 0.18, 0.24, 0.23);
    for (let i = -1; i <= 1; i++) {
      part(group, sphere, i ? jade : leaf, s * 0.61 + i * 0.081, 0.31, -0.11,
        0.057, 0.22, 0.066).rotation.z = -i * 0.58;
    }
  }
  blossom(group, -0.48, 0.39, 0.4, 0xff3684, 0.145);
  blossom(group, -0.24, 0.27, 0.38, cream, 0.1);
  blossom(group, 0.44, 0.36, 0.41, coral, 0.126);
  part(group, stone, cream, 0.12, 0.19, 0.65, 0.11, 0.06, 0.08);
  part(group, stone, honey, 0.26, 0.19, 0.57, 0.054);
}

function crag(group, x, z, radius, height, color, cap, tilt) {
  const peak = branch(group, x, 0.1, z);
  peak.scale.set(radius, height, radius);
  peak.rotation.y = tilt;
  drum(peak, color, 0, 0, 0, 0.72, 1, 0.68, 7);
  drum(peak, cap, 0, 0, 0.72, 0.94, 0.68, 0.44, 7);
  drum(peak, cap, 0, 0, 0.94, 1, 0.44, 0.26, 7);
}

function mountains(group, variation) {
  crag(group, -0.19, -0.22, 0.59, 1.24 + variation * 0.28, iris, lilac, variation);
  crag(group, 0.39, -0.06, 0.47, 0.97, slate, iris, -0.35);
  crag(group, -0.48, 0.24, 0.36, 0.62, slate, iris, -0.7);
  part(group, stone, lilac, 0.04, 0.22, 0.47, 0.37, 0.38, 0.29);
  part(group, stone, iris, -0.23, 0.2, 0.72, 0.18, 0.16, 0.15);
  bush(group, 0.47, 0.2, 0.43, 0.29);
  bush(group, -0.51, 0.18, 0.56, 0.17);
  bush(group, 0.31, 0.2, -0.6, 0.19);
  part(group, stone, slate, -0.3, 0.17, -0.7, 0.27, 0.29, 0.18);
}

const cascade = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 1.14, -0.33),
  new THREE.Vector3(0, 1.14, 0.18),
  new THREE.Vector3(0, 1.04, 0.37),
  new THREE.Vector3(0, 0.41, 0.54),
  new THREE.Vector3(0, 0.21, 0.68),
  new THREE.Vector3(0, 0.035, 0.95)
]), 14, 0.084, 8);

function waterfall(group, variation) {
  drum(group, slate, 0, -0.19, 0.14, 1.1, 0.64, 0.53, 9);
  drum(group, leaf, 0, -0.19, 1.1, 1.16, 0.53, 0.48, 9);
  for (const s of sides) {
    crag(group, s * 0.42, -0.23, 0.43, s < 0 ? 1.32 : 1.09, iris, lilac, s * variation);
    crag(group, s * 0.5, 0.23, 0.35, s < 0 ? 0.58 : 0.81, slate, iris, s * 0.4);
    bush(group, s * 0.5, 0.18, 0.52, 0.21);
    part(group, stone, iris, s * 0.39, 0.16, 0.72, 0.18, 0.21, 0.16);
  }
  bush(group, -0.04, 1.15, -0.43, 0.23);
  const streams = [0x218dff, aqua, 0x1ebeff, 0x99fbff, 0x218dff];
  for (let i = -2; i <= 2; i++) {
    part(group, cascade, streams[i + 2], i * 0.113, 0, 0, 0.97, 1, 1 - i * i * 0.012);
  }
  for (let i = -3; i <= 3; i++) {
    const size = i % 2 ? 0.12 : 0.15;
    part(group, sphere, white, 0.109 * i, 0.18, 0.79 - 0.012 * i * i, size);
    part(group, sphere, 0xb7faff, 0.095 * i, 0.067, 0.89 - 0.009 * i * i, 0.12, 0.079, 0.11);
  }
  for (const s of sides) {
    part(group, sphere, white, s * 0.32, 0.44, 0.68, 0.046);
    part(group, sphere, aqua, s * 0.24, 0.51 + s * 0.06, 0.74, 0.034);
  }
}

// Shape each patch in flag space so adjacent checks share the same wave.
function fabric(left, right, pennant = false) {
  const shape = new THREE.BoxGeometry(1, 1, 1, pennant ? 10 : 2);
  const p = shape.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = left + (right - left) * (0.5 + p.getX(i));
    const wave = Math.sin(t * TAU);
    const y = pennant ? p.getY(i) * (1 - t * 0.97) + 0.08 * wave : p.getY(i);
    p.setXYZ(i, t, y, wave * 0.14 + p.getZ(i) * 0.03);
  }
  shape.computeVertexNormals();
  return shape;
}

const banner = fabric(0, 1, true);
const biscuit = 0xed9254, brick = 0xc35942;

function turret(group, x, z, size, keep = false) {
  const tower = branch(group, x, 0.16, z, size);
  drum(tower, brick, 0, 0, 0, 0.14, 0.32, 0.29);
  drum(tower, biscuit, 0, 0, 0.14, 0.72, 0.29, 0.244);
  drum(tower, brick, 0, 0, 0.68, 0.77, 0.25, 0.31);
  drum(tower, cream, 0, 0, 0.77, 0.84, 0.31);
  drum(tower, timber, 0, 0, 0.84, 0.85, 0.236);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    part(tower, cube, cream, Math.sin(a) * 0.257, 0.89, Math.cos(a) * 0.257,
      0.115, 0.13, 0.105).rotation.y = a;
  }
  if (keep) {
    // A skull medallion on the keep, just above the gate.
    const badge = branch(tower, 0, 0.546, 0.252);
    badge.rotation.x = -0.18;
    part(badge, sphere, navy, 0, 0, 0, 0.146, 0.139, 0.05);
    part(badge, sphere, cream, 0, 0.015, 0.039, 0.099, 0.081, 0.047);
    part(badge, cube, cream, 0, -0.055, 0.05, 0.11, 0.063, 0.044);
    for (const s of sides) part(badge, sphere, navy, s * 0.043, 0.012, 0.08, 0.026);
    return;
  }
  part(tower, sphere, navy, 0, 0.44, 0.237, 0.136, 0.16, 0.049);
  const cannon = branch(tower, 0, 0.44, 0.24);
  cannon.rotation.x = 1.35;
  drum(cannon, navy, 0, 0, 0, 0.18, 0.09, 0.076, 10);
  drum(cannon, gold, 0, 0, 0.16, 0.205, 0.089, 0.089, 10);
  drum(cannon, 0x211e41, 0, 0, 0.205, 0.211, 0.056, 0.056, 10);
}

function fortress(group, variation) {
  part(group, cube, brick, 0, 0.4, 0, 1.02, 0.48, 0.86);
  part(group, cube, biscuit, 0, 0.65, 0, 1.05, 0.09, 0.89);
  turret(group, 0, -0.31, 1.35, true);
  for (const s of sides) {
    turret(group, s * 0.47, 0.19, 0.91);
    bush(group, s * 0.59, 0.17, -0.33, 0.18);
  }
  for (const x of [-0.16, 0, 0.16]) {
    part(group, cube, cream, x, 0.74, 0.38, 0.109, 0.12, 0.12);
  }
  // Rounded arch, iron portcullis and a short plank drawbridge.
  for (const [r, color, z] of [[0.184, cream, 0.43], [0.131, navy, 0.46]]) {
    part(group, cube, color, 0, 0.3, z, r * 2, 0.26, 0.06);
    part(group, sphere, color, 0, 0.43, z, r, r, 0.039);
  }
  for (const x of [-0.075, 0, 0.075]) {
    part(group, cube, gold, x, 0.45, 0.502, 0.024, 0.14, 0.024);
  }
  for (let i = 0; i < 4; i++) {
    part(group, cube, timber, 0, 0.199, 0.53 + i * 0.092, 0.34, 0.056, 0.084);
  }
  drum(group, timber, 0, -0.31, 1.27, 1.95, 0.031, 0.026, 8);
  part(group, sphere, gold, 0, 1.96, -0.31, 0.063);
  part(group, banner, coral, 0, 1.76, -0.31, 0.69, 0.32, 0.59).rotation.y = -variation * 0.4;
}

function lighthouse(group, variation) {
  const tower = branch(group, 0, 0.17, -0.07);
  bush(group, -0.22, 0.18, -0.58, 0.19);
  part(group, stone, lilac, 0.14, 0.16, -0.63, 0.24, 0.18, 0.2);
  drum(tower, navy, 0, 0, 0, 0.13, 0.39, 0.36);
  for (let i = 0; i < 5; i++) {
    drum(tower, i % 2 ? coral : cream, 0, 0, 0.13 + i * 0.21, 0.34 + i * 0.21,
      0.34 - 0.026 * i, 0.34 - 0.026 * (i + 1));
  }
  part(tower, cube, navy, 0, 0.21, 0.313, 0.16, 0.22, 0.043);
  part(tower, sphere, navy, 0, 0.32, 0.313, 0.08, 0.078, 0.024);
  part(tower, sphere, gold, 0.046, 0.224, 0.34, 0.018);
  for (const s of sides) {
    const window = branch(tower, 0, 0.65, 0);
    window.rotation.y = s * 0.78;
    part(window, sphere, navy, 0, 0, 0.273, 0.078, 0.081, 0.033);
    part(window, sphere, aqua, 0, 0, 0.297, 0.047, 0.048, 0.019);
  }
  drum(tower, navy, 0, 0, 1.16, 1.24, 0.22, 0.35);
  drum(tower, navy, 0, 0, 1.24, 1.29, 0.35);
  drum(tower, 0xffdf49, 0, 0, 1.29, 1.57, 0.194);
  part(tower, new THREE.TorusGeometry(0.319, 0.018, 6, 16), navy, 0, 1.41, 0).rotation.x = TAU / 4;
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * TAU / 8;
    const x = Math.sin(a), z = Math.cos(a);
    drum(tower, navy, 0.319 * x, 0.319 * z, 1.28, 1.41, 0.014, 0.014, 6);
    if (i % 2) drum(tower, navy, 0.19 * x, 0.19 * z, 1.28, 1.58, 0.02, 0.02, 6);
  }
  drum(tower, navy, 0, 0, 1.56, 1.6, 0.265);
  drum(tower, coral, 0, 0, 1.6, 1.79, 0.299, 0.059);
  part(tower, sphere, gold, 0, 1.83, 0, 0.071);
  for (const s of sides) {
    part(group, stone, slate, 0.56 * s, 0.18, -0.17, 0.32, 0.34, 0.38);
    part(group, stone, iris, 0.68 * s, 0.15, 0.16, 0.21, 0.22, 0.25);
    bush(group, s * 0.42, 0.17, 0.3, 0.2 + 0.04 * s * variation);
  }
  for (let i = 0; i < 3; i++) {
    part(group, stone, cream, 0.055 * Math.sin(i * 2), 0.177, 0.38 + i * 0.17, 0.146, 0.046, 0.087);
  }
}

// Toy-scale versions of the things the captain just scanned. Each sits
// on a round island so the visible waterline still matches the sim.
function furniture(group,kind) {
  const box = (color,x,y,z,w,h,d) => part(group,cube,color,x,y,z,w,h,d);
  const cushion = (color,x,y,z,w,h,d) => part(group,stone,color,x,y,z,w,h,d);
  const red = 0xd92b58, blue = 0x3077ed;
  if (kind === "door") {
    for (const s of sides) {
      box(timber,.46*s,.71,0,.17,1.06,.24);
      box(gold,.46*s,.42,0,.22,.17,.31);
      bush(group,.51*s,.18,.2,.15);
    }
    box(timber,0,1.28,0,1.24,.2,.29);
    box(gold,0,1.4,0,1.32,.09,.34);
    box(0x008495,0,.74,0,.77,1.1,.12);
    for (const s of sides) {
      box(aqua,0,1.01,s*.081,.46,.33,.04);
      part(group,sphere,gold,.23*s,.65,s*.12,.085);
    }
    return;
  }
  if (kind === "bed") {
    box(timber,0,.295,0,1,.22,1.36);
    box(cream,0,.45,0,.99,.15,1.32);
    box(timber,0,.57,-.65,1.07,.78,.1);
    box(blue,0,.52,.2,1.02,.22,.92);
    box(aqua,0,.64,-.14,1.03,.09,.19);
    for (const s of sides) cushion(white,.24*s,.585,-.446,.278,.122,.185);
    return;
  }
  if (kind === "sofa") {
    box(red,0,.36,0,1.41,.31,.73);
    box(red,0,.67,-.33,1.4,.61,.21).rotation.x=-.1;
    for (const s of sides) {
      cushion(coral,.29*s,.75,-.2,.39,.37,.2);
      box(0xff7694,.289*s,.55,.105,.565,.16,.5);
      box(red,.656*s,.56,.035,.19,.41,.72);
      cushion(coral,.656*s,.775,.035,.14,.115,.464);
    }
    cushion(sand,-.395,.762,.054,.20,.209,.104).rotation.z=.27;
    return;
  }
  const table = kind === "table";
  for (const s of sides) for (const t of sides) {
    box(timber,(table ? .44 : .32)*s,.466,.286*t,.116,.58,.116);
  }
  if (table) {
    box(timber,0,.781,0,1.33,.175,.97);
    for (let j=-2;j<=2;j++) box(j%2?gold:sand,0,.884,.192*j,1.35,.057,.18);
    box(cream,0,.92,0,.378,.025,.97);
    drum(group,aqua,0,0,.92,1.13,.116,.086);
    blossom(group,0,1.18,0,red,.116);
  } else {
    box(0x4c2dac,0,.76,0,.88,.179,.83);
    box(lilac,0,.88,.054,.8,.102,.701);
    for (const s of sides) box(timber,.326*s,1.067,-.36,.108,.78,.115);
    box(0x8052e8,0,1.341,-.36,.88,.357,.152);
    blossom(group,0,1.36,-.26,cream,.084);
  }
}

export function island(kind, seed = 0) {
  const group = new THREE.Group();
  group.name = kind;
  const variation = (Math.imul(seed, 0x9e3779b1) >>> 0) / 0x100000000;
  shore(group, !['light','falls','rock'].includes(kind));
  switch (kind) {
    case 'palm': beach(group, variation); break;
    case 'fort': fortress(group, variation); break;
    case 'falls': waterfall(group, variation); break;
    case 'light': lighthouse(group, variation); break;
    case 'rock': mountains(group, variation); break;
    default: furniture(group,kind);
  }
  return group;
}

// The hole in the meadow and the physics boundary share the same points.
// The polygon runs clockwise in the x,z chart, with land on its left.
export function coastline(group,outline) {
  const bank = new THREE.Shape();
  bank.moveTo(-180,-180);
  bank.lineTo(180,-180);
  bank.lineTo(180,180);
  bank.lineTo(-180,180);
  bank.closePath();
  const hole = new THREE.Path();
  hole.moveTo(outline[0][0],-outline[0][1]);
  for (const [x,z] of outline.slice(1)) hole.lineTo(x,-z);
  hole.closePath();
  bank.holes.push(hole);
  const shape = new THREE.ShapeGeometry(bank).rotateX(-Math.PI/2);

  let a = outline.at(-1);
  for (const [index,[x,z]] of outline.entries()) {
    const dx = x-a[0], dz = z-a[1];
    const length = Math.hypot(dx,dz);
    const edge = branch(group,(a[0]+x)/2,0,(a[1]+z)/2,1);
    edge.rotation.y = -Math.atan2(dz,dx);
    part(edge,cube,sand,0,.04,-.48,length,.15,.96);
    part(edge,cube,0xffeb9a,0,.093,-.265,length,.084,.52);
    part(edge,cube,0xceffff,0,-.024,.068,length,.071,.172);
    part(edge,cube,lime,0,.085,-1.28,length,.17,.67);
    for (let u=1.16; u<length-1; u+=3.74) {
      const offset = u-length/2;
      bush(edge,offset,.14,-1.44,.37);
      blossom(edge,offset+.42,.36,-1,coral,.115);
      part(edge,stone,cream,offset+.23,.123,-.41,.135,.105,.182);
      part(edge,stone,honey,offset+.57,.113,-.479,.187,.126,.135);
    }
    // Cap outside corners with the same three bands as the straight banks.
    const [nx,nz] = outline[(index+1)%outline.length];
    const turn = Math.atan2(dx*(nz-z)-dz*(nx-x),dx*(nx-x)+dz*(nz-z));
    if (turn > 0) {
      for (const [color,r,h] of [[lime,1.615,.094],[sand,.96,.115],[0xffeb9a,.53,.135]]) {
        const wedge = new THREE.CylinderGeometry(r,r,h,10,1,false,Math.atan2(dz,-dx)-turn,turn);
        part(group,wedge,color,x,h/2,z);
      }
    }
    a = [x,z];
  }
  return shape;
}

export function harbor() {
  const group = new THREE.Group();
  group.name = 'harbor';
  // Low, flattened floats with open lanes on the four cardinal axes.
  const quarter = TAU / 4;
  const gap = 0.31;
  const arc = (quarter - gap) / 3;
  const float = new THREE.TorusGeometry(2.2, 0.164, 8, 7, arc);
  const checks = Array.from({ length: 4 }, (_, i) => fabric(i / 4, (i + 1) / 4));
  for (let i = 0; i < 4; i++) {
    const raft = branch(group, 0, 0.02, 0);
    raft.rotation.x = quarter;
    for (let j = 0; j < 3; j++) {
      const start = i * quarter + gap / 2 + j * arc;
      part(raft, float, j === 1 ? white : coral, 0, 0, 0, 1, 1, 0.56).rotation.z = start;
    }
    for (const a of [i * quarter + gap / 2, (i + 1) * quarter - gap / 2]) {
      part(raft, sphere, coral, 2.2 * Math.cos(a), 2.2 * Math.sin(a), 0, 0.164, 0.164, 0.092);
    }
  }
  for (const s of sides) {
    const post = branch(group, s * 1.56, 0, -1.56);
    post.rotation.y = s < 0 ? Math.PI : 0;
    drum(post, timber, 0, 0, -0.1, 0.47, 0.119);
    drum(post, sand, 0, 0, 0.31, 0.38, 0.128);
    drum(post, gold, 0, 0, 0.46, 0.52, 0.126);
    drum(post, navy, 0, 0, 0.51, 1.28, 0.032, 0.032, 8);
    part(post, sphere, gold, 0, 1.29, 0, 0.062);
    for (let row = 0; row < 3; row++) {
      checks.forEach((patch, col) => {
        part(post, patch, (row + col) % 2 ? white : navy, 0, 0.82 + row * 0.16, 0, 0.64, 0.16, 0.54);
      });
    }
  }
  return group;
}
