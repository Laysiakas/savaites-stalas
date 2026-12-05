const VERSION = 'savaites-stalas-20261205140039';
const SHELL = ['./', './index.html', './styles.css', './app.js', './onboarding.js', './share.js', './kucios.js', './kucios.css', './qrcode.js', './manifest.webmanifest', './404.html',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-192.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon-180.png', './icons/logo.png', './legal/privatumo-politika-lt.md',
  './data/placeholder-recipes.json', './data/placeholder-ingredients.json'];
const OPTIONAL = [
  './data/index.json',
  './data/ingredients.json',
  './data/new-ingredients-grokiukas.json',
  './data/new-ingredients-kariuomene.json',
  './data/new-ingredients-kariuomene-2.json',
  './data/new-ingredients-kariuomene-3.json',
  './data/new-ingredients-kucios.json',
  './data/new-ingredients-random.json',
  './data/new-ingredients-random-2.json',
  './data/recipes.json',
  './data/new-recipes-grokiukas.json',
  './data/new-recipes-kariuomene.json',
  './data/new-recipes-kariuomene-2.json',
  './data/new-recipes-kariuomene-3.json',
  './data/new-recipes-kucios.json',
  './data/new-recipes-random.json',
  './data/new-recipes-random-2.json',
  './data/cuisine-map.json',
  './data/price-overrides.json',
  './data/recipe-images.json',
  './data/placeholder-ingredients.json',
  './data/placeholder-recipes.json'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll(SHELL);
    await Promise.all(OPTIONAL.map(u => fetch(u).then(r => r.ok && c.put(u, r)).catch(() => {})));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== IMG_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const IMG_CACHE = 'savaites-stalas-img-v1';
const IMG_MAX = 250;
const isRecipeImg = url => /\/img\/recipes\//.test(url);
function trimImgCache(cache) {
  return cache.keys().then(keys => keys.length <= IMG_MAX ? null : Promise.all(keys.slice(0, keys.length - IMG_MAX).map(k => cache.delete(k))));
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  /* Statiniai SEO puslapiai ir paieškos failai – tiesiai iš tinklo, be programėlės talpyklos / atsarginio puslapio. */
  if (/\/receptai\/|\/(sitemap\.xml|robots\.txt)$/.test(new URL(req.url).pathname)) return;
  if (isRecipeImg(req.url)) {
    e.respondWith(caches.open(IMG_CACHE).then(c => c.match(req).then(m => m || fetch(req).then(r => {
      if (r.ok) { c.put(req, r.clone()).then(() => trimImgCache(c)); }
      return r;
    }))));
    return;
  }
  const isData = req.url.includes('/data/');
  if (isData || req.mode === 'navigate') {
    /* Stale-while-revalidate: iškart rodome išsaugotą kopiją, o naujesnė atsisiunčiama fone.
       Jei kopijos nėra – laukiame tinklo ne ilgiau nei 3 s, tada rodome išsaugotą pagrindinį puslapį. */
    const net = fetch(req).then(r => { if (r && r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return r; });
    e.waitUntil(net.catch(() => {}));
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('timeout')), 3000);
      net.then(r => { clearTimeout(t); res(r); }, err => { clearTimeout(t); rej(err); });
    }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Promise.resolve(null)).then(m => m || Response.error()))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(m => m || fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return r; })));
});
