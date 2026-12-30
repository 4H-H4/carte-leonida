/* Carte hors réseau. Règle unique : la page gardée est toujours complète (elle ne change qu'une fois tous ses fichiers reçus).
   Ce fichier ne recharge jamais la page et ne lui envoie aucun message : seul fresh() dans app.js décide. */
'use strict';
const NOM = 'leonida-1', ICI = new URL('./', self.location).href, CHEMIN = new URL(ICI).pathname, DELAI = 3000;
const PAGE = ICI + '__page', AVANT = ICI + '__avant'; // clés internes, jamais demandées au serveur
const EMPREINTE = /[\w.-]+\.[0-9a-f]{8}\.(?:json|js|css)(?:\?v=\w+)?/g, FIXES = ['outfit.woff2'];
const cle = u => u.split('?')[0], fichiers = h => [...new Set(h.match(EMPREINTE) || [])], version = h => (h.match(/\?v=(\w+)/) || [])[1];
const delai = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('délai')), ms))]);
const texte = async (c, k) => { const r = await c.match(k); return r ? r.text() : ''; };
const html = t => new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
const bon = r => { if (!r.ok || r.redirected) throw new Error('réponse ' + r.status); return r; };

/* prend la version en ligne : page + fichiers manquants, puis seulement remplace la page gardée */
let cours = null;
const prendre = () => cours = cours || (async () => {
  const c = await caches.open(NOM), net = f => fetch(ICI + f + '?' + Date.now(), { cache: 'no-store' }).then(bon);
  const [h, v] = await Promise.all([net('').then(r => r.text()), net('version.json').then(r => r.json())]);
  if (!h.includes('window.FI=') || version(h) !== v.v) throw new Error('mise en ligne en cours'); // ou page d'un portail Wi-Fi
  const vieux = await texte(c, PAGE); if (vieux === h) return;
  /* un par un : si iOS coupe, ce qui est reçu reste acquis */
  await Promise.all([...fichiers(h), ...FIXES].map(async f => { const k = ICI + cle(f); if (!await c.match(k)) await c.put(k, bon(await fetch(ICI + f))); }));
  if (vieux) await c.put(AVANT, html(vieux));
  await c.put(PAGE, html(h));
  /* ménage : on garde les fichiers de cette version et de la précédente (page peut-être encore ouverte) */
  const garde = new Set([...fichiers(h), ...fichiers(vieux)].map(f => ICI + cle(f)));
  for (const q of await c.keys()) if (/\.[0-9a-f]{8}\.(js|css|json)$/.test(q.url) && !garde.has(q.url)) await c.delete(q);
})().finally(() => { cours = null; });

/* version de moins de 3 s sinon page gardée ; la suite du téléchargement continue derrière */
async function page(req, p) {
  try { await delai(p, DELAI); } catch (e) {}
  const t = await texte(await caches.open(NOM), PAGE);
  return t ? html(t) : fetch(req);
}
/* annonce la version PRÊTE sur le téléphone. Sans réseau : 503, fresh() s'arrête là, donc aucun rechargement */
async function annonce(p) {
  try { await delai(p, DELAI); const v = version(await texte(await caches.open(NOM), PAGE)); if (v) return new Response(JSON.stringify({ v }), { headers: { 'Content-Type': 'application/json' } }); } catch (e) {}
  return new Response('', { status: 503 });
}
/* cache d'abord. Tuiles : l'adresse porte ?v= ; sans réseau, celle d'avant vaut mieux qu'un trou */
async function garde(e, k, tuile) {
  const c = await caches.open(NOM), a = await c.match(k); if (a) return a;
  let r; try { r = await fetch(e.request); } catch (x) { const b = tuile && await c.match(k, { ignoreSearch: true }); if (b) return b; throw x; }
  if (r.status === 200 && r.type === 'basic') { const d = r.clone(); e.waitUntil((async () => { if (tuile) await c.delete(k, { ignoreSearch: true }); await c.put(k, d); })().catch(() => {})); }
  return r;
}

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(prendre()); });
self.addEventListener('activate', e => e.waitUntil((async () => { // même domaine que d'autres sites : ne toucher qu'à nos caches
  for (const n of await caches.keys()) if (n.startsWith('leonida-') && n !== NOM) await caches.delete(n);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(ICI)) return;
  const f = u.pathname.slice(CHEMIN.length), k = ICI + f;
  if (f === '' || f === 'index.html' || f === 'version.json') {
    if (f !== 'version.json' && e.request.mode !== 'navigate') return;
    const p = prendre(); e.waitUntil(p.catch(() => {})); return e.respondWith(f === 'version.json' ? annonce(p) : page(e.request, p));
  }
  if (/^[\w.-]+\.[0-9a-f]{8}\.(js|css|json)$/.test(f) || FIXES.includes(f) || /^ocr7\//.test(f)) return e.respondWith(garde(e, k)); // ocr7 : seulement ce qui a servi
  if (/^(dem|roche)\//.test(f)) e.respondWith(garde(e, u.href, true));
});
