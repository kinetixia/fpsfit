<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/banner-still.webp">
    <img src="docs/images/banner.webp" width="100%" alt="A roadside board made of small lamps on a wet street at dusk. The word fpsfit loads square by square, and next to it a frame counter climbs from 23 to 60 and turns green">
  </picture>
</p>

<h1 align="center">Finds what slows your game down, and proves the fix</h1>

fpsfit is a Claude Code plugin that makes games run faster: browser games and Godot games. It plays your game, tries cures while the game is running, and keeps only what makes it faster without changing the picture. For three.js it also cuts big maps into sectors, so that a world can be as large as you like.

> fpsfit used to be called ferret. The plugin still installs as `ferret`, and its files keep that name too.

<p align="center">
  <a href="#install"><strong>Install</strong></a> &nbsp;&nbsp;
  <a href="#new">New</a> &nbsp;&nbsp;
  <a href="#example">Example</a> &nbsp;&nbsp;
  <a href="#worlds-without-an-end">Big worlds</a> &nbsp;&nbsp;
  <a href="#what-it-works-with">Engines</a> &nbsp;&nbsp;
  <a href="#limits">Limits</a> &nbsp;&nbsp;
  <a href="PRIVACY.md">Privacy</a> &nbsp;&nbsp;
  <a href="docs/START-PL.md" lang="pl">Po&nbsp;polsku</a>
</p>

## Install

```text
/plugin install ferret --marketplace kinetixia/fpsfit
```

Restart Claude Code and ask the way you always do, for example "my game stutters, fix it". You need Node 20 and Chrome, Edge, Brave or Chromium. For Godot projects you need Godot 4.

<details>
<summary>Claude Code older than 2.1.275</summary>

Run these two commands, one at a time.

```text
/plugin marketplace add kinetixia/fpsfit
```

```text
/plugin install ferret@ferret
```

</details>

## New

| What | In short |
| --- | --- |
| Loads what you see | Sectors come from one compressed file, the ones in view first |
| Same picture everywhere | Phones and computers get the same graphics, and the player chooses them |
| Trees and grass | Plants are loaded in pages and only the visible ones are drawn |
| Gentle streaming | At most two loads at once, and unused sectors are freed |

## How it works

1. **It plays.** The same route every time, frame by frame, with the game's clock and dice under control. Two runs show the same picture.
2. **It tries.** fpsfit leaves a part out to see what it costs, or puts a cure in to see what it gives. All of that in the running game, before anyone touches the code.
3. **Claude fixes one thing.** The one that saves the most.
4. **It compares.** The old and the new version play the route in turns. fpsfit says KEEP, LOOK, TRADE or UNDO.

A fix without a measured gain is taken back, even if every guide recommends it.

## Example

A forest with mistakes put in on purpose. fpsfit was not told which. Part of its report:

```text
CURES THAT WORKED (tried in the running game, picture unchanged)
- Lighter versions of heavy models: saves 17.6 ms of every frame (27%)
    Statue: 162 000 triangles, 16 200 look the same
- Skip objects that never reach the picture: saves 14.5 ms of every frame (22%)
    61 of 746 draws, 4 of them in the shadow pass, 119 418 triangles
    Mostly: Barrel x40, Tree x17
- Draw repeated objects with one InstancedMesh each: saves 8.53 ms of every frame (13%)
    300 objects become 1 draws

NOT WORTH IT (tried, no clear gain)
- Join standing objects that share a material (61)
```

After the statue was made lighter:

```text
KEEP. It helps and the picture is the same.
- Work per frame: 78.5 ms -> 51.7 ms (-34%)
- Triangles: 462 522 -> 144 282 (-69%)
- Picture: the same at 4 places
```

These times come from a computer without a graphics card. On yours they will differ, which is why fpsfit always measures on your own.

## Worlds without an end

Ask, for example, "the city is too big, load it in sectors". fpsfit cuts the map into squares and puts a small loader into your three.js game:

- **Around the player** everything is there in full. Further away come light versions, and at the horizon tiles that double in size, so the size of the map hardly matters.
- **No holes.** A square is swapped only when the next one is ready. The ones ahead of a fast car are loaded first.
- **What stands behind houses is not drawn.** The graphics card itself says what it cannot see. Shadows stay.
- **Memory stays within a limit.** Squares left behind are freed.
- **The player chooses the graphics.** Pilot reports timing. Automatic visual changes require an explicit opt-in. The same saved settings work across input types.

A test city of 3.5 by 4.5 km, 3780 squares, seen from the street:

| | With hidden squares | Hidden squares left out |
| --- | --- | --- |
| Triangles, five places in the street | 846 000 to 1 008 000 | 202 000 to 383 000 |
| Picture | | the same |

The same street in a map of 77 squares takes 230 000 to 291 000 triangles, in this one with 49 times as many squares 262 000 to 314 000.

A ride through it at 144 km/h: the first view is there after 1.4 s, the loader takes 0.2 ms per frame as a rule and 14 ms at worst, and there was always ground under the car.

It fits [cobblecat](https://github.com/kinetixia/cobblecat) maps, gives the ground to [kimpact](https://github.com/kinetixia/kimpact) and works with [getaway](https://github.com/kinetixia/getaway). Worlds made by code, such as endless terrain, use the same loader.

## What it finds

| | |
| --- | --- |
| Drawing | repeated objects, hidden objects, shadows, effects, lights, glow |
| Models and textures | how far they can shrink before the picture changes |
| Scripts | time per function with file and line, objects thrown away every frame |
| Stutters | shaders and textures prepared in the middle of play |
| Memory | what is made again and again and never freed |
| Loading | biggest files, missing compression, textures nobody sees |

## What it works with

| Game | What you get |
| --- | --- |
| three.js | everything, and maps in sectors |
| Babylon, Phaser, Pixi, other WebGL games | everything except cures that need to know the engine, such as instancing |
| Canvas 2D | drawing, glow, pictures that are too large, scripts, memory, loading |
| WebGPU | the cost of passes and shaders, scripts, memory, loading |
| Godot 4 | MultiMesh, levels of detail, shadows, effects, the cost of each script |
| Any other game | comparison of frame logs from PresentMon, CapFrameX or MangoHud |

## Commands

You do not need them, Claude runs them for you.

| `node dist/ferret.mjs …` | |
| --- | --- |
| `hunt <address or folder>` | play, measure, try cures |
| `hunt … --phone` | the same with a phone screen and a slow processor |
| `check` | old against new |
| `check --first` | the very first version against now |
| `keep` | accept the change |
| `cut map.glb` | cut a map into sectors |
| `install src` | put the loader into the game |
| `frames a.csv b.csv` | compare two frame logs |

## Limits

- fpsfit judges the picture on the route it plays. What the route does not show, it cannot judge.
- Games that depend on a live server or other players are not the same twice, so their comparison is weaker. fpsfit says so.
- Games that draw in a web worker are not supported yet.
- Sectors are for three.js. With its WebGPU renderer they load, but nothing hidden is left out.
- A square that comes out from behind a house can appear one or two frames late.

Not tested yet: a computer with a real graphics card, macOS and Windows, WebGPU drawing to the screen, Babylon and Unity web builds. The sectors were not tried on a phone. Tested with three.js r188, Phaser, canvas 2D and Godot 4.6, all without a graphics card.

[Changes](CHANGELOG.md) · [Security](SECURITY.md) · [Sources and licences](NOTICE.md) · [MIT](LICENSE)

## More from Kinetixia

| Project | What it does |
| --- | --- |
| [cobblecat](https://github.com/kinetixia/cobblecat) | Real streets for your game |
| [kimpact](https://github.com/kinetixia/kimpact) | Physics of cars, people and things |
| [getaway](https://github.com/kinetixia/getaway) | Robberies, police and traffic |
| [npcbit](https://github.com/kinetixia/npcbit) | Residents who talk and remember |
| [bugrook](https://github.com/kinetixia/bugrook) | Finds bugs and security holes |
| [playermind](https://github.com/kinetixia/playermind) | Where Roblox players get stuck |
| [looplynx](https://github.com/kinetixia/looplynx) | Why a Roblox game stutters |
| [backtrack](https://github.com/kinetixia/backtrack) | Undoes one thing Claude did |
| [stunttux](https://github.com/kinetixia/stunttux) | Tries Linux changes on a copy first |
| [tungral](https://github.com/kinetixia/tungral) | Hardening for Debian |

<details>
<summary><strong>Technical notes</strong></summary>

### Local checks

With Node.js 24, run `npm ci`, then `npm run lint`, `npm run types` and `npm test`. Run `npm run format` to apply Prettier to source and test files. The checks workflow is manual only.

The declarations in `types/` mirror `web/`. Copy the matching declaration files alongside the JavaScript modules in a TypeScript game. Run `npm run types` after changing the web API.

[Próbna Street](examples/town/README.md) combines a cobblecat map, fpsfit streaming, kimpact physics and getaway gameplay. Run `npm run test:town` with the sibling projects present. When a sector loses collision data, `ready(x,z)` stays false while retries continue. Call `world.sectors.retryData()` to retry immediately after reconnecting.

### Compressed worlds and visibility

Run `node dist/ferret.mjs pack path/to/world.json --out path/to/packed` with a separate output directory. Serve the resulting world.json and its matching .pack together. The server must support byte ranges, return HTTP 206 and expose Content-Range for cross-origin loads. Serve the archive as binary without an extra content encoding. Each member has independent gzip compression. A worker inflates requested members when available. The HTTP demo includes a loopback server and a bounded cache of compressed members.

openWorld uses conservative streaming margins and exact frame-by-frame frustum tests. Geometry outside the camera can be preloaded, while collision data remains available behind the player. Occlusion queries can suppress hidden groups. A partly visible mesh still submits its triangles. The device budget estimates sector allocations and does not include the entire browser heap or GPU memory. Save changed object transforms with world.saveProps(). Pass the result to world.restoreProps() before the first sector update.

Run `node bench/visibility.mjs` to compare a 900-sector route. The six-project demo includes npcbit and bugrook.

### Bounded mobile streaming

In `web/sectors.js`, pass `frame` and optionally `idleSeconds: 2.5` to Sectors. A bugrook FramePacer or a shared object with `level` from 1 to 3 works. Limit loading to two concurrent requests and one at level 3. Pending builders also count toward the queue limit. The idle timeout frees unused ready sectors. Visible sectors remain resident. Arrange for generator cleanup in a finally block when work falls outside the current plan. Leave both options unset for the usual cache policy.

The same options work in `openWorld` from `web/three.js`. For streamed Cobblecat towns pass its named `packetize` export as a function, for example `openWorld(url, {scene, camera, renderer, frame, idleSeconds: 2.5, packetize})`. fpsfit applies it once during preparation of each eligible unshared mesh. No dependency is required when the option is omitted.

### Consistent graphics

Both skills require the same visual defaults on phones and computers. Pilot only adjusts the built-in visual controls if explicitly constructed with `adaptiveVisuals: true`. Custom switches remain under host control. Keep them limited to background scheduling. Import `graphicsSettings` from `sectors.js`, call `subscribe(apply)` for the first frame and later changes, and use `change({ shadows: true })` or `reset()` from the settings menu. The return value of subscribe removes the listener. Storage is optional. The same module exports `foliageStream`, `species` and `instanceClipper` for paged vegetation and camera-specific instance selection.

Use `staticPage(THREE, scene, vertexCapacity, indexCapacity)` for static opaque tiles in world coordinates with the same material and layers. Use `page.show(mesh, true)` on entry, `page.show(mesh, false)` on exit, then dispose the source geometry when evicted. Overflow uses separate meshes. Release the page with `page.dispose()` at shutdown. A page picks visible ranges per camera, including optional Cobblecat packet selectors. Do not mutate a resident tile.

For a small world, for example, use `graphicsSettings('myGame.graphics', storage, { distances: [40,80,120], defaults: {distance: 80} })`. Valid ranges are positive finite distances. Reset restores the project's defaults. Reapplying equivalent values skips writes and redraw notifications.

</details>
