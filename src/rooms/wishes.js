// Fictitious wishes for the Dandelion Wishes room. Each seed carries one, written out by hand when it is opened.
// Hopeful, warm and a little childlike: short enough to fit on one cloud.
const rnd = a => a[Math.floor(Math.random() * a.length)];
const WISHES = [
  "I wish to always know you",
  "Someone buy that man's painting",
  "I wish everyone had a friend to sit with at lunch",
  "I wish my grandma's garden would grow forever",
  "I wish every puddle had a tiny boat",
  "I wish tomorrow would be the best day yet",
  "I wish the whole street would wave back",
  "I wish my dog knew how loved he is",
  "I wish for one more summer evening with fireflies",
  "I wish nobody had to eat dinner alone",
  "I wish the moon would stay up a little longer",
  "I wish I could share my cookie with the whole world",
  "I wish the new kid finds a best friend today",
  "I wish my seeds grow into a big sunflower",
  "I wish every lost thing finds its way home",
  "I wish the bus driver has a really nice day",
  "I wish to be brave, just a little, today",
  "I wish the rain would wait until we get home",
  "I wish everyone I love is laughing right now",
  "I wish my little sister would never stop singing",
  "I wish for a hug when it's the hardest",
  "I wish the stars would say good night to me",
  "I wish all the grown-ups remember to play",
  "I wish there were rainbows every Tuesday",
  "I wish the birds would come back to our tree",
  "I wish somebody finds my paper boat and smiles",
  "I wish kindness spread like dandelion seeds",
  "I wish for a good dream tonight, for everyone",
  "I wish my friend feels better soon",
  "I wish the sea would remember my name"
];

/** A random fictitious wish: { text }. */
export function makeWishNote() { return { text: rnd(WISHES) }; }
