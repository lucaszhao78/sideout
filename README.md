# Sideout

3D beach volleyball in the browser: 1v1 and 2v2, solo or online.

Plain HTML and JavaScript with no build step. Open `index.html` through any web server.

| File | What it holds |
|---|---|
| `sim.js` | Ball physics, players, rules and AI |
| `view.js` | 3D scene (three.js), animation, cameras, sound |
| `net.js` | Online play: rooms, quick match, syncing (PeerJS/WebRTC) |
| `main.js` | Input, menus, HUD, tour and drills |

Online matches connect players directly. The room's host keeps score and runs AI players. Matchmaking uses PeerJS's free public server.
