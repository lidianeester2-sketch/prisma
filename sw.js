/* ============================================================
   PRISMA 2 — service worker
   - Guarda os arquivos do app para abrir sem internet.
   - HTML: tenta a rede primeiro (pega atualização na hora); sem
     internet ou com sinal fraco (3,5 s), usa o que está guardado.
   - Na versão publicada, JS e CSS vêm num arquivo só com carimbo no
     nome (zarpa.xxxxxxxx.js): abre direto do aparelho e a versão nova
     chega porque o nome muda. Fontes e ícones: usa o guardado.
   - Ao publicar uma versão nova, mude o número em VERSION.
============================================================ */
const VERSION = 'prisma-v69';
const SHELL = [ "./", "./index.html", "./manifest.json", "./zarpa.b3385e28.css", "./zarpa.9193c33a.js", "./apple-touch-icon.png", "./favicon-64.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./notification-icon.png", "./zarpa-logo.png", "./caveat-600.woff2", "./caveat-700.woff2", "./nunito-latin-700-normal.woff2", "./nunito-latin-800-normal.woff2", "./nunito-latin-900-normal.woff2", "./appwrite-16.1.0.min.js" ];

self.addEventListener('install', e => {
  // cache: 'reload' → baixa do servidor de verdade, nunca uma cópia velha do navegador.
  // Um arquivo que falhar não impede a atualização dos outros.
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => (r.ok ? c.put(u, r) : null)).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Arquivos com "carimbo" no nome (zarpa.1a2b3c4d.js), fontes, ícones e a biblioteca do Appwrite
// nunca mudam com o mesmo nome: saem direto do aparelho, sem esperar a internet.
const FIXO = /\.[0-9a-f]{8}\.(js|css)$|\.woff2$|\.png$|appwrite-[\d.]+\.min\.js$/;
const guarda = (req, res) => { if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; };

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // Appwrite etc. vão direto pra rede

  if (req.mode === 'navigate') {
    // a página tenta a rede (para a versão nova chegar), mas com sinal fraco não fica esperando:
    // depois de 3,5 s abre o que está guardado e a rede termina por trás
    const net = fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); } return res; });
    e.waitUntil(net.catch(() => null));
    e.respondWith(new Promise(resolve => {
      let done = false; const fim = r => { if (!done && r) { done = true; resolve(r); } };
      const t = setTimeout(() => caches.match('./index.html').then(fim), 3500);
      net.then(fim).catch(() => { clearTimeout(t); caches.match('./index.html').then(r => fim(r || Response.error())); });
    }));
    return;
  }
  if (FIXO.test(url.pathname)) {
    e.respondWith(caches.match(req).then(cached => cached || fetch(req).then(res => guarda(req, res))));
    return;
  }
  if (/\.(js|css|json)$/.test(url.pathname)) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => guarda(req, res)).catch(() => caches.match(req)));
    return;
  }
  e.respondWith(caches.match(req).then(cached => cached || fetch(req).then(res => guarda(req, res))));
});

/* ---------- push (Etapa 3: o robô envia, aqui só mostra) ---------- */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Prisma', {
    body: d.body || 'O Prisma tem uma coisa para te avisar.',
    icon: './icon-192.png',
    badge: './notification-icon.png',
    tag: d.tag || 'prisma',
    data: { url: d.url || './#hoje' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || './#hoje';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate && c.navigate(target); return c.focus(); } }
    return self.clients.openWindow(target);
  }));
});

// o app pode pedir para trocar de versão na hora (botão "Atualizar o app" nos Ajustes)
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
