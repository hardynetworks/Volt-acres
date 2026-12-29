# Launcher sync contract

This is what the Game Launcher (https://github.com/Clasic-Board-Games/Game-Launcher) needs to provide for
Volt Acres, and what the game sends back. `packages/launcher-mock` implements every endpoint below, so you can
use it as a reference and run the game end to end before the real launcher is ready.

## What we decided

| Question | Decision |
| --- | --- |
| Where player data and ranks live | **The launcher owns players, stats and leaderboards.** The game server keeps only the saved farms (`DATA_DIR/farms/<owner id>/<farm id>.json`), each player's look and visit boost (`DATA_DIR/players/`) and results that haven't been delivered yet. |
| Who calculates ratings | **The launcher**, from the finishing order the game sends. |
| How results reach the launcher | **The game server sends them, signed.** It retries until the launcher confirms, and a match id stops a result from counting twice. |
| Rating system | **OpenSkill** (Plackett-Luce model), shown as `1200 + 40 × (mu − 3σ)`, so new players start at 1200. |
| How ranks are split | Volt Acres is **co-op and never rated** (`ranked: false`). The launcher's boards show **farm level** and **harvests**, from the stats each result carries. |
| Profile settings | Mic, camera and volume settings are **shared across all games**. Volt Acres keeps graphics quality, camera card size and sound per device in the browser. The chosen microphone is remembered per device in the browser. |

## 1. Player tokens (launcher → game)

The launcher opens the game with a short-lived signed token:

```
https://play.example.com/#lt=<JWT>
```

The game reads the token from the URL fragment (fragments never reach server logs), keeps it in `sessionStorage`,
and removes it from the address bar.

**JWT claims**

| Claim | Value |
| --- | --- |
| `sub` | Stable player id. Never reused, never changes. This is the only id the game uses. |
| `name` | Display name (the game trims it to 24 characters). |
| `aud` | `volt-acres` (set `LAUNCHER_AUDIENCE` on the game server if different) |
| `iss` | Launcher issuer string (optional check via `LAUNCHER_ISSUER`) |
| `exp` | About 1 hour ahead |

**Signing.** Preferred: RS256 or ES256, with public keys published as JWKS (`LAUNCHER_JWKS_URL`). Also supported: HS256 with a shared secret (`LAUNCHER_JWT_SECRET`).

The game server checks the token whenever a player joins the lobby or a farm, or asks for a voice token.

**Refresh.** About 5 minutes before `exp`, the game calls:

```
POST {LAUNCHER_API}/v1/games/volt-acres/token
Authorization: Bearer <current token>
→ 200 { "token": "<new JWT>" }
```

If that fails, the game asks the player to reopen it from the launcher.

## 2. Profile, settings and stats (game client → launcher)

The game's browser code calls these with `Authorization: Bearer <player token>`. The launcher must allow CORS from the game's origin.

```
GET  /v1/me                                   → { id, displayName }
GET  /v1/me/settings?game=volt-acres   → { shared: {...}, game: {...} }
PUT  /v1/me/settings?game=volt-acres   body { shared?: {...}, game?: {...} }  (merge, return the result)
GET  /v1/me/stats?game=volt-acres      → { ladders: { table: {rating, games, wins, losses}, ... },
                                                  overall: {rating, games, wins, losses} | null,
                                                  casual: { wins, losses }, recent: [ ... up to 25 ] }
GET  /v1/leaderboards/volt-acres/table   → [ { playerId, displayName, rating, games, wins, losses } ]
GET  /v1/leaderboards/all/overall                 → same shape, family-wide
```

**Settings keys the game uses**

* `shared` (every game): `micVolume` 0–100, `speakerVolume` 0–100, `noiseSuppression` boolean.
* `game`: nothing yet (graphics quality is stored per device).

The launcher should store any unknown keys as they are, so a game can add settings without a launcher change.

## 3. Visit results (game server → launcher)

A farm has no end, so the game reports **visits**: when the owner leaves, when the last farmer leaves and when the
room closes. Visits shorter than `MIN_SESSION_MS` (default 60 s) are skipped. Everyone who worked on the farm gets a
seat. The game server writes the result to its outbox on disk, then sends:

```
POST {LAUNCHER_API}/v1/matches
Content-Type: application/json
Idempotency-Key: <matchId>
X-Game-Id: volt-acres
X-Game-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>
```

**Body**

```json
{
  "schema": 1, "matchId": "8a6c1d2e-…", "game": "volt-acres", "ranked": false, "ladder": null,
  "tableName": "Hardy Ridge", "rules": { "farmId": "0689466e-c76" },
  "startedAt": "2026-12-29T20:01:12.000Z", "endedAt": "2026-12-29T20:48:40.000Z",
  "endReason": "The farm was saved.", "rounds": 1, "seed": 0,
  "seats": [
    { "seat": 0, "playerId": "p_ana", "displayName": "Ana", "bot": false, "botLevel": null, "place": 1,
      "finalCash": 1840, "timedOutTurns": 0, "leftEarly": false,
      "stats": { "won": 1, "harvests": 62, "coinsEarned": 1840, "farmLevel": 9, "farmCoins": 21450, "farmHarvests": 803,
                 "questsDone": 12, "fields": 3, "animals": 8, "buildings": 6, "crops": 74 } },
    { "seat": 1, "playerId": "p_ben", "displayName": "Ben", "bot": false, "botLevel": null, "place": 1,
      "finalCash": 610, "timedOutTurns": 0, "leftEarly": false,
      "stats": { "won": 1, "harvests": 20, "coinsEarned": 610, "helped": 1 } }
  ]
}
```

* Co-op: every seat has `place` 1.
* `harvests`, `coinsEarned` and `finalCash` are what that player did on this visit.
* Farm totals (`farmLevel` and the rest) go only to the farm's owner, so a guest on a big farm doesn't top the board.
  Guests get `helped: 1` instead.

**What the launcher should do**

1. Check the signature: same secret as `LAUNCHER_RESULT_SECRET` on the game server, and reject a timestamp more than 5 minutes off. Compare in constant time.
2. If `matchId` is already stored, return the stored reply with `200` (or `409`). The game treats both as delivered.
3. Every human seat gets a win (place 1) or a loss on its record. Ranked matches go on that ladder's record; casual matches go on the casual record.
4. Ratings change only when `ranked` is true **and** at least two humans played. Rate the humans only, by `place`, on both `"{game}:{ladder}"` and `overall`. Bots never affect ratings.
5. Optionally treat `leftEarly` players as last place.
6. Reply `201` with the rating changes, which the game shows on the end screen:

```json
{ "matchId": "…", "ratings": [ { "playerId": "p_ana", "ladder": "table", "before": 1200, "after": 1236, "overallBefore": 1200, "overallAfter": 1231 } ] }
```

**Retries.** On a network error, a `5xx`, or a `408`, `425` or `429`, the game retries with back-off (5 s, 10 s, 20 s … up to 1 hour) for up to 7 days. Results are kept on disk across restarts. Any other `4xx` moves the result to `data/failed/` for a person to look at.

## Game server settings for the launcher

| Env var | Meaning |
| --- | --- |
| `LAUNCHER_API_URL` | Launcher API base, for example `https://launcher.example.com/api` |
| `LAUNCHER_JWKS_URL` or `LAUNCHER_JWT_SECRET` | How to verify player tokens |
| `LAUNCHER_AUDIENCE`, `LAUNCHER_ISSUER` | Expected `aud` / `iss` |
| `LAUNCHER_RESULT_SECRET` | HMAC secret for results |
| `GAME_ID` | Defaults to `volt-acres` |
| `MIN_SESSION_MS` | Shortest visit reported to the launcher (default 60000) |
| `TIME_SCALE`, `DEMO_FARM` | Local testing only: faster clock, and new farms that start fully grown |

## Who's at the table (friends' invites and avatars)

`packages/client/src/launcher-bridge.ts` (the same file in every game) talks to the launcher page this game is framed
in, over `postMessage`. The game tells the launcher which farm you are on (as the "table"), and the farm room has an
**Invite friends** button that opens the launcher's Friends drawer. A friend who accepts opens the game with
`#join=<room id>` and lands on your farm. Protocol: "Who's at the table" in the launcher's docs/LAUNCHER_SYNC.md.
