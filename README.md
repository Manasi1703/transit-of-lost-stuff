# Wormhole Transit

A gently bending hallway with six rooms, ending at a wall that says more rooms are coming soon. Originally an endless hallway drawn as a grey wireframe. Scroll (wheel, swipe or arrow keys) to walk it. Click a window to look inside; the sock room (NO.001) fills with falling crayon socks.

Built with three.js 0.149 and GSAP 3.12, bundled by Vite.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static output in dist/
```

## Layout

| Path | What it holds |
| --- | --- |
| `src/main.js` | Hallway path and cross-section, grid shader, window placement, click-to-open camera, input, render loop |
| `src/windows/scenes.js` | The little rooms painted behind each window, with their plaque names |
| `src/rooms/socks.js` | Crayon sock textures, sock geometry, falling and piling |
| `src/rooms/terms.js`, `termsText.js` | Terms & Conditions room (NO.005): seven endless paper strips that hang, curl and pile on a shared height grid so sheets never intersect; the lens text |
| `src/rooms/echo.js`, `condensation.js`, `comebacks.js`, `src/echo/showerAudio.js`, `retortView.js` | The Echo Chamber of L'esprit de l'escalier (NO.006): a fogged shower pane sized to the window (canvas fog, beaded droplets and running drops in one shader). Hovering clears the fog and shows comebacks finger-written in an older fog underneath; the fog creeps back. Shower water plays while the window is open |
| `src/windows/entry.js` | The entrance page: the museum's name over endless drifting arches, the rooms rolling along the bottom; Enter, a scroll, Enter/Space or a swipe goes in |
| `src/lib/sound.js`, `src/windows/soundToggle.js` | The site-wide sound switch (bottom-right speaker button): every AudioContext is registered and suspended when sound is off; the choice is remembered |
| `src/windows/scopeView.js` | The picked-up magnifying glass: round lens, handle and hint line |
| `src/rooms/dimensions.js` | Size of the 3D room behind an open window |
| `src/lib/` | Seeded random and canvas helpers |
| `audios/` | Every sound file. `src/audio.js` finds them by name (`pigeons`, and any file whose name contains `ruffle`); drop a file in and it is bundled |

`wormhole.html` is the earlier single-file version, kept for reference.
# transit-of-lost-stuff
