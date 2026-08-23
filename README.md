# Yash Gadbail — Neon District

A **drivable cyberpunk portfolio** built with Three.js. Pilot a hovercar through a
procedurally generated neon city at night; the five glowing **districts** are the
chapters of the portfolio (About · Thoughts · Achievements · Work · Contact).

Live: https://yashgb.com (deploy `dist/`)

## Two experiences

| Route            | What it is                                                                 |
| ---------------- | -------------------------------------------------------------------------- |
| `/`              | **Neon District** — the game. WASD/arrows drive, Shift boost, Space drift, E enter district, M map, Esc menu. Touch joystick + buttons on mobile. |
| `/classic.html`  | **Classic** — a scroll page with a GPU particle field that morphs between formations per section. Linked from the title screen / menu as a fallback. |

## Edit your content

Everything personal lives in **`src/content.js`** (name, tagline, intro, roles,
socials, thoughts, achievements, experience, projects, skills). Both the game
panels and the classic page read from it.

Want a résumé link? Drop `resume.pdf` in `public/` and set `profile.resumeUrl = '/resume.pdf'`.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # → dist/
npm run preview
```

## How the game is built (`src/game/`)

- `City.js` — grid city generator: instanced buildings (procedural lit windows + neon edges in GLSL), canvas-rendered neon/holo billboards, street posts, flying traffic, district pads (ring, beam, holo sign, pylons), and an AABB collision grid.
- `shaders.js` — building / ground (roads, neon kerbs, puddles) / hologram / beam / rain / sky shaders and the final "Cyber" post pass (chromatic aberration, vignette, scanlines, grade).
- `Vehicle.js` — arcade hover-car physics (accel, drag, grip/drift, boost meter, AABB collision response) + the primitive-built car with headlights, thrusters, under-glow.
- `CameraRig.js` — chase camera with speed-FOV, shake, and building avoidance.
- `Input.js` — keyboard + touch joystick/buttons.
- `HUD.js` / `panels.js` — minimap, objectives, prompts, toasts, and the district content overlays.
- `World.js` — renderer, fog, lights, sky, bloom + post, main update.

The classic page lives in `src/main.js`, `src/scene/`, `src/shaders/`, `src/ui/`.

## Deploy

Static output — push `dist/` to Vercel, Netlify, GitHub Pages, Cloudflare Pages, etc.
