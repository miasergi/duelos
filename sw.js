// Vigilante de Duelos Pokémon: hace el juego instalable y que se pueda abrir sin conexión, sin que se quede viejo.
//  · la página (index.html) y version.json: siempre de la red; la copia guardada solo si no hay conexión
//  · /assets/ (código, con sello en el nombre): lo guardado vale para siempre; se borra el de versiones anteriores
//  · lo demás (ilustraciones, fuentes): lo guardado al momento, y por detrás se mira si ha cambiado, pero solo si
//    la copia tiene más de medio día: así no se vuelven a pedir cientos de cartas cada vez que se abre la colección
const CAJA = 'duelos-1';
const FRESCO = 12 * 3600e3;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function pagina(req) {
  const caja = await caches.open(CAJA);
  try {
    const r = await fetch(req, { cache: 'no-store' });
    if (r.ok) {
      await caja.put('./', r.clone());
      // Fuera el código de versiones que esta página ya no usa.
      const usa = [...(await r.clone().text()).matchAll(/assets\/[\w.-]+/g)].map((m) => m[0]);
      for (const k of await caja.keys()) if (k.url.includes('/assets/') && !usa.some((u) => k.url.endsWith(u))) await caja.delete(k);
    }
    return r;
  } catch {
    return (await caja.match('./')) ?? Response.error();
  }
}
async function guardado(req) {
  const caja = await caches.open(CAJA);
  const hay = await caja.match(req);
  if (hay) return hay;
  const r = await fetch(req);
  if (r.ok) caja.put(req, r.clone());
  return r;
}
async function guardadoYMirar(req, e) {
  const caja = await caches.open(CAJA);
  const hay = await caja.match(req);
  if (hay && Date.now() - Date.parse(hay.headers.get('date') ?? '') < FRESCO) return hay;
  const red = fetch(req)
    .then((r) => (r.ok && caja.put(req, r.clone()), r))
    .catch(() => null);
  if (hay) return e.waitUntil(red), hay;
  return (await red) ?? Response.error();
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) return;
  if (req.mode === 'navigate') return e.respondWith(pagina(req));
  if (url.pathname.includes('/assets/')) return e.respondWith(guardado(req));
  e.respondWith(guardadoYMirar(req, e));
});
