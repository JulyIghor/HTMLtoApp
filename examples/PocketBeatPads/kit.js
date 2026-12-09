// All four voices are synthesized. Noise makes a snare or hat; pitched waves make the drums.
export const kit = [{
    name: "Kick",
    color: "#f3c17d",
    wave: "sine",
    from: 140,
    to: 45,
    decay: 0.26
  },
  {
    name: "Snare",
    color: "#eaa5ae",
    wave: "noise",
    from: 1100,
    to: 900,
    decay: 0.15
  },
  {
    name: "Hi-hat",
    color: "#97d8ce",
    wave: "noise",
    from: 7300,
    to: 5600,
    decay: 0.055
  },
  {
    name: "Tom",
    color: "#b7b9ee",
    wave: "triangle",
    from: 230,
    to: 85,
    decay: 0.21
  }
];
