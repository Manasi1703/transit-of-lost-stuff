// The Echo Chamber: what they said, and what you thought of three days later in the shower. Each comeback is kept short enough to sit in a speech bubble.
const PAIRS = [
  ["You never listen to me.", "I heard you eleven times. I just disagreed eleven times."],
  ["That's just your opinion.", "So is “that's just your opinion”, and you stated it as fact."],
  ["Calm down.", "I'd be calm if you'd stop narrating my feelings to me."],
  ["You're overreacting.", "I'm reacting at exactly the volume this deserves."],
  ["It's not that deep.", "You argued about the depth for forty minutes. It's deep."],
  ["Per my last email...", "Per my last email, which you didn't read: all of it."],
  ["That's not what I meant.", "Then the sentence you chose is working against you."],
  ["I was just joking!", "Great. Which part was the joke? Take your time. I have days."],
  ["Whatever.", "Ah, the rhetorical shrug. I'll take that as a concession."],
  ["No offence, but...", "Offence taken. For the record, the “but” did no work."],
  ["You wouldn't understand.", "Try me. I understood your last four mistakes."],
  ["Fine.", "It clearly isn't, but I admire the confidence of one syllable."],
  ["Let's agree to disagree.", "Let's not. I was about to be right."],
  ["I'm just being honest.", "No. You're being rude with an alibi."],
  ["That's rich coming from you.", "Rich, yes. Meanwhile your rebuttal is bankrupt."],
  ["Do you hear yourself?", "In stereo. Can you hear the echo?"],
  ["Typical.", "Typical of what? Be specific. I brought a pen."],
  ["Who even says that?", "Someone who was there, unlike your memory."],
  ["With all due respect...", "None was due, none was given. Please, continue."],
  ["We'll talk about it later.", "It's later. I've been in the shower for an hour."]
];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TONES = ["Witty", "Cutting", "Calm", "Too Late"];
const LATES = [["3 days, 4 hours", 2], ["2 days, 23 hours", 3], ["3 days", 4], ["4 days, 1 hour", 3], ["11 minutes (still in the lobby)", 5], ["3 days, 9 hours", 6], ["6 days", 2], ["3 days, 2 hours", 4], ["5 days (still thinking)", 1], ["2 days, 6 hours", 5]];
const time = (i) => `${1 + (i * 5) % 12}:${String((i * 17) % 60).padStart(2, "0")} ${i % 2 ? "AM" : "PM"}`;

/** The curated echoes the room starts with: nothing is needed from a backend for the room to feel lived in. */
export const SEEDS = PAIRS.map(([they, back], i) => {
  const [late, shift] = LATES[i % LATES.length], d = i % 7;
  return { id: `seed-${i}`, seed: true, they, back, tone: TONES[i % TONES.length], lateText: `${late} late`, theyWhen: `${DAYS[d]} ${time(i + 3)}`, backWhen: `${DAYS[(d + shift) % 7]} ${time(i + 8)}, in the shower` };
});

/** What the reader window needs for an entry. */
export const toReader = e => ({ they: e.they || "\u2026", back: e.back, theyWhen: e.theyWhen || "", backWhen: e.backWhen || "", lateText: e.lateText, tone: e.tone || "" });
/** "Thought of 3 days, 4 hours after the conversation" */
export const lateSentence = e => `Thought of ${e.lateText.replace(/ late$/i, "")} after the conversation`;
