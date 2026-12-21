// One clockwise (on the chart) outline drives navigation, scenery and the TV.
export const maxCorners = 32;

export function area(points) {
  let sum = 0, a = points[points.length - 1];
  for (const b of points) {
    sum += a[0] * b[1] - a[1] * b[0];
    a = b;
  }
  return sum / 2;
}

function cross(a,b,c) {
  return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
}

function intersects(a,b,c,d) {
  for (let k = 0; k <= 1; k++) {
    if (Math.max(a[k], b[k]) < Math.min(c[k], d[k]) ||
        Math.max(c[k], d[k]) < Math.min(a[k], b[k])) return false;
  }
  return cross(a,b,c)*cross(a,b,d) <= 0 && cross(c,d,a)*cross(c,d,b) <= 0;
}

export function validOutline(points) {
  const n = points.length;
  if (n < 3 || n > maxCorners || area(points) < 80) return false;
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i+1)%n];
    if (Math.hypot(b[0]-a[0], b[1]-a[1]) < 0.15 ||
        Math.abs(cross(a,b,points[(i+2)%n])) < 0.001) return false;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n-1) continue;
      if (intersects(a,b,points[j],points[(j+1)%n])) return false;
    }
  }
  return true;
}

export function insideShore(points, x, z, margin = 0) {
  let inside = false;
  for (let i = 0, j = points.length-1; i < points.length; j = i++) {
    const ax = points[j][0], az = points[j][1];
    const dx = points[i][0]-ax, dz = points[i][1]-az;
    const u = x-ax, v = z-az;
    if ((az > z) !== (points[i][1] > z) && u < v * dx / dz) inside = !inside;
    if (!margin) continue;
    const t = Math.max(0, Math.min(1, (u*dx + v*dz)/(dx*dx + dz*dz)));
    if ((u-t*dx)**2 + (v-t*dz)**2 < margin*margin) return false;
  }
  return inside;
}

// Correct short steps along the local normal, keeping the boat free to slide.
export function alongShore(points, x, z, radius) {
  let a = points[points.length-1];
  for (const b of points) {
    const dx = b[0]-a[0], dz = b[1]-a[1];
    const t = Math.max(0, Math.min(1, ((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    const u = x-(a[0]+t*dx), v = z-(a[1]+t*dz);
    const d = Math.hypot(u,v);
    if (d && d < radius) {
      const push = (radius + 0.0001)/d - 1;
      x += u*push;
      z += v*push;
    }
    a = b;
  }
  return [x,z];
}
