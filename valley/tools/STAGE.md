# The stage: building and testing without getting in each other's way

One browser with every world loaded and one queue. Tests are taken in the order they arrive, one at a time, so pictures and speed numbers are never spoiled by somebody else. Never start a browser of your own for tests that draw the ride.

```
node tools/stage.mjs serve            once, in the background; ready after about a minute
WHO=jungle node tools/stage.mjs shoot stunts/jungle.js rex --n 12
```

| Order | What it does |
|---|---|
| `shoot FILE SCENE` | Reads the scene file again, plays the scene and makes a sheet of pictures. `--n 12`, `--at 0.5,1,2.4`, `--from 2 --to 3 --n 8`, `--size wide`, `tall` or `800x600`, `--cols 3`, `--level 2` (what phones draw), `--old` (do not read the file again). `--on` rides up to the scene by itself and on through the world change into the next world: `--on --from 6 --to 20 --n 12` shows whether the joins fit |
| `play FILE SCENE` | Milliseconds a picture with and without the scene, and at each cut |
| `eval "JS"` or `eval --file x.js` | Runs something in the page. `__game` holds everything |
| `run "command"` | A shell command that needs the graphics card for itself, such as a Blender render |
| `reload` | Loads the page again. Needed after changing anything except a scene file. About a minute, so collect your changes first and run `node --check` on them |
| `queue`, `wait N` | Who is on, and the answer of a job that took longer than 105 seconds |

Pictures land in `source/stage/WHO/`, which git ignores. Set `WHO` to your own name.
While you wait, write the next piece. One job at a time per person.

## Writing a scene

One file for each world in `src/stunts/`, named after it: `jungle.js`. A second file for the same world starts with its name: `valley-ship.js`. It exports `scenes`, and if needed `sounds`.

```js
export const scenes = [{
  id: 'rex', kind: 'escape', to: 'scrap',      // escape: ends where the next world begins. arrive: after the hole. moment: at: 1935
  len: 8,                                      // seconds of film time
  v: (t) => 12,                                // metres a second. The director works out the rest
  side: (t, side0) => 0.4,                     // metres right of the middle of the road; left out: he stays where he was
  slow: (t) => 1,                              // 0.3 is slow motion for everything
  in: 0, out: 0,                               // seconds in which the ride's own camera turns into the first shot, and the last shot into it. 0: a cut
  async build(g, w, c) { return { root } },    // what the scene brings along. root is added to the world and only visible during the scene
  start(S, c), update(t, dt, S, c), stop(S, c, skipped),
  act(t, a, S) { a.duck = 1; },                // what he does, see below
  cues: [[1.2, 'whoosh', (S, c) => ({ x, y, z, gain: 1 })]],
  music: [[0, 'hush'], [1.6, 'chase']],        // hush, dread, chase, awe, calm
  shots: [{ to: 2.0, cam(c, S, t) { c.me(-1, 1, 5, c.p); c.me(0, 1.4, 0, c.l); c.f = 36; } }, { cam(c) {} }],
}];
```

- **Camera `c`:** `c.p` where it stands, `c.l` where it looks, `c.f` lens in degrees (24 long, 40 normal, 60 wide), `c.roll`, `c.hand` (shake of a hand, 0.35), `c.shake` in metres, `c.blur` (blurred edges, 0 to 0.8), `c.k` 0 to 1 within the shot, `c.t` seconds within the shot, `c.tall` true on an upright phone, `c.low` smallest height above the ground (`null` switches it off).
- **Places:** `c.at(metre, side, up, out)` beside the road, `c.me(right, up, ahead, out)` seen from him, `c.of(object, x, y, z, out)` on a thing, `c.floor(x, z)`.
- **Him, `a`:** `up` metres in the air, `pitch`, `roll`, `yaw` of rider and vehicle, `duck`, `back` (1 looks over the left shoulder, -1 the right), `stand`, `crouch`, `lean`, `brace`, `tilt`, `sprint`. Hands and feet stay on the vehicle by themselves.
- **Sound:** all names for `cues` and `music`, with what they do, stand at the top of `src/sound-film.js`. Most of them can follow a thing: `{ of: object }`.
- **Numbers:** `clamp`, `lerp`, `smooth(from, to, x)` and `rng(seed)` from `../noise.js`. Everything must follow from `t`, never from how many pictures were drawn. The same moment always looks the same.
- **Ground:** all worlds except the valley lie level and are lifted along with him: `w.root.position.y`. Anything added to `root` is measured from there: height of the ground is `w.h(x, z)`, and a place beside the road is `at(metre, side, out)` from `../land.js`.
- **Materials:** use the helpers of the world (`w.own`, `photo`, `paint`, `dress` in `look.js`), otherwise haze and light are missing.

## Building a world while somebody rides

The next world is built while the visitor is still riding through this one. Anything that keeps the page busy for longer than about 10 milliseconds can be felt as a jerk, on a phone ten times as much.

- **Long loops:** put `await bite()` from `src/breath.js` inside. It does nothing until about 7 milliseconds have passed, so it may stand in every round. Shared vectors such as `p` and `q` do not survive it: finish using them first.
- **A new world:** `await World.make(g, {…})`, never `new World`. Light from a sky: `await ahead(renderer, scene)`, then `pmrem(renderer).fromScene(…)`.
- **New shaders:** `settle()` in `src/worlds/index.js` learns everything a world shows, with its shadows and its mirror picture, before anybody sees it. Something added later needs `extras()` or `ready()`. A shader that is first met on the screen costs 0.1 to 0.5 seconds. A scene that draws into a picture of its own (like the dust storm) returns `prime()` from `build`, which does that once, unseen. A shader must write only ONE picture: Windows browsers rebuild a shader that writes two at its first drawing (0.35 s), whatever was prepared. A mesh that is never drawn together with the world gets `userData.alone = true` and `visible = false`.
- **Large meshes:** `thin.js` works in a worker of its own.

## Working together

- Change only the files that are yours. If a shared file needs something, put the exact change in your report.
- `source/` is not published. The repository is public: no names, addresses or paths of the person who owns it.
- Phones keep only two worlds in memory: bring as little as possible along, reuse the models of the world you are in. Pictures and models that are new need a small copy: `python -I tools/lite.py`.
- No Marvel, no film characters, no logos, nothing without a licence for a public website.
- Whoever builds something does not judge it. Another agent looks at every scene with the list in `source/stunt-outline.md`.
