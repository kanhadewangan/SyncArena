# SyncArena

SyncArena is a multiplayer 2D game where teammates share a pixel-art office, claim desks, meet in smaller groups, and explore a town together. Phaser renders the world, Express serves the game, and Socket.IO synchronizes players, pets, traffic, and chat. Video calls use WebRTC.

![The SyncArena office floor plan with ten desks, two meeting rooms, a kitchen, a lounge and reception](public/office.png)

## Run locally

Use Node.js 22.12 or newer and npm.

```bash
git clone https://github.com/kanhadewangan/SyncArena.git
cd SyncArena
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). One Node process serves both the game and the multiplayer server. To use another port on macOS or Linux, run `PORT=3969 npm start`.

Enter a display name, choose a world, and create a room. Share the room name with another player or open a second browser tab to try multiplayer locally. The first person to enter a room picks its world. Players joining an existing room load that same world.

## Controls

| Control | Action |
| --- | --- |
| WASD, arrow keys, joystick, or hold on the map | Move |
| E or the on-screen action button | Wave, sit, stand, pet a dog, or order coffee |
| M or the Map button in Office | See teammates and choose a destination to walk to. Manual movement cancels the route. |
| My Workspace | Pick a location, name, color and accessory, then select Save & sit |
| Chat and Enter | Send a message of up to 200 characters |
| Call and End | Start or leave a video call |

## Places to explore

- **Office** — Start at reception. Walk up to a free desk to sit and type, or use E near a meeting chair. The floor map connects the boardroom, huddle room, kitchen, lounge, reception, team desks and window desks. Chat defaults to everyone. Choose the local option to reach people in the same meeting room, kitchen or lounge, or nearby teammates in an open area.
- **Café** — Read the green menu board and approach Mia at the counter. Press E to order a drink. Prices are fictional.
- **Roadside** — Cross on the stripes during WALK. Officer Dev can charge 10 of your 100 starting game coins for an unsafe crossing. Walk through the restaurant entrance under the yellow awning to enter the ramen restaurant. Return via the red exit mat. The street loops at both ends.
- **Seaside** — Explore the island, visit the cottages and pond, and customize a beach blanket.

Look for Biscuit and Maple on their walks. Pet both dogs to earn a paw badge for the visit.

## Sessions and hosting

Your browser remembers your display name and workspace preferences. A workspace reservation lasts until you release it or leave. The server keeps room state in memory and removes empty rooms. Restarting the server resets active rooms.

Deploy the Node application with support for Socket.IO and WebSocket upgrades. Static hosting alone cannot run the multiplayer server. Use HTTPS outside localhost for camera and microphone access.

## Development

Run `npm test` for the Vitest suite. It covers movement, collisions, navigation, seating, workspace reservations, chat validation, traffic and crossings.

| Path | Purpose |
| --- | --- |
| `backend/index.js` | Express routes, room lifecycle and Socket.IO events |
| `backend/movement.js`, `backend/office-route.js`, `backend/traffic.js` | Server-side simulation and pathfinding |
| `public/world.js`, `public/office.js` | Shared map geometry, seats, areas and patrol routes |
| `main.js`, `scene.js` | Phaser setup, player input, chat and calls |
| `public/` | Game artwork, characters, controls and interactive features |
| [Animation workflow](animation/README.md) | Optional Creative Studio setup and animation timing compilation |

The compiled animation timings are included. Playing the game requires no Python installation.

## Support

[Report an issue](https://github.com/kanhadewangan/SyncArena/issues) or contact workkanhadewangan@gmail.com.

Created by Kanha Dewangan.

## License

The original README lists MIT, while `package.json` lists ISC. Creative Studio has its own [Apache 2.0 license](animation/Creative-Studio-LICENSE.txt).
