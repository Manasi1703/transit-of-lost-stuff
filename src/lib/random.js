// Seeded random so every visit builds the same hallway.
let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** The generator's current state, and a way to set it: the hallway layout pins it so that changing a painting never moves a window. */
export const getSeed = () => seed;
export const setSeed = v => { seed = v; };
export const pick = a => a[Math.floor(rnd() * a.length)];
// A small seed makes the first outputs of this generator tiny (and so every early choice lands on the same side), so skip past them.
for (let i = 0; i < 64; i++) rnd();
