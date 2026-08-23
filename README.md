# Yash Gadbail — Yash's Island

A **cozy, playable 3D portfolio** built with Three.js: a little island diorama you walk around
(WASD / joystick), with a house you can enter, a pet duck, a kickable ball, lanterns that light
up at night, and objects that open the chapters of the portfolio.

| Route            | What it is                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------- |
| `/`              | **Yash's Island** — the game. Walk with WASD/arrows, Shift run, Space jump, E interact, scroll to zoom, Esc help + quick travel. Touch joystick + buttons on phones. |
| `/classic.html`  | Classic scroll page with a GPU particle field (fallback / quick read).                     |
| `/neon.html`     | Experimental neon-city driving version.                                                     |

## Credits & licenses

- Characters (player + villagers): **Kenney — Mini Characters** (CC0), https://kenney.nl — files in `public/models/kenney/`.
- Everything else is procedural (Three.js primitives + canvas-generated textures) and synthesized audio.

## What's on the island

- **House** → go inside: a home-office with dual monitors (PC → Projects), whiteboard (→ Skills & Experience), bookshelf (→ Education & certifications), fridge notes (→ Community), portrait (→ About), bed (nap → night), sofa, lamps, server rack, VR headset, robot buddy, drone.
- **Outside**: trophy stump (→ Achievements), campfire (→ Thoughts), mailbox (→ Contact), picnic table & benches (sit), pond with fish, well, clock tower (real time), lantern (→ day/night), bridge over the river, QUACK-E the robo-duck, beach ball, three villagers to talk to, butterflies, birds, fireflies at night, chimney smoke.
- **Sci-fi garden**: launchable rocket pad, two teleporters, holo-globe, satellite dish, solar panels, patrol drones, a rolling droid, a hover car, a black monolith, a blue police box (portal into the house)…
- **Film-buff track**: 12 hidden sci-fi movie references (🎬 counter in the HUD, list in the help menu).

## Edit your content

Everything personal lives in **`src/content.js`** — name, tagline, intro, roles, socials,
thoughts, achievements, experience, education, certifications, notes, projects, skills.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # → dist/
```

## Code map (`src/island/`)

- `World.js` — renderer (PBR + environment light + GTAO + soft shadows + vignette), layout of the island, river/water shaders, tabletop wooden frame, camera, day/night, enter/exit house.
- `Island.js` — all procedural props (house, trees, lanterns, fences, pond, bridge, picnic table, well, clock tower…), generated canvas textures (grass, wood, stone, roof tiles, sand).
- `Interior.js` — the home office.
- `Player.js` — chibi character with pose blending (idle/walk/run/jump/sit/sleep/wave).
- `Duck.js`, `Ball.js`, `Physics.js` (circle/AABB + walkable-area SDF), `Audio.js` (synthesized sounds), `main.js` (UI/state).

Deploy: static `dist/` → Vercel / Netlify / GitHub Pages.
