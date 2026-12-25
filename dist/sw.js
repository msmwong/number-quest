/* Bump VERSION whenever a game asset or its URL changes. */
"use strict";
const VERSION = "v10";
const scope = self.registration.scope;
const prefix = "number-quest-offline:" + scope + ":";
const CACHE = prefix + VERSION;
const url = path => new URL(path, scope).href;
const PAGE = url("index.html");
const FILES = ["index.html", "game.js?v=7", "voice.js?v=4", "cantonese.json?v=3",
  "cantonese.mp3?v=2", "offline.js?v=1", "manifest.webmanifest"].map(url);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(file => new Request(file, {cache:"reload"})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(key => key.startsWith(prefix) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(scope)) return;
  const page = new URL(req.url);
  const isGame = req.mode === "navigate" && (page.pathname === new URL(scope).pathname ||
    page.pathname === new URL(PAGE).pathname);
  const key = isGame ? PAGE : req.url;
  if (!isGame && !FILES.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(key)) || fetch(req);
  })());
});
