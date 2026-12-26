# Próbna · Nocna zmiana

Place the six checkouts side by side as ferret, cobblecat, kimpact, ruckus, sentinel and betternpc. Install locked dependencies with npm ci in the five projects with lockfiles. Run the following in ferret with Node 20 or newer.

```sh
npm run test:town
node .ferret/town/start.mjs
```

The first command builds an invented street, walks between entrances using the town grid, checks sampled ground, moves a car and a box against exported colliders and advances residents and traffic. The second prints a local URL with the packed map enabled. Press Ctrl+C to stop serving. The server binds to loopback only. The optional direct WebRTC connection exchanges avatars between two copies of the game. Exchange invitation and answer privately with a trusted peer. No public signalling server, relay or synchronized economy is included.

Use the lite query parameter for a reduced graphics load, packed for HTTP range requests, and voices after generating clips in BetterNPC. The standalone probna.html contains the map and code, including subtitles. When a browser restricts opening local documents, serve it over HTTP. After changing only browser code run `node examples/town/build.mjs --code-only` against a previously built town.

| Control | Action |
| --- | --- |
| WASD, arrows, on-screen buttons | Drive or walk |
| Space | Handbrake |
| F | Exit a stopped car or get in near it |
| B | Mount a bike on foot or dismount at a stop |
| E | Interact on foot, talk, complete a stop, enter a room or leave |
| H | Offer help to a nearby resident |
| J | Start another contract after finishing one |
| V | Toggle wipers |
| M, P | Map and photo mode |
| C, L | Save and reload a local checkpoint |
| R | Return the car to the street |
| N | Local peer connection |

Gamepad steering uses the left stick. Triggers accelerate and brake. The bottom face button interacts. The map shows the original street. The surrounding district is generated in memory from a seed. Its roads, population and addresses do not correspond to a real city.

The checkpoint preserves the current shift, residents, town, traffic, bike, vehicle pose and dents and moved map props. Load restarts the simulation from rest and closes any active peer connection. Loose debris and instantaneous physics impulses are transient. Use window.townReport() to inspect sector counts, frame timings and movement warnings. These are local diagnostics.

The traffic example follows a closed route with two lanes. Jobs use the same ordered-stop mechanic with different prompts. The interiors are separate procedural rooms. This example does not model a complete public transport system or a shared multiplayer world.

For two local tabs, serve both copies on the same origin and choose “Dwie karty” in the network menu. Copy the invitation into the other tab and select “Przyjmij”. This path uses BroadcastChannel and needs no WebRTC connection. The alternative WebRTC mode requires working ICE connectivity and may time out on restricted networks.
