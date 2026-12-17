# rosé — 22,186 ways to say “i love you”

**Live:** https://indresh3103-source.github.io/rose-22186/ · **Source:** https://github.com/indresh3103-source/rose-22186

A generative love poem built as a single page experience. A rose is woven live from
**exactly 22,186 text particles** — 117 translations of “I love you” set as instanced
typography on procedural petal, stem, leaf and sepal surfaces. No stock photography,
no image files, no SVG rose: everything is geometry, GLSL and code.

![stack](https://img.shields.io/badge/React_18-20232a) ![three](https://img.shields.io/badge/Three.js-r169-000000) ![vite](https://img.shields.io/badge/Vite-5-646cff)

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production bundle in dist/
npm run preview    # serve the production build on http://localhost:4173
```

Requires a browser with WebGL2. If WebGL is unavailable the hero degrades to a
purpose-built fallback panel and the written story stays fully readable.

## The sequence

A 78-second loop drives camera, bloom, scatter, lighting and in-scene messages:

| # | Phase | Time | What happens |
|---|-------|------|--------------|
| 01 | Formation | 0–10 s | a dark field of particles swirls in and condenses |
| 02 | Bloom | 10–23 s | closed bud opens across 48 petals in 8 layers |
| 03 | Orbit | 23–32 s | camera arcs around the open rose |
| 04 | Close-up | 32–38 s | camera dives inside the bloom, glyphs drift past in many scripts |
| 05 | Translation | 38–47 s | six featured “I love you” phrases float in 3D space in front of the lens |
| 06 | Reveal | 47–57 s | full rose, final quote appears |
| 07 | Dispersion | 57–69 s | the rose scatters into drifting type and light |
| 08 | Reform | 69–78 s | particles are drawn back into a closed bud, then the loop restarts |

The cycle pauses automatically while the hero is scrolled out of view.

## Controls

| Input | Action |
|-------|--------|
| Auto | camera tour and loop always run; manual input decays back into the choreography |
| Drag (mouse / one-finger horizontal) | orbit the flower |
| Wheel / pinch | zoom (0.55× – 1.9×) |
| Click / tap | scatter pulse |
| Double-click / double-tap | bloom pulse |
| “Scroll to unfold” | jump to the story below |

## After the hero

- **Title section** — “22,186 ways to say _‘i love you’_”, subtitle `one rose · 117 languages · pure code`, copy and spec grid, with GSAP scroll reveals.
- **Terminal** — `~/rose $ npm run bloom`, the six `+` build lines, then translations typing in one by one.
- **Closing** — the final quote and a minimal footer.

## How it is made

```
src/
  data/phrases.ts          117 translations (text, language, rtl flag), FEATURED six, counts
  scene/textAtlas.ts       one 4096×1920 canvas atlas (8×15 cells of 512×128) + message billboards
  scene/roseGeometry.ts    procedural surfaces: 48 petals in 8 layers, stem spline, 3 veined leaves, 5 sepals
  scene/RoseParticles.tsx  InstancedBufferGeometry text shader + additive glow points
  scene/timeline.ts        78 s keyframe curves (formation, bloom, scatter, opacity, messages, camera)
  scene/CameraRig.tsx      spherical camera path, uniforms, phase callback, optional ?t= / &freeze preview
  scene/MessageLayer.tsx   six translation billboards placed in camera space with soft dark backplates
  scene/Dust.tsx           620 slow ambient motes
  scene/interaction.ts     mutable interaction state shared between DOM handlers and the render loop
  scene/RoseExperience.tsx R3F Canvas, EffectComposer (Bloom + Vignette), pointer/wheel/touch handlers
  App.tsx / styles.css     hero overlay, counters, scroll cue, story sections, terminal, responsive UI
```

### Particle budget (22,186 exactly)

- Head petals: **16,986** — area-weighted across the 48 petals
- Stem: **2,300**
- Leaves + petioles + veins: **2,400**
- Sepals: **500**

Every particle samples one of the 117 atlas tiles (the phrase plus a small
`CODE — LANGUAGE` caption), is oriented along the local surface tangent and normal,
and blends additively. Petals carry `aPosC` (closed bud) and `aPosO` (open bloom)
plus matching normals and tangents; a single `uBloom` uniform interpolates between
them. Formation and dispersion are done entirely in the vertex shader, so the whole
animation runs without touching buffers on the CPU.

### Rendering notes

- React 18 + `@react-three/fiber` 8, Three.js r169, custom GLSL, `@react-three/postprocessing` (mipmap Bloom + Vignette), ACES tone mapping.
- DPR is capped at 1.5; the composer runs without MSAA.
- On narrow/portrait viewports the camera opens up (radius ×1.2, +3° FOV) and the UI switches to a 9:16-friendly layout.
- For previewing a specific moment, append `?t=43&freeze` to the URL (t in seconds, 0–78).
- Interfaces respect `prefers-reduced-motion` for CSS and UI reveals.

All copy, translations, geometry, textures and light are generated in code. Zero images.
