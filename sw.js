self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => { const data = event.data?.json?.() || { title: 'Verso Family', body: 'C’è un aggiornamento sulla Toyota Verso.' }; event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: './icon.svg', badge: './icon.svg' })); });
