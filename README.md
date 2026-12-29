# Volt Acres

**Plow it · Plant it · Power it.** A co-op 3D farm for the family game launcher, with a modern look: solar roofs,
an electric tractor, and a drone farmhand. It plays like Farm Together.

* Up to **6 farmers** share one farm. Only the owner can open it. The family can join while it is open, or the owner can make it invite only.
* Everything runs on **real time**, also while nobody is playing. A season is 17 minutes.
* The owner picks what each helper may do: look, harvest, quests, plant, build, or everything.
* Voice and cameras with a card over each farmer, launcher sign-in, invites and audio settings.
* Plays on computers and phones, upright or sideways.

## Packages

| Package | What it is |
| --- | --- |
| `packages/rules` | The rules engine (`src/engine.js`, plain JS, no DOM). A farm is one JSON object. `advance()` moves the clock, `actTiles()` and `op()` are the only ways to change a farm. |
| `packages/server` | Colyseus game server. `FarmRoom` runs one open farm: the clock, permissions, every action, autosave and launcher results. `FarmLobby` lists the family's open farms. |
| `packages/client` | The 3D game (three.js). `src/game/` is the world, models and panels; `src/net.ts` connects it to the server. |
| `packages/launcher-mock` | A stand-in launcher for local development. |

## How the shared farm stays in step

The server owns the farm. Every page runs the same rules and shows your own work at once, then the server confirms it.
The server keeps a copy of what the pages already know (`shadow`) and sends only what differs, about four times a
second when something changed. A refused action is put back. Anything random (quests, nuggets, level rewards) comes
from the server.

## Run it locally

```
npm install
npm run dev        # launcher mock :4000, game server :2567, client :5173
```

Open http://localhost:5173 and sign in with any name (dev sign-in). Open a second browser to farm together.
Set `DEMO_FARM=1` on the server to start with a grown farm, and `TIME_SCALE=20` to speed up the clock.

```
npm run build
npm test           # rules engine + game server
```

## Deploy

One container serves the game server and the built client: `deploy/Dockerfile`. Behind the launcher it runs at
`/play/volt-acres/` (see `games/volt-acres` in the Game-Launcher repo). Farms are saved in `DATA_DIR/farms`.
Settings and the result contract: [docs/launcher-sync.md](docs/launcher-sync.md).
