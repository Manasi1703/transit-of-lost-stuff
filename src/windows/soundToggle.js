// The site-wide sound switch: a speaker button in the bottom-right corner, on every screen.
import { soundOn, setSound, onSoundChange } from "../lib/sound.js";
const SPEAKER = on => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/>${on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
export function mountSoundToggle() {
  const b = document.createElement("button"); b.type = "button"; b.className = "snd-btn";
  const paint = on => { b.innerHTML = SPEAKER(on); b.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on"); b.setAttribute("aria-pressed", String(!on)); b.title = on ? "Sound on" : "Sound off"; };
  paint(soundOn()); onSoundChange(paint); b.addEventListener("click", () => setSound(!soundOn())); document.body.append(b);
}
