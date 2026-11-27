// Invented legal boilerplate for the Terms & Conditions room. Nothing here is a real contract, though it will feel familiar.
const pick = a => a[Math.floor(Math.random() * a.length)];
const num = () => `${1 + Math.floor(Math.random() * 38)}.${1 + Math.floor(Math.random() * 12)}${Math.random() < 0.3 ? "(" + "abcdefg"[Math.floor(Math.random() * 7)] + ")" : ""}`;

const WHEN = [
  "By continuing to use the Service, you", "By scrolling past this notice, you", "By standing near a device that runs the Software, you",
  "By reading, or declining to read, this Agreement, you", "By pressing “I Agree”, “OK” or any button resembling them, you",
  "By being within range of our network, you", "By failing to object within zero (0) days, you", "By opening, closing or thinking about the Application, you",
  "By accepting these Terms on behalf of yourself and your descendants, you", "By having once been mentioned in a group chat, you"
];
const DO = [
  "irrevocably agree", "hereby consent", "acknowledge and accept", "expressly waive, to the fullest extent permitted by law,",
  "grant the Company a perpetual, worldwide, royalty-free, sublicensable licence", "undertake", "warrant and represent", "indemnify and hold harmless the Company"
];
const WHAT = [
  "that the Company may amend these Terms at any time, including while you are reading them",
  "to resolve every dispute by binding arbitration, in a venue and language of the Company's choosing",
  "that silence, hesitation and scrolling quickly shall each constitute enthusiastic agreement",
  "that these Terms survive the termination of the Service, the Company, and the universe",
  "to the collection of data you have not yet generated, including dreams, to the extent they are shareable",
  "that any feedback, however small, becomes the exclusive property of the Company, including the feeling that prompted it",
  "to receive notices by any means, among them smoke signals, in-app badges and unexplained coincidence",
  "that the Company is not responsible for outcomes, whether foreseeable, unforeseeable or merely inconvenient",
  "to refrain from reverse engineering, forward engineering or sideways engineering the Software",
  "that your continued enjoyment of the Service is not a guarantee of future enjoyment, nor of past enjoyment",
  "that the Company may share your information with affiliates, partners, partners of partners, and interested weather",
  "to keep these Terms confidential, notwithstanding that they are displayed publicly and at length",
  "that a version of these Terms translated into any language other than this one is for decoration only",
  "that the phrase “at no cost” refers to cost in the narrow monetary sense and excludes all other senses",
  "that you have read, understood and enjoyed these Terms, and that this statement was not machine-generated"
];
const TERMS = ["Affiliate", "Content", "Device", "Effective Date", "Feedback", "Force Majeure", "Material Change", "Personal Information", "Service", "Territory", "Usage Data", "User", "Reasonable Effort"];
const MEANS = [
  "any person, entity or sentient appliance that accesses the Service", "all things, tangible or otherwise, that the Company decides are included",
  "the date on which these Terms are, were or shall be deemed to have been accepted", "an event outside our control, including but not limited to weather, tides, deadlines and mood",
  "information that relates, directly or tangentially, to an identified, identifiable or vaguely familiar person", "the minimum effort the Company considers appropriate, to be determined by the Company"
];
const CAPS = [
  "THE SERVICE IS PROVIDED “AS IS” AND “AS AVAILABLE” WITHOUT WARRANTY OF ANY KIND, EXPRESS, IMPLIED, STATUTORY OR EMOTIONAL, INCLUDING THE IMPLIED WARRANTY THAT IT WILL DO ANYTHING.",
  "IN NO EVENT SHALL THE COMPANY, ITS DIRECTORS, EMPLOYEES OR ASSIGNS BE LIABLE FOR ANY DAMAGES WHATSOEVER, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES, AND EVEN IF THEY CAUSED THEM.",
  "YOUR SOLE AND EXCLUSIVE REMEDY FOR DISSATISFACTION WITH THE SERVICE IS TO STOP USING THE SERVICE, WHICH YOU HAVE ALREADY BEEN DEEMED TO HAVE DONE."
];

function sentence() {
  const r = Math.random();
  if (r < 0.58) return `${num()} ${pick(WHEN)} ${pick(DO)} ${pick(WHAT)}.`;
  if (r < 0.78) return `${num()} “${pick(TERMS)}” means ${pick(MEANS)}, as amended from time to time.`;
  if (r < 0.9) return pick(CAPS);
  return `${num()} Nothing in this section limits the foregoing, except where the foregoing limits this section, in which case section ${num()} applies.`;
}

const HEADS = ["Acceptance of Terms", "Limitation of Liability", "Your Licence to Us", "Changes to These Terms", "Governing Law and Venue", "Data We May Collect", "Termination of Everything", "Miscellaneous", "Indemnification", "Notices"];
export const heading = () => `${1 + Math.floor(Math.random() * 38)}. ${pick(HEADS).toUpperCase()}`;

/** `n` words of boilerplate, space separated. */
export function legalText(n) {
  let out = [];
  while (out.length < n) out = out.concat(sentence().split(" "));
  return out.slice(0, n).join(" ");
}
