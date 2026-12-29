import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import cors from 'cors';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { bearer, verifyPlayerToken } from './auth.js';
import { cleanLook, deleteFarm, listFarms, loadPlayer, MAX_FARMS, savePlayer } from './farms.js';
import { config } from './config.js';
import { outbox } from './outbox.js';
import { FarmRoom, liveFarms } from './rooms/FarmRoom.js';
import { FarmLobby } from './rooms/FarmLobby.js';
import { voiceEnabled, voiceToken } from './voice.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.use(cors({ origin: config.clientOrigins.length ? config.clientOrigins : true }));
  app.use(express.json({ limit: '32kb' }));

  app.get('/health', async (_req, res) => {
    res.json({ ok: true, rooms: (await matchMaker.query({})).length, farmsRunning: liveFarms.size, outboxPending: await outbox.pending().catch(() => null), voice: voiceEnabled() });
  });

  /** Your own saved farms (you are the host of each), with the room it is running in right now, if any. */
  app.get('/api/farms', async (req, res) => {
    try {
      const player = await verifyPlayerToken(bearer(req.header('authorization')));
      const list = await listFarms(player.id);
      res.json({ max: MAX_FARMS, farms: list.map(c => ({ ...c, roomId: liveFarms.get(`${player.id}/${c.id}`) ?? null })) });
    } catch (err: any) {
      res.status(err.status ?? 401).json({ error: err.message });
    }
  });

  /** Delete one of your saved farms (not while it is running). */
  app.delete('/api/farms/:id', async (req, res) => {
    try {
      const player = await verifyPlayerToken(bearer(req.header('authorization')));
      if (liveFarms.has(`${player.id}/${req.params.id}`)) return res.status(409).json({ error: 'That farm is running. Close it first.' });
      await deleteFarm(player.id, req.params.id);
      res.json({ ok: true });
    } catch (err: any) {
      res.status(err.status ?? 401).json({ error: err.message });
    }
  });

  /** Your farmer: outfit, hat, pet, tractor paint, and the boost you filled on other people's farms. */
  app.get('/api/me', async (req, res) => {
    try {
      const player = await verifyPlayerToken(bearer(req.header('authorization')));
      res.json({ id: player.id, name: player.name, ...(await loadPlayer(player.id)) });
    } catch (err: any) {
      res.status(err.status ?? 401).json({ error: err.message });
    }
  });
  app.put('/api/me/look', async (req, res) => {
    try {
      const player = await verifyPlayerToken(bearer(req.header('authorization')));
      const p = await loadPlayer(player.id);
      p.look = cleanLook(req.body, player.id);
      await savePlayer(player.id, p);
      res.json(p);
    } catch (err: any) {
      res.status(err.status ?? 401).json({ error: err.message });
    }
  });

  /** LiveKit token for lobby or farm voice. Body: { room: "lobby" | "table:<roomId>" }. */
  app.post('/api/voice-token', async (req, res) => {
    try {
      const player = await verifyPlayerToken(bearer(req.header('authorization')));
      res.json(await voiceToken(player, String(req.body?.room ?? '')));
    } catch (err: any) {
      res.status(err.status ?? 401).json({ error: err.message });
    }
  });

  if (config.clientDir) {
    // Same container serves the built client. index.html is never cached so new builds show up right away.
    app.use(express.static(config.clientDir, { index: false, maxAge: '7d', setHeaders: (res, file) => { if (/(index\.html|sw\.js|manifest\.webmanifest)$/.test(file)) res.setHeader('cache-control', 'no-cache'); } }));
    app.get('/', (_req, res) => { res.setHeader('cache-control', 'no-cache'); res.sendFile(path.join(config.clientDir, 'index.html')); });
  }

  const server = http.createServer(app);
  // index.ts handles SIGTERM. Colyseus' own handler would race it and could exit before farms are saved.
  const gameServer = new Server({ gracefullyShutdown: false, transport: new WebSocketTransport({ server, pingInterval: 5000, pingMaxRetries: 4 }) });
  gameServer.define('lobby', FarmLobby);
  gameServer.define('farm', FarmRoom).enableRealtimeListing();
  return { app, server, gameServer };
}
