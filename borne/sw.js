/* Copie locale de la borne sur la tablette (service worker).
   Tout fichier déjà chargé est resservi depuis la tablette : la borne s'ouvre vite et tient avec un wifi faible.
   La page elle-même est toujours redemandée au site d'abord (4 s au plus), pour prendre les mises à jour.
   À chaque mise en ligne, VERSION change : la tablette repart avec une copie neuve et jette l'ancienne. */
const VERSION = '20261230-211509', CACHE = 'borne-' + VERSION;
const DEBUT = ['./', 'js/liaison.js', 'js/fiches.js', 'js/langue.js', 'js/meuble3d.js', 'js/images_vis.js', 'data/catalogue.json', 'data/en.json',
  'lib/three/build/three.module.js', 'lib/three/examples/jsm/controls/OrbitControls.js', 'lib/three/examples/jsm/geometries/RoundedBoxGeometry.js', 'lib/three/examples/jsm/environments/RoomEnvironment.js', 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'];
const LOURD = 'https://eoarxregfmsuhaibckbw.supabase.co/storage/v1/object/public/borne/';
const AILLEURS = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', e => { self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(DEBUT.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('borne-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
const garder = (req, rep) => { if (rep && (rep.status === 200 || rep.type === 'opaque')) { const copie = rep.clone(); caches.open(CACHE).then(c => c.put(req, copie)).catch(() => {}); } return rep; };
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url), ici = u.origin === location.origin && u.pathname.startsWith(new URL('./', location.href).pathname);
  /* images lourdes des meubles, rangées ailleurs (Supabase Storage) : la copie de la tablette d'abord, sinon lecture en CORS */
  if (LOURD && req.url.startsWith(LOURD)) { e.respondWith(caches.match(req.url, { ignoreVary: true }).then(r => r || fetch(req.url, { mode: 'cors', credentials: 'omit' }).then(rep => garder(new Request(req.url), rep)))); return; }
  if (!ici && !AILLEURS.includes(u.hostname)) return;
  if (ici && (req.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('/index.html'))) {
    /* la page : le site d'abord, la copie si le site ne répond pas en 4 s */
    e.respondWith(new Promise(ok => { let fini = false; const copie = () => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./'));
      const t = setTimeout(() => copie().then(r => { if (r && !fini) { fini = true; ok(r); } }), 4000);
      fetch(req).then(r => { clearTimeout(t); garder(new Request(u.origin + u.pathname), r); if (!fini) { fini = true; ok(r); } })
        .catch(() => { clearTimeout(t); copie().then(r => { if (!fini) { fini = true; ok(r || Response.error()); } }); }); }));
    return;
  }
  /* tout le reste : la copie de la tablette d'abord */
  e.respondWith(caches.match(req, { ignoreVary: true }).then(r => r || fetch(req).then(rep => garder(req, rep))));
});
