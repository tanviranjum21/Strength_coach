/**
 * Keeps a copy of the whole app on the device, so it opens at once and without signal. The build puts
 * BUILD (a version and the list of files) above this line and moves the result next to index.html.
 *
 * What a person logs never passes through here: services/store.js keeps that.
 */
const PREFIX = 'strength-coach-';
const CACHE = PREFIX + BUILD.version;
const HOME = './';

/** The page is asked for as `/`, with or without a sign-in link's `?code=` after it. */
const toKey = (file) => (file === 'index.html' ? HOME : file);
const KEPT = new Map(BUILD.files.map((file) => [new URL(toKey(file), self.location).pathname, toKey(file)]));
KEPT.set(new URL('index.html', self.location).pathname, HOME);

self.addEventListener('install', (event) => {
  // Past the browser's own cache, so a new version never keeps an old file.
  const requests = BUILD.files.map((file) => new Request(toKey(file), { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

self.addEventListener('activate', (event) => {
  const isOld = (name) => name.startsWith(PREFIX) && name !== CACHE;
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter(isOld).map((name) => caches.delete(name)))),
  );
});

/** Sent by services/offline.js. */
self.addEventListener('message', ({ data, ports }) => {
  if (data === 'activate') self.skipWaiting();
  if (data === 'version') ports[0]?.postMessage(BUILD.version);
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  const key = origin === self.location.origin && KEPT.get(pathname);
  if (request.method !== 'GET' || !key) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(key))
      .then((kept) => kept ?? fetch(request)),
  );
});

/** A reminder from api/push.mjs. A newer one takes the place of the last. */
self.addEventListener('push', (event) => {
  const { title, body, url } = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(title ?? 'Strength Coach', {
      body,
      icon: 'assets/icon-192.png',
      badge: 'assets/badge.png',
      tag: 'coach',
      renotify: true,
      data: { url: url ?? HOME },
    }),
  );
});

/** Goes back to the app if it is open, and tells it what was asked. The app decides whether that can wait. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { url } = event.notification.data;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const [open] = windows;
      if (!open) return self.clients.openWindow(url);
      if (url.includes('#')) open.postMessage({ open: url.split('#')[1] });
      return open.focus();
    }),
  );
});
