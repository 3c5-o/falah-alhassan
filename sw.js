// Cleanup stub: unregisters legacy sw.js so OneSignalSDKWorker.js has exclusive control of /
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.includes('falah-barber-pwa') || k.includes('luxury-v3') || k.includes('platform-v4')).map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
  );
});
