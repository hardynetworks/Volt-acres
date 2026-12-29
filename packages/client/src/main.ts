import './style.css';
import { devLogin, readLaunchToken, type Me } from './auth.js';
import { DEV_LOGIN } from './config.js';
import { bridge } from './launcher-bridge.js';
import { createNet } from './net.js';
import { boot } from './game/app.js';

const $ = (id: string) => document.getElementById(id)!;

async function signIn(): Promise<Me> {
  const me = readLaunchToken();
  if (me) return me;
  $('load').hidden = true;
  $('login').hidden = false;
  if (!DEV_LOGIN) return new Promise(() => {});
  ($('devLogin') as HTMLFormElement).hidden = false;
  $('loginMsg').textContent = 'Local test build: sign in with any name.';
  return new Promise(res => {
    $('devLogin').addEventListener('submit', async e => {
      e.preventDefault();
      const n = ($('devName') as HTMLInputElement).value.trim();
      if (!n) return;
      try { const m = await devLogin(n); $('login').hidden = true; res(m); } catch (err: any) { $('loginMsg').textContent = err.message; }
    });
  });
}

async function start() {
  const net = createNet(await signIn());
  addEventListener('auth-expired', () => { $('login').hidden = false; $('loginMsg').textContent = 'Your sign-in expired. Open the game from your launcher again.'; });
  // Back after a refresh, or a friend's invite from the launcher (#join=<roomId>).
  await boot(net, bridge.takeJoin());
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
}

void start();
