// X goes right, Z comes toward the player. Keep a clear passage north of home.
export const lagoon = {
  seed: 73,
  home: {x: 0, z: 12},
  islands: [
    [-6.6, 5, 2.35, "palm"], [7.8, 4.4, 2.8, "light"],
    [1, -4, 2.2, "rock"], [-9.8, -6, 3, "fort"],
    [12, -6.5, 2.7, "falls"], [-17.4, 9.3, 2.6, "falls"],
    [16.2, 10.6, 2.4, "palm"], [18.5, .3, 1.5, "rock"],
    [-18.1, -.9, 1.85, "rock"], [-18, -12, 2, "light"],
    [4.9, -12, 2, "palm"], [18.3, -12.3, 1.7, "fort"],
    [-3.9, -12.4, 1.6, "palm"]
  ].map(([x,z,r,kind]) => ({x, z, r, kind, angle: 0}))
};
export const skins = ["tug", "sub", "hover", "pirate", "turbo"];
export const costumes = ["plain", "sailor", "flower", "pirate", "crown"];
export const shades = ["#ff5146", "#39afff", "#b585fa", "#55e795"];
export const modes = ["rescue","race","treasure"];
export const round = Math.round;
export const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function randomGenerator(seed) {
  let n = seed | 0;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}
