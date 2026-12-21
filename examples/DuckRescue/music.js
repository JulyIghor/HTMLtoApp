// "Little Wake" in 6/8. Each bar has a bass note, two soft accompaniment
// notes, then the melody on the six eighth-note beats. Zero means a rest.
const score = [
  [48,55,64,  0, 0, 0, 67, 0,69],
  [45,52,60, 72, 0,69, 67, 0, 0],
  [41,48,57, 65, 0,64, 62, 0,60],
  [43,50,59, 62, 0, 0,  0, 0, 0],
  [48,55,64, 64, 0, 0, 67,69, 0],
  [45,52,60, 72, 0, 0,  0, 0,69],
  [41,48,57, 67, 0,65, 64, 0,62],
  [48,55,64, 60, 0, 0,  0, 0, 0],

  [50,57,65,  0, 0,62, 65, 0,69],
  [43,50,59, 67, 0, 0,  0, 0,62],
  [40,47,55, 64, 0,67, 71, 0, 0],
  [45,52,60, 69, 0, 0,  0, 0, 0],
  [41,48,57, 69, 0, 0, 72, 0,69],
  [48,55,64, 67, 0,64,  0, 0, 0],
  [50,57,65, 65,64,62,  0, 0,60],
  [43,50,59, 62, 0, 0,  0, 0, 0],

  [48,55,64, 64, 0, 0, 67, 0,69],
  [45,52,60, 72, 0,69, 67, 0, 0],
  [41,48,57, 65, 0, 0, 64, 0,60],
  [43,50,59, 62, 0, 0,  0, 0,67],
  [45,52,60, 69, 0,72, 76, 0, 0],
  [41,48,57, 72, 0,69,  0, 0,65],
  [43,50,59, 67, 0,64, 62, 0, 0],
  [48,55,64, 60, 0, 0,  0, 0, 0]
];

// Mix one seamless loop locally. Cache the short wooden chimes while
// composing so playback needs no JS timer or per-frame audio work.
export function makeMusic(ctx) {
  const rate = 16000, beat = 4800;
  const buffer = ctx.createBuffer(1, score.length * 6 * beat, rate);
  const mix = buffer.getChannelData(0);
  const notes = new Map();
  function play(key, at, volume) {
    if (!key) return;
    let note = notes.get(key);
    if (!note) {
      const hz = 440 * 2 ** ((key - 69) / 12);
      note = new Float32Array(key < 51 ? rate * 2 : rate * 1.5);
      for (let i = 0; i < note.length; i++) {
        const phase = 2 * Math.PI * hz * i / rate;
        const tail = 1 - i / note.length;
        const envelope = Math.min(1, i / 320) * tail ** 4;
        note[i] = envelope * (Math.sin(phase) + .21 * tail * Math.sin(2.003 * phase));
      }
      notes.set(key, note);
    }
    const start = Math.round(at * beat);
    for (let i = 0; i < note.length; i++) mix[(start + i) % mix.length] += note[i] * volume;
  }
  score.forEach(([bass, fifth, color, ...melody], bar) => {
    const t = bar * 6;
    play(bass, t, .042);
    play(fifth, t + 1.04, .023);
    play(color, t + 3, .026);
    if (bar % 4 !== 3) play(fifth, t + 4.05, .018);
    melody.forEach((key, i) => {
      play(key, t + i, i % 3 ? .034 : .046);
      play(key, t + i + 1.51, .006);
    });
  });
  return buffer;
}
