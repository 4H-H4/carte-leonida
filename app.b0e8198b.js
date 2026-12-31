{
'use strict';
const VQ = ((document.currentScript || {}).src || '').replace(/^[^?]*/, ''); // même version pour les données que pour le code
/* sur le site, chaque fichier porte l'empreinte de son contenu dans son nom : jamais un ancien fichier avec une nouvelle page */
const fi = f => (window.FI || {})[f] || f + VQ;
const $ = id => document.getElementById(id), now = () => Date.now();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ico = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ICON.pin}</svg>`;
const nf = n => Math.round(n).toLocaleString('fr-FR');
const dist = m => m < 995 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 1e4 ? 1 : 0).replace('.', ',') + ' km';
const wide = () => matchMedia('(min-width:860px) and (min-height:521px)').matches, side = () => matchMedia('(orientation:landscape) and (max-height:520px)').matches; // side : téléphone couché
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const RQ = Object.fromEntries([...REQ, { k: 'arm', t: 'Armes à ramasser' }].map(r => [r.k, r])), TR = Object.fromEntries(TROPHY.map(t => [t.k, t]));
RQ.trophy = { k: 'trophy', t: 'Lieux de trophées', w: 2, n: TROPHY.filter(t => t.go).length, s: 300 };
const routable = () => [RQ.trophy, ...REQ.filter(q => REQP[q.k] || q.sets)];
const CH = [['', 'Indique où tu en es', 0], ['1', 'Chapitre 1', 0], ['2', 'Chapitre 2', 23], ['3', 'Chapitre 3', 39], ['4', 'Chapitre 4', 67], ['5', 'Chapitre 5', 92], ['6', 'Histoire terminée', 100]];

/* ---------- état : f = lieux cochés {id: ±date}, m = saisies {clé: [valeur, date]} ----------
   Ces clés et ces identifiants ne doivent pas changer : ils portent la progression enregistrée. */
const KEY = 'leonida100.v1';
const S = { f: {}, m: {} };
/* lecture prudente : si la sauvegarde est absente ou illisible, on reprend la copie de secours ; un texte illisible est mis de côté, jamais écrasé */
const BAK = 'leonida100.secours', store = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const parse = t => { try { const o = JSON.parse(t); return o && typeof o === 'object' && (o.f || o.m) ? { f: o.f || {}, m: o.m || {} } : null; } catch (e) { return null; } };
const stamp = v => Array.isArray(v) ? +v[1] || 0 : Math.abs(v) || 0;
/* réunit deux états : pour chaque ligne, la plus récente gagne */
const blend = o => { let ch = false; if (o) for (const g of ['f', 'm']) for (const k in o[g]) if (!(k in S[g]) || stamp(o[g][k]) > stamp(S[g][k])) { S[g][k] = o[g][k]; ch = true; } return ch; };
{ const t = store(KEY), o = parse(t); if (t && !o) try { localStorage.setItem('leonida100.illisible', t); } catch (e) {} blend(o); if (!o || !Object.keys(o.f).length && !Object.keys(o.m).length) blend(parse(store(BAK))); }
const has = id => S.f[id] > 0;
const val = (k, d) => S.m[k] ? S.m[k][0] : d;
/* avant d'écrire, on relit : une autre page ouverte a pu noter autre chose entre-temps */
let mute = false;
let full1 = 0; // dernière écriture refusée par le téléphone
const localSave = () => {
  blend(parse(store(KEY))); const t = JSON.stringify(S);
  try { localStorage.setItem(KEY, t); full1 = 0; if (parse(store(KEY))) localStorage.setItem(BAK, t); }
  catch (e) { full1 = 1; setTimeout(showSync); if (!mute) { mute = true; setTimeout(() => toast('Ta progression ne s\'enregistre plus sur ce téléphone. Copie-la dans Suivi, Sauvegarde.'), 1500); } }
};
addEventListener('storage', e => { if (e.key === KEY && e.newValue && blend(parse(e.newValue))) { refresh(); restoreRoute(); } }); // autre onglet : ses coches et son trajet
let dirtyF = {}, dirtyM = {}, pushT = 0;
/* une horloge remise à l'heure ne doit jamais faire gagner l'ancienne valeur */
const newer = v => Math.max(now(), stamp(v || 0) + 1);
function setVal(k, v) { S.m[k] = [v, newer(S.m[k])]; dirtyM[k] = 1; localSave(); later(); }
const MOVED = [['x-native-world-entity-2b83bbefe941027e', 'basketball-092'], ['hidden-package-071', 'cocaine-flamingo-075'], ['hidden-package-110', 'cocaine-flamingo-064'], ['hidden-package-155', 'hidden-package-137'], ['cocaine-flamingo-061', 'hidden-package-029'], ['cocaine-flamingo-022', 'cocaine-flamingo-020'], ['cocaine-flamingo-068', 'hidden-package-108'], ['cocaine-flamingo-016', 'cocaine-flamingo-001']];
function setFound(id, on) { { const t = newer(S.f[id]); S.f[id] = on ? t : -t; } dirtyF[id] = 1; localSave(); later(); }
const later = () => { clearTimeout(pushT); pushT = setTimeout(push, 900); };

/* synchronisation privée entre appareils ; sans elle, tout reste enregistré dans le navigateur */
let col = null, busy = false, exist = {}, sync = 'local';
async function push() {
  if (!col || busy) return;
  busy = true;
  const F = dirtyF, M = dirtyM; dirtyF = {}; dirtyM = {};
  try {
    const parts = {};
    for (const id in F) { const d = 'f-' + id.replace(/-?\d+$/, '').slice(0, 60); (parts[d] = parts[d] || {})[id] = S.f[id]; }
    if (Object.keys(M).length) { parts.m = {}; for (const k in M) parts.m[k] = S.m[k]; }
    for (const d in parts) {
      if (exist[d]) await col.doc(d).update({ v: parts[d] });
      else { await col.doc(d).set({ v: parts[d] }); exist[d] = 1; }
    }
    sync = 'ok';
  } catch (e) {
    Object.assign(dirtyF, F, dirtyF); Object.assign(dirtyM, M, dirtyM); sync = 'wait'; setTimeout(push, 15000);
  }
  busy = false; showSync();
  if (sync === 'ok' && (Object.keys(dirtyF).length || Object.keys(dirtyM).length)) later();
}
function merge(docs) {
  let ch = false;
  const seen = {};
  for (const d of docs) {
    exist[d.id] = 1;
    const v = (d.data() || {}).v || {};
    for (const k in v) {
      seen[k] = 1;
      if (d.id === 'm') { if (Array.isArray(v[k]) && (!S.m[k] || S.m[k][1] < v[k][1])) { S.m[k] = [v[k][0], +v[k][1] || 0]; ch = true; } }
      else if (typeof v[k] === 'number' && Math.abs(v[k]) > Math.abs(S.f[k] || 0)) { S.f[k] = v[k]; ch = true; }
    }
  }
  return [ch, seen];
}
async function connect() {
  try {
    if (!window.claude || !claude.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = db && user && await user.id();
    if (!id) return;
    const c = db.collection('data/users/' + id);
    let first = true;
    c.onSnapshot(s => {
      const [ch, seen] = merge(s.docs);
      if (ch) { localSave(); refresh(); if (seen.route && val('route')) restoreRoute(); }
      if (first && !s.metadata.fromCache) {
        first = false; col = c; sync = 'ok';
        for (const k in S.f) if (!seen[k]) dirtyF[k] = 1;
        for (const k in S.m) if (!seen[k]) dirtyM[k] = 1;
        push(); showSync();
      }
    }, () => { col = null; sync = 'local'; showSync(); });
  } catch (e) {}
}
/* site autonome (hors Claude) : la progression reste sur l'appareil, et l'icône d'accueil a son propre stockage */
const SOLO = !!document.querySelector('link[rel=manifest]');
const inApp = navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
const iosTab = SOLO && !inApp && /iPhone|iPad/.test(navigator.userAgent);
const addTip = () => iosTab && !Object.keys(S.f).length && !conf('tip', 0) ? `<div class="tip"><p><b>Avant de cocher quoi que ce soit</b>, ajoute la carte à ton écran d'accueil : bouton Partager de Safari, puis « Sur l'écran d'accueil ». Ouvre-la ensuite toujours par cette icône, car c'est là que ta progression sera gardée.</p><button type="button" class="btn wide" id="tipx">Rester dans Safari</button></div>` : '';
const showSync = () => { const e = $('sync'); if (e) e.textContent = full1 ? 'Non enregistré : le téléphone refuse. Copie ta progression ci-dessous, puis libère de la place.' : sync === 'ok' ? 'Enregistré et synchronisé entre tes appareils.' : sync === 'wait' ? 'Enregistré ici. Synchronisation en attente.' : SOLO ? 'Enregistré sur cet appareil seulement. Copie ta progression de temps en temps, dans Notes par exemple.' : 'Enregistré dans ce navigateur.'; };

/* ---------- lieux et progression ---------- */
let PINS = [], BY = {}, REQP = {}, SETP = {};
function index(rows) {
  rows = rows.concat(TROPHY.filter(t => t.pin).map(t => ['trophy-' + t.k, 'trophy', t.pin[0], t.pin[1], t.pin[2], t.pin[3] || '', t.go ? 'trophy' : '', '', 0, t.en + ' ' + (t.pin[4] || '')]));
  for (const r of rows) if (STRAND[r[0]]) r[1] = 'stranger'; else if (r[1] === 'vehicle' && r[4].endsWith('(demande de Randy)') && r[0] !== 'vehicle-request-013') r[1] = 'randy'; // la Zorrusso se vole pendant l'histoire, elle compte d'office
  PINS = rows.map((r, i) => ({ i, id: r[0], k: r[1], x: r[2], y: r[3], n: r[4], d: r[5], r: r[6], g: r[7], fl: r[8], al: r[9] || '', ru: r[10] || '' })).filter(p => KIND[p.k]);
  PINS.forEach((p, i) => {
    p.i = i; BY[p.id] = p;
    if (p.r) (REQP[p.r] = REQP[p.r] || []).push(p);
    let s = null;
    if (p.r === 'card') s = p.g.split('|')[0]; else if (p.r === 'kenton') s = p.g.slice(2); else if (p.r === 'playlist') s = p.n.replace(/ \d$/, '');
    if (s) { p.set = s; const o = (SETP[p.r] = SETP[p.r] || {}); (o[s] = o[s] || []).push(p); }
    if (p.r === 'kenton') p.g = ''; else if (p.r === 'playlist') p.g = p.n.startsWith('The Vault') ? 'vault' : ''; // The Vault : une affiche suffit
  });
}
let GF = {}; // groupes déjà trouvés
function setInfo(r, s) {
  const ps = SETP[r][s] || [], u = new Set(), f = new Set();
  for (const p of ps) { const g = p.g || p.id; u.add(g); if (has(p.id)) f.add(g); }
  const tot = r === 'card' ? CARDSETS[s] : u.size;
  const man = !!val('set:' + r + ':' + s, 0);
  const got = man ? tot : Math.min(f.size, tot), seen = Math.max(got, Math.min(tot, +val('sn:' + r + ':' + s, 0) || 0)); // seen : nombre lu dans le jeu, sans savoir lesquelles
  return { s, got, seen, tot, ok: seen >= tot, man, map: u.size };
}
const setsOf = r => Object.keys(r === 'card' ? CARDSETS : SETP[r] || {}).map(s => setInfo(r, s));
/* méditations : 8 lieux comptent double, la première séance et l'ascension comptent pour 1 */
const unit = (p, q) => p.id === 'race-031' ? 0 : p.r === 'meditation' && (p.g || p.id === LAST) ? 1 : q.u || 1;
/* ce qu'un arrêt apporte encore : un départ de courses en compte plusieurs */
const units = (p, q) => leftOf(p.id).reduce((a, i) => a + unit(BY[i], q), 0);
const LAST = 'meditation-010', LEARN = 'meditation-011', DUO = [['mj:', 'Jason'], ['ml:', 'Lucia']];
/* lieu à faire avec Jason et avec Lucia : une séance déjà faite sur les deux */
const isDuo = p => p.k === 'meditation' && !p.g && p.id !== LAST;
const halves = p => isDuo(p) ? DUO.filter(d => val(d[0] + p.id, 0)).length : 0;
function auto(q) {
  if (q.story) return CH.find(c => c[0] === String(val('ch', '')))[2];
  if (q.k === 'game') return (REQP.game || []).some(p => has(p.id)) ? 1 : 0; // la borne cochée est l'un des quatre jeux
  if (q.man) return 0;
  if (q.sets) return setsOf(q.k).filter(s => s.ok).length;
  if (q.from) return Math.min(q.n, (REQP[q.from] || []).filter(p => p.fl & 1 && has(p.id)).length);
  const u = new Map(); for (const p of REQP[q.k] || []) if (has(p.id)) u.set(p.g || p.id, unit(p, q)); else if (halves(p)) u.set(p.id, 1);
  return [...u.values()].reduce((a, b) => a + b, 0);
}
/* espaces insécables : la ponctuation française ne passe jamais seule à la ligne */
const nbsp = o => { for (const k in o) if (typeof o[k] === 'string') o[k] = o[k].replace(/« /g, '«\u00a0').replace(/ (?=[»:;!?$%€](?:\W|$))/g, '\u00a0'); else if (o[k] && typeof o[k] === 'object') nbsp(o[k]); };
[HELP, TROPHY, DEFIS, REQ].forEach(nbsp);
const max = q => q.tot || q.n;
const DF = Object.values(DEFIS).flat(), dfN = () => DF.filter(d => val('df:' + d[0], 0)).length;
const count = q => q.k === 'challenge' ? Math.max(dfN(), Math.min(max(q), +val('x:challenge', 0) || 0)) : Math.max(0, Math.min(q.money ? 1e9 : max(q), auto(q) + (q.story ? 0 : +val('x:' + q.k, 0) || 0)));
const setCount = (q, n) => q.k === 'challenge' ? setVal('x:challenge', Math.max(0, Math.min(max(q), n))) : setVal('x:' + q.k, Math.max(0, Math.min(q.money ? 1e9 : max(q), n)) - auto(q));
let CNT = {}, TOTAL = 0;
/* faits sans la carte : le compteur du jeu dépasse les lieux cochés. « Déjà fait » coche le lieu sans rien ajouter au total */
const extra = id => { const p = BY[id], q = p && RQ[p.r]; return !!q && !has(id) && !isDuo(p) && !q.story && !q.man && !q.sets && !q.from && q.k !== 'challenge' && +val('x:' + q.k, 0) > 0; };
function already(L) {
  const old = {}; let ids = [];
  for (const i of L) for (const id of leftOf(i)) if (extra(id)) { const k = BY[id].r, n = count(RQ[k]); if (!(k in old)) old[k] = +val('x:' + k, 0); setFound(id, true); setCount(RQ[k], n); if (val('sk:' + id, 0)) setVal('sk:' + id, 0); ids.push(id); }
  if (!ids.length) return;
  toast('Déjà fait, total inchangé', () => { for (const id of ids) setFound(id, false); for (const k in old) setVal('x:' + k, old[k]); if (FILL && FILL.to === R) { R = FILL.from; saveRoute(); } FILL = null; refresh(); });
}
/* un trophée obtenu prouve son compteur (100 scans, 5 chambres fortes) ; les trophées dont la règle ne donne pas un nombre exact sont laissés */
function prove(t) {
  /* « Lutte contre les nuisibles » : une opération pour chacun des 9 gangs, sans dire laquelle */
  if (t.k === 'pest') { if (count(RQ.gang) < 9) { setVal('pv:pest', ['gang', +val('x:gang', 0)]); setCount(RQ.gang, 9); } return; }
  /* « On va au bowling » : ce lieu-là est vidé, et il fait partie des 9 */
  if (t.k === 'bowling') { const id = 'gang-operation-004', n = count(RQ.gang), x = +val('x:gang', 0); if (BY[id] && !has(id)) { setVal('pv:bowling', ['gang', x, id]); setFound(id, true); if (val('t:pest', 0) || val('pv:pest', 0)) setCount(RQ.gang, Math.max(9, n)); } return; }
  if (!t.q || t.k === 'fair') return;
  for (const k in t.q) if (RQ[k] && count(RQ[k]) < t.q[k]) { setVal('pv:' + t.k, [k, +val('x:' + k, 0)]); setCount(RQ[k], t.q[k]); }
}
let KNOWN = {}; // activités déjà connues, vidé à chaque recalcul des totaux
function compute() { KNOWN = {};
  GF = {}; for (const p of PINS) if (p.g && has(p.id)) GF[p.g] = 1;
  TOTAL = 0;
  for (const q of REQ) { CNT[q.k] = count(q); TOTAL += q.w * Math.min(1, CNT[q.k] / q.n); }
  CNT.van = CNT.drone >= 42 ? 14 : VANS.filter(g => g[1].some(n => has('drone-race-' + n))).length;
  trophies();
}
/* ---------- trophées : TD = obtenus. Un trophée se coche à la main, ou se déduit de la progression ---------- */
let TD = {}, TN = 0; const ALL = TROPHY.length + 1;
/* tn:<trophée> = nombre d'étapes lu sur la console, quand on ne sait pas lesquelles */
const partsOf = t => Math.max(+val('tn:' + t.k, 0) || 0, Object.keys(t.parts || {}).filter(k => val('tp:' + t.k + ':' + k, 0) && !(t.doubt || '').includes(k)).length);
const medPs = () => (REQP.meditation || []).filter(p => !p.g && !has(p.id));
const medLeft = () => medPs().length;
/* lieux en plein air ouverts ? med1 = 'oui' ou 'non' selon ce que le joueur voit dans le jeu, '?' s'il ne sait pas */
const medSure = () => (REQP.meditation || []).some(p => p.id !== LAST && (has(p.id) || halves(p))) || val('med1', '') === 'oui';
const medMissed = () => +val('ch', 0) > 1 && val('med1', '') === 'non' && !medSure();
const medOpen = () => medSure() || +val('ch', 0) > 1 && !medMissed();
const tAuto = t => t.c === 'h' ? +val('ch', 0) >= t.ch : t.k === 'road' ? TOTAL >= 99.95 : t.k === 'pma' ? !medLeft() || CNT.meditation >= 18 && +val('x:meditation', 0) > 0 : t.q ? Object.keys(t.q).every(k => CNT[k] >= t.q[k]) : t.need ? partsOf(t) >= t.need : false;
function trophies() {
  TD = {}; TN = 0; SPARE = null;
  for (const t of TROPHY) if (val('t:' + t.k, 0) || BY['trophy-' + t.k] && has('trophy-' + t.k) || tAuto(t)) { TD[t.k] = 1; TN++; }
  if (TN === TROPHY.length) TN = ALL; // le platine tombe seul après les 54 autres
  CNT.trophy = TROPHY.filter(t => t.go && TD[t.k]).length;
}
/* sert encore au platine : exigence pas encore atteinte, ou trophée pas encore obtenu */
const LINK = {}; for (const t of TROPHY) for (const i of t.at || []) LINK[i] = t.k;
const trophyOf = p => p.k === 'trophy' ? p.id.slice(7) : p.k === 'randy' ? 'randy' : p.k === 'kittylab' ? 'tyrone' : p.k === 'stranger' ? 'strangers' : p.k === 'meditation' ? 'pma' : LINK[p.id] || (p.k === 'arcade' && !(p.fl & 32) ? 'arcade' : '');
function useful(p) {
  const t = trophyOf(p), ch = +val('ch', 0), w = WINDOW[p.id];
  if (w && ch > w[1]) return false;
  if (p.id === LEARN) return medMissed();
  if (p.g && GF[p.g] && !has(p.id)) return false;
  if (p.k === 'stranger') return !TD.strangers && !val('tp:strangers:' + STRAND[p.id], 0);
  if (t && !TD[t] && !(t === 'pma' && p.g && p.id !== 'meditation-002')) return true;
  const q = RQ[p.r];
  return !!q && q.k !== 'trophy' && (CNT[q.k] < q.n || p.k === 'bank' && p.fl & 1 && CNT.vault < 8);
}
/* utile en théorie, mais de trop pour ce joueur : séries au-delà du nombre demandé (on garde les plus avancées), et stands de tir en plus de l'arrêt unique de chaque champ */
let SPARE = null;
const spare = p => {
  if (p.k === 'range') return p.id !== 'shooting-range-004' && p.id !== 'shooting-range-014';
  if (p.r !== 'card' && p.r !== 'kenton' || !p.set) return false;
  if (!SPARE) { SPARE = new Set(); for (const c of candidates(['card', 'kenton'], 'car').C) SPARE.add(BY[c.id].r + BY[c.id].set); }
  return !SPARE.has(p.r + p.set);
};
/* premier et dernier chapitres où un lieu est accessible */
const span = p => {
  const w = WINDOW[p.id] || [1, 6], t = !isRep(p.k) && TR[trophyOf(p)], q = RQ[p.r] || {};
  return [Math.max(w[0], q.ch || 1, t && t.c === 'x' && !p.r.includes('meditation') && p.k !== 'arcade' && t.ch || 1, p.k === 'smash' && p.fl & 2 ? 3 : 1, p.k === 'bank' && p.fl & 1 ? 4 : 1), w[1]];
};
/* étape précédente pas encore faite : le lieu n'existe pas encore dans le jeu, donc jamais dans un trajet. Phrase vide si rien */
const nth = p => +p.id.slice(-3), brets = () => (REQP.bret || []).filter(p => !has(p.id)).sort((a, b) => deckOf(a) - deckOf(b));
const deckOf = p => ({ 'hunting-091': 13, 'hunting-062': 14, 'hunting-063': 15 })[p.id] || nth(p);
function waitOf(p, mode) {
  if (has(p.id)) return '';
  if (p.id === LAST) { const n = medPs().filter(isDuo).length; return n ? 'Apparaît après les 8 autres lieux, avec Jason et avec Lucia. Encore ' + n + ' à faire.' : ''; }
  if (p.r === 'bret') { const f = brets()[+val('x:bret', 0) || 0]; return f && f !== p ? 'Bret envoie ses listes une par une. Prochaine à finir : la liste ' + deckOf(f) + '.' : ''; }
  if (p.r === 'kenton') {
    const g = WRECKS.findIndex(w => w.includes(p.set)), miss = g > 0 && (REQP.kenton || []).some(q => WRECKS[0].includes(q.set) && !has(q.id) && !setInfo('kenton', q.set).ok);
    if (g === 2 && !TD.kenton) return 'Kenton indique ce site après sa dernière mission.';
    return g === 1 && miss && !TD.kenton ? 'Finis d\'abord les deux premières épaves (Ética Laxa et Noche), puis retourne voir Kenton.' : '';
  }
  if (p.k === 'randy' && !TD.randy) {
    const L = PINS.filter(q => q.k === 'randy'), n = L.filter(q => has(q.id)).length, m = p.id.slice(-3);
    if ((m === '023' || m === '012') && n < 5) return 'Randy la demande après environ cinq livraisons.';
    if (m === '022' && n < L.length - 1) return 'Randy la demande en dernier, après toutes les autres.';
  }
  const st = STAGE.find(s => s[0].includes(p.id.slice(5))); if (p.k === 'race' && st && st[1].some(n => !has('race-' + n))) return st[2];
  return COND[p.id] && !(p.k === 'hoop' && mode === 'air') ? COND[p.id] : '';
}
/* courses au même départ : elles s'ouvrent l'une après l'autre dans le jeu, donc un seul arrêt, avec la liste dans l'ordre du jeu.
   L'arrêt porte l'identifiant de la dernière course ; les clés de progression restent une par course */
const GRP = {};
for (const g of VANS) { const ids = g[1].map(n => 'drone-race-' + n), o = { ids, rep: ids[ids.length - 1], n: 'Drones Top Fun - ' + g[0], par: g[2] }; ids.forEach(i => { GRP[i] = o; }); }
for (const g of RACES) { const ids = g.map(n => 'race-' + n), o = { ids, rep: ids[ids.length - 1] }; ids.forEach(i => { GRP[i] = o; }); }
const repOf = id => GRP[id] ? GRP[id].rep : id;
const full = id => GRP[id] ? GRP[id].ids.every(has) : has(id);
const leftOf = id => GRP[id] ? GRP[id].ids.filter(i => !has(i)) : has(id) ? [] : [id];
const short = p => p.n.replace(/^.*? - /, '');
const nom = p => { const g = GRP[p.id]; return g ? g.n || p.n.replace(/ - .*$/, '') : p.n; };
/* un seul arrêt par départ, à la place de la première course rencontrée */
const collapse = ids => [...new Set(ids.map(repOf))];
/* ce qui bloque un lieu maintenant, en une phrase ; vide si rien */
function lockOf(p) {
  const ch = +val('ch', 0), [a, b] = span(p);
  if (has(p.id) || isRep(p.k)) return '';
  if (ch > b) return 'Plus accessible : c\'était au chapitre ' + b + '.';
  if (p.k === 'meditation' && !p.g) {
    if (ch === 1 && !medOpen()) return 'Pas encore ouvert. D\'abord la séance avec Lucia chez Jason, le matin après « Terre à terre ».';
    if (medMissed()) return 'Bloqué tant que « Apprendre à méditer ensemble » n\'est pas fait, à l\'est de Port Gellhorn.';
    if (waitOf(p)) return waitOf(p);
    return ch ? '' : 'S\'ouvre après la séance avec Lucia chez Jason, au chapitre 1.';
  }
  if ((!ch || ch >= a) && waitOf(p)) return waitOf(p);
  return ch < a && a > 1 ? 'Se débloque au chapitre ' + a + (AFTER[p.r] && !(p.fl & 3 && p.r !== 'payday') ? ', après la mission ' + AFTER[p.r] : '') + '.' : b < 6 && ch ? 'À faire avant la fin du chapitre ' + b + '.' : '';
}
/* compteur court d'un objectif en plusieurs étapes : [fait, total, titre, précision] ; null si le lieu suffit à lui seul */
function stepOf(p) {
  if (isRep(p.k)) return null;
  if (GRP[p.id]) {
    const g = GRP[p.id].ids, n = g.length, q = RQ[p.r];
    return [n - leftOf(p.id).length, n, n + ' courses à faire ici', p.k === 'drone' ? 'Les 3 comptent pour les 100 %, donc le platine (' + CNT.drone + '/42).' + (TD.topfun ? '' : ' Trophée «\u00a0Top Fun\u00a0» : une seule gagnée par lieu (' + CNT.van + '/14).') : CNT.race + '/' + q.n + ' courses gagnées pour les 100 %, donc le platine.'];
  }
  const k = trophyOf(p), t = TR[k], q = RQ[p.r];
  if (p.k === 'meditation') {
    const n = 8 - medPs().filter(isDuo).length;
    return TD.pma ? [CNT.meditation, 18, 'Méditations', ''] : [n, 8, 'Trophée « ' + TR.pma.n + ' »', n < 8 ? 'Le trophée arrive à la fin : ' + (8 - n > 1 ? 'encore ' + (8 - n) + ' lieux' : 'encore 1 lieu') + ', puis l\'ascension au mont Kalaga.' : 'Dernière étape : l\'ascension au mont Kalaga.'];
  }
  if (t && !TD[k] && p.k !== 'arcade') {
    if (t.need) return [partsOf(t), t.need, 'Trophée « ' + t.n + ' »', 'Le trophée arrive à la fin.'];
    if (p.k === 'randy' || p.k === 'kittylab') { const a = PINS.filter(x => x.k === p.k); return [a.filter(x => has(x.id)).length, p.k === 'kittylab' ? 15 : a.length, 'Trophée « ' + t.n + ' »', p.k === 'randy' ? 'Termine aussi les missions de Randy.' : 'Vers le 15e, Tyrone appelle Jason pour la dernière mission.']; }
  }
  if (!q || q.k === 'trophy') return null;
  if (p.set && q.sets) { const s = setInfo(q.k, p.set); return [s.got, s.tot, SETFR[p.set] || p.set, CNT[q.k] + '/' + q.n + ' ' + q.t.toLowerCase()]; }
  const g = TROPHY.find(t => t.q && t.q[q.k] && !TD[t.k]);
  return g ? [CNT[q.k], g.q[q.k], 'Trophée « ' + g.n + ' »', g.q[q.k] > 1 ? 'Le trophée arrive à la fin.' : ''] : [CNT[q.k], q.n, q.t, ''];
}
const frac = s => nf(Math.min(s[0], s[1])) + '/' + nf(s[1]);
const isRep = k => KIND[k][2] === 'Repères';
const onMap = p => isRep(p.k) || has(p.id) && !!(p.r || trophyOf(p)) || useful(p);
const inMap = p => !conf('mp', 0) || onMap(p);
const headline = () => TN + ' trophée' + (TN > 1 ? 's' : '') + ' sur ' + ALL;

const pc = v => v >= 99.95 && v < 100 ? '99,9' : v.toFixed(v >= 100 ? 0 : 1).replace('.', ',');

/* ---------- candidats pour l'itinéraire ---------- */
const conf = (k, d) => val('c:' + k, d);
/* armes posées dans le monde : une seule par nom, sans celles qui dépendent d'une mission ou du hasard */
const armName = p => fold(p.n).split(/ ?[(:]/)[0].replace(/s\b/g, '').trim();
const arms = () => { const L = PINS.filter(p => p.k === 'weapon'), got = new Set(L.filter(p => has(p.id)).map(armName)); return L.filter(p => !got.has(armName(p)) && !/événement|récompense|mission|opportunité|manqué|chapitre|carburant|caisses|seulement|n'apparaît/i.test(p.n + ' ' + p.d)); };
const catLeft = K => K.reduce((a, k) => a + (k === 'arm' ? new Set(arms().map(armName)).size : Math.max(0, RQ[k].n - CNT[k])), 0);
const catOf = w => w && PRESET.find(p => p[1] && p[1].length === w.length && p[1].every(k => w.includes(k)));
function candidates(keys, mode) {
  const ch = +val('ch', 0), C = [], Q = {}; let shut = 0;
  for (const k of keys) {
    if (k === 'arm') { const L = arms().filter(p => { const [a, b] = span(p); return (ch || 6) >= a && (ch || 6) <= b; }); Q.arm = L.length; for (const p of L) C.push({ ...cand(p, RQ.arm, 'arm', .003, 1), g: 'arm:' + armName(p) }); continue; }
    const q = RQ[k], pma = k === 'meditation' && !TD.pma; if (!q) continue; let left = q.n - CNT[k]; if (left <= 0 && !pma) continue;
    if (ch && q.ch && ch < q.ch) { shut++; continue; }
    let ps = (REQP[k] || []).filter(p => !has(p.id) && !(p.g && GF[p.g]));
    let v = q.w / q.n;
    if (k === 'trophy') { ps = ps.filter(p => { const t = TR[trophyOf(p)]; if (TD[t.k]) return false; if (ch && t.ch > ch) { shut++; return false; } return true; }); left = ps.length; v = .3; }
    const had = ps.length;
    ps = ps.filter(p => { const [a, b] = span(p); return (ch || 6) >= a && (ch || 6) <= b; });
    if (k === 'meditation') {
      const out = medPs().length;
      ps = ps.filter(p => p.id === LEARN ? medMissed() : p.g || medOpen() || medMissed());
      if (out && !ps.some(p => !p.g)) shut++;
    } else if (k !== 'trophy' && ch < 6 && ps.length < had) shut++;
    /* ce qui attend une étape précédente ne se propose jamais ; les séries sont choisies avant, avec leurs pièces bloquées */
    if (!q.sets) { const was = ps.length; ps = ps.filter(p => !waitOf(p, mode)); if (ps.length < was) shut++; }
    if (pma) { left = ps.reduce((a, p) => a + unit(p, q), 0); if (!left) continue; }
    if (k === 'range') { ps = ps.filter(p => p.id === 'shooting-range-004' || p.id === 'shooting-range-014'); left = 2; v = .5; }
    if (k === 'game') { if ((REQP.game || []).some(p => has(p.id))) continue; left = 1; v = .25; }
    if (q.sets) {
      const ok = setsOf(k).filter(s => !s.ok && s.map >= Math.min(s.tot, s.got + 1) && (k !== 'kenton' || !WRECKS.flat().includes(s.s) || (REQP.kenton || []).some(p => p.set === s.s && !has(p.id) && !waitOf(p)))).map(s => ({ ...s, miss: s.tot - s.got + Math.max(0, s.tot - s.map) * 40 + late(k, s.s) * 40 + ps.filter(p => p.set === s.s && (COND[p.id] || waitOf(p, mode))).length * 40 + ps.filter(p => p.set === s.s && val('sk:' + p.id, 0)).length * 4 })).sort((a, b) => a.miss - b.miss).slice(0, left);
      const keep = Object.fromEntries(ok.map(s => [s.s, s]));
      ps = ps.filter(p => keep[p.set] && !waitOf(p, mode));
      for (const p of ps) { const s = keep[p.set], qq = k + ':' + p.set; Q[qq] = s.tot - s.got; C.push(cand(p, q, qq, q.w / q.n / s.tot, 1)); }
      continue;
    }
    /* cascades : par la route, seulement les sauts que les passages en vol, bien plus rapides, ne couvriront pas ; en hélico, pas de rampe */
    if (k === 'stunt') { const g = goal(); if (mode === 'air') ps = ps.filter(p => FLYO ? AIRONLY[p.k] : p.k !== 'stunt'); else if (!(g && g.length === 1)) { left = Math.max(0, left - flyPs().length); if (!left) continue; } }
    if (mode !== 'air') ps = ps.filter(p => !AIRONLY[p.k]);
    /* un lieu passé ou non confirmé laisse la place à un autre, sauf s'il est indispensable au compte */
    const sure = ps.filter(p => !shaky(p)); if (sure.length < ps.length && sure.reduce((a, p) => a + unit(p, q), 0) >= left) ps = sure;
    Q[k] = left;
    if (k === 'race' || k === 'drone') { const G = {}; for (const p of ps) G[repOf(p.id)] = (G[repOf(p.id)] || 0) + unit(p, q); ps = ps.filter(p => !GRP[p.id]).concat(Object.keys(G).filter(i => GRP[i]).map(i => BY[i])); for (const p of ps) C.push(cand(p, q, k, v * (G[p.id] || 1), G[p.id] || 1)); continue; }
    for (const p of ps) C.push(cand(p, q, k, v * unit(p, q) * (shaky(p) ? .6 : 1), unit(p, q)));
  }
  lastOf(C); return { C, Q, shut };
}
/* sortie en hélico : ponts et passages entre immeubles, impossibles par la route et indispensables aux 300 cascades */
const flyPs = () => (REQP.stunt || []).filter(p => { const ch = +val('ch', 0) || 6, [a, b] = span(p); return AIRONLY[p.k] && !has(p.id) && a <= ch && ch <= b && !waitOf(p, 'air'); });
const flyN = () => Math.min(flyPs().length, Math.max(0, RQ.stunt.n - CNT.stunt));
let FLYO = 0;
/* pièces d'une série dont le chapitre est passé, sans double ailleurs : cette série passe après les autres */
const late = (k, s) => { const L = (SETP[k] || {})[s] || [], c = +val('ch', 0) || 6, out = p => c > span(p)[1]; return L.filter(p => !has(p.id) && !(p.g && GF[p.g]) && out(p) && !L.some(o => o !== p && p.g && o.g === p.g && !out(o))).length; };
const shaky = p => !!(p.fl & (32 | 256)) || val('sk:' + p.id, 0) > 0;
/* présence au hasard (256) : jamais imposé tant qu'assez d'autres lieux suffisent au compte */
const chancy = p => { const q = p.fl & 256 && RQ[p.r]; return !!q && new Set((REQP[p.r] || []).filter(x => !(x.fl & (32 | 256)) && !has(x.id) && !(x.g && GF[x.g])).map(x => x.g || x.id)).size >= q.n - CNT[p.r]; };
/* l'ascension passe après les autres lieux encore à faire */
const lastOf = C => { const c = C.find(c => c.id === LAST), n = medPs().filter(p => p.id !== LAST).map(p => p.id); if (c && n.length) { c.late = 1; c.need = n; } };
/* geste court ou long : sert seulement à savoir si deux lieux voisins se font en un seul arrêt. Le trajet, lui, ne compte que la route */
const stay0 = p => p.k === 'range' ? 600 : p.k === 'trophy' ? TR[trophyOf(p)].s || 300 : STOP[p.k] || (p.k === 'bank' && p.fl & 1 ? 420 : (RQ[p.r] || {}).s || 30);
/* où se garer et par où passer à pied, pour les lieux où la route la plus proche n'est pas le bon accès */
const accOf = p => { const a = ACCESS[p.id]; return a && a.a ? [...a.a, ...(a.w || [])] : undefined; };
/* consigne d'accès courte : la nôtre, sinon le début de l'indice */
/* opérations de gangs : une ligne par « ? » de la carte du jeu */
const loot = p => p.k === 'gang' && /^(Arme|Coffre|Montre|Véhicule)/.test(p.d || '');
/* ce qui est su ne se répète plus : bec du vrai flamant et retombée des sauts après trois réussites, renvoi au chapitre 3 une fois passé */
const brief = (p, t) => { t = t || ''; if (+val('ch', 0) >= 3) t = t.replace(/ ?Refusé \? Reviens au chapitre 3\./, ''); if (p.k === 'flamingo' && / Bec noir et blanc\./.test(t) && known('flamingo')) t = t.replace(/ Bec noir et blanc\./, ''); if (p.k === 'stunt' && / Retombe sur les roues\./.test(t) && known('stunt')) t = t.replace(/ Retombe sur les roues\./, ''); return t || (p.k === 'store' && !known('store') ? 'Vide les caisses, puis le coffre s\'il y en a un. Ça compte une fois dehors.' : ''); };
const say = (p, t) => loot(p) ? esc(t).replace(/^([^\n:]{3,70}?) : /gm, '<b>$1</b> : ') : esc(brief(p, t));
const SNEAK = 'Pour « Vol furtif » : entre par la porte arrière, coupe images et alarme. Code du coffre : sur une note. Les vitrines seulement après le trophée.';
const hint = p => { if (LINK[p.id] === 'sneak' && !TD.sneak) return SNEAK; if (loot(p)) return p.d.replace(/\nTenu par.*$/, ''); const a = ACCESS[p.id]; if (a) return a.t; if (GRP[p.id]) return leftOf(p.id).map(i => GRP[p.id].ids.indexOf(i) + 1 + '. ' + short(BY[i])).join(', '); if (FIND[p.k]) return p.d || '';
  const buy = (R && R.buy && R.buy[p.id] || []).map(k => k.slice(8).split('|')).filter(x => x[2]); if (buy.length) return 'À acheter : ' + buy.map(x => x[0] + ' (' + x[2] + ')').join(', ');
  /* tout ce qui aide sur place, sans les informations de fond ; coupé à une fin de phrase si c'est long */
  const L = ((p.d || '').match(/[\s\S]+?(?:[.!?](?=\s|$)|$)/g) || []).filter(x => !/^\s*(Tenu par|Sécurité|Butin|Défi|En bonus|Déverrouillé)/.test(x)); let t = L[0] || ''; for (const x of L.slice(1)) { if ((t + x).length > 170) break; t += x; }
  /* rien à dire sur place : le trophée visé s'il y en a un ; jamais « Sécurité faible » ni le butin tout seuls */
  const w = p.k === 'trophy' && TR[trophyOf(p)]; t = t.trim() || (w ? 'Trophée « ' + w.n + ' » : ' + w.d : CRIME.includes(p.k) ? '' : p.d) || ''; return t.length > 200 ? t.slice(0, 196).replace(/\s\S*$/, '') + '…' : t; };
/* plongée : les objectifs sous l'eau trop profonds pour une seule respiration, et les trésors, qui demandent le détecteur donné avec la bouteille */
const wet = p => p.k === 'underwater' || p.k === 'treasure', deep = p => p.k === 'treasure' || p.k === 'underwater' && !BREATH.includes(p.id);
/* premier plongeon d'une sortie : on passe d'abord prendre la bouteille. Les suivants gardent la même, tant qu'on ne repart pas à terre */
function tankStop(ids, i) { if (!deep(BY[ids[i]])) return false; for (let j = i - 1; j >= 0 && wet(BY[ids[j]]); j--) if (deep(BY[ids[j]])) return false; return true; }
/* le moins de détour entre l'arrêt d'avant et le plongeon ; à égalité, le bateau de Kenton, toujours équipé */
const tankNear = (p, from) => TANK.reduce((m, g, k) => { const d = Math.hypot(g[0] - p.x, g[1] - p.y) + (from ? Math.hypot(g[0] - from.x, g[1] - from.y) : 0) - (k ? 0 : 400); return d < m.d ? { d, g } : m; }, { d: 1e9 }).g;
function tankOf(p) { const i = R ? R.ids.indexOf(p.id) : -1; return tankNear(p, i >= 0 && tankStop(R.ids, i) ? i ? BY[R.ids[i - 1]] : { x: R.start[0], y: R.start[1] } : null); }
const tankBtn = L => { const p = L.map(i => BY[i]).find(p => deep(p) && !full(p.id)); if (!p) return ''; const g = tankOf(p); return `<button type="button" class="tank" data-tank="${p.id}">${ico('tank')}<span><b>Bouteille : ${esc(g[2])}</b><small>À ${dist(Math.hypot(g[0] - p.x, g[1] - p.y))} du plongeon. ${esc(g[3])}</small></span>${ico('pin')}</button>`; };
const cand = (p, q, qk, v, w) => ({ id: p.id, acc: accOf(p), x: p.x, y: p.y, s: 0, v: p.k === 'bank' && p.fl & 1 && CNT.vault < 8 ? v + .25 : v, q: qk, w, g: p.g, wet: wet(p) });

/* ---------- calcul dans un worker, sinon dans la page ---------- */
let worker = null, jobs = {}, jobN = 0, roadsData = null;
function initRouter(src) {
  try {
    worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    worker.onmessage = e => { const j = jobs[e.data.k]; if (!j) return; if (e.data.f !== undefined) return j.tick && j.tick(e.data.f); delete jobs[e.data.k]; e.data.err ? j.no(new Error(e.data.err)) : j.ok(e.data.r); };
    worker.onerror = () => { worker = null; const J = jobs; jobs = {}; for (const k in J) here(J[k].q).then(J[k].ok, J[k].no); };
    worker.postMessage({ roads: roadsData });
  } catch (e) { worker = null; }
}
const here = q => new Promise((ok, no) => setTimeout(() => { try { if (!Router.ready()) Router.load(roadsData); ok(Router.run(q)); } catch (e) { no(e); } }, 30));
/* tous les lieux du jeu sont exigés (gangs, banques, drones…) : on les prend dès qu'on passe devant */
const musts = () => REQ.filter(q => REQP[q.k] && !q.sets && q.k !== 'game' && q.k !== 'smash' && (!q.tot || q.k === 'meditation' && !TD.pma)).map(q => q.k).concat('trophy');
const solve = (q, tick) => worker ? new Promise((ok, no) => { const k = ++jobN; jobs[k] = { ok, no, tick, q }; worker.postMessage({ k, q }); }) : here(q);

/* ---------- itinéraire ---------- */
const SHOWN = +new URLSearchParams(location.search).get('tous') || 5;
let R = null, busyR = false, shown = SHOWN, picking = false, routeN = 0;
const starts = () => PINS.filter(p => p.k === 'safehouse' && p.id.startsWith('safehouse'));
/* départ proposé : la planque du chapitre en cours */
const home = () => ({ 1: 'safehouse-001', 2: 'safehouse-003', 4: 'safehouse-005', 5: 'safehouse-006' })[+val('ch', 0)] || 'safehouse-002';
function startPoint() {
  const s = conf('start', home());
  if (Array.isArray(s)) return { x: s[0], y: s[1], n: s[2] || 'Point choisi sur la carte' };
  const p = BY[s] || starts()[0]; return { x: p.x, y: p.y, n: p.n };
}
/* rien d'oublié sur place : ce qui est à moins de 30 m d'un arrêt s'y rattache, à la place d'un lieu équivalent plus loin, et se fait en une seule visite */
function tidy(ids, C, Q) {
  ids = ids.slice(); const by = Object.fromEntries(C.map(c => [c.id, c])), D = (a, b) => Math.hypot(BY[a].x - BY[b].x, BY[a].y - BY[b].y), fix = i => i === LAST || i === LEARN;
  const at = i => ids.findIndex(a => a !== i && !fix(a) && D(a, i) <= 30), sum = q => ids.reduce((a, i) => a + (by[i] && by[i].q === q ? by[i].w : 0), 0);
  const cost = i => { const k = ids.indexOf(i), a = ids[k - 1], b = ids[k + 1]; return k < 1 ? 0 : D(a, i) + (b ? D(i, b) - D(a, b) : 0); };
  for (const c of C) {
    if (ids.includes(c.id) || fix(c.id) || at(c.id) < 0) continue;
    const twin = c.g && ids.find(i => by[i] && by[i].g === c.g);
    let out = twin ? at(twin) < 0 ? [twin] : null : [];
    if (out && !twin && sum(c.q) + c.w > Q[c.q]) { const L = ids.filter(i => by[i] && by[i].q === c.q && by[i].w === c.w && !fix(i) && at(i) < 0).sort((a, b) => cost(b) - cost(a)); out = L.length && cost(L[0]) > 60 ? [L[0]] : null; }
    if (!out) continue;
    ids = ids.filter(i => !out.includes(i)); const k = at(c.id); k < 0 ? ids.push(c.id) : ids.splice(k + 1, 0, c.id);
  }
  /* une seule visite par endroit */
  for (let i = 0, n = 0; i < ids.length; i++) if (!fix(ids[i])) { n = Math.max(n, i); for (let j = n + 1; j < ids.length; j++) if (!fix(ids[j]) && D(ids[i], ids[j]) <= 30) { const [x] = ids.splice(j, 1); ids.splice(++n, 0, x); } }
  return ids;
}
/* plongées à la suite, pour ne prendre la bouteille qu'une fois : une plongée isolée rejoint une autre sortie quand le chemin total y gagne */
function dives(ids, s) {
  ids = ids.slice(); const W = ids.filter(i => wet(BY[i])); if (W.length < 2) return ids;
  const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  /* coût mesuré par morceaux : seul ce qui change autour du déplacement est recalculé (dix secondes d'attente en moins sur un long trajet) */
  const I = {}; for (const i of ids) { const p = BY[i]; I[i] = { p, w: wet(p), d: deep(p) }; }
  const step = (o, a, t) => { const p = o.p; if (o.d && !t) { const g = tankNear(p, a), b = { x: g[0], y: g[1] }; return D(a, b) + D(b, p) + 300; } return D(a, p); };
  /* C[i] : coût avant l'arrêt i ; T[i] : bouteille déjà prise dans la sortie en cours */
  const sum = L => { const n = L.length, C = new Float64Array(n + 1), T = new Uint8Array(n + 1); let a = s; for (let i = 0; i < n; i++) { const o = I[L[i]]; C[i + 1] = C[i] + step(o, a, T[i]); T[i + 1] = o.w && (T[i] || o.d) ? 1 : 0; a = o.p; } return { C, T }; };
  const put = (L, K, at, r) => { let c = K.C[at], t = K.T[at], a = at ? I[L[at - 1]].p : s; for (const x of r) { const o = I[x]; c += step(o, a, t); t = o.w && (t || o.d) ? 1 : 0; a = o.p; }
    for (let i = at; i < L.length; i++) { const o = I[L[i]]; c += step(o, a, t); t = o.w && (t || o.d) ? 1 : 0; a = o.p; if (t === K.T[i + 1]) return c + K.C[L.length] - K.C[i + 1]; } return c; };
  let best = sum(ids).C[ids.length];
  for (let turn = 0, go = 1; go && turn < 4; turn++) {
    go = 0;
    for (const w of W) for (const len of [1, 2, 4]) {
      const i = ids.indexOf(w), run = ids.slice(i, i + len); if (run.length < len || !run.every(x => I[x].w)) continue;
      const rest = ids.filter(x => !run.includes(x)), K = sum(rest); let top = null;
      for (const o of W) { if (run.includes(o)) continue; const k = rest.indexOf(o); for (const at of [k, k + 1]) for (const r of len > 1 ? [run, run.slice().reverse()] : [run]) { const c = put(rest, K, at, r); if (c < best - 1) { best = c; top = [at, r]; } } }
      if (top) { ids = [...rest.slice(0, top[0]), ...top[1], ...rest.slice(top[0])]; go = 1; }
    }
  }
  return ids;
}
/* trajet limité à un objectif, lancé depuis une ligne du Suivi : le choix habituel n'est pas touché */
let ONLY = null;
const goal = () => ONLY || (R && R.only) || conf('what', null);
const picked = () => goal() || routable().map(q => q.k);
async function makeRoute() {
  if (busyR || !roadsData) return;
  if (!val('ch', '')) return ask('ch');
  if (!val('med1', '') && !medSure() && medLeft() && +val('ch', 0) > 1 && picked().includes('meditation')) return ask('med');
  const st = startPoint(), mode = FLYO ? 'air' : conf('mode', 'car');
  let { C, Q, shut } = candidates(picked(), mode);
  /* séance de rattrapage : elle ouvre toutes les autres, donc on commence par elle */
  let first = C.find(c => c.id === LEARN);
  if (first) C = C.filter(c => c !== first);
  if (!C.length && !first) return ONLY = null, toast(shut ? 'Rien de faisable pour l\'instant dans ce choix.' : !goal() && TN < ALL - 1 ? 'Trajets finis. Reste ' + (ALL - 1 - TN) + ' trophées, dans Progression.' : 'Plus rien à faire dans ce choix. Bravo !');
  /* le grand tour voit tout ce qui sert encore au platine ; main = les objectifs choisis, null si aucun choix */
  const what = goal(), only = what && what === conf('what', null) ? null : what, way = !what || !only && conf('way', 1), main = what && way ? C.map(c => c.id) : null, tour = way ? 1 : 0;
  if (main && C.length) {
    const o = candidates(routable().map(q => q.k), mode), mine = new Set(main);
    C = [...C, ...o.C.filter(c => !mine.has(c.id) && c.id !== LEARN && c.id !== LAST)]; Q = { ...o.Q, ...Q };
  }
  busyR = true; const tok = ++routeN; drawRoute();
  const tick = f => { const e = $('go'); if (e && busyR) e.textContent = 'Calcul en cours, ' + Math.round(f * 100) + ' %'; };
  try {
    let r;
    if (first) {
      const l = (await solve({ start: [st.x, st.y], mode, fixed: 1, cand: [first] })).legs;
      Q.meditation -= first.w;
      r = !C.length ? { ids: [], legs: [] } : await solve({ start: [first.x, first.y], mode, cand: C, quotas: Q, budget: 0, tour, main, must: musts() }, tick);
      r = { ids: [first.id, ...r.ids], legs: [...l, ...r.legs] };
    } else r = await solve({ start: [st.x, st.y], mode, cand: C, quotas: Q, budget: 0, tour, main, must: musts() }, tick);
    if (tok === routeN && r.ids.some(i => wet(BY[i]))) { // le plus court des deux, passages par la bouteille compris
      const len = o => o.legs.reduce((a, l) => a + l.t, 0), A = { ids: r.ids }, B = { ids: dives(r.ids, { x: st.x, y: st.y }) }; for (const o of [A, B]) o.legs = await legsOf(o.ids, mode, [st.x, st.y]); r = len(A) < len(B) ? A : B;
    }
    if (tok === routeN && !first && r.ids.length > 1) {
      const sum = (I, L) => I.reduce((a, i, k) => a + L[k].t, 0), was = sum(r.ids, r.legs);
      for (const c of [C, []]) { // sinon, on se contente de regrouper
        const t = tidy(r.ids, c, Q); if (t.join() === r.ids.join()) break;
        const l = await legsOf(t, mode, [st.x, st.y]), n = t.filter(i => !r.ids.includes(i)).length;
        if (sum(t, l) <= was * 1.002 + 30 * n + 60) { r = { ids: t, legs: l }; break; }
      }
    }
    /* un terrain commencé se finit : les paniers voisins restés dehors rejoignent l'arrêt */
    if (tok === routeN) {
      const ids = r.ids.slice(), I = new Set(ids), near = (a, b) => court(a) === court(b) && Math.hypot(a.x - b.x, a.y - b.y) <= 60;
      for (const c of C) { const p = BY[c.id]; if (I.has(c.id) || !court(p)) continue; let k = -1; ids.forEach((i, n) => { if (BY[i].k === 'hoop' && near(BY[i], p)) k = n; }); if (k >= 0) { ids.splice(k + 1, 0, c.id); I.add(c.id); } }
      if (ids.length > r.ids.length) r = { ids, legs: await legsOf(ids, mode, [st.x, st.y]) };
    }
    /* plongées : passage par la bouteille */
    if (tok === routeN && r.ids.some((i, k) => tankStop(r.ids, k))) {
      r = { ids: r.ids, legs: await legsOf(r.ids, mode, [st.x, st.y]) };
    }
    if (tok !== routeN) { busyR = false; return refresh(); }
    if (!r.ids.length) toast('Aucun chemin trouvé depuis ce départ. Choisis un autre point.');
    else {
      R = { rv: RV, z: 1, ch: String(val('ch', '')), ids: r.ids, legs: r.legs, mode, start: [st.x, st.y, st.n], skip: {}, ...(only ? { only } : {}), hold: held(mode), ...(!only && catOf(what) ? { cat: catOf(what)[0] } : {}), way: main ? r.ids.filter(i => !main.includes(i) && (!first || i !== first.id)) : null };
      ONLY = null; shown = SHOWN; $('body').scrollTop = 0; saveRoute(); fitRoute(); if (!wide()) pos('mid');
    }
  } catch (e) { toast('Le calcul a échoué. Réessaie avec moins d\'objectifs.'); }
  busyR = false; refresh();
}
async function flyOut() { if (busyR || !roadsData) return; FLYO = 1; try { await traceOne('stunt'); } finally { FLYO = 0; } }
async function traceOne(k) {
  if (busyR || !roadsData) return; const old = R; ONLY = [k];
  if (k === 'range' && CNT.range < RQ.range.n) for (const i of ['shooting-range-004', 'shooting-range-014']) if (has(i)) setFound(i, false); // stand coché mais il manque des médailles : on y retourne
  if (old) lastStart(old); go('track'); if (!wide()) pos('mid');
  await makeRoute(); if (R !== old && old) toast('Trajet : ' + RQ[k].t, () => { R = old; saveRoute(); refresh(); fitRoute(); });
}
/* repartir du dernier arrêt fait */
function lastStart(o) { let l = null; o.ids.forEach(i => { if (full(i) && (!l || S.f[i] > S.f[l])) l = i; }); if (l) setStart([BY[l].x, BY[l].y, BY[l].n]); }
/* version du calcul : un trajet gardé d'avant propose d'être refait. À augmenter quand les règles changent */
const RV = 9;
/* un trajet lancé depuis Vêtements (magasins des pièces, ou « Y aller ») vit dans cet onglet, jamais dans Suivi */
const home0 = () => R && (R.buy || R.tb) ? 'fit' : 'track';
const packR = R => R ? { rv: R.rv || 0, ...(R.z ? { z: 1 } : {}), ...(R.ch ? { ch: R.ch } : {}), ...(R.prev ? { prev: packR(R.prev) } : {}), ids: R.ids, mode: R.mode, start: R.start, skip: Object.keys(R.skip), ...(R.at ? { at: R.at } : {}), ...(R.only ? { only: R.only } : {}), ...(R.cat ? { cat: R.cat } : {}), ...(R.way ? { way: R.way } : {}), ...(R.hold ? { hold: R.hold } : {}), ...(R.tb ? { tb: 1 } : {}), ...(R.buy ? { buy: R.buy, fit: R.fit } : {}) } : null, saveRoute = () => setVal('route', packR(R));
let routeAt = 0;
/* tronçons d'un ordre déjà fixé. at = [rang, x, y, nom] : nouveau départ choisi en cours de route, avant l'arrêt de ce rang */
async function legsOf(ids, mode, start, at) {
  const C = [], own = [];
  ids.forEach((id, i) => {
    const p = BY[id], from = at && at[0] === i ? { x: at[1], y: at[2] } : i ? BY[ids[i - 1]] : { x: start[0], y: start[1] };
    if (at && at[0] === i) { C.push({ id: '@', x: at[1], y: at[2] }); own.push(-1); }
    if (tankStop(ids, i)) { const g = tankNear(p, from); C.push({ id: '~' + i, x: g[0], y: g[1] }); own.push(i); }
    C.push({ id, x: p.x, y: p.y, acc: accOf(p), wet: wet(p) }); own.push(i);
  });
  const L = [];
  (await solve({ start, mode, fixed: 1, cand: C })).legs.forEach((l, k) => { const i = own[k], a = L[i]; if (i >= 0) L[i] = a ? { m: a.m + l.m, t: a.t + l.t, p: [...a.p, ...l.p.slice(2)], u: a.u || 0, v: l.v || 0 } : l; });
  return L;
}
/* réordonne ce qui reste au plus court : depuis le dernier arrêt fait, ou depuis le point from. Garde exactement les mêmes arrêts */
let lateR = false;
/* keep : arrêt déjà montré au joueur, il reste le prochain quoi qu'il arrive */
async function reorder(from, back, keep) {
  if (!R || !roadsData || busyR) return; // un nouveau trajet se calcule déjà : il part des coches à jour
  const cur = R, tok = ++routeN, by = i => S.f[i] || 0;
  const done = cur.ids.filter(full).sort((a, b) => by(a) - by(b)), off = cur.ids.filter(i => cur.skip[i] && !full(i));
  if (medMissed() && keep !== LEARN && cur.ids.includes(LEARN) && !doneStop(LEARN) || keep === LAST) keep = null;
  const left = cur.ids.filter(i => !doneStop(i) && i !== keep), K = keep ? [keep] : [];
  if (!left.length && !keep) return;
  const last = BY[keep || done[done.length - 1]], p = from || last || { x: cur.start[0], y: cur.start[1] };
  const Q = {}, C = left.map((id, i) => { Q['r' + i] = 1; const o = BY[id]; return { id, x: o.x, y: o.y, acc: accOf(o), s: 0, v: 1, q: 'r' + i, w: 1, g: '', wet: wet(o) }; });
  lateR = true; lastOf(C); { const c = C.find(c => c.late); if (c) c.need = c.need.filter(i => left.includes(i)); if (c && !c.need.length) delete c.late; }
  const f = medMissed() ? C.findIndex(c => c.id === LEARN) : -1, F = f < 0 ? null : C.splice(f, 1)[0];
  try {
    const o = !left.length ? { ids: [] } : await solve({ start: F ? [F.x, F.y] : [p.x, p.y], mode: cur.mode, cand: C, quotas: Q, budget: 0, quick: 1 });
    if (F) o.ids.unshift(F.id);
    if (tok !== routeN || R !== cur) return;
    const ids = [...done, ...K, ...o.ids, ...left.filter(i => !o.ids.includes(i)), ...off], at = from ? [done.length, from.x, from.y, from.n] : null, legs = await legsOf(ids, cur.mode, cur.start, at);
    if (tok !== routeN || R !== cur) return;
    R = { ...cur, z: 1, ids, legs, at }; lateR = false; saveRoute(); refresh();
    const n = nextI(); if (n >= 0 && map && ready && !wide() && !FP) focusLeg(n);
    if (back) toast(from ? 'Suite recalculée depuis ' + from.n : keep ? 'Arrêt passé' : 'Suite recalculée depuis ta position', () => { R = cur; back(); saveRoute(); refresh(); });
  } catch (e) { if (tok === routeN) toast('La suite n\'a pas pu être recalculée. Touche « Repartir d\'ici ».'); }
}
/* un arrêt fait alors qu'un arrêt d'avant attend encore : l'ordre restant n'est plus le bon */
const mixed = () => { const n = nextI(), l = R.ids.indexOf(LAST); return n >= 0 && (R.ids.some((id, i) => i > n && full(id)) || l >= 0 && !doneStop(LAST) && R.ids.some((id, i) => i > l && !doneStop(id) && BY[id].k === 'meditation')); };
async function restoreRoute() {
  const v = val('route'), at = S.m.route && S.m.route[1];
  if (!v || !v.ids || at === routeAt || busyR) return;
  routeAt = at;
  if (R && R.ids.join() === v.ids.join() && R.start.join() === v.start.join()) { R.skip = Object.fromEntries((v.skip || []).map(i => [i, 1])); return refresh(); }
  const ps = v.ids.map(i => BY[i]).filter(p => p && !(v.ids.length > 1 && waitOf(p, v.mode))); if (!ps.length) { R = null; return refresh(); }
  const tok = ++routeN;
  try {
    const ids = collapse(ps.map(p => p.id)), at = ids.length === v.ids.length && v.at || null, legs = await legsOf(ids, v.mode, v.start, at);
    if (tok !== routeN) return;
    R = { ...(v.tb ? { tb: 1 } : {}), ...(v.only ? { only: v.only } : {}), ...(v.cat ? { cat: v.cat } : {}), rv: v.rv, ...(v.z ? { z: 1 } : {}), ...(v.ch ? { ch: v.ch } : {}), ...(v.prev && !v.prev.prev ? { prev: { ...v.prev, skip: Object.fromEntries((v.prev.skip || []).map(i => [i, 1])) } } : {}), ids, legs, at, mode: v.mode, start: v.start, skip: Object.fromEntries((v.skip || []).map(i => [i, 1])), hold: v.hold ? collapse(v.hold) : held(v.mode), way: v.way && collapse(v.way).filter(i => ids.includes(i)), buy: v.buy, fit: v.fit };
    refresh(); if (mixed() || !v.z && !v.buy && ids.length > 3) await reorder(); // z : ordre « un coin après l'autre » ; un trajet d'avant est remis dans cet ordre, mêmes arrêts
  } catch (e) {}
}
/* objectifs à condition : absents du trajet tant qu'ils sont fermés, ajoutés seuls dès qu'ils s'ouvrent, retirés si on décoche ce qui les ouvrait */
const GATED = () => PINS.filter(p => p.id === LAST || p.r === 'race' && repOf(p.id) === p.id && STAGE.some(s => s[0].includes(p.id.slice(5))) || p.r === 'bret' || p.r === 'kenton');
const held = mode => GATED().filter(p => waitOf(p, mode)).map(p => p.id);
/* encore utile au compte, vu ce que le trajet prévoit déjà ? */
function room(p, ids) {
  if (p.id === LAST) return !TD.pma;
  const q = RQ[p.r], ch = +val('ch', 0) || 6, [a, b] = span(p), plan = ids.map(i => BY[i]).filter(o => o.r === p.r && !full(o.id)); if (ch < a || ch > b) return false;
  return q.sets ? plan.some(o => o.set === p.set) || new Set(plan.map(o => o.set)).size + CNT[p.r] < q.n : plan.reduce((a, o) => a + units(o, q), 0) + CNT[p.r] < q.n;
}
async function gates() {
  if (!R || R.buy || !R.hold || busyR || !roadsData) return;
  const cur = R, tok = routeN, on = picked(), ids = R.ids.filter(i => full(i) || R.ids.length < 2 || !waitOf(BY[i], R.mode) && !(+val('ch', 0) > span(BY[i])[1]) && !chancy(BY[i]) && !(BY[i].fl & 512)), out = R.ids.length - ids.length, add = [];
  for (const i of R.hold) {
    const p = BY[i]; if (!p || full(i) || ids.includes(i) || waitOf(p, R.mode) || !on.includes(p.r) && !R.way || !room(p, ids)) continue;
    /* là où le détour est le plus court, après le prochain arrêt ; l'ascension toujours en dernier */
    const n = ids.findIndex(x => !doneStop(x)), end = ids.length - (ids[ids.length - 1] === LAST ? 1 : 0), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y); let at = i === LAST || n < 0 ? ids.length : end, best = Infinity;
    if (i !== LAST && n >= 0) for (let k = n + 1; k <= end; k++) { const a = BY[ids[k - 1]], b = BY[ids[k]], c = D(a, p) + (b ? D(p, b) - D(a, b) : 0); if (c < best) { best = c; at = k; } }
    ids.splice(at, 0, i); add.push(p);
  }
  if (!out && !add.length) return;
  try {
    const legs = await legsOf(ids, cur.mode, cur.start, out ? null : cur.at); if (R !== cur || tok !== routeN) return; // le trajet a changé entre-temps : le prochain passage s'en charge
    R = { ...cur, ids, legs, at: out ? null : cur.at, hold: [...new Set([...cur.hold, ...held(cur.mode)])] }; saveRoute(); refresh();
    if (add.length) toast(add.some(p => p.id === LAST) ? '8/8 méditations ! L\'ascension du mont Kalaga est ajoutée à la fin de ton trajet.' : 'Ajouté à ton trajet : ' + add.map(p => p.n).slice(0, 2).join(', ') + (add.length > 2 ? '…' : ''));
  } catch (e) {}
}
/* un lieu vu en passant : ajouté au trajet en cours, là où il coûte le moins de détour */
const canAdd = p => !!R && !R.buy && !busyR && nextI() >= 0 && !isRep(p.k) && !full(p.id) && !lockOf(p) && !R.ids.includes(repOf(p.id));
async function addStop(id) {
  const p = BY[id] && BY[repOf(id)]; if (!p || !canAdd(p) || !roadsData) return; const cur = R, tok = routeN, ids = R.ids.slice(), n = nextI(), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const end = ids.length - (ids[ids.length - 1] === LAST ? 1 : 0), done = ids.filter(full).sort((a, b) => S.f[a] - S.f[b]), last = done.length ? BY[done[done.length - 1]] : { x: cur.start[0], y: cur.start[1] }; let at = n, best = Infinity;
  for (let k = n; k <= end; k++) { const a = k === n ? last : BY[ids[k - 1]], b = BY[ids[k]], c = D(a, p) + (b ? D(p, b) - D(a, b) : 0); if (c < best) { best = c; at = k; } }
  ids.splice(at, 0, p.id);
  try {
    const legs = await legsOf(ids, cur.mode, cur.start, cur.at); if (R !== cur || tok !== routeN) return;
    R = { ...cur, ids, legs, ...(cur.way ? { way: [...cur.way, p.id] } : {}) }; if (R.skip[p.id]) delete R.skip[p.id]; saveRoute(); refresh();
    toast('Ajouté : arrêt ' + same().num[at], () => { R = cur; saveRoute(); refresh(); });
  } catch (e) { toast('Le calcul a échoué. Réessaie.'); }
}
/* « Y aller » n'est qu'un détour : une fois fait ou passé, le trajet d'avant revient */
function resume() {
  const o = R && R.prev; if (!o) return; if (o.legs) { R = o; return saveRoute(); }
  setVal('route', { ...o, skip: Object.keys(o.skip || {}) }); R = null; restoreRoute();
}
const doneStop = id => full(id) || R.skip[id];
const nextI = () => R ? R.ids.findIndex(id => !doneStop(id)) : -1;
/* objectifs du trajet à moins de 30 m l'un de l'autre : un seul arrêt, un seul numéro, chacun sa coche */
const court = p => p.k === 'hoop' && /\. Panier [^.]+\.$/.test(p.d || '') ? p.d.replace(/ Panier [^.]+\.$/, '') : '';
let HERE = { k: null, h: [], num: [] };
function same() {
  if (HERE.k === R.ids) return HERE;
  const h = [], num = [], solo = p => GRP[p.id] || isDuo(p); let c = 0;
  /* un terrain de basket n'est jamais coupé en deux : ses paniers vont tous dans le même arrêt */
  const T = {};
  R.ids.forEach((id, i) => { const p = BY[id], j = i ? h[i - 1] : 0, q = BY[R.ids[j]], t = court(p), k = t ? (T[t] || []).find(k => Math.hypot(BY[R.ids[k]].x - p.x, BY[R.ids[k]].y - p.y) <= 60) : -1; h[i] = k >= 0 ? h[k] : i && !solo(p) && !solo(q) && i - j < 6 && Math.hypot(p.x - q.x, p.y - q.y) <= 30 ? j : i; if (t) (T[t] = T[t] || []).push(i); if (h[i] === i) c++; num[i] = h[i] === i ? c : num[h[i]]; });
  const at = {}, g = {}; R.ids.forEach((id, i) => { at[id] = i; (g[h[i]] = g[h[i]] || []).push(id); });
  return HERE = { k: R.ids, h, num, at, g };
}
const hereOf = id => { if (!R) return [id]; const S = same(), i = S.at[id]; return i === undefined ? [id] : visit(S.g[S.h[i]]); };
/* ordre de visite d'un lieu : du bas vers le haut */
const floorOf = p => loot(p) ? 0 : /^[^.]*(cave|sous-sol)/i.test(p.d) ? -1 : /sur le toit|dernier étage|tout en haut|penthouse/i.test(p.d) ? 3 : /deuxième étage|2e étage/i.test(p.d) ? 2 : /étage|mezzanine|grenier/i.test(p.d) && !/rez-de-chaussée/i.test(p.d) ? 1 : 0;
/* ordre de marche dans un arrêt groupé : le plus court depuis l'arrivée ; changer d'étage compte comme 25 m */
let visitK = '', visitM = {};
/* le braquage vient en dernier : après, la police arrive */
const CRIME = ['store', 'smash', 'bank', 'payday'];
const hop = (a, b) => (CRIME.includes(a.k) && !CRIME.includes(b.k) ? 80 : 0) + Math.hypot(a.x - b.x, a.y - b.y) + 25 * Math.abs(floorOf(a) - floorOf(b));
function visit(H) {
  if (H.length < 2) return H.slice(); const k0 = R ? R.ids : ''; if (k0 !== visitK) { visitK = k0; visitM = {}; }
  const K = H.slice().sort().join(); if (visitM[K]) return visitM[K].slice();
  const i = R ? R.ids.findIndex(x => H.includes(x)) : -1, q = i > 0 ? BY[R.ids[i - 1]] : R ? { x: R.start[0], y: R.start[1] } : BY[H[0]], P = H.map(x => BY[x]), n = P.length;
  /* on entre par le bas : le premier point est au niveau de la rue ; l'approche pèse peu, la marche sur place compte */
  const first = P.map(p => Math.min(Math.hypot(p.x - q.x, p.y - q.y), 1e5) * .2 + 25 * Math.abs(floorOf(p))); let best = null;
  if (n <= 8) { let bd = 1e9; const go = (o, u, d) => { if (d >= bd) return; if (o.length === n) { bd = d; best = o; return; } for (let j = 0; j < n; j++) if (!(u >> j & 1)) go([...o, j], u | 1 << j, d + (o.length ? hop(P[o[o.length - 1]], P[j]) : first[j])); }; go([], 0, 0); }
  else { best = [first.indexOf(Math.min(...first))]; while (best.length < n) { let b = -1, bd = 1e9; for (let j = 0; j < n; j++) if (!best.includes(j)) { const d = hop(P[best[best.length - 1]], P[j]); if (d < bd) { bd = d; b = j; } } best.push(b); } }
  return (visitM[K] = best.map(j => H[j])).slice();
}
/* du point précédent à celui-ci, en deux mots */
const step2 = (a, b) => { const d = Math.hypot(a.x - b.x, a.y - b.y), f = floorOf(b) - floorOf(a); return f ? f > 0 ? 'plus haut' : 'plus bas' : d < 6 ? 'à côté' : Math.round(d) + '\u00a0m'; };
const SHORT = { card: 'Carte', watch: 'Montre', magazine: 'Magazine', waink: 'Scan WAiNK', flamingo: 'Flamant', underwater: 'Sous l\'eau', playlist: 'Affiche', store: 'Braquage', smash: 'Bijouterie', bookswap: 'Livres', hoop: 'Panier', knife: 'Couteau', gang: 'Gang' };
const hereLeft = id => hereOf(id).filter(i => !doneStop(i));

/* l'histoire a avancé, ou des totaux saisis rendent des arrêts inutiles : le trajet se propose à refaire */
const extraN = () => { const N = {}; for (const i of R.ids) { const p = BY[i], q = RQ[p.r]; if (q && !q.sets && !doneStop(i) && !['trophy', 'meditation', 'bank', 'range', 'game'].includes(q.k)) N[q.k] = (N[q.k] || 0) + units(p, q); } return Object.keys(N).reduce((a, k) => a + Math.max(0, N[k] - Math.max(0, RQ[k].n - CNT[k])), 0); };
const moved = () => !!R.ch && R.ch !== String(val('ch', '')) || extraN() > 4;
const old2 = n => n >= 0 && !R.buy && R.ids.length > 1 && ((R.rv || 0) < RV || moved());
function drawRoute() {
  const el = $('t-route'); el.hidden = tab !== 'track' && tab !== home0(); if (el.hidden) return;
  if (R && tab !== home0()) { el.innerHTML = `<h2>Trajet</h2><button type="button" class="hit mego" data-t="route"><span class="grow"><b>Trajet vêtements en cours</b><small>${R.prev ? 'Le tien reprend juste après.' : 'Il est dans l\'onglet Vêtements.'}</small></span>${ico('next')}</button><button class="btn wide" id="newr" type="button">Arrêter le trajet</button>`; return; }
  if (!R) {
    const st = conf('start', home()), what = conf('what', null), mode = conf('mode', 'car');
    const list = routable(), on = new Set(picked());
    const cat = catOf(what), custom = what && !cat, opts = PRESET.map((p, i) => [p, i, p[1] ? catLeft(p[1]) : 1]).filter(o => o[2] || o[0] === cat);
    el.innerHTML = `${addTip()}<h2>Trajet</h2>
${val('ch', '') || lost() ? '' : `<button type="button" class="hit mego" data-me="1"><span class="grow"><b>Partie déjà commencée ?</b><small>Dis où tu en es, le trajet s'adapte.</small></span>${ico('next')}</button>`}
<label class="f" for="start">Point de départ</label>
<div class="row"><select id="start" class="grow">${Array.isArray(st) ? `<option value="" selected>${esc(st[2] || 'Point choisi sur la carte')}</option>` : ''}${starts().map(p => `<option value="${p.id}"${p.id === st ? ' selected' : ''}>${esc(p.n)}</option>`).join('')}</select>
<button class="btn sq hot" id="pick" type="button" aria-label="Choisir le départ sur la carte">${ico('pin')}</button></div>
<label class="f" for="cat">Objectif</label>
<select id="cat">${custom ? '<option value="" selected>Choix personnel</option>' : ''}${opts.map(([p, i, n]) => `<option value="${i}"${(what ? p === cat : !i) ? ' selected' : ''}>${esc(p[0])}${i ? ` (${nf(n)})` : ''}</option>`).join('')}</select>
<button id="go" type="button" class="btn hot big"${busyR || !roadsData ? ' disabled' : ''}>${busyR ? 'Calcul en cours' : roadsData ? 'Créer le trajet' : 'Chargement'}</button>
${mode !== 'air' && +val('ch', 0) && !busyR && flyN() ? `<button type="button" class="hit mego fly" data-fly="1"><span class="grow"><b>Sortie hélico : ${flyN()} cascades</b><small>Ponts et immeubles, impossibles par la route.</small></span>${ico('next')}</button>` : ''}
<details id="opts"${optOpen ? ' open' : ''}><summary>Réglages<small>${mode === 'air' ? 'En hélico' : 'Par la route'}</small></summary>
<label class="f" for="ch">Ton avancée dans l'histoire</label>
<select id="ch">${CH.map(c => `<option value="${c[0]}"${c[0] === String(val('ch', '')) ? ' selected' : ''}>${c[1]}</option>`).join('')}</select>
${val('ch', '') ? '' : '<p class="mute" style="margin-top:6px">Pour ne pas t\'envoyer vers des lieux pas encore débloqués.</p>'}
<div class="f">Déplacement</div>
<div class="seg" data-c="mode">${[['car', 'Par la route'], ['air', 'En hélico']].map(o => `<button type="button" data-v="${o[0]}" aria-pressed="${o[0] === mode}">${o[1]}</button>`).join('')}</div>
<details id="fine"${fineOpen || custom ? ' open' : ''}><summary>Plusieurs objectifs à la fois</summary><div class="chips">${list.map(q => { const l = Math.max(0, q.n - CNT[q.k]); return `<button type="button" data-q="${q.k}" aria-pressed="${on.has(q.k)}">${esc(q.t)}${l ? ' · ' + nf(l) : ' ✓'}</button>`; }).join('')}</div></details>
${what ? `<div class="f">Sur le chemin</div><div class="seg" data-c="way">${[[1, 'Ramasser ce qui est proche'], [0, 'Rien d\'autre']].map(o => `<button type="button" data-v="${o[0]}" aria-pressed="${o[0] === conf('way', 1)}">${o[1]}</button>`).join('')}</div><p class="mute" style="margin-top:6px">${conf('way', 1) ? 'Ajoute les autres lieux du platine quand les faire maintenant coûte moins que d\'y revenir.' : 'Tu devras repasser plus tard aux mêmes endroits pour le reste du platine.'}</p>` : '<p class="mute" style="margin-top:10px">Ce qu\'il te reste pour tes trophées, un coin de la carte après l\'autre, sans repasser deux fois au même endroit.</p>'}
${mode === 'car' && on.has('stunt') && what ? '<p class="mute" style="margin-top:10px">Par la route, les passages sous les ponts et entre les immeubles sont laissés de côté. Choisis l\'hélico pour les faire.</p>' : ''}</details>`;
    return;
  }
  const n = nextI(), left = R.ids.map((id, i) => i).filter(i => !doneStop(R.ids[i]));
  const m = left.reduce((a, i) => a + R.legs[i].m, 0);
  const nx = n < 0 ? -1 : same().h[n];
  const heads = same().h.filter((h, i) => h === i), list = hid() && n >= 0 ? heads.filter(i => hereLeft(R.ids[i]).length) : heads;
  el.innerHTML = `<div class="rh"><h2>${busyR ? 'Calcul en cours' : n < 0 ? 'Trajet terminé' : R.buy ? 'Trajet vêtements' : 'Trajet' + (R.only ? ' : ' + esc(R.only.map(k => RQ[k].t).join(', ')) : R.cat ? ' : ' + esc(R.cat) : '')}</h2><button class="btn" id="newr" type="button">${n < 0 ? 'Nouveau trajet' : 'Arrêter'}</button></div>
<div class="sum"><div><b>${heads.filter(i => hereOf(R.ids[i]).every(full)).length}/${heads.length}</b><span>arrêts faits</span></div><div><b>${dist(m)}</b><span>${R.mode === 'air' ? 'à vol d\'oiseau' : 'de route restante'}</span></div></div>
${old2(n) ? `<div class="oldr"><b>Un meilleur trajet est possible</b><p>${(R.rv || 0) < RV ? 'Celui-ci date d\'avant les nouveaux calculs.' : 'Ton avancée a changé depuis celui-ci.'}</p><button class="btn hot wide" id="fresh" type="button"${busyR ? ' disabled' : ''}>${busyR ? 'Calcul en cours' : 'Le recalculer d\'ici'}</button></div>` : ''}
${n < 0 && R.ids.some(i => !full(i)) ? `<p class="mute" style="margin-top:10px">${(k => k > 1 ? k + ' arrêts passés restent à faire : « Repartir d\'ici » les remet.' : '1 arrêt passé reste à faire : « Repartir d\'ici » le remet.')(heads.filter(i => !hereOf(R.ids[i]).every(full)).length)}</p>` : ''}${R.way ? `<p class="mute" style="margin-top:10px">${R.way.length ? `${R.ids.length - R.way.length} pour tes objectifs, ${R.way.length} ramassé${R.way.length > 1 ? 's' : ''} en chemin pour ne pas y revenir.` : 'Rien d\'autre d\'utile au platine près de ce trajet.'}</p>` : ''}
<ol class="stops">${list.slice(0, shown).map(i => { const id = R.ids[i], p = BY[id], l = R.legs[i], k = KIND[p.k], H = hereOf(id); if (H.length > 1) return `<li class="stop${hereLeft(id).length ? '' : ' done'}"><button type="button" class="go" data-pin="${hereLeft(id)[0] || id}"><span class="n" style="background:${k[1]}">${same().num[i]}</span><span><b>${H.map(x => esc(nom(BY[x]))).join(' + ')}</b><small>${H.length} objectifs ici · ${dist(l.m)}${i === nx ? wayTo(i) : ''}</small></span></button><button type="button" class="tick" data-here="${id}" aria-pressed="${H.every(full)}" aria-label="Tout marquer comme fait">${ico('check')}</button></li>`; return `<li class="stop${doneStop(id) ? ' done' : ''}"><button type="button" class="go" data-pin="${id}"><span class="n" style="background:${k[1]}">${same().num[i]}</span><span><b>${esc(nom(p))}</b><small>${R.way && R.way.includes(id) ? 'En chemin · ' : ''}${GRP[id] ? leftOf(id).length ? leftOf(id).length + ' course' + (leftOf(id).length > 1 ? 's' : '') + ' à faire' : 'Tout est fait' : esc(k[0])} · ${dist(l.m)}${i === nx ? wayTo(i) : ''}</small></span></button><button type="button" class="tick" data-tick="${id}" aria-pressed="${full(id)}" aria-label="Marquer comme fait">${ico('check')}</button></li>`; }).join('')}</ol>
${list.length > shown ? `<button class="btn big" id="more" type="button">Afficher la suite (${list.length - shown})</button>` : ''}${list.length < heads.length || !hid() && heads.some(i => !hereLeft(R.ids[i]).length) ? `<button type="button" class="link" id="hidef2">${hid() ? 'Voir les arrêts faits' : 'Cacher les arrêts faits'}</button>` : ''}
<div class="row" style="margin-top:12px"><button class="btn grow" id="redo" type="button">${ico('route')}Repartir d'ici</button></div>${n < 0 && TN < ALL - 1 ? `<button class="btn hot wide" data-reste="1" type="button" style="margin-top:10px">Trophées restants : ${ALL - 1 - TN}</button>` : ''}<button class="btn wide" id="nums" type="button" style="margin-top:10px">${conf('nums', 0) ? 'Garder seulement les prochains numéros' : 'Voir tous les numéros sur la carte'}</button>
<p class="mute" style="margin-top:12px">Fie-toi au jeu pour les sens uniques.</p>`;
}
/* stand de tir : les médailles d'or se comptent sur place ; l'arrêt se valide seul à la dernière */
const goldRow = p => p.r === 'range' && CNT.range < RQ.range.n ? `<div class="step gold"><span>Médailles d'or</span><button type="button" class="btn sq" data-or="-1" aria-label="Retirer une médaille d'or">${ico('minus')}</button><b>${CNT.range}/${RQ.range.n}</b><button type="button" class="btn sq" data-or="1" aria-label="Ajouter une médaille d'or">${ico('plus')}</button></div>` : '';
/* direction depuis l'arrêt qu'on vient de finir (ou le départ) : la carte ne connaît pas la position, mais celle-là est sûre. Rien si l'arrêt d'avant a été passé */
function wayTo(k) {
  const p = BY[R.ids[k]], at = R.at && R.at[0] === k, a = at ? { x: R.at[1], y: R.at[2] } : k ? BY[R.ids[k - 1]] : { x: R.start[0], y: R.start[1] };
  if (!a || k && !at && !full(R.ids[k - 1]) || tankStop(R.ids, k) || !at && Object.keys(R.skip).some(i => ((S.m['sk:' + i] || [])[1] || 1) > (k ? S.f[R.ids[k - 1]] || 0 : 0)) || Math.hypot(a.x - p.x, a.y - p.y) < 15) return '';
  return ' <b class="dir">' + dirOf(a.x, a.y, p.x, p.y) + '</b>';
}
let fineOpen = false, optOpen = false;
function drawNext() {
  const b = $('nextbar'), i = nextI();
  if (i < 0 || tab !== home0() || sel && hereOf(R.ids[i]).includes(sel) && !wide()) { b.hidden = true; return; } // la fiche ouverte dit déjà tout de cet arrêt
  const p = BY[R.ids[i]], st = stepOf(p), H = hereLeft(p.id), l = R.legs[same().h[i]], multi = H.length > 1, dive = hereOf(p.id).some(x => tankStop(R.ids, R.ids.indexOf(x))) ? tankBtn(H) : '';
  /* fait avant d'avoir la carte : à dire ici aussi, sinon « Fait » ajoute un au total */
  const pile = h => H.some(extra) ? `<span class="dbl">${h}<button type="button" class="mini" data-old="${p.id}">Déjà fait</button></span>` : h;
  b.hidden = false;
  b.innerHTML = multi ? `<button type="button" class="go" data-pin="${p.id}"><span class="nh"><b>${same().num[i]}. <em>${H.length} objectifs ici</em></b><small>${dist(l.m).replace(' ', '\u00a0')}${wayTo(same().h[i])}${LABELS.length ? ' · ' + esc(where(p).a) : ''}</small></span></button><button type="button" class="btn sq" data-find="${p.id}" aria-label="Trouver le point">${ico('aim')}</button>${pile(`<button type="button" class="btn hot" data-here="${p.id}">Tout fait</button>`)}${dive}${hereList(hereOf(p.id), 1)}`
    : `<button type="button" class="go" data-pin="${p.id}"><span class="dot" style="background:${KIND[p.k][1]}">${ico(p.k)}</span><span><b>${same().num[i]}. ${esc(nom(p))}</b><small>${esc(KIND[p.k][0])} · ${dist(l.m).replace(' ', '\u00a0')}${wayTo(same().h[i])}${st ? ` · <b class="fr">${frac(st)}</b>` : ''}${LABELS.length ? '<br>' + esc(where(p).a) : ''}${LINK[p.id] && !TD[LINK[p.id]] ? '<br><b class="fr">Trophée : ' + esc(TR[LINK[p.id]].n) + '</b>' : ''}</small></span></button><button type="button" class="btn sq" data-find="${p.id}" aria-label="Trouver le point">${ico('aim')}</button>${pile(`<button type="button" class="btn hot" data-tick="${p.id}">${leftOf(p.id).length > 1 ? 'Cocher' : 'Fait'}</button>`)}${dive}${goldRow(p)}${(h => h ? `<p class="how${loot(p) ? ' loot' : ''}">${h}</p>` : '')(say(p, hint(p)))}`;
}

/* ---------- suivi ---------- */
/* ce qui est fait disparaît des listes et de la carte ; « Voir les faits » les ramène pour corriger une coche */
const hid = () => conf('hide', 1);
let openReq = '';
const tOpen = { 1: true, n: true };
/* trophées restants, rangés selon ce qu'ils demandent : un seul endroit, plusieurs lieux ou étapes, ou aucun lieu imposé */
const WAY = [['1', 'À un seul endroit', 'Un lieu à rejoindre, et c\'est fait.'], ['n', 'Plusieurs lieux ou étapes', 'Ouvre un trophée pour voir ce qu\'il te reste et le situer sur la carte.'], ['0', 'Sans lieu imposé', 'À faire où tu veux.'], ['h', 'Avec l\'histoire', 'Impossible de les manquer.'], ['ok', 'Déjà obtenus', '']];
const WAY1 = 'andy billy cocktail tank catch capital badluck truth sneak cal arcade bowling best'.split(' '), WAY0 = 'treat gun tenpin retail actions blitz hot'.split(' ');
const wayOf = t => t.c === 'h' ? 'h' : WAY1.includes(t.k) ? '1' : WAY0.includes(t.k) ? '0' : 'n';
/* où faire chaque étape d'un trophée, quand on le sait */
const PLACE = { boxes: { g2: 'garage-002', g3: 'garage-003', g4: 'garage-004', g5: 'garage-005', g6: 'garage-006', g7: 'garage-007', g8: 'garage-008', g9: 'garage-009' }, strangers: { pete: 'public-transport-018', freddie: 'standout-vehicle-165' } };
for (const id in STRAND) if (!PLACE.strangers[STRAND[id]]) PLACE.strangers[STRAND[id]] = id;
/* lieux d'un trophée à cocher un par un : [lieux, titre] */
function spots(t) {
  const q = t.of || t.q && Object.keys(t.q)[0], left = ps => ps.filter(p => !full(p.id) && repOf(p.id) === p.id && useful(p) && !(t.k === 'topfun' && GRP[p.id].ids.some(has)));
  if (t.k === 'pma') return left(REQP.meditation || []);
  if (t.k === 'randy') return left(PINS.filter(p => p.k === 'randy' && !waitOf(p)));
  return ['race', 'drone', 'bret', 'gang', 'range'].includes(q) ? left(REQP[q] || []) : [];
}
function drawTrack() {
  const el = $('t-track'); if (el.hidden) return;
  if (el.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const done = REQ.filter(q => CNT[q.k] >= q.n).length; let c = '';
  const fold = (c, t, p) => { const L = TROPHY.filter(t => c === 'ok' ? TD[t.k] : !TD[t.k] && wayOf(t) === c); return L.length ? `<details class="tg" id="tg-${c}"${tOpen[c] ? ' open' : ''}><summary><span>${t}</span><em>${L.length}</em></summary>${p ? `<p class="mute">${p}</p>` : ''}${L.map(tRow).join('')}</details>` : ''; };
  el.innerHTML = `<h2 class="sec">Progression</h2><div class="big100"><b>${TN}</b><span class="mute">${TN < 2 ? 'trophée' : 'trophées'} sur ${ALL}, platine compris</span></div><div class="bar"><i style="width:${TN / ALL * 100}%"></i></div>
<div class="row" style="margin:14px 0 8px"><button type="button" class="btn grow" data-help="*">${ico('help')}Astuces</button><button type="button" class="btn grow" data-me="1">${ico('check')}Où j'en suis</button></div><p class="mute" id="plat55" style="margin:0 0 12px">${TN === ALL ? 'Platine « C\'est le prix de Vice City ! » obtenu, bravo !' : 'Le 55e est le platine, « C\'est le prix de Vice City ! ». Il se coche seul après les 54 autres.'}</p>` +
    (reached().length ? `<div class="reach"><h3>${reached().length > 1 ? 'Défis sûrement réussis' : 'Défi sûrement réussi'}</h3><p class="mute">D'après tes coches. Vérifie dans Progression, Défis, puis coche.</p>${reached().map(dfRow).join('')}</div>` : '') +
    WAY.map(w => fold(...w)).join('') + `<button type="button" class="link" id="hidef" aria-pressed="${!hid()}">${hid() ? 'Voir les faits' : 'Cacher les faits'}</button>` +
    `<h2 style="margin-top:26px">Liste du 100 %</h2><div class="big100 sm"><b>${pc(TOTAL)} %</b><span class="mute">${done} exigences sur ${REQ.length}</span></div><div class="bar"><i style="width:${TOTAL}%"></i></div>
<p class="mute" style="margin-top:10px">Le platine la demande en entier, avec le trophée « Une longue route ». Total calculé au prorata, le jeu peut arrondir autrement.</p>` +
    (line => { const L = hid() ? REQ.filter(q => CNT[q.k] < q.n) : REQ, F = REQ.filter(q => !L.includes(q)); return L.map(q => line(q, 1)).join('') + (F.length ? `<details class="tg" id="tg-fin"${tOpen.fin ? ' open' : ''}><summary><span>Déjà terminé</span><em>${F.length}</em></summary>${F.map(q => line(q)).join('')}</details>` : ''); })((q, head) => {
      const n = CNT[q.k], ok = n >= q.n, h = head && q.c !== c ? `<h3>${c = q.c}</h3>` : '', u = q.money ? ' $' : q.story ? ' %' : '';
      return `${h}<div class="req${ok ? ' ok' : ''}"><button type="button" data-req="${q.k}" aria-expanded="${openReq === q.k}"><span><b>${esc(q.t)}</b><small>${pct(n, q.n)} % fait</small></span><span class="c">${nf(n)}${u} / ${nf(q.n)}${u}</span><span class="bar"><i style="width:${Math.min(100, n / q.n * 100)}%"></i></span></button>${openReq === q.k ? more(q) : ''}</div>`;
    }) + `<h3>Sauvegarde</h3><p class="mute" id="sync"></p>
<details id="bk"><summary>Copier ou restaurer ma progression</summary><textarea id="bkt" aria-label="Sauvegarde" placeholder="Colle ici ta sauvegarde"></textarea><div class="row" style="margin-top:8px"><button class="btn grow" type="button" id="bkc">${ico('copy')}Copier</button><button class="btn grow" type="button" id="bkr">Restaurer</button></div></details>
<p class="mute" style="margin-top:18px">Projet de fan, sans lien avec Rockstar Games. Lieux et routes : <a href="https://github.com/fbritoferreira/gta6" style="color:inherit">Open GTA 6 Map (fbritoferreira)</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" style="color:inherit">CC BY 4.0</a>, données modifiées. Bâtiments, piscines et pontons : <a href="https://map.gtadb.org" style="color:inherit">GTADB et ses contributeurs</a>, CC BY 4.0, données modifiées. Altitudes de repère : <a href="https://jeanropke.github.io/GTAVIMap/" style="color:inherit">GTAVIMap (jeanropke)</a>. Trophées recoupés entre PowerPyx et ProgressBar, au 27 décembre 2026. Icônes Lucide, carte MapLibre, lecture des photos Tesseract.js (Apache 2.0).</p>`;
  showSync();
}
/* ---------- aide par activité ---------- */
const helpKey = k => typeof HELP[k] === 'string' ? HELP[k] : HELP[k] ? k : '';
const helpOf = p => LINK[p.id] === 'sneak' && !TD.sneak ? 't-sneak' : p.k === 'magazine' && p.r === 'style' ? 'stylemag' : p.k === 'trophy' || p.k === 'randy' || p.k === 'kittylab' || p.k === 'stranger' ? 't-' + trophyOf(p) : p.k in KIND && KIND[p.k][2] !== 'Hors platine' && helpKey(p.k) || helpKey(p.r);
const helpBtn = (k, t, n, at) => k ? `<button type="button" class="btn${t === 'grow' ? ' wide' : ''}" data-help="${k}"${at ? ` data-at="${at}"` : ''}>${ico('help')}${n || 'Comment faire'}</button>` : '';
/* plusieurs objectifs au même endroit : une aide par activité, à son nom */
const known = k => KNOWN[k] ??= BASIC.includes(k) && ((RQ[k] ? CNT[k] >= 3 : 0) || PINS.filter(p => has(p.id) && helpOf(p) === k).length >= 3);
/* geste connu, mais un défi se fait sur place et reste à cocher */
const onSpot = k => CNT.challenge < 70 && (SURPLACE[k] || []).some(d => !val('df:' + d, 0));
const helpsOf = H => { const K = [...new Set(H.map(i => helpOf(BY[i])))].filter(k => k && (!known(k) || onSpot(k))); return K.map(k => helpBtn(k, '', known(k) ? 'Défi à faire ici' : K.length > 1 ? esc(helpT(k)) : '', H.filter(i => FIND[BY[i].k] && BY[i].d && helpOf(BY[i]) === k).join(' '))).join('') + (CNT.animal < RQ.animal.n && H.some(i => FAUNE.some(f => Math.hypot(BY[i].x - f[0], BY[i].y - f[1]) < 150)) ? helpBtn('animal', '', 'Animaux à étudier ici · ' + CNT.animal + '/' + RQ.animal.n, '') : ''); };
/* une ligne de défi, avec sa coche : la même dans Suivi et dans les fiches */
const dfRow = d => `<div class="df"><span><b>${esc(d[1])}</b><small>${esc(d[2])}${d[3] ? ' <i>Difficile, à laisser pour la fin.</i>' : ''}</small></span><button type="button" class="tick" data-df="${d[0]}" aria-pressed="${!!val('df:' + d[0], 0)}" aria-label="${esc(d[1])}, réussi">${ico('check')}</button></div>`;
/* défis que tes coches suffisent sans doute à valider : à confirmer dans le jeu */
const reached = () => DF.filter(d => REACH[d[0]] && REACH[d[0]](CNT) && !val('df:' + d[0], 0));
const helpT = k => HELP[k].t || RQ[k].t;
/* petits objets à trouver : le chemin de celui-ci passe avant la méthode générale */
const FIND = { card: 1, magazine: 1, watch: 1, waink: 1, flamingo: 1, underwater: 1, playlist: 1 };
let helpFrom = null, helpList = false;
function openHelp(k, back, at) {
  const d = $('help'), h = HELP[k], ul = (t, a, tag) => a && a.length ? `<h3>${t}</h3><${tag}>${a.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>` : '';
  if (d.hidden) helpFrom = document.activeElement;
  $('toast').hidden = true;
  helpList = k ? !!back : false;
  const head = t => `<header>${helpList ? `<button type="button" class="btn sq" data-help="*" aria-label="Toutes les aides">${ico('back')}</button>` : ''}<h2 id="helpT" tabindex="-1">${esc(t)}</h2><button type="button" class="btn sq" id="hx" aria-label="Fermer l'aide">${ico('x')}</button></header>`;
  if (!k) {
    const row = x => `<button type="button" class="hit" data-help="${x}" data-back="1"><span class="grow"><b>${esc(helpT(x))}</b></span>${ico('next')}</button>`;
    d.innerHTML = `<div class="in">${head('Méthodes et astuces')}<div class="scroll"><h3>Trophées à faire en plus</h3>${TROPHY.filter(t => t.c === 'x').map(t => row('t-' + t.k)).join('')}${[...new Set(REQ.map(q => q.c))].map(c => `<h3>${c}</h3>` + REQ.filter(q => q.c === c && HELP[q.k]).map(q => row(q.k)).join('') + (c === 'Activités' ? EXTRA.map(row).join('') : '')).join('')}</div></div>`;
  } else {
    const S0 = h.s || h.m, more = [['Pas à pas', h.s && h.m, 'ol'], [h.s && h.m ? 'Astuces' : '', h.a, 'ul']], pad = conf('pad', 'ps') === 'xb' ? 2 : 1, D = HELPDEF[k] ? DF.filter(d => HELPDEF[k].includes(d[0])).sort((a, b) => HELPDEF[k].indexOf(a[0]) - HELPDEF[k].indexOf(b[0])) : [];
    const li = (a, tag) => `<${tag}>${a.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>`, det = more.map(x => x[1] && x[1].length ? (x[0] ? `<h3>${x[0]}</h3>` : '') + li(x[1], x[2]) : '').join('');
    d.innerHTML = `<div class="in">${head(helpT(k))}<div class="scroll">${at ? at.split(' ').map((i, n, L) => `<h3>${L.length > 1 ? esc(BY[i].n) : 'Où la trouver'.replace('la', /^(card|watch|playlist)$/.test(BY[i].k) ? 'la' : 'le')}</h3><p>${esc(BY[i].d)}</p>`).join('') : ''}${ul('Pour débloquer', h.u, 'ul')}<h3>${h.s ? 'Pour que ça compte' : 'Méthode'}</h3>${li(S0, h.s ? 'ul' : 'ol')}${h.b ? `<h3>En bonus</h3>${li(h.b, 'ul')}` : ''}${h.c ? `<div class="pad"><h3>Touches</h3><div class="seg" data-c="pad">${[['ps', 'PS5'], ['xb', 'Xbox']].map((o, i) => `<button type="button" data-v="${o[0]}" data-pad="${k}${at ? '|' + at : ''}" aria-pressed="${i + 1 === pad}">${o[1]}</button>`).join('')}</div></div><table><tbody>${h.c.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[pad])}</td></tr>`).join('')}</tbody></table>` : ''}${D.length ? `<h3>${D.length > 1 ? 'Défis à faire en même temps' : 'Défi à faire en même temps'}</h3>${D.map(dfRow).join('')}` : ''}${det ? `<details class="plus"><summary>En savoir plus</summary>${det}</details>` : ''}</div></div>`;
  }
  d.hidden = false; $('helpT').focus({ preventScroll: true });
}
/* question posée avant de tracer, quand la réponse change les lieux accessibles */
const ASK = {
  ch: ['Où en es-tu dans l\'histoire ?', 'Le tracé ne contiendra que ce qui est accessible à ton avancée.', () => CH.slice(1).map(c => [c[0], c[1]])],
  med: ['Tes méditations sont-elles ouvertes ?', 'Dans le jeu, ouvre la carte et le filtre Exploration. Laquelle de ces deux lignes vois-tu ?', () => [['oui', 'Méditer à travers la Leonida', 'Tout est ouvert'], ['non', 'Apprendre à méditer ensemble', 'La séance du chapitre 1 a été ratée : je la place en premier'], ['?', 'Je ne sais pas', 'Je considère que tout est ouvert']]],
};
let askGo = false;
function ask(k, only) {
  const d = $('help'), [t, s, o] = ASK[k]; askGo = !only; helpFrom = document.activeElement;
  d.innerHTML = `<div class="in"><header><h2 id="helpT" tabindex="-1">${esc(t)}</h2><button type="button" class="btn sq" id="hx" aria-label="Fermer">${ico('x')}</button></header><div class="scroll"><p>${esc(s)}</p>${o().map(x => `<button type="button" class="hit" data-ans="${k}:${x[0]}"><span class="grow"><b>${esc(x[1])}</b>${x[2] ? `<small>${esc(x[2])}</small>` : ''}</span>${ico('next')}</button>`).join('')}</div></div>`;
  d.hidden = false; $('helpT').focus({ preventScroll: true });
}
function closeHelp() { if (!$('help').hidden && $('help').querySelector('.me')) { readMe(); $('help').innerHTML = ''; setTimeout(refresh); } $('help').hidden = true; if (helpFrom && helpFrom.isConnected) helpFrom.focus({ preventScroll: true }); }

/* « Où en es-tu ? » : une partie déjà commencée se note en un seul panneau (chapitre, trophées, totaux). Rien d'obligatoire, rien d'effacé */
const TOT = ['waink', 'flamingo', 'stunt', 'hoop', 'race', 'drone', 'gang', 'smash', 'store', 'bank', 'underwater', 'magazine', 'playlist'];
let meOpen = 0;
function drawMe() {
  const d = $('help'), y = d.querySelector('.scroll') && !d.hidden && d.querySelector('.me') ? d.querySelector('.scroll').scrollTop : 0, ch = String(val('ch', '')), L = TROPHY.filter(t => t.c !== 'h' && t.k !== 'road' && (TD[t.k] || !t.ch || !+ch || t.ch <= +ch));
  d.innerHTML = `<div class="in me"><header><h2 id="helpT" tabindex="-1">Où en es-tu ?</h2><button type="button" class="btn sq" id="hx" aria-label="Fermer">${ico('x')}</button></header><div class="scroll">
<h3>Chapitre</h3><div class="mech">${CH.slice(1).map(c => `<button type="button" data-mech="${c[0]}" aria-pressed="${c[0] === ch}" aria-label="${esc(c[1])}">${c[0] === '6' ? 'Fini' : c[0]}</button>`).join('')}</div>
<div class="meh"><h3>Trophées obtenus</h3><b id="meN"></b></div><button type="button" class="btn wide" id="meCam">${ico('image')}Lire mes photos</button><p class="mute cam" id="meSay" aria-live="polite">Ta liste de trophées, ou Progression, Statistiques, « Progression à 100 % » : quatre photos en descendant, nettes et de près. Rien ne quitte ton téléphone.</p><input type="file" id="meFile" accept="image/*" multiple hidden>${L.map(t => `<button type="button" class="mt" data-met="${t.k}" aria-pressed="${!!TD[t.k]}"><span>${esc(t.n)}</span><i>${ico('check')}</i></button>`).join('')}
<details id="meTot"${meOpen ? ' open' : ''}><summary>Totaux du menu Progression</summary><p class="mute">Le jeu ne dit pas lesquels sont faits. Sur place, touche « Déjà fait ».</p>${TOT.map(k => RQ[k]).map(q => `<label class="mq"><span>${esc(q.t)}</span><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" data-meq="${q.k}" value="${CNT[q.k] || ''}" placeholder="0"><em>/ ${nf(q.n)}</em></label>`).join('')}</details>
</div><div class="mef"><button type="button" class="btn hot big" id="meOk">${R ? 'Terminé' : 'Voir mon trajet'}</button></div></div>`;
  $('meN').textContent = TN + '/' + ALL; d.hidden = false; d.querySelector('.scroll').scrollTop = y;
}
/* photos de la liste des trophées ou du menu Progression : lues ici même, proposées, jamais notées sans accord */
let reading = 0, READ = [];
/* ligne à prendre sur une page : la seule, la somme, les courses gagnées (jamais plus que les essayées) ou « Terminées » */
const PICK = { one: F => F.length ? F[0].n : null, low: F => F.length > 1 ? Math.min(...F.map(f => f.n)) : null, sum: (F, t) => { let s = 0; for (const k of t) { const m = F.filter(f => f.t === k); if (m.length !== 1) return null; s += m[0].n; } return s; }, last: (F, t) => { const m = F.filter(f => t.includes(f.t)); return m.length === 3 ? m[2].n : m.length ? (m.find(f => /entier/.test(f.l)) || {}).n ?? null : null; }, end: F => { const m = F.filter(f => /termin/.test(f.l)); return m.length === 1 ? m[0].n : F.length === 2 || F.length === 3 ? F[1].n : null; } };
const lines = () => LINES.map(([name, k]) => ({ name, k, n: RQ[k].n }));
const pages = () => [...PAGES.map(([n, r, t, how, v]) => ({ n, t: v ? [...t, v] : t, q: [{ r, pick: F => PICK[how || 'one'](F, t) }, ...v ? [{ r: 'vault', pick: F => PICK.one(F.filter(f => f.t === v)) }] : []] })), ...Object.keys(CARDSETS).map(s => ({ n: SETFR[s] || s, set: s, t: [CARDSETS[s]], q: [{ r: 'card', pick: PICK.one }] }))];
/* une rubrique en plusieurs pages (WAiNK, cascades, courses, gangs, braquages) : chaque page est retenue, le total est leur somme */
const pagesOf = r => PAGES.filter(p => r === 'vault' ? p[4] : p[1] === r), partKey = (r, n) => 'sn:p:' + r + ':' + n;
function gains(T) {
  const best = new Map(); for (const t of T) { const k = t.r + (t.whole ? '' : t.page.n), o = best.get(k); if (!o || t.n > o.n) best.set(k, t); }
  const out = [], by = {}; for (const t of best.values()) { if (t.page.set) { if (t.n > setInfo('card', t.page.set).seen) out.push({ name: t.page.n, n: t.n, of: t.page.t[0], put: () => setVal('sn:card:' + t.page.set, t.n) }); } else (by[t.r] = by[t.r] || []).push(t); }
  for (const r in by) {
    const w = by[r].find(t => t.whole); if (w) { const q = RQ[r]; if (w.n > CNT[r]) out.push({ name: q.t, n: w.n, of: q.n, put: () => setCount(q, w.n) }); continue; }
    const q = RQ[r], P = pagesOf(r), L = by[r], many = P.length > 1, sum = P.reduce((a, p) => { const t = L.find(t => t.page.n === p[0]); return a + Math.max(t ? t.n : 0, many ? +val(partKey(r, p[0]), 0) || 0 : 0); }, 0);
    if (sum > CNT[r]) out.push({ name: q.t, n: Math.min(sum, max(q)), of: max(q), put: () => { if (many) for (const t of L) setVal(partKey(r, t.page.n), t.n); setCount(q, sum); } });
    else if (many) for (const t of L) if (t.n > (+val(partKey(r, t.page.n), 0) || 0)) setVal(partKey(r, t.page.n), t.n);
  }
  return out;
}
async function readPics(files) {
  const say = t => { const e = $('meSay'); if (e) e.textContent = t; }, run = ++reading, live = () => run === reading && !$('help').hidden && $('help').querySelector('.me'), s = n => n > 1 ? 's' : ''; if (!files.length) return;
  $('meCam').disabled = true; say('Préparation de la lecture…');
  try {
    if (!window.lirePhotos) await new Promise((ok, no) => { const e = document.createElement('script'); e.src = fi('lire.js'); e.onload = ok; e.onerror = no; document.head.append(e); });
    const got = await lirePhotos(files, TROPHY, (i, n) => say(n > 1 ? `Lecture de la photo ${i} sur ${n}…` : 'Lecture de la photo…'), () => !live(), pages(), lines()); if (!live()) return;
    const T = got.totaux, on = TROPHY.filter(t => got[t.k]), add = on.filter(t => !TD[t.k]), miss = got.rates.length ? (got.rates.length > 3 ? ` ${got.rates.length} lignes pas lues.` : ` Pas lu : ${got.rates.join(', ')}.`) + ' Reprends de plus près.' : ''; READ = gains(T);
    if (!add.length && !READ.length) return say((on.length ? `${on.length} trophée${s(on.length)} lu${s(on.length)}, déjà noté${s(on.length)}.` : T.length ? `${T.length} total${T.length > 1 ? 's' : ''} lu${s(T.length)}, déjà noté${s(T.length)}.`.replace('totals', 'totaux') : miss ? '' : 'Rien n\'a pu être lu. Cadre bien l\'écran, de près et sans reflet.') + miss);
    const box = document.createElement('div'); box.className = 'pic'; box.innerHTML = `<b tabindex="-1">Vérifie, et décoche s'il y a une erreur.</b>${add.map(t => `<button type="button" class="mt" data-pic="${t.k}" aria-pressed="true"><span>${esc(t.n)}</span><i>${ico('check')}</i></button>`).join('')}${READ.map((g, i) => `<button type="button" class="mt" data-num="${i}" aria-pressed="true"><span>${esc(g.name)}</span><em>${nf(g.n)} / ${nf(g.of)}</em><i>${ico('check')}</i></button>`).join('')}<div class="row"><button type="button" class="btn grow" id="picNo">Annuler</button><button type="button" class="btn hot grow" id="picOk">Ajouter</button></div>`;
    say(miss.trim()); $('meSay').after(box); box.scrollIntoView({ block: 'nearest' }); box.firstChild.focus({ preventScroll: true });
  } catch (e) { if (live()) say('La lecture n\'a pas pu démarrer. Vérifie ta connexion, ou touche tes trophées ci-dessous.'); }
  finally { if (live()) $('meCam').disabled = false; }
}
function addPics() {
  const L = [...$('help').querySelectorAll('[data-pic][aria-pressed=true]')].map(e => TR[e.dataset.pic]), N = [...$('help').querySelectorAll('[data-num][aria-pressed=true]')].map(e => READ[+e.dataset.num]), ch = Math.max(0, ...L.filter(t => t.c === 'h').map(t => t.ch || 0));
  if (ch > +val('ch', 0)) setVal('ch', String(ch)); compute(); for (const t of L) if (!TD[t.k]) toggleT(t.k, true);
  for (const g of N) g.put(); READ = []; compute(); WON = null;
  meOpen = $('meTot').open; drawMe(); $('meSay').textContent = [L.length && `${L.length} trophée${L.length > 1 ? 's' : ''}`, N.length && `${N.length} ${N.length > 1 ? 'totaux' : 'total'}`].filter(Boolean).join(' et ') + (L.length + N.length > 1 ? ' ajoutés.' : L.length + N.length ? ' ajouté.' : 'Rien d\'ajouté.');
}
function openMe() { helpFrom = document.activeElement; meOpen = 0; $('toast').hidden = true; $('help').innerHTML = ''; drawMe(); $('helpT').focus({ preventScroll: true }); }
/* les totaux tapés sont pris à la fermeture aussi, clavier ouvert ou non */
function readMe() { if (!$('help').querySelector('.me')) return; for (const e of $('help').querySelectorAll('[data-meq]')) { const q = RQ[e.dataset.meq], n = parseInt(e.value.replace(/\D/g, ''), 10) || 0; if (n !== CNT[q.k]) setCount(q, n); } setVal('neuf', 1); WON = null; }
/* ---------- trophées dans le suivi ---------- */
let openT = '';
const GRADE = ['', ['Or', '#b98a00'], ['Argent', '#74808f'], ['Bronze', '#a8643a']];
function tRow(t) {
  const q = t.q && Object.keys(t.q)[0], n = t.need ? [partsOf(t), t.need] : t.k === 'pma' ? [8 - medPs().filter(isDuo).length, 8] : q ? [CNT[q], t.q[q]] : t.k === 'road' ? [Math.floor(TOTAL), 100] : null, on = !!TD[t.k];
  return `<div class="tro${on ? ' done' : ''}"><button type="button" class="go" data-tro="${t.k}" aria-expanded="${openT === t.k}"><span class="dot" style="background:${GRADE[t.g][1]}" aria-label="${GRADE[t.g][0]}">${ico('trophy')}</span><span><b>${esc(t.n)}</b><small>${esc(t.d)}${t.k === 'pma' && !on ? n[0] < 8 ? ' Puis l\'ascension, au mont Kalaga.' : ' Il reste l\'ascension, au mont Kalaga.' : ''}</small>${n && !on ? `<span class="tp"><span class="bar"><i style="width:${Math.min(100, n[0] / n[1] * 100)}%"></i></span><small>${nf(Math.min(...n))}/${nf(n[1])}</small></span>` : ''}</span></button><button type="button" class="tick" data-got="${t.k}" aria-pressed="${on}" aria-label="Trophée ${esc(t.n)} obtenu">${ico('check')}</button>${openT === t.k ? tMore(t) : ''}</div>`;
}
function tMore(t) {
  const pin = BY['trophy-' + t.k] || t.at && BY[t.at[0]], q = t.q && RQ[t.of || Object.keys(t.q)[0]];
  let h = '<div class="more">';
  if (t.parts) h += `${val('tn:' + t.k, 0) > Object.keys(t.parts).filter(k => val('tp:' + t.k + ':' + k, 0) && !(t.doubt || '').includes(k)).length ? `<p class="mute">Ta console en compte ${val('tn:' + t.k, 0)}, sans dire lesquel${t.k === 'boxes' ? 's' : 'le' + 's'}. Coche ce que tu as déjà.</p>` : ''}<div class="sets">${Object.keys(t.parts).filter(k => !hid() || !val('tp:' + t.k + ':' + k, 0)).map(k => { const at = (PLACE[t.k] || {})[k]; return `<div>${at && BY[at] ? `<button type="button" class="see" data-pin="${at}">${ico('pin')}<span>${esc(t.parts[k])}${t.how && t.how[k] ? `<small>${esc(t.how[k])}</small>` : ''}</span></button>` : `<span>${esc(t.parts[k])}${t.how && t.how[k] ? `<small>${esc(t.how[k])}</small>` : ''}</span>`}<button type="button" class="tick" data-part="${t.k}:${k}" aria-pressed="${!!val('tp:' + t.k + ':' + k, 0)}" aria-label="${esc(t.parts[k])}, fait">${ico('check')}</button></div>`; }).join('')}</div>`;
  if (t.k === 'kenton') h += `<div class="sets">${setsOf('kenton').filter(s => !hid() || !s.ok).map(s => { const p = (SETP.kenton[s.s] || []).find(p => !has(p.id)) || SETP.kenton[s.s][0]; return `<div><button type="button" class="see" data-pin="${p.id}">${ico('pin')}<span>${esc(s.s)}</span></button><em>${s.seen}/${s.tot}</em></div>`; }).join('')}</div>`;
  if (t.k === 'deck' && !TD.deck) h += `<div class="sets">${setsOf('card').filter(s => !hid() || !s.ok).sort((a, b) => (a.tot - a.seen) - (b.tot - b.seen)).map(s => `<div><span>${esc(SETFR[s.s] || s.s)}</span><em>${s.seen}/${s.tot}</em></div>`).join('')}</div>`;
  { const L = TD[t.k] ? [] : spots(t); if (L.length) h += `<p class="mute">${L.length > 1 ? 'Les ' + L.length + ' lieux possibles restants' : 'Le dernier lieu'}. Touche un nom pour le voir sur la carte.</p><div class="sets">${L.map(p => `<div><button type="button" class="see" data-pin="${p.id}">${ico('pin')}<span>${esc(nom(p))}${LABELS.length ? `<small>${esc(where(p).a)}</small>` : ''}</span></button><button type="button" class="tick" data-tick="${p.id}" aria-pressed="false" aria-label="${esc(nom(p))}, fait">${ico('check')}</button></div>`).join('')}</div>`; }
  if (t.c === 'h') h += '<p class="mute">Se coche tout seul quand tu avances ton chapitre dans le Suivi.</p>';
  else if (!t.m) h += `<p class="mute">${t.k === 'master' ? 'Pêche, chasse, golf, tir, billard, basket, jeu vidéo, course et un exemplaire de chaque type de cascade. La liste du 100 % te les fait presque tous faire.' : 'Avance tout seul avec la liste du 100 %. Coche-le si ta console te l\'a déjà donné.'}</p>`;
  h += `<div class="row helps">${t.m ? helpBtn('t-' + t.k, 'grow') : q && HELP[q.k] ? helpBtn(q.k, 'grow') : ''}${t.help ? `<button type="button" class="btn wide" data-help="${t.help}">${ico('fishing')}Pêche</button>` : ''}</div>`;
  if (pin || t.show) h += `<div class="row"><button type="button" class="btn grow" data-where="${t.k}">Voir sur la carte</button></div>`;
  if (q && !q.man && q.k !== 'vault' && !TD[t.k] && REQP[q.k]) h += `<div class="row"><button type="button" class="btn grow" data-show="${q.k}">Voir sur la carte</button><button type="button" class="btn grow" data-trace="${q.k}">Tracer</button></div>`;
  return h + '</div>';
}
function toggleT(k, quiet) {
  const t = TR[k], on = !TD[k], id = 'trophy-' + k;
  if (!on && tAuto(t) && !val('pv:' + k, 0)) return quiet ? undefined : toast('Trophée déduit de ta progression.');
  if (on) prove(t); else { const v = val('pv:' + k, 0); if (v) { setVal('x:' + v[0], v[1]); if (v[2]) setFound(v[2], false); setVal('pv:' + k, 0); } }
  setVal('t:' + k, on ? 1 : 0); if (BY[id] && has(id) !== on) setFound(id, on);
  if (quiet) return compute(); toast(on ? 'Trophée obtenu : ' + t.n : 'Trophée remis à faire'); refresh();
}

let openD = '';
function more(q) {
  const n = CNT[q.k], pins = REQP[q.k] || (q.from && REQP[q.from]);
  let h = `<div class="more"><p class="mute">${q.h ? esc(q.h) + ' ' : ''}Compte pour ${String(q.w).replace('.', ',')} % du total.</p>`;
  if (q.story) h += `<select id="ch2" aria-label="Ton avancée dans l'histoire">${CH.map(c => `<option value="${c[0]}"${c[0] === String(val('ch', '')) ? ' selected' : ''}>${c[1]}</option>`).join('')}</select>`;
  else if (q.sets) h += `<div class="sets">${setsOf(q.k).filter(s => !hid() || !s.ok).map(s => `<div><span>${esc(SETFR[s.s] || s.s)}</span><em>${s.seen}/${s.tot}</em><button type="button" class="tick" data-set="${esc(q.k + ':' + s.s)}" aria-pressed="${s.ok}" aria-label="Marquer la série ${esc(s.s)} complète">${ico('check')}</button></div>`).join('')}</div>`;
  else h += `${q.k === 'challenge' ? '<p class="mute">Coche tes défis ci-dessous, ou règle juste le total. La carte garde le plus grand des deux.</p>' : ''}<div class="step"><button type="button" class="btn sq" data-step="-1" aria-label="Retirer">${ico('minus')}</button><input type="text" inputmode="numeric" id="num" aria-label="${esc(q.t)}" value="${nf(n)}"><button type="button" class="btn sq" data-step="1" aria-label="Ajouter">${ico('plus')}</button></div>${pins && !q.man ? '<p class="mute">Si tu en as déjà fait avant d\'utiliser la carte, règle le total ici.</p>' : ''}`;
  if (q.k === 'challenge') h += `<div class="seg" style="margin:4px 0 6px">${[[0, 'Tous'], [1, 'Restants']].map(o => `<button type="button" data-dleft="${o[0]}" aria-pressed="${+conf('dleft', hid()) === o[0]}">${o[1]}</button>`).join('')}</div>` + Object.keys(DEFIS).map(c => {
    const L = DEFIS[c], f = L.filter(d => val('df:' + d[0], 0)).length, V = +conf('dleft', hid()) ? L.filter(d => !val('df:' + d[0], 0)) : L;
    return `<details class="dfs" data-dcat="${c}"${openD === c ? ' open' : ''}><summary>${c}<em>${f}/10</em></summary>${V.map(dfRow).join('') || '<p class="mute">Tout est fait ici.</p>'}</details>`;
  }).join('');
  if (HELP[q.k]) h += `<div class="row helps">${helpBtn(q.k, 'grow')}${q.k === 'optional' ? `<button type="button" class="btn wide" data-help="fishing">${ico('fishing')}Pêche</button>` : ''}</div>`;
  if (pins) h += `<div class="row"><button type="button" class="btn grow" data-show="${q.k}">Voir sur la carte</button>${n < q.n ? `<button type="button" class="btn grow" data-trace="${q.from || q.k}">Tracer</button>` : ''}</div>`;
  return h + '</div>';
}

/* ---------- tenues ---------- */
const SLOTS = [['Haut ou veste', 'shop'], ['Bas', 'shop'], ['Une pièce', 'shop'], ['Chaussures', 'shoes'], ['Chapeau ou masque', 'hat'], ['Lunettes', 'glasses'], ['Bijou', 'gem'], ['Montre', 'watch2']];
let OF = null, ofErr = false, fitId = '';
const itemKey = o => o[2] + ':' + o[0] + '|' + OF.types[o[1]];
async function loadOutfits() {
  try {
    ofErr = false; const r = await fetch(fi('outfits.json')); if (!r.ok) throw 0;
    OF = await r.json(); OF.by = {}; for (const o of OF.items) OF.by[itemKey(o)] = o;
  } catch (e) { ofErr = true; }
  drawFit();
}
const fits = () => Object.keys(S.m).filter(k => k.startsWith('fit:') && S.m[k][0]).sort((a, b) => a < b ? 1 : -1).map(k => ({ id: k.slice(4), ...S.m[k][0] }));
const fitOf = id => { const v = val('fit:' + id, null); return v && { id, ...v }; };
const saveFit = f => { const { id, ...v } = f; setVal('fit:' + id, v); };
// pièce choisie : [clé du modèle, motif]
function piece(sl, f) {
  const c = f.p[sl], o = c && OF.by[c[0]]; if (!o) return null;
  const v = o[4].find(x => x[0] === c[1]) || o[4][0];
  return { sl, o, v, n: o[0], d: v[0], c: v[1], $: v[2], shops: v[3], pin: o[5], how: o[6], ty: OF.types[o[1]], own: 'own:' + f.w + ':' + c[0] + '|' + v[0] };
}
const pieces = f => SLOTS.map((x, i) => piece(i, f)).filter(Boolean);
const owned = p => !!val(p.own, 0) || !!(p.pin && has(p.pin));
const sw = c => `<span class="sw${c ? '' : ' no'}"${c ? ` style="background:${c}"` : ''}></span>`;
/* silhouette dessinée par nous : un mannequin de couture habillé avec la couleur et la coupe des pièces */
const LONG = /longues|Sweats|Vestes|Blazers/, BARE = /Débardeurs|Sans manches|Bustiers|Dos-nus|Caracos|Corsets|Brassières|Bikinis|Gilets/, CROP = /Crop|Brassières|Bikinis|Corsets/;
function mannequin(f) {
  const P = {}; for (const p of pieces(f)) P[p.sl] = p;
  const fill = p => p.c || 'var(--mute)', st = 'stroke="#2c1231" stroke-opacity=".28" stroke-width="1.2" stroke-linejoin="round"', sk = 'fill="#e6c1aa"';
  const sh = (d, p, x) => `<path d="${d}" fill="${fill(p)}" ${st} ${x || ''}/>`, l = f.w === 'l', w = l ? 3 : 0;
  let h = `<path ${sk} d="M60 14c9 0 14 7 14 16s-6 17-14 17-14-8-14-17 5-16 14-16zM54 44h12v12H54z"/><path ${sk} d="M${40 + w} 58q20-7 ${40 - 2 * w} 0l5 6 8 54q0 6-5 6-4 0-5-5l-8-40-${4 - w * .4} 22 2 24H${46 - w * .3}l2-24-${4 - w * .4}-22-8 40q-1 5-5 5-5 0-5-6l8-54z"/><path ${sk} d="M43 118h34l1 34-3 74H63l-3-80-3 80H45l-3-74z"/>`;
  const hood = hat0 => hat0 && /ski|luchador|hole|gentrif/i.test(hat0.n);
  if (!hood(P[4])) h = (l ? '<path fill="#5a3a2e" d="M60 9c13 0 18 9 17 22-.4 9 2 15 5 20-9 2-13-1-14-6H52c-1 5-5 8-14 6 3-5 5-11 5-20-1-13 4-22 17-22z"/>' : '') + h + (l ? '<path fill="#5a3a2e" d="M45 30c0-13 5-19 15-19s15 6 15 19c-4-3-8-8-10-13-4 6-12 11-20 13z"/>' : '<path fill="#7a5a3c" d="M45 28c-1-12 5-18 15-18s16 6 15 18l-3-7q-12 3-24 0z"/>');
  const T = P[0], B = P[1], O = P[2], K = P[3], hat = P[4];
  if (K) h += /Bottes/.test(K.ty) ? sh('M45 200h12v26q0 4-4 4H41q0-5 4-6zM63 200h12v24q4 1 4 6H67q-4 0-4-4z', K) : sh('M45 219h12v7q0 4-4 4H40q0-6 5-7zM63 219h12v4q5 1 5 7H67q-4 0-4-4z', K);
  if (B) h += /Jupes|Paréos/.test(B.ty) ? sh('M43 114h34l6 44H37z', B) : /Bikinis/.test(B.ty) ? sh('M43 114h34l-1 8-12 10h-8l-12-10z', B) : /Shorts/.test(B.ty) ? sh('M43 114h34l3 48H62l-2-22-2 22H40z', B) : sh(/Leggings/.test(B.ty) ? 'M43 114h34l1 38-3 64H63l-3-70-3 70H45l-3-64z' : 'M43 114h34l3 40-2 66H62l-2-72-2 72H42l-2-66z', B) + (/Jeans|Joggings/.test(B.ty) ? '<path d="M60 116v14M44 119h32" stroke="#fff" stroke-opacity=".35" fill="none"/>' : '');
  const arm = (p, y) => sh(y > 90 ? 'M40 58l-6 7-7 50 9 2 9-42zM80 58l6 7 7 50-9 2-9-42z' : 'M40 58l-7 8-4 24 11 3 4-22zM80 58l7 8 4 24-11 3-4-22z', p);
  if (O) h += /Robes/.test(O.ty) ? sh('M44 57l6 3q10 5 20 0l6-3 2 24-4 14 10 62H36l10-62-4-14z', O) : sh('M45 57l5 6q10 6 20 0l5-6 2 24-2 34-11 16h-8l-11-16-2-34z', O);
  if (T) {
    if (!BARE.test(T.ty)) h += arm(T, LONG.test(T.ty) ? 116 : 90);
    h += CROP.test(T.ty) ? (/Brassières|Bikinis/.test(T.ty) ? sh('M45 60l5 6q10 6 20 0l5-6 1 22q-16 5-32 0z', T) : sh('M41 58q9-4 11-4 8 6 16 0 2 0 11 4l-2 38q-17 4-34 0z', T)) : sh('M41 58q9-4 11-4 8 6 16 0 2 0 11 4l-1 26 2 36q-20 5-40 0l2-36z', T);
    if (/Vestes|Blazers|capuche|Chemises/.test(T.ty)) h += '<path d="M60 58v63" stroke="#fff" stroke-opacity=".5" stroke-width="1.4"/>';
    if (/capuche/.test(T.ty)) h += sh('M47 55q13 14 26 0l-3-6q-10 8-20 0z', T);
    if (/Maillots de sport/.test(T.ty)) h += '<path d="M54 74h12l-6 22" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3"/>';
  }
  if (P[6]) h += /Bracelet/.test(P[6].n) ? sh('M83 108l9-2 1 5-9 2z', P[6]) : `<path d="M50 55q10 18 20 0" fill="none" stroke="${fill(P[6])}" stroke-width="2.4"/><circle cx="60" cy="66" r="3" fill="${fill(P[6])}" ${st}/>`;
  if (P[7]) h += sh('M27 107l9 2-1 6-9-2z', P[7]);
  if (hat && /mask|masque|bandana|balaclava|cagoule/i.test(hat.n)) h += /ski|luchador|hole|gentrif/i.test(hat.n) ? sh('M60 12c11 0 16 8 16 18s-7 19-16 19-16-9-16-19 5-18 16-18z', hat) + '<path d="M51 27h7M62 27h7" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' : sh('M46 31q14 5 28 0-1 13-14 17-13-4-14-17z', hat);
  else if (hat) h += /headband|sweatband/i.test(hat.n) ? sh('M45 21q15-5 30 0v5q-15-5-30 0z', hat) : /cap\b|casquette|visor/i.test(hat.n) ? sh('M45 24q0-14 15-14t15 14q10 1 13 5-22-1-43-2z', hat) : /beanie|bonnet/i.test(hat.n) ? sh('M44 26q0-18 16-18t16 18z', hat) : sh('M36 25q4-3 11-3 0-14 13-14t13 14q7 0 11 3-24 7-48 0z', hat);
  if (P[5]) h += `<path d="M47 27h26" stroke="${fill(P[5])}" stroke-width="2"/><rect x="48" y="25" width="10" height="7" rx="3" fill="${fill(P[5])}" ${st}/><rect x="62" y="25" width="10" height="7" rx="3" fill="${fill(P[5])}" ${st}/>`;
  return `<svg class="man" viewBox="14 4 92 230" role="img" aria-label="Aperçu de la tenue">${h}</svg>`;
}
/* regroupe les pièces manquantes par enseigne, avec le moins d'arrêts possible */
function shopping(f) {
  let left = pieces(f).filter(p => !owned(p)); const G = [];
  for (const p of left) if (!p.shops.length) G.push({ n: p.pin ? BY[p.pin].n : 'À débloquer', pins: p.pin ? [p.pin] : [], how: p.how || (p.v[4] === 1 ? 'Dans la garde-robe au début de l\'exploration libre, au chapitre 1.' : ''), ps: [p] });
  left = left.filter(p => p.shops.length);
  while (left.length) {
    const c = {}; for (const p of left) for (const s of p.shops) c[s] = (c[s] || 0) + 1;
    const far = i => { const n = near(OF.shops[i][1]), o = startPoint(); return n ? Math.hypot(BY[n].x - o.x, BY[n].y - o.y) : 1e9; }, s = +Object.keys(c).reduce((a, b) => c[b] > c[a] || c[b] === c[a] && far(b) < far(a) ? b : a), ps = left.filter(p => p.shops.includes(s));
    G.push({ n: OF.shops[s][0], pins: OF.shops[s][1], ps }); left = left.filter(p => !ps.includes(p));
  }
  return G;
}
const near = ids => { const s = startPoint(); return ids.slice().sort((a, b) => Math.hypot(BY[a].x - s.x, BY[a].y - s.y) - Math.hypot(BY[b].x - s.x, BY[b].y - s.y))[0]; };
function drawFit() {
  const el = $('t-fit'); if (el.hidden) return;
  if (!OF) {
    el.innerHTML = `<h2>Tes tenues</h2><p class="mute">${ofErr ? 'Le catalogue n\'a pas pu se charger. Vérifie ta connexion.' : 'Chargement du catalogue'}</p>${ofErr ? '<button type="button" class="btn wide" id="ofretry">Réessayer</button>' : ''}`;
    if (!ofErr) loadOutfits(); return;
  }
  if (el.contains(document.activeElement) && document.activeElement.id === 'fitn') return;
  const f = fitId && fitOf(fitId);
  if (!f) {
    fitId = ''; const L = fits();
    el.innerHTML = `<h2>Tes tenues</h2>${L.length ? '' : `<p class="mute">Compose une tenue avec les ${nf(OF.items.length)} pièces recensées, puis trace le chemin pour aller les chercher.</p>`}<div class="row"><button type="button" class="btn hot grow" id="fitnew">${ico('plus')}Nouvelle tenue</button><button type="button" class="btn grow" id="fitrnd">${ico('dice')}Au hasard</button></div>
<div class="fits">${L.map(f => { const P = pieces(f), n = P.filter(owned).length; return `<button type="button" class="fitc" data-fit="${f.id}">${mannequin(f)}<b>${esc(f.n)}</b><small>${f.w === 'l' ? 'Lucia' : 'Jason'}${P.length ? `, ${n}/${P.length} pièce${P.length > 1 ? 's' : ''}` : ''}</small></button>`; }).join('')}</div>`;
    return;
  }
  const P = pieces(f), G = shopping(f), miss = P.filter(p => !owned(p)), cost = miss.reduce((a, p) => a + p.$, 0), unk = miss.some(p => p.shops.length && !p.$);
  el.innerHTML = `<div class="fhead"><button type="button" class="btn sq" id="fitback" aria-label="Toutes les tenues">${ico('back')}</button><input type="text" id="fitn" aria-label="Nom de la tenue" maxlength="40" value="${esc(f.n)}"><button type="button" class="btn sq" id="fitdel" aria-label="Supprimer la tenue">${ico('trash')}</button></div>
<div class="seg">${[['j', 'Jason'], ['l', 'Lucia']].map(o => `<button type="button" data-who="${o[0]}" aria-pressed="${f.w === o[0]}">${o[1]}</button>`).join('')}</div>
<div class="dress"><div class="stage">${mannequin(f)}</div><div>${SLOTS.map((s, i) => { const p = piece(i, f); return `<button type="button" class="slot" data-slot="${i}">${p ? sw(p.c) : `<span class="mute">${ico(s[1])}</span>`}<span>${p ? `<small>${s[0]}</small><b>${esc(p.n)}</b>` : `<b>${s[0]}</b><small class="add">Choisir</small>`}</span></button>`; }).join('')}</div></div>
${P.length ? `<h3>${miss.length ? 'Où trouver les pièces' : 'Tenue complète'}</h3>${miss.length ? `<p class="mute">Il te manque ${miss.length} pièce${miss.length > 1 ? 's' : ''}${cost ? ', environ ' + nf(cost) + ' $' : ''}${unk ? ', sans compter les prix inconnus' : ''}.</p>${G.some(g => g.pins.length) ? `<button type="button" class="btn hot big" id="fitgo" style="margin:4px 0 14px"${roadsData ? '' : ' disabled'}>${ico('route')}Tracer vers les magasins</button>` : ''}` : ''}` +
    G.map(g => { const id = g.pins.length && near(g.pins); return `<div class="buy">${id ? `<button type="button" class="go" data-pin="${id}"><span class="dot" style="background:${KIND[BY[id].k][1]}">${ico(BY[id].k)}</span><span><b>${esc(g.n)}</b><small>${g.pins.length > 1 ? g.pins.length + ' magasins, le plus proche du départ : ' + esc(BY[id].n.split(' - ')[1] || BY[id].n) : esc(BY[id].d || 'Voir sur la carte')}${BY[id].fl & 8 && !/Ultimate/.test(BY[id].d || '') ? '. Ultimate Edition' : ''}</small></span></button>` : `<b>${esc(g.n)}</b><small>${esc(g.how || 'Lieu inconnu pour le moment.')}</small>`}${g.ps.map(ownRow).join('')}</div>`; }).join('') +
    (P.length > miss.length && miss.length ? `<h3>Déjà dans ta garde-robe</h3>` : '') + P.filter(owned).map(ownRow).join('') : '<p class="mute" style="margin-top:14px">Touche une ligne pour choisir ta première pièce.</p>'}
<p class="mute" style="margin-top:18px">Noms de la version anglaise du jeu. Les prix varient selon les remises, et le catalogue des guides n'est pas complet. Pièces recoupées avec Game8 et NiaMeowDB.</p>`;
}
const ownRow = p => `<div class="own${owned(p) ? ' done' : ''}">${sw(p.c)}<span>${esc(p.n)}<small class="mute" style="display:block;font-size:14px">${[esc(p.d), p.$ ? nf(p.$) + ' $' : p.shops.length ? 'prix inconnu' : ''].filter(Boolean).join(', ')}</small></span><button type="button" class="tick" data-own="${p.sl}" aria-pressed="${owned(p)}" aria-label="${esc(p.n)}, je l'ai">${ico('check')}</button></div>`;
async function goTo(id) {
  if (busyR || !roadsData) return; const p = BY[id], old = R;
  let st = startPoint(); if (R) { let l = null; R.ids.forEach(i => { if (full(i) && i !== id && (!l || S.f[i] > S.f[l])) l = i; }); if (l) st = BY[l]; }
  const mode = conf('mode', 'car'); busyR = true; const tok = ++routeN;
  try {
    const r = await solve({ start: [st.x, st.y], mode, cand: [{ id, x: p.x, y: p.y, s: 0, v: 1, q: 'go', w: 1, g: '' }], quotas: { go: 1 }, budget: 0 });
    if (tok === routeN && r.ids.length) {
      if (has(id)) setFound(id, false);
      const keep = old && (old.prev || old), live = keep && !keep.buy && keep.ids.some(i => !full(i) && !(keep.skip || {})[i] && i !== id);
      R = { rv: RV, z: 1, ids: r.ids, legs: r.legs, mode, start: [st.x, st.y, st.n], skip: {}, ...(live ? { prev: keep } : {}), ...(tab === 'fit' ? { tb: 1 } : {}) };
      saveRoute(); busyR = false; closeCard(); go('route'); if (!wide()) pos('peek'); map.stop(); fitRoute();
      return toast('Trajet depuis ' + st.n, old ? () => { R = old; saveRoute(); refresh(); fitRoute(); } : null);
    }
    toast('Aucun chemin trouvé vers ce lieu.');
  } catch (e) { toast('Le calcul a échoué. Réessaie.'); }
  busyR = false; refresh();
}
async function traceFit() {
  const f = fitOf(fitId); if (!f || busyR || !roadsData) return;
  const G = shopping(f).filter(g => g.pins.length), st = startPoint(), mode = conf('mode', 'car'), C = [], Q = {}, own = {};
  G.forEach((g, i) => { Q['g' + i] = 1; for (const id of g.pins) { const p = BY[id]; own[id] = (own[id] || []).concat(g.ps.map(x => x.own)); C.push({ id, x: p.x, y: p.y, s: 240, v: 1, q: 'g' + i, w: 1, g: '' }); } });
  busyR = true; const tok = ++routeN, b = $('fitgo'); if (b) { b.disabled = true; b.textContent = 'Calcul en cours'; }
  try {
    const r = await solve({ start: [st.x, st.y], mode, cand: C, quotas: Q, budget: 0 });
    if (tok === routeN && r.ids.length) {
      for (const id of r.ids) if (has(id)) setFound(id, false);
      const keep = R && (R.buy || R.tb ? R.prev : R), live = keep && keep.ids.some(i => !full(i) && !(keep.skip || {})[i]);
      R = { rv: RV, z: 1, ids: r.ids, legs: r.legs, mode, start: [st.x, st.y, st.n], skip: {}, ...(live ? { prev: keep.prev || keep } : {}), fit: fitId, buy: Object.fromEntries(r.ids.map(i => [i, own[i]])) };
      shown = SHOWN; saveRoute(); busyR = false; go('route'); fitRoute(); if (!wide()) pos('mid'); return;
    }
    toast('Aucun chemin trouvé vers ces magasins.');
  } catch (e) { toast('Le calcul a échoué. Réessaie.'); }
  busyR = false; refresh();
}
function randomFit() {
  const w = Math.random() < .5 ? 'j' : 'l', any = a => a[Math.floor(Math.random() * a.length)], ch = +val('ch', 0), p = {};
  const pool = i => OF.items.filter(o => o[2] === i && !(w === 'j' && o[3]) && o[4].some(v => v[1] && v[2] && v[2] < 400));
  const base = any(['Noir', 'Blanc', 'Bleu', 'Marron', 'Gris']), acc = any(['Rouge', 'Rose', 'Vert', 'Jaune', 'Bleu', 'Violet', 'Orange']);
  const put = (i, fam) => { const L = pool(i), V = L.filter(o => o[4].some(v => family(v[1]) === fam && v[2])), o = any(V.length ? V : L), vs = o[4].filter(v => v[1] && v[2] && (!V.length || family(v[1]) === fam)); p[i] = [itemKey(o), any(vs)[0]]; };
  if (w === 'l' && Math.random() < .3) put(2, acc); else { put(0, acc); put(1, base); }
  put(3, base); if (Math.random() < .6) put(4, any([base, acc])); if (Math.random() < .6) put(5, base);
  newFit({ n: 'Tenue surprise', w, p });
}
function newFit(v) { const id = now().toString(36); saveFit({ id, ...v }); fitId = id; drawFit(); $('body').scrollTop = 0; if (!wide()) pos('full'); }
/* choix d'une pièce */
const FAM = [['Noir', '#26242b'], ['Gris', '#9a9ca3'], ['Blanc', '#f7f6f2'], ['Marron', '#7a5236'], ['Rouge', '#cf2f38'], ['Orange', '#ee7d2b'], ['Jaune', '#f0c92f'], ['Vert', '#3f9150'], ['Bleu', '#3f73c4'], ['Violet', '#7d4bb0'], ['Rose', '#ee7fae']];
function family(c) {
  if (!c) return ''; const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (l < .19 && s < .3) return 'Noir'; if (l > .84 && s < .75) return 'Blanc'; if (s < .13) return l < .3 ? 'Noir' : 'Gris';
  let h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
  if (h >= 12 && h < 50 && (l < .5 && s < .62 || s < .5)) return 'Marron';
  if (h < 14 || h >= 345) return l > .62 ? 'Rose' : 'Rouge'; if (h < 38) return 'Orange'; if (h < 65) return 'Jaune'; if (h < 172) return 'Vert'; if (h < 255) return 'Bleu'; if (h < 292) return 'Violet'; return h > 325 && l < .36 ? 'Rouge' : 'Rose';
}
let PK = null;
function openPicker(sl) {
  PK = { sl, q: '', fam: '', ty: '', so: 'n', open: '', n: 40, from: document.activeElement };
  const d = $('picker'), f = fitOf(fitId), T = [...new Set(OF.items.filter(o => o[2] === sl && !(f.w === 'j' && o[3])).map(o => o[1]))].sort((a, b) => OF.types[a].localeCompare(OF.types[b]));
  d.innerHTML = `<div class="in"><header><h2 id="pickT" tabindex="-1">${SLOTS[sl][0]}</h2>${f.p[sl] ? `<button type="button" class="btn" id="pkdel">Retirer</button>` : ''}<button type="button" class="btn sq" id="pkx" aria-label="Fermer">${ico('x')}</button></header>
<div class="tools"><input type="search" id="pkq" autocomplete="off" autocorrect="off" enterkeyhint="search" placeholder="Nom, marque, motif" aria-label="Rechercher une pièce"><div class="cols" role="group" aria-label="Couleur">${FAM.map(c => `<button type="button" data-fam="${c[0]}" aria-pressed="false" aria-label="${c[0]}">${sw(c[1])}</button>`).join('')}</div>
<div class="row"><select id="pkt" aria-label="Type">${`<option value="">Tous les types</option>` + T.map(t => `<option value="${t}">${esc(OF.types[t])}</option>`).join('')}</select><select id="pks" aria-label="Tri"><option value="n">De A à Z</option><option value="p">Moins cher</option></select></div></div><div class="scroll" id="pkl"></div></div>`;
  d.hidden = false; $('pickT').focus({ preventScroll: true }); drawPicker();
}
function drawPicker() {
  const f = fitOf(fitId), w = fold(PK.q).split(/\s+/).filter(Boolean), L = [];
  OF.items.forEach((o, i) => {
    if (o[2] !== PK.sl || f.w === 'j' && o[3] || PK.ty !== '' && o[1] !== +PK.ty) return;
    if (!o.s) o.s = o[4].map(v => fold(o[0] + ' ' + OF.types[o[1]] + ' ' + v[0] + ' ' + v[3].map(s => OF.shops[s][0]).join(' ')));
    const V = o[4].filter((v, j) => (!PK.fam || family(v[1]) === PK.fam) && w.every(x => o.s[j].includes(x)));
    if (V.length) L.push({ i, o, V, m: Math.min(...V.map(v => v[2] || 1e9)) });
  });
  if (PK.so === 'p') L.sort((a, b) => a.m - b.m); else L.sort((a, b) => a.o[0].localeCompare(b.o[0]));
  const at = v => v[3].length ? OF.shops[v[3][0]][0] + (v[3].length > 1 ? ' et ' + (v[3].length - 1) + ' autre' + (v[3].length > 2 ? 's' : '') : '') : v[4] === 2 ? 'Pièce unique' : 'Offerte au début du jeu';
  $('pkl').innerHTML = `<p class="mute" style="margin:12px 0 8px">${nf(L.length)} pièce${L.length > 1 ? 's' : ''}</p>` + L.slice(0, PK.n).map(({ i, o, V, m }) => `<div class="pc"><button type="button" data-item="${i}"${V.length > 1 ? ` aria-expanded="${PK.open === i}"` : ''}><span class="pile">${V.slice(0, 2).map(v => sw(v[1])).join('')}</span><span><b>${esc(o[0])}</b><small>${esc(OF.types[o[1]])}${m < 1e9 ? ', ' + (V.length > 1 ? 'dès ' : '') + nf(m) + ' $' : ''}, ${V.length > 1 ? V.length + ' motifs' : esc(at(V[0]))}</small></span></button>${PK.open === i ? `<div class="vars">${V.map(v => `<button type="button" data-item="${i}" data-var="${o[4].indexOf(v)}">${sw(v[1])}<span>${esc(v[0] || 'Unique')}<small>${esc(at(v))}</small></span><em>${v[2] ? nf(v[2]) + ' $' : ''}</em></button>`).join('')}</div>` : ''}</div>`).join('') + (L.length > PK.n ? `<button type="button" class="btn big" id="pkm">Afficher la suite (${L.length - PK.n})</button>` : '') + (L.length ? '' : '<p class="mute">Rien ne correspond. Enlève la couleur ou raccourcis ta recherche.</p>');
}
function choose(o, v) {
  const f = fitOf(fitId), p = { ...f.p }; p[PK.sl] = [itemKey(o), v[0]];
  if (PK.sl === 2) { delete p[0]; delete p[1]; } else if (PK.sl < 2) delete p[2];
  f.p = p; saveFit(f); closePicker(); drawFit();
}
function closePicker() { $('picker').hidden = true; const s = PK && document.querySelector(`[data-slot="${PK.sl}"]`); PK = null; if (s) s.focus({ preventScroll: true }); }

/* ---------- onglet carte ---------- */
/* tous les points du jeu, filtrés par catégorie. c:mk = types choisis, vide au départ = tout ; c:mp = seulement ce qui sert au platine */
const CATS = [['Armes', 'ammu weapon'], ['Magasins', 'store shop shoes salon tattoo clothing'], ['Bijouteries', 'smash'], ['Banques', 'bank payday towatm'], ['Gangs', 'gang fence'], ['Trophées', 'trophy stranger randy kittylab mission'], ['Objets', 'card flamingo waink magazine bookswap watch playlist'], ['Sous l\'eau', 'underwater treasure doubloon'], ['Activités', 'hoop meditation race medal drone range arcade pool golf bret fishing gym'], ['Cascades', 'stunt bridge knife basejump'], ['Véhicules', 'vehicle mod spray gas'], ['Butin', 'loot safe package scoop meteorite'], ['Curiosités', 'streetart mural bottle easteregg'], ['Services', 'safehouse hospital heli marina']].map(c => [c[0], c[1].split(' ')]);
let FOC = null, mFine = false; // FOC : affichage demandé depuis le Suivi, sans toucher aux filtres gardés
const mapOn = () => FOC ? FOC.k : conf('mk', null) || Object.keys(KIND);
const setMap = a => { FOC = null; setConf('mk', a); refresh(); };
const layersOn = () => tab === 'map' ? mapOn() : Object.keys(KIND).filter(k => KIND[k][2] !== 'Hors platine' && !isRep(k)).concat(REPS);
let query = '', KC = {};
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'‘`´-]/g, ' ');
/* autres mots pour un même type de lieu */
const ALIAS = { ammu: 'armurerie magasin d armes gun shop weapon', shop: 'magasin de vetements clothes clothing fringues habits', shoes: 'magasin de chaussures', salon: 'coiffeur barbier hair', tattoo: 'tatoueur tatouage', spray: 'garage reparation peinture police', gas: 'essence station service pompe', towatm: 'dab distributeur atm', hospital: 'hopital', store: 'superette epicerie magasin fast food restaurant braquage', bank: 'banque braquage', flamingo: 'flamand rose cocaine', card: 'carte a collectionner', safehouse: 'planque maison', heli: 'helicoptere avion aeroport', marina: 'bateau port', stunt: 'rampe cascade', bridge: 'pont cascade', knife: 'vol tranche cascade', basejump: 'parachute saut' };
/* résultats : nom, type et quartier d'abord, puis le plus proche du dernier arrêt fait, sinon du départ */
function search(txt) {
  let o = startPoint(); if (R) { let l = null; R.ids.forEach(i => { if (full(i) && (!l || S.f[i] > S.f[l])) l = i; }); if (l) o = BY[l]; }
  const w = fold(txt).split(/\s+/).filter(x => x.length > 1 || /\d/.test(x)), one = w.join('');
  for (const p of PINS) if (!p.s || !p.sz && LABELS.length) { p.sz = LABELS.length > 0; p.s1 = ' ' + fold([p.n, p.al || '', KIND[p.k][0], p.k === 'smash' ? p.fl & 2 ? 'bijouterie bijoux' : 'preteur sur gages' : ALIAS[p.k] || '', p.sz ? where(p).a : ''].join(' ')); p.s2 = p.s1.replace(/ /g, ''); p.s = p.s1 + ' ' + fold(p.d); }
  const sing = x => x.length > 4 ? x.replace(/[sx]$/, '') : x, W = w.map(sing), hit = f => PINS.map(p => [f(p), p]).filter(h => h[0]);
  let H = W.length ? hit(p => W.every(x => p.s1.includes(' ' + x)) ? 3 : W.every(x => p.s1.includes(x)) ? 2 : W.every(x => p.s.includes(x)) ? 1 : 0) : [];
  if (one.length > 3 && !H.some(h => h[0] > 1)) { const T = hit(p => p.s2.includes(one) ? 2 : 0), on = new Set(T.map(h => h[1])); H = T.concat(H.filter(h => !on.has(h[1]))); }
  return H.map(([r, p]) => ({ p, r: r - (KIND[p.k][2] === 'Hors platine' ? .5 : 0), d: Math.hypot(p.x - o.x, p.y - o.y) })).sort((a, b) => b.r - a.r || a.d - b.d);
}
/* part faite : lieux cochés, plus ce que le compteur du jeu a en trop (on ne sait pas lesquels) */
const pct = (f, n) => !f || !n ? 0 : f >= n ? 100 : Math.max(1, Math.floor(f / n * 100));
function tally() {
  const V = {}, U = {};
  for (const p of PINS) if (inMap(p)) { const v = V[p.k] = V[p.k] || [0, 0]; v[1]++; if (has(p.id)) v[0]++; else if (p.r && !isRep(p.k)) { const u = U[p.r] = U[p.r] || {}; u[p.k] = (u[p.k] || 0) + 1; } }
  if (V.card) for (const s of setsOf('card')) V.card[0] += s.seen - s.got;
  for (const r in U) { const q = RQ[r]; if (!q || q.story || q.man || q.sets || q.from || r === 'challenge') continue; let x = Math.max(0, +val('x:' + r, 0) || 0); for (const k in U[r]) { const n = Math.min(x, U[r][k]); V[k][0] += n; x -= n; } }
  return V;
}
const sumOf = (V, K) => K.reduce((a, k) => V[k] && !isRep(k) ? [a[0] + V[k][0], a[1] + V[k][1]] : a, [0, 0]);
const dot = k => isRep(k) ? `<span class="dot rep" style="color:${KIND[k][1]}">${ico(k)}</span>` : `<span class="dot" style="background:${KIND[k][1]}">${ico(k)}</span>`;
function drawMapTab() {
  drawFlt();
  const el = $('t-map'); if (el.hidden) return;
  if (!$('q')) {
    el.innerHTML = `<label class="f" for="q" style="margin-top:0">Rechercher</label><input id="q" type="search" autocomplete="off" autocorrect="off" enterkeyhint="search" placeholder="Nom, type, indice"><div id="res"></div>`;
    $('q').value = query;
  }
  const on = new Set(layersOn());
  if (query.trim().length > 1) {
    const hits = search(query);
    $('res').innerHTML = (hits.length ? hits.slice(0, 60).map(({ p, d }) => `<button type="button" class="hit" data-pin="${p.id}">${dot(p.k)}<span><b>${esc(p.n)}</b><small>${esc(LABELS.length && where(p).a || KIND[p.k][0])} · ${dist(d)}${has(p.id) ? ', fait' : ''}</small></span></button>`).join('') + (hits.length > 60 ? '<p class="mute">Précise ta recherche pour voir la suite.</p>' : '') : '<p class="mute" style="margin-top:12px">Aucun lieu trouvé. Essaie un mot plus court.</p>');
    return;
  }
  const mk = conf('mk', null), V = tally(), [F, N] = sumOf(V, mapOn()), em = K => { const [f, n] = sumOf(V, K); return n ? ` <em>${pct(f, n)} %</em>` : ''; };
  let h = FOC ? `<button type="button" class="btn wide" id="focx" style="margin-top:12px">${ico('x')}${esc(FOC.t)}</button>` : '';
  if (N) h += `<div class="big100 sm" id="mpct"><b>${pct(F, N)} %</b><span class="mute">fait, ${nf(F)} sur ${nf(N)}</span></div><div class="bar"><i style="width:${F / N * 100}%"></i></div>`;
  h += `<div class="cats"><button type="button" data-mall="1" aria-pressed="${!FOC && !mk}">Tout</button>${CATS.map((c, i) => { const n = c[1].filter(k => mk && mk.includes(k)).length; return `<button type="button" data-cat="${i}" aria-pressed="${!FOC && n ? n === c[1].length ? 'true' : 'mixed' : 'false'}">${dot(c[1][0])}<span>${c[0]}${em(c[1])}</span></button>`; }).join('')}<button type="button" data-mall="0" aria-pressed="${!FOC && !!mk && !mk.length}">Rien</button></div>
<button type="button" class="kind" id="mplat" aria-pressed="${!!conf('mp', 0)}"><span>Seulement ce qui sert au platine</span></button>
<details id="mfine"${mFine ? ' open' : ''}><summary>Choisir type par type</summary>` + CATS.map(c => { const K = c[1].filter(k => V[k]); return K.length ? `<h3>${c[0]}</h3>` + K.map(k => { const [f, n] = V[k]; return `<button type="button" class="kind" data-k="${k}" aria-pressed="${on.has(k)}">${dot(k)}<span>${esc(KIND[k][0])}</span><em>${isRep(k) ? n : `${f}/${n}<b>${pct(f, n)} %</b>`}</em></button>`; }).join('') : ''; }).join('') + '</details>';
  $('res').innerHTML = h;
}
function drawFlt() { const mk = conf('mk', null), n = FOC ? 1 : mk ? CATS.filter(c => c[1].some(k => mk.includes(k))).length : 0; $('fltBtn').innerHTML = ico('filter') + (FOC ? esc(FOC.t) : 'Filtres') + (n && !FOC ? ` <em>${n}</em>` : mk && !FOC ? ' <em>0</em>' : ''); }

/* ---------- fiche d'un lieu ---------- */
/* ---------- où c'est, en clair ---------- */
let MARKS = [], ZONES = [], OV = '';
function setPlaces(b) {
  LABELS = b.labels; MARKS = b.marks; ZONES = b.zones;
  /* vue d'ensemble : l'île en miniature, dessinée une seule fois */
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 168; c.height = 253; x.fillStyle = MAPC.water; x.fillRect(0, 0, 168, 253);
  const k = 168 / (OVB[2] - OVB[0]), dr = (a, col) => { x.fillStyle = col; x.beginPath(); for (const p of a) for (const r of p) { let u = -9, v = -9; for (let i = 0; i < r.length; i += 2) { const a = (r[i] * 2 - OVB[0]) * k, b = (r[i + 1] * 2 - OVB[1]) * k; if (i && Math.abs(a - u) + Math.abs(b - v) < .4) continue; x[i ? 'lineTo' : 'moveTo'](a, b); u = a; v = b; } x.closePath(); } x.fill('evenodd'); };
  dr(b.land, MAPC.land); dr(b.sand, MAPC.sand); dr(b.urban, '#eceaf4'); OV = c.toDataURL();
}
const OVB = [225 * 32, 235 * 32, 600 * 32, 800 * 32];
const DIR = ["à l'est", 'au sud-est', 'au sud', 'au sud-ouest', "à l'ouest", 'au nord-ouest', 'au nord', 'au nord-est'];
const dirOf = (a, b, x, y) => DIR[(Math.round(Math.atan2(y - b, x - a) / (Math.PI / 4)) + 8) % 8];
const deLa = n => n.startsWith('le ') ? 'du ' + n.slice(3) : n.startsWith('les ') ? 'des ' + n.slice(4) : /^[AEIOUÉÈH]/.test(n) ? "d'" + n : 'de ' + n;
const inRing = (r, x, y) => { let k = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) k = !k; return k; };
function where(p) {
  if (p.wh || !LABELS.length) return p.wh || { a: '', b: '' };
  const z = ZONES.find(z => z[1].reduce((k, r) => k !== inRing(r, p.x, p.y), false)), near = (L, f) => L.reduce((m, l) => { const d = Math.hypot(f(l)[0] - p.x, f(l)[1] - p.y); return d < m.d ? { d, l } : m; }, { d: 1e9 });
  const XY = l => [l[1] * 32 / 16, l[2] * 32 / 16], q = near(LABELS.filter(l => l[3] === 2 && !/County/.test(l[0]) || l[3] === 1 && !ZONES.some(o => o[0] === l[0])), XY), t = near(LABELS.filter(l => l[3] === 1), XY);
  const m = near(MARKS, l => [l[1], l[2]]);
  let a = q.d < 520 ? q.l[0] + (z && z[0] !== q.l[0] && !q.l[0].includes(z[0]) ? ', ' + z[0] : '') : z ? z[0] : t.d < 700 ? 'Près ' + deLa(t.l[0]) : `${dist(t.d)} ${dirOf(...XY(t.l), p.x, p.y)} ${deLa(t.l[0])}`;
  const b = m.d < 90 ? 'Tout près ' + deLa(m.l[0]) : m.d < 2600 ? `À ${dist(m.d)} ${dirOf(m.l[1], m.l[2], p.x, p.y)} ${deLa(m.l[0])}` : '';
  return p.wh = { a: a[0].toUpperCase() + a.slice(1) + (p.ru ? ' · ' + p.ru : ''), b }; // rue la plus proche, telle qu'écrite dans le jeu
}
const mini = p => `<span class="ov" aria-hidden="true" style="background-image:url(${OV})"><i style="left:${(p.x - OVB[0]) / (OVB[2] - OVB[0]) * 100}%;top:${(p.y - OVB[1]) / (OVB[3] - OVB[1]) * 100}%"></i></span>`;
let sel = null;
function openPin(id, fly) {
  id = repOf(id); const p = BY[id]; if (!p) return;
  sel = id; drawCard(); drawNext(); if (ready && !onMap(p)) paint();
  if (!wide()) pos('peek');
  if (fly && map) map.easeTo({ center: LL(p.x, p.y), zoom: Math.max(map.getZoom(), 8.4), padding: pad(true), duration: calm ? 0 : 700 });
  paintSel();
}
function drawCard() {
  const c = $('card'), p = sel && BY[sel];
  c.hidden = !p; if (!p) return;
  const k = KIND[p.k], q = RQ[p.r];
  const H = hereOf(p.id), cur = R && nextI() >= 0 && H.includes(R.ids[nextI()]);
  const st = !k[2].startsWith('Hors') && stepOf(p), tk = trophyOf(p), t = p.k !== 'arcade' && p.k !== 'meditation' && TR[tk], req = q && q.k !== 'trophy';
  const tail = req ? (CNT[q.k] >= q.n && !useful(p) && !has(p.id) ? 'Plus nécessaire : objectif « ' + q.t + ' » déjà atteint' : st ? '' : 'Sert au platine : ' + q.t + ' (' + q.w + ' % du 100 %)') : t || k[2] === 'Repères' ? '' : p.id.startsWith('vehicle-spawn') && CNT.vehicle < RQ.vehicle.n ? 'Modèles de véhicules scannés : ' + CNT.vehicle + '/' + RQ.vehicle.n : 'Ne sert pas au platine';
  c.innerHTML = `<header>${OV ? mini(p) : dot(p.k)}<div><h2>${H.length > 1 ? H.length + ' objectifs ici' : esc(nom(p))}</h2><small class="kd"${H.length > 1 ? ' hidden' : ''}><i style="background:${k[1]}"></i>${esc(k[0])}${p.set && q && q.k !== 'playlist' && !(st && q.sets) ? ', ' + esc(SETFR[p.set] || p.set) : ''}</small>${OV ? `<p class="wh"><b>${esc(where(p).a)}</b>${where(p).b ? '<br>' + esc(where(p).b) : ''}</p>` : ''}</div><button type="button" class="btn sq" id="cx" aria-label="Fermer">${ico('x')}</button></header>
${lockOf(p) ? `<p class="lock">${ico('lock')}<span>${esc(lockOf(p))}</span></p>` : ''}${st && !goldRow(p) ? `<div class="step"><b class="fr">${frac(st)}</b><span><b>${esc(st[2])}</b>${st[3] ? `<small>${esc(st[3])}</small>` : ''}<span class="bar"><i style="width:${Math.min(100, st[0] / st[1] * 100)}%"></i></span></span></div>` : ''}${GRP[p.id] ? raceList(GRP[p.id]) : H.length > 1 ? hereList(H) : ''}${isDuo(p) ? `<div class="duo">${DUO.map(d => `<button type="button" data-duo="${d[0]}${p.id}" aria-pressed="${has(p.id) || !!val(d[0] + p.id, 0)}">${ico('check')}${d[1]}</button>`).join('')}</div>` : ''}${goldRow(p)}${(h => h && !GRP[p.id] && H.length < 2 ? `<p${loot(p) ? ' class="loot"' : ''}>${h}</p>` : '')(say(p, LINK[p.id] === 'sneak' && !TD.sneak ? SNEAK : p.d))}${tankBtn(H)}${p.fl & 32 && !has(p.id) ? '<p class="mute">Lieu signalé par des joueurs, que les autres relevés ne confirment pas : cherche dans les environs.</p>' : ''}${p.k === 'meditation' && !p.g && !has(p.id) && !medSure() && val('ch', '') !== '1' ? '<p><button type="button" class="link" data-ask="med">L\'option « Méditer » n\'apparaît pas ?</button></p>' : ''}${t ? `<p class="tline"><span class="dot" style="background:${GRADE[t.g][1]}">${ico('trophy')}</span><span><b>${esc(t.n)}</b><small>${esc(t.d)}</small>${TD[tk] ? '<small>Trophée obtenu</small>' : ''}</span></p>` : ''}${tail ? `<p class="mute" style="margin:0">${esc(tail)}${p.g && GF[p.g] && !has(p.id) ? '. Tu as déjà un double.' : ''}</p>` : ''}
<div class="acts${cur ? ' cur' : ''}">${isRep(p.k) ? `<button type="button" class="btn hot" data-goto="${p.id}"${roadsData ? '' : ' disabled'}>Y aller</button>` : `<button type="button" class="btn ${full(p.id) ? '' : 'hot'}" ${H.length > 1 ? 'data-here' : 'data-tick'}="${p.id}" data-all="1">${H.every(full) ? 'Marquer non fait' : H.length > 1 || leftOf(p.id).length > 1 ? 'Tout est fait' : 'Fait'}</button>`}${full(p.id) ? '' : `<button type="button" class="btn" data-find="${p.id}">${ico('aim')}Trouver le point</button>`}${cur ? `<button type="button" class="btn" data-skip="${p.id}">${ico('skip')}Passer</button>` : ''}${H.some(extra) ? `<button type="button" class="btn" data-old="${p.id}">Déjà fait</button>` : ''}${cur ? '' : `<button type="button" class="btn" data-from="${p.id}">Partir d'ici</button>`}${canAdd(p) ? `<button type="button" class="btn" data-add="${p.id}">${ico('route')}Ajouter au trajet</button>` : ''}${LINK[p.id] ? helpBtn('t-' + LINK[p.id]) : helpsOf(H)}</div>`;
}
/* objectifs réunis au même endroit, à cocher un par un ou d'un coup */
const hereList = (H, sh) => `<div class="races">${H.map((id, i) => { const p = BY[id]; return `<button type="button" data-one="${id}" aria-pressed="${has(id)}"><i class="dot" data-n="${i + 1}" style="background:${KIND[p.k][1]}">${ico(p.k)}</i><span><b>${esc(sh && SHORT[p.k] || nom(p))}${i ? `<em>${step2(BY[H[i - 1]], p)}</em>` : ''}</b><small${loot(p) ? ' class="loot"' : ''}>${say(p, (sh ? hint(p) : p.d) || (sh && SHORT[p.k] ? nom(p) : KIND[p.k][0]))}</small></span>${ico('check')}</button>`; }).join('')}</div>`;
function tickHere(id, one) {
  const H = hereOf(id), on = one ? !has(id) : !H.every(full), L = (one ? [id] : H).filter(x => has(x) !== on), last = on && H.every(x => has(x) || L.includes(x)), was = nextI();
  if (last && one) return toggle(id);
  const buy = L.flatMap(x => R && R.buy && R.buy[x] || []);
  for (const x of L) { setFound(x, on); if (on && val('sk:' + x, 0)) setVal('sk:' + x, 0); } for (const k of buy) setVal(k, on ? 1 : 0);
  compute();
  toast(on ? one ? 'Fait : ' + nom(BY[id]) : 'Fait : ' + L.map(x => nom(BY[x])).join(', ') : 'Remis à faire', () => { for (const x of L) setFound(x, !on); for (const k of buy) setVal(k, on ? 0 : 1); refresh(); });
  const off = last && R && was >= 0 && R.ids.includes(H[0]) && !H.includes(R.ids[was]);
  const q = quick(H.includes(sel)); if (last && H.includes(sel)) closeCard(); refresh();
  const n = nextI(); if (last && n !== was) goNext(q);
  if (off && n >= 0) reorder(null, () => { for (const x of L) setFound(x, false); for (const k of buy) setVal(k, 0); }).then(() => q && goNext(q));
  if (last && n < 0 && was >= 0) toast('Trajet terminé. ' + headline() + '.');
}
/* courses d'un même départ, à cocher une par une. Cocher la troisième coche aussi les deux d'avant : le jeu ne l'ouvre pas sinon */
const raceList = g => `<div class="races">${g.ids.map((id, i) => { const p = BY[id], last = i === g.ids.length - 1, t = g.par ? last ? 'La finir suffit' : 'Battre ' + g.par[i] : 'La gagner', wait = i && !has(g.ids[i - 1]) && !has(id) && !(g.par && i === 1); return `<button type="button" class="${wait ? 'wait' : ''}" data-race="${id}" aria-pressed="${has(id)}"><i>${i + 1}</i><span><b>${esc(short(p))}</b><small>${t}${wait ? g.par && last ? ', après les deux premières' : ', après la ' + (i === 1 ? '1re' : i + 'e') : ''}</small></span>${ico('check')}</button>`; }).join('')}</div>`;
function toggleRace(id) {
  const g = GRP[id], i = g.ids.indexOf(id), on = !has(id), L = (on ? g.ids.slice(0, i + 1) : g.ids.slice(i)).filter(x => has(x) !== on);
  if (on && g.ids.every(x => has(x) || L.includes(x))) return toggle(g.rep);
  for (const x of L) setFound(x, on); compute();
  toast(on ? 'Fait : ' + short(BY[id]) + ' (' + (g.ids.length - leftOf(id).length) + '/' + g.ids.length + ')' : 'Remis à faire', () => { for (const x of L) setFound(x, !on); refresh(); }); refresh();
}
const closeCard = () => { const h = sel && !onMap(BY[sel]); sel = null; $('card').hidden = true; drawNext(); if (P === 'peek') pos('peek', true); if (h) paint(); else paintSel(); };

let toastT = 0, undo = null;
/* pendant la recherche, le message passe sous le titre au lieu de le cacher */
const underH = () => { const h = FP && $('find').querySelector('header'); $('toast').style.top = h ? h.offsetHeight + 8 + 'px' : ''; };
function toast(t, fn, lab) {
  undo = fn || null; $('toast').classList.remove('win');
  $('toast').innerHTML = `<span>${esc(t)}</span>${fn ? `<button type="button" id="undo">${lab || 'Annuler'}</button>` : ''}`;
  $('toast').classList.toggle('low', !wide() && P === 'full'); $('toast').hidden = false; underH(); clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, lab ? 12e3 : fn ? 9000 : 4000);
}
/* petite fête quand un trophée ou une exigence vient d'être terminé ; rien au chargement ni à la restauration d'une sauvegarde */
let WON = null;
function cheer() {
  const now = new Set([...TROPHY.filter(t => TD[t.k]).map(t => 't:' + t.k), ...REQ.filter(q => CNT[q.k] >= q.n).map(q => 'q:' + q.k)]);
  const add = WON ? [...now].filter(k => !WON.has(k)) : []; WON = now;
  if (!add.length || add.length > 4) return;
  const ts = add.filter(k => k[0] === 't').map(k => TR[k.slice(2)]), t = ts[0], q = !t && RQ[add[0].slice(2)];
  const el = $('toast'), back = el.hidden ? null : undo;
  toast('', back); el.classList.add('win');
  el.firstElementChild.outerHTML = `<span class="medal" style="background:${t ? GRADE[t.g][1] : 'var(--sea)'}">${ico(t ? 'trophy' : 'check')}</span><span><small>${t ? (TN === ALL ? 'Platine débloqué, bravo !' : ts.length > 1 ? ts.length + ' trophées obtenus' : `Trophée obtenu, ${TN} sur ${ALL}`) : 'Exigence terminée'}</small><b>${esc(t ? ts.map(x => x.n).join(', ') : q.t)}</b></span>`;
}
/* ---------- trouver le point : gros plan orienté comme la carte du jeu, repères nommés, distances ---------- */
let FP = null, fpMarks = [], fp3 = false, FG = [], wakeL = null;
/* arrêts qui se suivent à moins de 180 m : un seul repère à poser dans le jeu pour tout le groupe */
function groupOf(id) {
  const i = R ? R.ids.indexOf(id) : -1; if (i < 0 || doneStop(id)) return [id];
  const g = [id], ok = p => stay0(p) <= 130 && !isDuo(p); if (!ok(BY[id])) return g;
  for (let j = i + 1; j < R.ids.length && g.length < 6; j++) { const p = BY[R.ids[j]]; if (doneStop(p.id)) continue; if (!ok(p) || g.some(o => Math.hypot(BY[o].x - p.x, BY[o].y - p.y) > 180)) break; g.push(p.id); }
  return g;
}
/* l'écran reste allumé pendant la recherche et le trajet, si l'iPhone le permet ; après 15 min sans toucher, il peut s'éteindre */
const riding = () => R && nextI() >= 0 && document.visibilityState === 'visible' && Date.now() - tapT < 15 * 6e4;
let tapT = Date.now();
addEventListener('pointerdown', () => { tapT = Date.now(); if (!wakeL && riding()) awake(true); }, { passive: true });
setInterval(() => { if (!FP && wakeL && !riding()) awake(false); }, 6e4);
async function awake(on) {
  try { if (on && !wakeL && navigator.wakeLock) { wakeL = 1; const w = await navigator.wakeLock.request('screen'); w.addEventListener('release', () => { if (wakeL === w) wakeL = null; }); if (FP || riding()) wakeL = w; else { wakeL = null; w.release(); } } else if (!on && wakeL && wakeL.release) { const w = wakeL; wakeL = null; w.release(); } } catch (e) { wakeL = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (FP || riding())) awake(true); });
let cluZ = 0;
/* beaucoup de points affichés : jusqu'à ce zoom, les icônes qui se gênent deviennent de petits points, et les rues restent visibles */
function dense(on) { const z = on ? 8.7 : 7.4, l = map.getLayer('ic'); if (!l || l.minzoom === z) return; map.setLayerZoomRange('dots', 0, z); map.setLayerZoomRange('far', 0, z); map.setLayerZoomRange('ic', z, 24); }
const SEEN = ['spray', 'ammu', 'mod', 'gas', 'hospital', 'shop', 'salon', 'gym'];
/* deux ou trois repères proches et bien répartis autour du lieu : le plus près, puis ceux qui sont dans une autre direction */
const up = s => s[0].toUpperCase() + s.slice(1);
function marksOf(p) {
  const L = MARKS.map(m => ({ n: m[0], x: m[1], y: m[2], w: 1 }));
  for (const r of PINS) if (SEEN.includes(r.k) && r.id !== p.id) L.push({ n: r.n, x: r.x, y: r.y, w: 1.25 });
  for (const l of LABELS) if (l[3] === 1 || l[3] === 2 && !/County/.test(l[0])) L.push({ n: l[0], x: l[1] * 2, y: l[2] * 2, w: 2.2 });
  for (const m of (ACCESS[p.id] || {}).m || []) L.push({ n: m[2], x: m[0], y: m[1], w: .5 });
  for (const l of L) { l.d = Math.hypot(l.x - p.x, l.y - p.y); l.a = Math.atan2(l.y - p.y, l.x - p.x); }
  const near = L.filter(l => l.w < 2 && l.d > 25 && l.d < 1500).length > 1;
  const T = L.filter(l => l.d > 25 && (!near || l.w < 2)).sort((a, b) => a.d * a.w - b.d * b.w), out = [];
  for (const gap of [1, .5, 0]) for (const l of T) {
    if (out.length > 2 || l.d > Math.max(1500, T[0].d * 3) && out.length > 1) break;
    if (!out.some(o => o === l || o.n === l.n || Math.abs(Math.atan2(Math.sin(o.a - l.a), Math.cos(o.a - l.a))) < gap)) out.push(l);
  }
  return out.sort((a, b) => a.d - b.d);
}
const vague = p => !!(p.fl & 32) || p.k === 'bret';
const trust = p => p.k === 'bret' ? ['z', 'Zone de recherche', 'L\'animal se déplace. Bret marque la vraie zone dans le jeu.'] : p.fl & 32 ? ['z', 'Zone de recherche', 'Lieu signalé par des joueurs, pas confirmé par les autres relevés.'] : p.fl & 64 ? ['ok', 'Position corrigée', 'Déplacée après comparaison avec d\'autres relevés.'] : p.fl & 128 ? ['ok', 'Position confirmée', 'Plusieurs relevés donnent le même endroit.'] : ['one', 'Un seul relevé', 'Le point peut être un peu à côté.'];
const oldBtn = L => L.some(extra) ? `<button type="button" class="btn" data-old="${FP}">Déjà fait</button>` : '';
function drawFind() {
  const e = $('find'), p = BY[FP]; if (!p) return;
  if (FG.length > 1) return drawGroup(e);
  const L = fpMarks, st = stepOf(p), t = trust(p), i = R ? R.ids.indexOf(p.id) : -1, w = where(p);
  e.innerHTML = `<header><button type="button" class="btn sq" id="fpx" aria-label="Fermer">${ico('x')}</button><div><h2 tabindex="-1">${esc(nom(p))}</h2><small>${i >= 0 ? `Arrêt ${same().num[i]} sur ${same().num[R.ids.length - 1]} · ` : ''}${esc(w.a || KIND[p.k][0])}</small></div>${st ? `<b class="fr">${frac(st)}</b>` : ''}</header>
<div class="chipz">${L.map((l, k) => `<span class="lm" data-lm="${k}">${esc(up(l.n.replace(/^(l'|la |le |les )/, '')))}</span>`).join('')}</div>
<section>${t[0] === 'ok' ? '' : `<p class="rel ${t[0]}"><i></i><span><b>${t[1]}</b> ${esc(t[2])}</span></p>`}
<ul>${L.map(l => `<li><svg viewBox="0 0 24 24" style="transform:rotate(${Math.round((l.a + Math.PI) * 180 / Math.PI)}deg)" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7"/></svg><span><b>${dist(l.d)} ${esc(dirOf(l.x, l.y, p.x, p.y))}</b><small>depuis ${esc(l.n)}</small></span></li>`).join('')}</ul>
${hint(p) ? `<p class="fhint${loot(p) ? ' loot' : ''}">${say(p, hint(p))}</p>` : ''}${tankBtn([p.id])}${st ? `<p class="mute">${esc(st[2])}${st[3] && st[3] !== 'Le trophée arrive à la fin.' ? '. ' + esc(st[3]) : ''}</p>` : ''}${isDuo(p) ? `<div class="duo">${DUO.map(d => `<button type="button" data-duo="${d[0]}${p.id}" aria-pressed="${has(p.id) || !!val(d[0] + p.id, 0)}">${ico('check')}${d[1]}</button>`).join('')}</div>` : ''}
<div class="fbtn${extra(p.id) ? ' tri' : ''}"><button type="button" class="btn" data-pass="${p.id}">Passer</button>${oldBtn([p.id])}<button type="button" class="btn hot" data-found="${p.id}">${ico('check')}Trouvé</button></div></section>`;
  placeLm();
}
const lmHtml = L => `<ul>${L.map(l => `<li><svg viewBox="0 0 24 24" style="transform:rotate(${Math.round((l.a + Math.PI) * 180 / Math.PI)}deg)" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7"/></svg><span><b>${dist(l.d)} ${esc(dirOf(l.x, l.y, BY[FP].x, BY[FP].y))}</b><small>depuis ${esc(l.n)}</small></span></li>`).join('')}</ul>`;
function drawGroup(e) {
  const p = BY[FP], n = FG.filter(has).length, y = e.querySelector('section') ? e.querySelector('section').scrollTop : 0;
  e.innerHTML = `<header><button type="button" class="btn sq" id="fpx" aria-label="Fermer">${ico('x')}</button><div><h2 tabindex="-1">${FG.length} arrêts tout proches</h2><small>${esc(where(p).a || '')}</small></div><b class="fr">${n}/${FG.length}</b></header>
<div class="chipz">${fpMarks.map((l, k) => `<span class="lm" data-lm="${k}">${esc(up(l.n.replace(/^(l'|la |le |les )/, '')))}</span>`).join('')}</div>
<section>${fpMarks[0] && fpMarks[0].prev ? '' : '<p class="mute gp">Pose ton repère dans le jeu ici, une seule fois.</p>'}${lmHtml(fpMarks.slice(0, 2))}${tankBtn(FG)}
<div class="grp">${FG.map((id, k) => { const q = BY[id], h = hint(q), d = Math.hypot(q.x - p.x, q.y - p.y); const u = same().num, m = u[R.ids.indexOf(id)], tw = FG.filter(o => u[R.ids.indexOf(o)] === m); return `<button type="button" data-gtick="${id}" aria-pressed="${has(id)}"><i style="background:${KIND[q.k][1]}">${m}${tw.length > 1 ? 'abcdef'[tw.indexOf(id)] : ''}</i><span><b>${esc(q.n)}</b><small>${k ? (d < 15 ? 'Juste à côté' : dist(d) + ' ' + esc(dirOf(p.x, p.y, q.x, q.y))) + '. ' : ''}${vague(q) ? 'À chercher dans les environs. ' : ''}${say(q, h)}</small></span>${ico('check')}</button>`; }).join('')}</div>
<div class="fbtn${FG.some(extra) ? ' tri' : ''}"><button type="button" class="btn" data-pass="${FP}">Passer</button>${oldBtn(FG)}<button type="button" class="btn hot" data-gdone="1">${ico('check')}${n === FG.length ? 'Suivant' : 'Tout trouvé'}</button></div></section>`;
  e.querySelector('section').scrollTop = y; placeLm();
}
/* « Tout trouvé » coche ce qui ne l'est pas encore ; « Passer » est le seul bouton qui laisse un arrêt de côté */
function groupDone() {
  const rest = FG.filter(i => !has(i));
  if (rest.length) { const got = on => { for (const i of rest) { setFound(i, on); for (const k of R && R.buy && R.buy[i] || []) setVal(k, on ? 1 : 0); } }; got(true); toast(rest.length > 1 ? rest.length + ' arrêts faits' : 'Arrêt fait', () => { got(false); refresh(); }); refresh(); return stepFind(true); }
  stepFind(true);
}
async function passMany(L) {
  const id = FP, q = quick(L.includes(sel)); if (L.includes(sel)) closeCard(); for (const i of L) { R.skip[i] = 1; setVal('sk:' + i, val('sk:' + i, 0) + 1); } saveRoute(); refresh();
  const n = nextI(), keep = n >= 0 ? R.ids[n] : null; // l'arrêt suivant s'ouvre tout de suite, la suite se recalcule derrière
  if (id && FP === id) stepFind(true); else if (q) goNext(q);
  if (L.length && n >= 0) await reorder(null, () => { for (const i of L) { delete R.skip[i]; setVal('sk:' + i, Math.max(0, val('sk:' + i, 0) - 1)); } if (q) openPin(L[0], true); }, keep);
}
/* étiquettes des repères : à leur place si elle est visible, sinon au bord de l'écran, dans la bonne direction */
function placeLm() {
  if (!FP || !map) return;
  const p = BY[FP], o = map.project(LL(p.x, p.y)), hd = $('find').querySelector('header').getBoundingClientRect(), box = $('find').querySelector('section').getBoundingClientRect(), W = map.transform.width, R0 = [];
  const T = hd.bottom + 8, B = (wide() ? innerHeight : box.top) - 10, X0 = wide() ? box.right + 10 : 8;
  $('find').querySelectorAll('.lm').forEach((e, k) => {
    const l = fpMarks[k], q = map.project(LL(l.x, l.y)), w = e.offsetWidth, h = e.offsetHeight, a = [X0 + w / 2, W - 8 - w / 2, T + h / 2, B - h / 2], inn = q.x > a[0] && q.x < a[1] && q.y > a[2] + 14 && q.y < a[3];
    let x = q.x, y = q.y - (inn ? h / 2 + 7 : 0);
    if (!inn) { const dx = q.x - o.x, dy = q.y - o.y, f = Math.min(dx > 0 ? (a[1] - o.x) / dx : dx < 0 ? (a[0] - o.x) / dx : 9, dy > 0 ? (a[3] - o.y) / dy : dy < 0 ? (a[2] - o.y) / dy : 9, 1); x = o.x + dx * Math.max(f, 0); y = o.y + dy * Math.max(f, 0); }
    x = Math.max(a[0], Math.min(a[1], x)); y = Math.max(a[2], Math.min(a[3], y));
    /* ni sur le point cherché, ni sur un autre nom : la place libre la plus proche */
    const hit = (x, y) => Math.abs(o.x - x) < w / 2 + 26 && Math.abs(o.y - y) < h / 2 + 26 || R0.some(r => Math.abs(r[0] - x) < (r[2] + w) / 2 + 4 && Math.abs(r[1] - y) < h + 4);
    if (hit(x, y)) { let best = 1e9, bx = x, by = y; for (let u = a[2]; u <= a[3]; u += 6) for (const v of [x, a[0], a[1], o.x - w / 2 - 30, o.x + w / 2 + 30]) { const c = Math.abs(u - y) + Math.abs(v - x); if (v >= a[0] && v <= a[1] && c < best && !hit(v, u)) { best = c; bx = v; by = u; } } x = bx; y = by; }
    R0.push([x, y, w]); e.classList.toggle('far', !inn); e.style.transform = `translate(${Math.round(x - w / 2)}px,${Math.round(y - h / 2)}px)`;
  });
}
/* la tournée : l'arrêt validé il y a peu, juste avant celui-ci et tout près, sert de premier repère (jamais « toi » : la carte ne sait pas où est le joueur) */
function prevMark(p) {
  const i = R ? R.ids.indexOf(p.id) : -1; if (i < 1 || vague(p) || isDuo(p)) return null;
  let q = null; for (const x of R.ids) if (has(x) && S.f[x] > Date.now() - 12e5 && (!q || S.f[x] >= S.f[q.id])) q = BY[x];
  if (!q || vague(q) || wet(q) !== wet(p)) return null;
  const d = Math.hypot(q.x - p.x, q.y - p.y), l = R.ids[i - 1] === q.id && R.legs[i];
  if (d < 12 || d > 300 || l && l.m > d * 2.5 + 60) return null; // détour : canal, falaise, clôture
  return { n: 'l\'arrêt précédent', x: q.x, y: q.y, w: 1, d, a: Math.atan2(q.y - p.y, q.x - p.x), prev: 1 };
}
function openFind(id, again) {
  const p = BY[id]; if (!p || !map) return;
  const was = again && BY[FP], back = was ? Math.hypot(was.x - p.x, was.y - p.y) : 0; FP = id; FG = groupOf(id); awake(true); fpMarks = marksOf(p).slice(0, innerHeight < 640 ? 2 : 3); { const q = prevMark(p); if (q) fpMarks = [q, ...fpMarks.filter(l => Math.hypot(l.x - q.x, l.y - q.y) > 25).slice(0, 1)]; } sel = null; $('card').hidden = true;
  if (is3d) { fp3 = true; set3d(false, true); }
  document.body.classList.add('finding'); $('find').hidden = false; $('find').setAttribute('aria-label', 'Trouver le point'); drawFind(); paintSel(); paintFind();
  /* le repère le plus proche tient dans l'image quand il est assez près */
  const h = $('find').querySelector('section').offsetHeight, top = $('find').querySelector('header').offsetHeight + 14, free = Math.min(innerWidth - (wide() ? 460 : 0), innerHeight - top - (wide() ? 0 : h)) / 2 - 30;
  const z = Math.max(8.7, Math.min(10.2, Math.log2(1024 * Math.max(60, free) / (vague(p) ? 330 : Math.max(90, (fpMarks[0] || { d: 300 }).d, ...FG.map(o => Math.hypot(BY[o].x - p.x, BY[o].y - p.y) * 1.25)))) - (vague(p) ? 0 : .15)));
  /* arrêt suivant : on recule un peu, avec l'arrêt quitté et les repères dans l'image */
  const zf = back > 30 ? Math.min(z, 8.5, Math.max(7.6, Math.log2(1024 * Math.max(60, free) / Math.max(back < 1500 ? back : 0, ...fpMarks.map(l => l.d), 200)))) : z;
  map.easeTo({ center: LL(p.x, p.y), zoom: zf, bearing: 0, pitch: 0, padding: wide() ? { left: 440, top, right: 0, bottom: 0 } : { left: 0, right: 0, top, bottom: h }, duration: calm || !again ? 0 : 600 });
  underH();
  if (!again) $('find').querySelector('h2').focus({ preventScroll: true });
}
function closeFind(quiet) {
  if (!FP) return; const id = FP; FP = null; FG = []; if (!riding()) awake(false); document.body.classList.remove('finding'); $('find').hidden = true; $('find').innerHTML = ''; underH(); paintFind();
  map.setPadding({ left: 0, right: 0, top: 0, bottom: 0 });
  if (!quiet && BY[id] && !full(id)) openPin(id, !fp3); else { drawNext(); paintSel(); }
  if (fp3) { fp3 = false; set3d(true, true); }
}
/* point visé, traits vers les repères, et cercle quand ce n'est qu'une zone */
function paintFind() {
  if (!ready) return; const p = FP && BY[FP], F = [];
  if (p) {
    if (vague(p)) { const c = []; for (let i = 0; i <= 48; i++) c.push(LL(p.x + 300 * Math.cos(i / 24 * Math.PI), p.y + 300 * Math.sin(i / 24 * Math.PI))); F.push({ type: 'Feature', properties: { t: 'z' }, geometry: { type: 'Polygon', coordinates: [c] } }); }
    for (const l of fpMarks) F.push({ type: 'Feature', properties: { t: 'l' }, geometry: { type: 'LineString', coordinates: [LL(p.x, p.y), LL(l.x, l.y)] } });
    F.push({ type: 'Feature', properties: { t: 'p' }, geometry: { type: 'Point', coordinates: LL(p.x, p.y) } });
  }
  src('find', FC(F)); if (map.getLayer('lab3')) map.setLayoutProperty('lab3', 'visibility', p ? 'none' : 'visible'); paint();
}
/* étape suivante de la session, ou retour à la carte */
function stepFind(was) {
  const n = nextI(), id = n >= 0 ? R.ids[n] : null;
  if (was && id && id !== FP) return openFind(id, true);
  closeFind(true);
}
function foundIt(id) { const was = R && R.ids.includes(id); if (leftOf(id).length > 1) return closeFind(); if (!full(id)) toggle(id); stepFind(was); }
/* « Déjà fait » ne fait pas monter le total : le trajet reprend un autre lieu du même genre, là où il coûte le moins de détour */
let FILL = null;
async function refill(ks) {
  const cur = R, tok = routeN, on = picked(); if (!R || R.buy || R.prev || R.way || busyR || !roadsData) return; const ids = R.ids.slice(), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), n = nextI(); let add = 0;
  for (const k of ks) {
    const q = RQ[k]; if (!q || q.sets || !on.includes(k) || k === 'trophy' || k === 'meditation' || k === 'stunt' && R.mode === 'air') continue;
    const { C, Q } = candidates([k], R.mode), G = new Set(ids.map(i => BY[i].g).filter(Boolean)); let miss = (Q[k] || 0) - ids.reduce((a, i) => a + (BY[i].r === k ? units(BY[i], q) : 0), 0);
    while (miss > 0) {
      const end = ids.length - (ids[ids.length - 1] === LAST ? 1 : 0); let best = null;
      for (const c of C) { if (ids.includes(c.id) || c.g && G.has(c.g)) continue; const p = BY[c.id]; for (let j = n < 0 ? end : Math.min(end, n + 1); j <= end; j++) { const a = BY[ids[j - 1]], b = BY[ids[j]], d = (a ? D(a, p) : 0) + (b ? D(p, b) - (a ? D(a, b) : 0) : 0); if (!best || d < best.d) best = { d, j, c }; } }
      if (!best) break; ids.splice(best.j, 0, best.c.id); if (best.c.g) G.add(best.c.g); miss -= best.c.w || 1; add++;
    }
  }
  if (!add) return;
  try { const legs = await legsOf(ids, cur.mode, cur.start, cur.at); if (R !== cur || tok !== routeN) return; R = { ...cur, ids, legs }; FILL = { from: cur, to: R }; saveRoute(); refresh(); } catch (e) {}
}
function oldIt(id) {
  const ks = [...new Set(hereLeft(id).filter(i => leftOf(i).some(extra)).map(i => BY[i].r))]; const w = nextI(), off = R && !R.buy && w >= 0 && R.ids.includes(id) && !hereOf(R.ids[w]).includes(id); oldDo(id); refill(ks).then(() => off && reorder(null));
}
function oldDo(id) {
  if (FP !== id) { const q = quick(sel === id), was = nextI(); already(hereLeft(id)); if (sel === id) closeCard(); refresh(); return nextI() !== was ? goNext(q) : undefined; }
  const L = FG.length > 1 ? FG.slice() : [id]; already(L); refresh(); const left = L.filter(i => !doneStop(i));
  if (left.length && FG.length > 1) return openFind(left[0], true);
  stepFind(R && R.ids.includes(id));
}
async function passIt(id) {
  if (!R || !R.ids.includes(id) || FG.length < 2 && doneStop(id)) return closeFind(true);
  return passMany(FG.length > 1 ? FG.filter(i => !has(i)) : [id]);
}
function toggle(id) {
  const on = !full(id), was = nextI(), p = BY[id], mates = GRP[id] ? GRP[id].ids.filter(x => x !== id && has(x) !== on) : [], off = on && R && was >= 0 && R.ids.includes(id) && (lateR || R.ids[was] !== id), old = R;
  for (const x of mates) setFound(x, on);
  setFound(id, on); if (on) { if (val('sk:' + id, 0)) setVal('sk:' + id, 0); } if (!on && isDuo(p)) DUO.forEach(d => setVal(d[0] + id, 0));
  if (R && R.buy && R.buy[id]) for (const k of R.buy[id]) setVal(k, on ? 1 : 0);
  if (p.r === 'range' && on) toast(CNT.range < RQ.range.n ? 'Il te manque ' + (RQ.range.n - CNT.range) + ' médailles d\'or.' : 'Fait : ' + nom(p), () => { setFound(id, false); refresh(); });
  else toast(on ? 'Fait : ' + nom(p) + after(p) : 'Remis à faire', () => { for (const x of [...mates, id]) setFound(x, !on); refresh(); if (on && q && R && was >= 0 && R.ids[was] === id) openPin(id, true); });
  const q = quick(sel === id); if (on && sel === id) closeCard();
  refresh();
  const n = nextI(); if (R && on && n !== was && !off) goNext(q);
  if (off && n >= 0) reorder(null, () => { for (const x of [...mates, id]) setFound(x, false); if (old.buy && old.buy[id]) for (const k of old.buy[id]) setVal(k, 0); }).then(() => q && goNext(q));
  if (R && on && n < 0 && was >= 0) toast('Trajet terminé. ' + headline() + '.');
}
/* compteur à jour, juste après avoir coché */
const after = p => { compute(); const s = stepOf(p); return s ? ' (' + frac(s) + ')' : ''; };
/* séance d'un seul personnage : le lieu est fait quand les deux y sont */
function toggleDuo(k) {
  const id = k.slice(3), o = DUO.find(d => d[0] !== k.slice(0, 3)), w = DUO.find(d => d[0] === k.slice(0, 3));
  if (has(id)) { toggle(id); setVal(o[0] + id, 1); toast('Séance de ' + w[1] + ' remise à faire'); return refresh(); }
  if (!val(k, 0) && val(o[0] + id, 0)) return toggle(id);
  setVal(k, val(k, 0) ? 0 : 1); toast(val(k, 0) ? 'Séance de ' + w[1] + ' faite. Reste ' + o[1] + ', au même endroit.' : 'Séance de ' + w[1] + ' remise à faire'); refresh();
}
/* cadre des points (mètres du jeu) dans la partie libre de l'écran. Calcul direct : fitBounds ajoute la marge déjà posée et renonce quand la fiche est haute */
function frame(L, o) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let j = 0; j < L.length; j += 2) { a = Math.min(a, L[j]); c = Math.max(c, L[j]); b = Math.min(b, L[j + 1]); d = Math.max(d, L[j + 1]); }
  const p = pad(o.card); if (o.top) { p.top = Math.max(p.top, o.top); p.bottom += 24; }
  const w = Math.max(60, innerWidth - p.left - p.right), h = Math.max(60, document.body.clientHeight - p.top - p.bottom);
  map.easeTo({ center: LL((a + c) / 2, (b + d) / 2), zoom: Math.min(o.max, Math.log2(1024 * Math.min(w / Math.max(1, c - a), h / Math.max(1, d - b)))), padding: p, duration: calm ? 0 : o.ms || 700 });
}
function focusLeg(i) { if (!FP) frame(R.legs[i].p, { max: 9 }); }
/* au passage au suivant : petit recul, pour voir ensemble l'arrêt quitté, la route et le prochain */
function nextView(n) {
  if (!map) return; const p = BY[R.ids[n]], q = n ? BY[R.ids[n - 1]] : { x: R.start[0], y: R.start[1] };
  frame([p.x, p.y, q.x, q.y, ...(R.legs[n] && R.legs[n].p || [])], { card: true, max: 8, ms: 900, top: 140 });
}
/* arrêt fait ou passé : le suivant s'ouvre seul, sauf si on coche dans la liste */
const quick = card => !FP && (P === 'peek' || card);
function goNext(q) {
  const n = nextI(); if (!R || n < 0 || FP) return;
  if (q) { openPin(R.ids[n]); nextView(n); } else if (map && !wide()) focusLeg(n);
}

/* ---------- panneau glissant ---------- */
const sheet = $('sheet'); let P = 'mid';
const lowH = () => 26 + $('tabs').offsetHeight, peekH = () => lowH() + ($('nextbar').hidden || folds() && folded() ? 0 : $('nextbar').offsetHeight);
const H = p => p === 'peek' ? peekH() : Math.round(document.body.clientHeight * (p === 'mid' && !side() ? .54 : .9));
/* bandeau de l'arrêt en cours : la poignée le replie et le rouvre, le choix est gardé */
const folds = () => tab === home0() && !$('nextbar').hidden, folded = () => conf('fold', 0);
function pos(p, still) {
  P = p; sheet.dataset.pos = p; sheet.classList.toggle('fold', !!folded()); $('fltBtn').hidden = tab !== 'map' || p !== 'peek'; if (wide()) return; $('toast').classList.toggle('low', p === 'full');
  sheet.classList.toggle('anim', !still); document.body.style.setProperty('--h', H(p) + 'px'); if (map && ready && grown) grown();
}
const pad = card => wide() ? { left: 440, top: 70, right: 40, bottom: 40 } : side() ? { left: 396, top: 66, right: 24, bottom: 24 } : { left: 34, right: 34, top: 76, bottom: Math.min(H(P), document.body.clientHeight * .55) + (card && !$('card').hidden ? Math.min($('card').offsetHeight, document.body.clientHeight - H(P) - 200) : 0) + 24 };
{
  const g = $('grip'); let y0 = 0, h0 = 0, mv = false, on = false;
  g.addEventListener('pointerdown', e => { on = true; mv = false; y0 = e.clientY; h0 = sheet.offsetHeight; try { g.setPointerCapture(e.pointerId); } catch (x) {} sheet.classList.remove('anim'); });
  g.addEventListener('pointermove', e => { if (!on) return; const d = y0 - e.clientY; if (Math.abs(d) > 6) mv = true; if (mv) document.body.style.setProperty('--h', Math.max(lowH(), Math.min(H('full'), h0 + d)) + 'px'); });
  const end = e => {
    if (!on) return; on = false; if (!mv) return;
    const h = sheet.offsetHeight, d = y0 - e.clientY, o = ['peek', 'mid', 'full'];
    let b = o.reduce((a, p) => Math.abs(H(p) - h) < Math.abs(H(a) - h) ? p : a, 'peek');
    if (folds()) {
      if (P === 'peek' && folded() && d > 10 && h < H('mid') * .85) { setConf('fold', 0); return pos('peek'); }
      if (d < -10 && h < lowH() + $('nextbar').offsetHeight - Math.min(50, $('nextbar').offsetHeight * .4)) { setConf('fold', 1); return pos('peek'); }
    }
    if (b === P && Math.abs(d) > 40) b = o[Math.max(0, Math.min(2, o.indexOf(P) + (d > 0 ? 1 : -1)))];
    if (b !== 'peek' && sel && !wide()) closeCard();
    pos(b);
  };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  g.addEventListener('click', () => { if (mv) { mv = false; return; } if (sel && !wide()) closeCard(); if (P === 'peek' && folds()) setConf('fold', folded() ? 0 : 1); pos(P === 'full' ? 'mid' : P === 'mid' || folds() ? 'peek' : 'mid'); });
}
let tab = 'track'; const scroll = {};
function go(t, focus) {
  const top = t === 'route'; if (top) t = home0(); FOC = focus || null;
  const same = t === tab, wasP = P; scroll[tab] = $('body').scrollTop; tab = t;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.t === t);
  for (const k of ['track', 'fit', 'map']) $('t-' + k).hidden = k !== t;
  closeCard(); refresh(); $('body').scrollTop = top ? 0 : scroll[t] || 0;
  pos(same ? wasP === 'peek' ? 'mid' : 'peek' : t === 'map' ? 'peek' : P === 'peek' ? 'mid' : P);
}
addEventListener('resize', () => pos(P, true));

/* ---------- actions ---------- */
const setConf = (k, v) => setVal('c:' + k, v);
/* l'ancien choix « Trophées » (deux types de lieux) devient le nouveau : tout ce qu'il reste pour les trophées */
function oldPick() { if (conf('w2', 0)) return; const w = conf('what', null); if (w && w.length === 2 && w.includes('trophy') && w.includes('meditation')) setConf('what', null); setConf('w2', 1); }
/* nouvelle version en ligne : prise seulement à l'ouverture, avant le premier geste, ou au retour après une longue absence.
   Pendant l'usage, la page ne se recharge jamais seule : un petit bouton le propose. L'adresse change (?u=version) pour ne pas relire l'ancienne page. */
let touched = false, away = 0;
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = true; }, true);
function reload(v) { sessionStorage.setItem('maj', v + ' ' + now()); localSave(); keepView(); location.replace(location.pathname + '?u=' + v + location.hash); }
async function fresh() {
  if (!VQ) return;
  try {
    const r = await fetch('version.json?' + now(), { cache: 'no-store' }); if (!r.ok) return;
    const v = (await r.json()).v, [o, t] = (sessionStorage.getItem('maj') || '').split(' ');
    if (!v || '?v=' + v === VQ || o === v && now() - t < 12e4) return;
    if (!touched) return reload(v);
    $('majBtn').dataset.v = v; $('majBtn').hidden = false;
  } catch (e) {}
}
/* même endroit, même vue après une fermeture par le téléphone ou une mise à jour */
const VIEW = 'leonida100.vue'; let back = null;
function keepView(off) {
  if (!map || !ready) return; if (FP) { try { const o = JSON.parse(localStorage[VIEW]); o.on = off ? 0 : 1; o.t = now(); localStorage[VIEW] = JSON.stringify(o); } catch (e) {} return; }
  const c = map.getCenter(); try { localStorage[VIEW] = JSON.stringify({ t: now(), on: off ? 0 : 1, l: LITE, d: is3d ? 1 : 0, c: [c.lng, c.lat], z: map.getZoom(), b: map.getBearing(), i: map.getPitch(), tab, P, y: $('body').scrollTop, s: sel, q: query, f: FOC }); } catch (e) {}
}
function readView() {
  try { const o = JSON.parse(localStorage[VIEW]); if (o && now() - o.t < 36e5 && isFinite(o.z + o.c[0] + o.c[1])) back = o; } catch (e) {}
  if (!back) return;
  /* fermée par le téléphone en pleine 3D : on revient en 3D allégée ; si cela recommence, en 2D */
  if (back.on && back.d) { if (back.l) { back.d = 0; back.i = back.b = 0; setConf('3d', 0); } else LITE = 1; } else LITE = back.l && back.d ? 1 : 0;
  query = back.q || ''; scroll[back.tab] = back.y; go(back.tab, back.f); pos(back.P, true); $('body').scrollTop = back.y;
}
setInterval(() => { if (!document.hidden && !(map && map.isMoving())) keepView(); }, 3000);
/* ajoute à la progression sans jamais rien effacer. Deux formes : la sauvegarde complète, ou le code court
   « LEONIDA ch:6 t:<trophées> n:<compteur>=<nombre> p:<trophée>=<étapes> » relevé sur la console */
function applyCode(txt) {
  const bad = () => toast('Cette sauvegarde n\'est pas valide. Copie-la en entier.'); txt = String(txt).trim();
  const m = txt.match(/LEONIDA\s+([\s\S]+)/);
  if (m) {
    const was = TN, P = {}; for (const w of m[1].trim().split(/\s+/)) { const i = w.indexOf(':'); if (i > 0) P[w.slice(0, i)] = w.slice(i + 1).split(','); }
    const ts = (P.t || []).filter(k => TR[k]), num = a => (a || []).map(x => x.split('=')).filter(x => +x[1] > 0);
    if (!ts.length && !P.n && !P.p && !P.s && !P.d) return bad();
    const o = {}; for (const k in S.m) if (/^(x|sn|t|tn|pv|ch|df)(:|$)/.test(k)) o[k] = val(k, 0);
    if (P.ch && +P.ch[0] > +val('ch', 0)) setVal('ch', P.ch[0]);
    for (const k of ts) { setVal('t:' + k, 1); prove(TR[k]); }
    for (const [k, n] of num(P.p)) if (TR[k]) setVal('tn:' + k, Math.max(+n, +val('tn:' + k, 0) || 0));
    compute(); for (const [k, n] of num(P.n)) if (RQ[k] && CNT[k] < +n) setCount(RQ[k], +n);
    for (const [k, n] of num(P.s)) { const s = Object.keys(CARDSETS)[+k]; if (s && +n > setInfo('card', s).seen) setVal('sn:card:' + s, +n); }
    for (const k of P.d || []) if (DF.some(d => d[0] === k) && !val('df:' + k, 0)) setVal('df:' + k, 1);
    WON = null; refresh(); $('body').scrollTop = 0;
    if ((P.n || P.d) && !ts.length) return toast('Tes totaux sont notés.', () => { for (const k in S.m) if (/^(x|sn|ch|df)(:|$)/.test(k) && val(k, 0) !== (o[k] || 0)) setVal(k, o[k] || 0); refresh(); });
    return toast(TN > was ? (TN - was) + ' trophées ajoutés. Tu en as ' + TN + ' sur ' + ALL + '.' : 'Tout était déjà noté : ' + TN + ' trophées sur ' + ALL + '.');
  }
  try {
    const o = JSON.parse(txt); if (!o || typeof o.f !== 'object' || typeof o.m !== 'object') throw 0;
    /* ce qui a été noté après la sauvegarde l'emporte ; un lieu fait dans l'une ou l'autre reste fait */
    const M = Object.fromEntries(Object.entries(o.m).filter(([k, v]) => Array.isArray(v) && k !== 'route')), ch = Math.max(+val('ch', 0) || 0, +(M.ch || [0])[0] || 0);
    /* un total saisi est noté en écart avec les lieux cochés : après réunion des coches, on le recale sur le plus grand des deux totaux */
    const tot = (f, m) => { const s = [S.f, S.m]; S.f = f; S.m = m; try { return REQ.map(count); } finally { [S.f, S.m] = s; } }, A = tot(S.f, S.m), B = tot(o.f, M);
    for (const k in o.f) if (typeof o.f[k] === 'number' && o.f[k] > 0 && BY[k] && !has(k)) setFound(k, true);
    blend({ f: {}, m: M }); for (const k in M) dirtyM[k] = 1; if (ch > (+val('ch', 0) || 0)) setVal('ch', String(ch)); REQ.forEach((q, i) => { if (!q.man && !q.story && +val('x:' + q.k, 0)) setCount(q, Math.max(A[i], B[i], auto(q))); }); localSave(); later();
    refresh(); return toast('Progression restaurée.');
  } catch (x) { return bad(); }
}
/* progression retrouvée : relevée sur la console du joueur le 28/12/2026. Proposée quand rien n'est noté ici, ou par l'adresse …/#reprise.
   Version personnelle seulement : à retirer avant une ouverture au public. */
const MINE = 'LEONIDA ch:6 t:fish1,ch1,ch2,ch3,ch4,final,trust,break,family,dwnfall,hijack,snow,andy,billy,tyrone,hot,whip,catch,tank,sneak,vault,blitz,pest,cocktail,capital,bowling,best,actions,dime,treat,spot n:race=7,stunt=15,waink=2,challenge=19,vehicle=100,bills=250000 p:strangers=4,boxes=7';
/* totaux relevés sur la console, portés par l'adresse …/#totaux=<compteur>.<nombre>_… : ajoutés sans rien effacer. Rien de personnel dans le code */
const NOTE = /^#totaux=([\w.-]+)$/;
function addNote(hash) {
  const n = [], s = [], d = []; for (const w of hash.match(NOTE)[1].split('_')) { const [k, v] = w.split('.'); if (/^\d+$/.test(v || '')) (/^c\d+$/.test(k) ? s : n).push((/^c\d+$/.test(k) ? k.slice(1) : k) + '=' + v); else if (/^[a-z]{2}\d$/.test(k)) d.push(k); }
  if (NOTE.test(location.hash)) history.replaceState(null, '', location.pathname); applyCode('LEONIDA ' + [n.length && 'n:' + n.join(','), s.length && 's:' + s.join(','), d.length && 'd:' + d.join(',')].filter(Boolean).join(' '));
}
addEventListener('hashchange', () => { if (NOTE.test(location.hash) && PINS.length) addNote(location.hash); });
/* totaux de la même partie, ajoutés seuls une fois à l'ouverture (demande du joueur, 30/12/2026). Ils ne vont qu'à cette partie : ses trophées y étaient notés avant la mise en ligne de cette version,
   ce qu'aucun autre visiteur ne peut avoir. Version personnelle seulement : à retirer avant une ouverture au public. */
const MINE2 = '#totaux=optional.100_gang.29_bank.9_vault.5_payday.7_smash.25_store.25_narco.100000_jewel.100000_bills.250000_cars.200000_waink.7_underwater.1_magazine.9_meditation.13_flamingo.16_style.15_race.7_game.2_hoop.4_drone.3_stunt.21_challenge.21_vehicle.199_weapon.50_animal.16_c0.1_c1.2_c2.1_c3.1_c4.3_c5.6_c6.2_c7.6_c8.2_c10.2_c11.2_c12.3_c13.3_c14.6_c15.4_c16.2_c17.1_co0_co1_co2_co4_co9_cr0_cr1_ex0_ex3_fi0_fi5_cm0_cm2_cm3_cm5_cm6_cm7_cm8_sp2_su0_ve0', MINE2T = 1798666902668;
function autoNote() {
  if (val('c:tot1', 0)) return false; const T = MINE.match(/ t:(\S+)/)[1].split(',');
  if (T.filter(k => val('t:' + k, 0) && S.m['t:' + k][1] < MINE2T).length < 24) return false;
  setVal('c:tot1', 1); addNote(MINE2); localSave(); clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 15e3); return true;
}
const lost = () => !TN && !val('neuf', 0);
const drawLost = () => { $('lost').hidden = !lost(); };
function getBack() {
  applyCode(MINE); if (location.hash === '#reprise') history.replaceState(null, '', location.pathname);
}
function setStart(v) { setConf('start', v); picking = false; $('banner').hidden = true; }
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.t) return go(d.t);
  if (d.help) return d.help === '*' ? openHelp('') : openHelp(d.help, d.back, d.at);
  if (d.pad) { setConf('pad', d.v); const [k, at] = d.pad.split('|'); return openHelp(k, helpList, at); }
  if (d.duo) return toggleDuo(d.duo);
  if (d.ask) return ask(d.ask, true);
  if (d.fly) return flyOut();
  if (d.reste) { const e = document.querySelector('#t-track .tg'); if (!e) return; e.open = true; pos('full'); return e.scrollIntoView({ block: 'start' }); }
  if (d.me) return openMe();
  if (b.id === 'meCam') return $('meFile').click();
  if (d.pic || d.num) return b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
  if (b.id === 'picNo') return drawMe();
  if (b.id === 'picOk') return addPics();
  if (d.mech) { meOpen = $('meTot').open; for (const e of $('help').querySelectorAll('[data-meq]')) { const q = RQ[e.dataset.meq], n = parseInt(e.value, 10) || 0; if (n !== CNT[q.k]) setCount(q, n); } setVal('ch', d.mech); compute(); return drawMe(); }
  if (d.met) { toggleT(d.met, true); $('help').querySelectorAll('[data-met]').forEach(x => x.setAttribute('aria-pressed', !!TD[x.dataset.met])); $('help').querySelectorAll('[data-meq]').forEach(x => { if (x !== document.activeElement) x.value = CNT[x.dataset.meq] || x.value; }); $('meN').textContent = TN + '/' + ALL; return; }
  if (b.id === 'meOk') { const go = !R; closeHelp(); compute(); refresh(); if (go) return makeRoute(); return; }
  if (d.ans) { const [k, v] = d.ans.split(':'); closeHelp(); setVal(k === 'ch' ? 'ch' : 'med1', v); refresh(); return askGo ? makeRoute() : k === 'med' ? toast(v === 'non' ? 'Commence par « Apprendre à méditer ensemble » : il est maintenant sur la carte.' : 'C\'est noté. Place-toi à l\'endroit exact décrit sur la fiche.') : undefined; }
  if (d.tro) { openT = openT === d.tro ? '' : d.tro; return drawTrack(); }
  if (d.got) return toggleT(d.got);
  if (d.part) {
    const k = 'tp:' + d.part, [tk, one] = d.part.split(':'), t = TR[tk], N = +val('tn:' + tk, 0) || 0, sure = !(t.doubt || '').includes(one), was = partsOf(t), on = !val(k, 0); setVal(k, on ? 1 : 0);
    /* le total de la console ne dit pas lesquels : une coche peut être l'un d'eux, ou un de plus */
    if (on && sure && N && partsOf(t) === was) toast('Compté parmi tes ' + N + '.', () => { setVal('tn:' + tk, Math.min(t.need, N + 1)); refresh(); }, 'Non, en plus');
    return refresh();
  }
  if (d.where) {
    const t = TR[d.where], id = BY['trophy-' + t.k] ? 'trophy-' + t.k : t.at && t.at[0];
    go('map', { t: t.n, k: t.show || [BY[id].k] }); pos('peek'); return id && !(t.show && t.show[0] !== 'trophy') ? openPin(id, true) : fitAll();
  }
  if (d.find) return openFind(d.find);
  if (d.tank) return showTank(d.tank);
  if (d.found) return foundIt(d.found);
  if (d.old) return oldIt(d.old);
  if (d.or) { setCount(RQ.range, CNT.range + +d.or); return refresh(); }
  if (d.pass) return passIt(d.pass);
  if (d.gtick) return toggle(d.gtick);
  if (d.gdone) return groupDone();
  if (d.goto) return goTo(d.goto);
  if (d.df) { const o = b.closest('details'), k = 'df:' + d.df; if (o) openD = o.dataset.dcat; const more = $('help').contains(b) && dfN() < +val('x:challenge', 0); setVal(k, val(k, 0) ? 0 : 1); if (more) setVal('x:challenge', +val('x:challenge', 0) + (val(k, 0) ? 1 : -1)); if (!o) b.setAttribute('aria-pressed', !!val(k, 0)); return refresh(); }
  if (d.dleft) { const o = document.querySelector('.dfs[open]'); openD = o ? o.dataset.dcat : ''; setConf('dleft', +d.dleft); return refresh(); }
  if (d.fit) { fitId = d.fit; drawFit(); $('body').scrollTop = 0; if (!wide()) pos('full'); return; }
  if (d.slot) return openPicker(+d.slot);
  if (d.who) { const f = fitOf(fitId); f.w = d.who; if (f.w === 'j') { f.p = { ...f.p }; let n = 0; for (const p of pieces(f)) if (p.o[3]) { delete f.p[p.sl]; n++; } if (n) toast('Pièces réservées à Lucia retirées.'); } saveFit(f); return drawFit(); }
  if (d.own) { const f = fitOf(fitId), p = piece(+d.own, f); if (p.pin && has(p.pin) && !val(p.own, 0)) return toast('Déjà cochée sur la carte.'); setVal(p.own, val(p.own, 0) ? 0 : 1); return drawFit(); }
  if (d.fam) { PK.fam = PK.fam === d.fam ? '' : d.fam; PK.n = 40; document.querySelectorAll('[data-fam]').forEach(x => x.setAttribute('aria-pressed', x.dataset.fam === PK.fam)); $('pkl').scrollTop = 0; return drawPicker(); }
  if (d.item) { const o = OF.items[d.item], V = b.hasAttribute('aria-expanded'); if (d.var) return choose(o, o[4][d.var]); if (!V) { const w = fold(PK.q).split(/\s+/).filter(Boolean); return choose(o, o[4].find((v, j) => (!PK.fam || family(v[1]) === PK.fam) && w.every(x => o.s[j].includes(x))) || o[4][0]); } PK.open = PK.open === +d.item ? '' : +d.item; return drawPicker(); }
  if (d.race) return toggleRace(d.race);
  if (d.one) return tickHere(d.one, 1);
  if (d.here) return tickHere(d.here);
  if (d.tick) return !d.all && leftOf(d.tick).length > 1 ? openPin(d.tick) : toggle(repOf(d.tick));
  if (d.pin) return openPin(d.pin, true);
  if (d.skip) return passMany(hereLeft(d.skip));
  if (d.add) return addStop(d.add);
  if (d.from && R && nextI() >= 0) { closeCard(); return reorder(BY[d.from], () => {}); }
  if (d.from) { const p = BY[d.from]; setStart([p.x, p.y, p.n]); R = null; saveRoute(); closeCard(); go('route'); pos('mid'); return toast('Départ : ' + p.n); }
  if (d.c || b.parentElement.dataset.c) { const c = b.parentElement.dataset.c; setConf(c, c === 'way' ? +d.v : d.v); return drawRoute(); }
  if (d.q) { const s = new Set(picked()); s.has(d.q) ? s.delete(d.q) : s.add(d.q); if (!s.size) return toast('Garde au moins un objectif.'); fineOpen = true; setConf('what', [...s]); return drawRoute(); }
  if (d.req) { openReq = openReq === d.req ? '' : d.req; return drawTrack(); }
  if (d.set) { const i = d.set.indexOf(':'), r = d.set.slice(0, i), s = d.set.slice(i + 1), o = setInfo(r, s); if (o.ok && !o.man) return toast('Série complète grâce aux lieux cochés.'); setVal('set:' + d.set, o.man ? 0 : 1); return refresh(); }
  if (d.step) { const q = RQ[openReq], st = q.money ? 5000 : 1; setCount(q, CNT[q.k] + st * d.step); return refresh(); }
  if (d.show) { const k = RQ[d.show].from || d.show; go('map', { t: RQ[d.show].t, k: [...new Set(REQP[k].map(p => p.k))], r: k }); pos('peek'); return fitAll(); }
  if (d.trace) return traceOne(d.trace);
  if (d.k) { if (!FOC && !conf('mk', null)) return setMap([d.k]); const s = new Set(mapOn()); s.has(d.k) ? s.delete(d.k) : s.add(d.k); return setMap(s.size === Object.keys(KIND).length ? null : [...s]); }
  if (d.mall) return setMap(+d.mall ? null : []);
  if (d.cat) { const K = CATS[d.cat][1], s = new Set(FOC ? [] : conf('mk', null) || []), all = K.every(k => s.has(k)); K.forEach(k => all ? s.delete(k) : s.add(k)); return setMap([...s]); }
  switch (b.id) {
    case 'pct': return go('track');
    case 'findBtn': go('map'); pos('full'); return $('q').focus();
    case 'fpx': return closeFind();
    case 'd3Btn': return set3d(!is3d);
    case 'fltBtn': if (query) { query = ''; if ($('q')) $('q').value = ''; drawMapTab(); } return pos('mid');
    case 'majBtn': return reload(b.dataset.v);
    case 'fitBtn': return R ? fitRoute(1) : fitAll();
    case 'pick': picking = true; $('banner').hidden = false; closeCard(); return pos('peek');
    case 'cancelPick': picking = false; $('banner').hidden = true; return pos('mid');
    case 'go': ONLY = null; return makeRoute();
    case 'more': shown += 50; return drawRoute();
    case 'newr': { const o = R, s0 = S.m['c:start'], n = nextI(); if (o.prev) resume(); else { lastStart(o); R = null; saveRoute(); } refresh(); $('body').scrollTop = 0; if (n >= 0) toast(o.prev ? 'Trajet arrêté, le tien reprend' : 'Trajet arrêté', () => { R = o; if (s0) setConf('start', s0[0]); else setConf('start', home()); saveRoute(); refresh(); fitRoute(); }); return; }
    case 'fresh': lastStart(R); return makeRoute();
    case 'redo': { lastStart(R); if (R.fit && fitOf(R.fit)) { fitId = R.fit; if (!OF) await loadOutfits(); if (OF) return shopping(fitOf(fitId)).some(g => g.pins.length) ? traceFit() : toast('Toutes les pièces sont récupérées.'); } return makeRoute(); }
    case 'fitnew': return newFit({ n: 'Tenue ' + (fits().length + 1), w: 'j', p: {} });
    case 'fitrnd': return randomFit();
    case 'fitback': fitId = ''; drawFit(); return $('body').scrollTop = 0;
    case 'fitdel': { const f = fitOf(fitId); setVal('fit:' + f.id, null); fitId = ''; drawFit(); return toast('Tenue supprimée.', () => { saveFit(f); drawFit(); }); }
    case 'fitgo': return traceFit();
    case 'ofretry': return loadOutfits();
    case 'pkx': return closePicker();
    case 'pkm': PK.n += 60; return drawPicker();
    case 'pkdel': { const f = fitOf(fitId); f.p = { ...f.p }; delete f.p[PK.sl]; saveFit(f); closePicker(); return drawFit(); }
    case 'cx': return closeCard();
    case 'tipx': setConf('tip', 1); return refresh();
    case 'hx': return closeHelp();
    case 'undo': { const f = undo, was = sel; $('toast').hidden = true; if (f) f(); const n = nextI(); if (f && was && sel === was && n >= 0 && R.ids.includes(was) && !hereOf(R.ids[n]).includes(was)) openPin(R.ids[n], true); return; } // on revient à l'arrêt remis à faire
    case 'hidef': case 'hidef2': setConf('hide', hid() ? 0 : 1); return refresh();
    case 'focx': FOC = null; return refresh();
    case 'mplat': setConf('mp', conf('mp', 0) ? 0 : 1); return refresh();
    case 'nums': setConf('nums', conf('nums', 0) ? 0 : 1); return refresh();
    case 'bkc': { const t = JSON.stringify(S); $('bkt').value = t; const no = () => { $('bkt').select(); toast('Code affiché : copie-le à la main.'); }; return navigator.clipboard ? navigator.clipboard.writeText(t).then(() => toast('Sauvegarde copiée.'), no) : no(); }
    case 'lostY': return getBack();
    case 'lostN': setVal('neuf', 1); return refresh();
    case 'bkr': b.focus(); return applyCode($('bkt').value);
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'cat' && t.value) { const w = PRESET[t.value][1]; setConf('what', w); setConf('way', w ? 0 : 1); fineOpen = false; drawRoute(); $('cat').focus({ preventScroll: true }); return; }
  if (t.id === 'start' && t.value) { setConf('start', t.value); refresh(); const p = startPoint(); if (map) map.easeTo({ center: LL(p.x, p.y), padding: pad() }); }
  if (t.id === 'fitn') { const f = fitOf(fitId); if (f) { f.n = t.value.trim() || f.n; saveFit(f); } }
  if (t.id === 'pkt') { PK.ty = t.value; PK.n = 40; drawPicker(); }
  if (t.id === 'pks') { PK.so = t.value; drawPicker(); }
  if (t.id === 'ch' || t.id === 'ch2') { setVal('ch', t.value); refresh(); }
  if (t.id === 'meFile') { const L = [...t.files].slice(0, 30); t.value = ''; return readPics(L); }
  if (t.id === 'num') { const n = parseInt(t.value.replace(/\D/g, ''), 10); if (!isNaN(n)) setCount(RQ[openReq], n); t.blur(); refresh(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && /^(num|q|fitn|pkq)$/.test(e.target.id)) e.target.blur(); if (e.key === 'Escape') { if (!$('help').hidden) closeHelp(); else if (PK) closePicker(); else if (sel) closeCard(); } });
document.addEventListener('input', e => { if (e.target.id === 'q') { query = e.target.value; drawMapTab(); } if (e.target.id === 'pkq') { PK.q = e.target.value; PK.n = 40; PK.open = ''; drawPicker(); } });
document.addEventListener('toggle', e => { if (e.target.id === 'mfine') mFine = e.target.open; if (e.target.id === 'fine') fineOpen = e.target.open; if (e.target.id === 'opts') optOpen = e.target.open; if (/^tg-/.test(e.target.id)) tOpen[e.target.id.slice(3)] = e.target.open; }, true);
$('help').addEventListener('click', e => { if (e.target.id === 'help') closeHelp(); });
$('picker').addEventListener('click', e => { if (e.target.id === 'picker') closePicker(); });
document.addEventListener('gesturestart', e => e.preventDefault());

function refresh() {
  if (R && R.prev && !busyR && nextI() < 0) resume();
  if (!PINS.length) return;
  if (PINS.length && !val('pvd', 0) && TROPHY.some(t => val('t:' + t.k, 0))) { setVal('pvd', 1); TROPHY.forEach(t => val('t:' + t.k, 0) && prove(t)); }
  if (PINS.length && !val('pvg', 0) && (val('t:pest', 0) || val('t:bowling', 0))) { setVal('pvg', 1); ['pest', 'bowling'].forEach(k => val('t:' + k, 0) && prove(TR[k])); }
  compute();
  $('pct').firstElementChild.innerHTML = ico('trophy') + TN + '/' + ALL; $('pct').querySelector('i').style.width = TN / ALL * 100 + '%';
  drawLost(); drawRoute(); drawNext(); drawTrack(); drawFit(); drawMapTab(); if (sel) drawCard(); if (FP) drawFind();
  if (P === 'peek') pos('peek', true);
  paint(); paintTank(); cheer(); gates();
}

/* ---------- carte ---------- */
let map = null, ready = false, startM = null;
const LL = (x, y) => { const mx = .5 + (x / 32 - 512) / 16384, my = .5 + (y / 32 - 512) / 16384; return [mx * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI]; };
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; };
/* mêmes couleurs que la carte affichée en jeu, de jour comme de nuit, pour passer de l'une à l'autre sans réfléchir */
/* teintes de la carte du jeu, de jour ; formes et couleurs redessinées, aucune image du jeu */
const MAPC = { water: '#2f86a6', mid: '#3a96b6', shallow: '#53b0cb', foam: '#a5dbe6', land: '#82b08c', sand: '#d9c794', park: '#6fa27d', urban: '#a9b0b6', paved: '#dcdbe4', building: '#b7c1d7', ouvert: '#8b98bf', piscine: '#53b0cb', rail: '#8b93b3', minor: '#d9d5e2', street: '#dedbe8', main: '#e6e3ee', highway: '#f0e2b6', edge: '#a8946a' };
const T = () => MAPC, MZ = 76.44; // MZ : mètres du globe pour un mètre du jeu
const FC = f => ({ type: 'FeatureCollection', features: f });
const W = (...a) => ['interpolate', ['exponential', 1.6], ['zoom'], ...a];
function layers() {
  const t = T(), L = [{ id: 'bg', type: 'background', paint: { 'background-color': t.water } }];
  /* sous le niveau 8, un trait fait moins de 3 points : bouts et angles arrondis ne se voient pas mais coûtent un tiers des triangles */
  const J = ['step', ['zoom'], 'miter', 8, 'round'], C = ['step', ['zoom'], 'butt', 8, 'round'];
  const fill = (id, c, min) => L.push({ id, type: 'fill', source: 'g-' + id, minzoom: min || 0, paint: { 'fill-color': c, 'fill-antialias': !/^(building|streets|motorway)$/.test(id) } });
  fill('mid', t.mid); fill('shallow', t.shallow);
  L.push({ id: 'shore', type: 'line', source: 'g-land', layout: { 'line-join': 'round' }, paint: { 'line-color': t.foam, 'line-width': W(3, 2, 8, 9, 11, 26), 'line-blur': W(3, 1.4, 8, 5, 11, 15), 'line-opacity': .6 } });
  fill('land', t.land); fill('sand', t.sand); fill('park', t.park); fill('urban', t.urban); fill('paved', t.paved);
  L.push({ id: 'relief', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 4, .5, 7, .4, 9.5, .2], 'hillshade-shadow-color': '#2c5a4a', 'hillshade-highlight-color': '#e6f2c8', 'hillshade-accent-color': '#3f6f58', 'hillshade-illumination-direction': 315 } });
  fill('building', ['match', ['get', 'e'], 1, t.ouvert, t.building], 6.2);
  const line = (id, src, k, c, w, min) => L.push({ id, type: 'line', source: src, minzoom: min || 0, ...(k == null ? {} : { filter: ['==', ['get', 'k'], k] }), layout: { 'line-cap': C, 'line-join': J }, paint: { 'line-color': c, 'line-width': w } });
  line('rail', 'rail', null, t.rail, W(4, .5, 8, 1.4, 11, 4), 5.2);
  /* rues et autoroutes à leur vraie forme ; de loin, un trait les garde visibles */
  const edge = (id, c, w, min) => L.push({ id, type: 'line', source: 'g-' + id.slice(1), minzoom: min, layout: { 'line-join': J }, paint: { 'line-color': c, 'line-width': w } });
  line('r5', 'road', 5, t.minor, W(6, .35, 8, 1, 11, 5), 6);
  line('r3', 'road', 3, t.minor, W(5.5, .4, 8, 1.6, 11, 9), 5.6);
  fill('streets', t.street, 5.2); edge('xstreets', t.street, W(5, .8, 7.5, .5, 9, 0), 5.2);
  line('r1', 'road', 1, t.main, W(3.6, .4, 6.5, 2, 8, 2.6, 11, 12));
  line('r2', 'road', 2, t.street, W(6, .5, 8, 1.2, 11, 6), 6);
  edge('xmotorway', t.edge, W(3, 1.2, 6, 2.2, 9, 3, 11, 5), 3); line('r0', 'road', 0, t.highway, W(3, .9, 5, 1.6, 8, 2.4, 11, 8)); fill('motorway', t.highway);
  return L;
}
const cssImg = {};
function badge(name, color, glyph, faded, size) {
  const s = size || 30, r = 2, c = document.createElement('canvas'); c.width = c.height = s * r; const x = c.getContext('2d'); x.scale(r, r);
  x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 1.5, 0, 7); x.fillStyle = faded ? '#9a8c9c' : color; x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke();
  if (typeof glyph === 'string') { x.fillStyle = '#fff'; x.font = `700 ${glyph.length > 2 ? 11 : 14}px Outfit,system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(glyph, s / 2, s / 2 + .5); }
  else if (glyph) x.drawImage(glyph, s / 2 - 8, s / 2 - 8, 16, 16);
  const d = x.getImageData(0, 0, s * r, s * r);
  if (map.hasImage(name)) map.updateImage(name, d); else map.addImage(name, d, { pixelRatio: r });
}
/* arrêt à plusieurs objectifs : son numéro, et en petit combien il en reste ici */
function multiBadge(name, color, n, left) {
  const s = 46, r = 2, c = document.createElement('canvas'); c.width = c.height = s * r; const x = c.getContext('2d'); x.scale(r, r); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.beginPath(); x.arc(23, 23, 13.5, 0, 7); x.fillStyle = color; x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#fff'; x.font = `700 ${n.length > 2 ? 11 : 14}px Outfit,system-ui,sans-serif`; x.fillText(n, 23, 23.5);
  x.beginPath(); x.moveTo(32, 3); x.arcTo(45, 3, 45, 17, 7); x.arcTo(45, 17, 25, 17, 7); x.arcTo(25, 17, 25, 3, 7); x.arcTo(25, 3, 45, 3, 7); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#d81e64'; x.stroke();
  x.fillStyle = '#d81e64'; x.font = '700 11px Outfit,system-ui,sans-serif'; x.fillText('×' + left, 35, 10.6);
  const d = x.getImageData(0, 0, s * r, s * r); if (map.hasImage(name)) map.updateImage(name, d); else map.addImage(name, d, { pixelRatio: r });
}
function repBadge(name, color, glyph) {
  const s = 34, r = 2, c = document.createElement('canvas'); c.width = c.height = s * r; const x = c.getContext('2d'); x.scale(r, r);
  const box = (i, q) => { x.beginPath(); x.moveTo(i + q, i); x.arcTo(s - i, i, s - i, s - i, q); x.arcTo(s - i, s - i, i, s - i, q); x.arcTo(i, s - i, i, i, q); x.arcTo(i, i, s - i, i, q); x.closePath(); };
  box(1, 10); x.fillStyle = 'rgba(44,18,49,.28)'; x.fill(); box(2, 9); x.fillStyle = color; x.fill(); box(4.4, 6.8); x.fillStyle = '#fff'; x.fill();
  if (glyph) x.drawImage(glyph, 8, 8, 18, 18);
  const d = x.getImageData(0, 0, s * r, s * r);
  if (map.hasImage(name)) map.updateImage(name, d); else map.addImage(name, d, { pixelRatio: r });
}
const glyphImg = (k, c = '#fff') => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${(ICON[k] || ICON.pin).replace(/currentColor/g, c)}</svg>`); });
/* noms : 0 comté, 1 ville ou grand lieu, 2 quartier, 3 repère connu ; blancs cernés de sombre, comme en jeu */
const LST = [['600 14px', 1.6, '#fff', 1], ['700 17px', 0, '#fff', 0], ['600 14.5px', 0, '#fff', 0], ['500 12.5px', 0, '#fff6d8', 0], ['italic 500 15px', 1.2, '#dff3fa', 0]];
function labelImgs(L) {
  L.forEach((l, i) => {
    const [w0, sp, col, up] = LST[l[3]], n = up ? l[0].toUpperCase() : l[0], r = 2, c = document.createElement('canvas'), x = c.getContext('2d'), f = w0 + ' Outfit,system-ui,sans-serif'; x.font = f;
    const ch = [...n], w = Math.ceil(x.measureText(n).width + sp * ch.length) + 12; c.width = w * r; c.height = 26 * r; x.scale(r, r); x.font = f; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 4.5; x.strokeStyle = l[3] === 4 ? 'rgba(24,72,96,.6)' : 'rgba(38,28,58,.88)'; x.fillStyle = col;
    for (const st of [1, 0]) { let px = 6; for (const g of sp ? ch : [n]) { st ? x.strokeText(g, px, 13) : x.fillText(g, px, 13); px += x.measureText(g).width + sp; } }
    const d = x.getImageData(0, 0, c.width, c.height); if (map.hasImage('l' + i)) map.updateImage('l' + i, d); else map.addImage('l' + i, d, { pixelRatio: r });
  });
}
let LABELS = [], lastPins = '';
const src = (id, d) => { const s = map.getSource(id); if (s) s.setData(d); };
function paint() {
  if (!ready) return;
  const M = tab === 'map' && !FP, on = new Set(layersOn()), RT = M ? null : R, inR = RT ? new Set(RT.ids) : null, gray = p => !isRep(p.k) && full(p.id);
  const vis = PINS.filter(p => inR && inR.has(p.id) || repOf(p.id) !== p.id ? false : isRep(p.k) ? false : p.id === sel || on.has(p.k) && (M ? inMap(p) && (!FOC || !FOC.r || p.r === FOC.r) : full(p.id) ? !!(p.r || trophyOf(p)) : (!R || p.r === 'gang') && useful(p) && !spare(p)));
  const key = (M ? 'M' : '') + vis.length + '|' + vis.reduce((a, p) => (a * 31 + p.i * 2 + (gray(p) ? 1 : 0)) % 1000000007, 7);
  const RP = PINS.filter(p => isRep(p.k) && on.has(p.k) && !(inR && inR.has(p.id)));
  src('reps', FC(M ? [] : RP.map(p => ({ type: 'Feature', properties: { i: p.i, m: 'r-' + p.k, o: REPS.includes(p.k) ? REPS.indexOf(p.k) : 9 }, geometry: { type: 'Point', coordinates: p.ll } }))));
  if (M) { vis.push(...RP); }
  const key2 = key + '|' + (M ? RP.length : '');
  if (key2 !== lastPins) { lastPins = key2; const g = map.getSource('pins'); const cz = vis.length > 1200 ? 7 : 6; /* beaucoup de points : regroupés un cran de plus, sinon la ville disparaît dessous */ if (g && (!!g.workerOptions.cluster !== M || M && cluZ !== cz)) { cluZ = cz; g.setClusterOptions({ cluster: M, clusterRadius: 54 * 16, clusterMaxZoom: cz }); } dense(M && cz > 6); const nb = {}; for (const p of vis) nb[p.k] = (nb[p.k] || 0) + 1; /* vus de loin, les lieux rares passent devant */ src('pins', FC(vis.map(p => ({ type: 'Feature', properties: { i: p.i, o: nb[p.k] + (gray(p) ? 1e4 : 0), c: gray(p) ? '#9a8c9c' : KIND[p.k][1], m: (isRep(p.k) ? 'r-' : 'k-') + p.k + (gray(p) ? '-f' : '') }, geometry: { type: 'Point', coordinates: p.ll } })))); }
  const n = nextI(), L = [], N = [];
  if (RT) {
    R.legs.forEach((l, i) => { if (n >= 0 && i > n && doneStop(R.ids[i])) return; const c = []; for (let j = 0; j < l.p.length; j += 2) c.push(LL(l.p[j], l.p[j + 1]));
      /* hors route, le trait devient pointillé */
      const s = i === n ? 2 : i < n || n < 0 ? 0 : conf('nums', 0) ? 1 : 3, put = (a, b, w) => b - a > 1 && L.push({ type: 'Feature', properties: { s, w }, geometry: { type: 'LineString', coordinates: c.slice(a, b) } }), k = c.length;
      if (l.foot) return put(0, k, 1);
      const u = l.u || 0, v = l.v || 0; put(u, k - v, 0); if (u) put(0, u + 1, 1); if (v) put(k - v - 1, k, 1);
    });
    /* en vue : l'arrêt en cours et les deux suivants gardent leur numéro, les autres deviennent de petits points */
    const nums = conf('nums', 0), top = new Set(FP && FG.length ? FG : n >= 0 ? groupOf(R.ids[n]) : []);
    if (!FP) for (let i = n; i >= 0 && i < R.ids.length && new Set([...top].map(id => hereOf(id)[0])).size < 3; i++) if (!doneStop(R.ids[i])) top.add(R.ids[same().h[i]]);
    if (!FP) for (const id of [...top]) top.add(hereOf(id)[0]);
    R.ids.forEach((id, i) => { const p = BY[id], far = !top.has(id) && (FP || !nums); if (FP ? far : same().h[i] !== i) return; const fin = FP ? doneStop(id) : !hereLeft(id).length, cur = FP ? i === n : n >= 0 && same().h[n] === i; N.push({ type: 'Feature', properties: { i: p.i, m: far ? '' : 'n|' + same().num[i] + '|' + (fin ? 0 : KIND[p.k][1]) + (!FP && !fin && hereLeft(id).length > 1 ? '|' + hereLeft(id).length : ''), c: fin ? '#9a8c9c' : KIND[p.k][1], z: far ? -1 : cur ? 1 : 0, o: cur ? -1 : i }, geometry: { type: 'Point', coordinates: p.ll } }); });
  }
  src('route', FC(L)); src('stops', FC(N)); paintAcc(); routePont();
  const s = RT ? R.at && nextI() >= 0 ? { x: R.at[1], y: R.at[2] } : { x: R.start[0], y: R.start[1] } : startPoint();
  if (!startM) { const e = document.createElement('div'); e.className = 'start'; startM = new maplibregl.Marker({ element: e }).setLngLat(LL(s.x, s.y)).addTo(map); } else startM.setLngLat(LL(s.x, s.y));
  startM.getElement().hidden = M;
  paintSel();
}
/* repères d'accès (où se garer, tour…) du lieu ouvert, sinon de l'étape en cours */
function paintAcc() {
  if (!ready) return;
  const i = nextI(), a = ACCESS[sel || i >= 0 && R.ids[i]] || ACCESS[i >= 0 && R.ids[i]];
  src('acc', FC((a && a.m || []).map(m => ({ type: 'Feature', properties: { m: 'a|' + m[2] }, geometry: { type: 'Point', coordinates: LL(m[0], m[1]) } }))));
}
/* étiquette avec sa pointe, posée sur l'endroit exact */
function flag(id, t) {
  const r = 2, c = document.createElement('canvas'), x = c.getContext('2d'), f = '700 13px Outfit,system-ui,sans-serif'; x.font = f;
  const w = Math.ceil(x.measureText(t).width) + 18, h = 32; c.width = w * r; c.height = h * r; x.scale(r, r);
  x.fillStyle = '#2c1231'; x.beginPath(); x.moveTo(w / 2, 1); x.lineTo(w / 2 + 6, 8); x.arcTo(w - 1, 8, w - 1, 31, 7); x.arcTo(w - 1, 31, 1, 31, 7); x.arcTo(1, 31, 1, 8, 7); x.arcTo(1, 8, w / 2, 8, 7); x.lineTo(w / 2 - 6, 8); x.closePath(); x.fill();
  x.font = f; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, 20);
  map.addImage(id, x.getImageData(0, 0, w * r, h * r), { pixelRatio: r });
}
/* bouteille de plongée : posée sur la carte pour le plongeon en cours, et montrée d'un geste */
let tankM = null, tankE = null;
function paintTank() {
  if (!map) return; const n = nextI(), p = BY[FP || sel || n >= 0 && R.ids[n]], on = p && deep(p) && !full(p.id) && (FP || sel || tankStop(R.ids, n));
  if (!on) { if (tankM) tankM.remove(); tankM = null; return; }
  const g = tankOf(p); if (!tankE) { tankE = document.createElement('div'); tankE.className = 'tankm'; tankE.innerHTML = ico('tank') + '<b>Bouteille</b>'; }
  if (!tankM) tankM = new maplibregl.Marker({ element: tankE, anchor: 'bottom' }).setLngLat(LL(g[0], g[1])).addTo(map); else tankM.setLngLat(LL(g[0], g[1]));
}
function showTank(id) {
  if (FP) closeFind(true); const p = BY[id], g = tankOf(p); sel = hereOf(id).includes(sel) ? sel : null; if (!sel) { sel = id; drawCard(); drawNext(); } if (!wide()) pos('peek'); paintSel(); paintTank();
  map.easeTo({ center: LL(g[0], g[1]), zoom: 9, padding: pad(true), duration: calm ? 0 : 700 });
}
function paintSel() { paintAcc(); paintTank(); if (ready) src('sel', FC(sel ? [{ type: 'Feature', properties: { m: (isRep(BY[sel].k) ? 'r-' : 'k-') + BY[sel].k, s: R && R.ids.includes(sel) ? 1 : 0 }, geometry: { type: 'Point', coordinates: BY[sel].ll } }] : [])); }
function fitAll() { if (map && is3d) return see3d(); map && map.fitBounds([LL(225 * 32, 800 * 32), LL(600 * 32, 235 * 32)], { padding: pad(), duration: calm ? 0 : 600 }); }
let grown = null, see3d = null;
/* l'île reste à l'écran : un geste ne dézoome pas au-delà de l'île entière, et ne pousse pas la carte au large */
function limits() {
  const B = [175, 605, 215, 800], far = (t, d) => { const c = Math.cos(t.pitch * Math.PI / 180), D = t.cameraToCenterDistance || 1.5 * t.height; return d < 0 ? [d * D / (D * c + d * Math.sin(t.pitch * Math.PI / 180)), 1 + d * Math.tan(t.pitch * Math.PI / 180) / D] : [d / c, 1]; };
  /* zoom où l'île entière tient dans la partie visible ; en 3D, elle est aplatie et rétrécie par la distance */
  const fitZ = () => { const p = pad(), t = map.transform, w = t.width - p.left - p.right, h = t.height - p.top - p.bottom, k = far(t, (p.top - p.bottom) / 2)[1]; return Math.log2(32 * k * Math.min(w / 375, h / (565 * Math.cos(t.pitch * Math.PI / 180)))) - .1; };
  /* écart au sol, en unités, entre le milieu de l'écran et le milieu de la partie visible */
  const seen = (t, z) => { const p = pad(), o = t.centerOffset, k = 32 / 2 ** z, a = t.bearing * Math.PI / 180, ox = (p.left - p.right) / 2 - o.x, oy = far(t, (p.top - p.bottom) / 2 - o.y)[0]; return [(ox * Math.cos(a) - oy * Math.sin(a)) * k, (ox * Math.sin(a) + oy * Math.cos(a)) * k]; };
  see3d = () => { const z = fitZ() + .05, [dx, dy] = seen(map.transform, z); map.easeTo({ zoom: z, center: LL((412 - dx) * 32, (517 - dy) * 32), padding: { left: 0, right: 0, top: 0, bottom: 0 }, duration: calm ? 0 : 600 }); };
  /* rest = zoom d'avant le geste. On règle transform directement : map.setMinZoom() interromprait le geste */
  let rest = map.getZoom();
  map.on('movestart', e => { if (e.originalEvent) map.transform.minZoom = Math.max(2.6, Math.min(fitZ(), rest)); });
  map.on('moveend', () => { map.transform.minZoom = 2.6; rest = map.getZoom(); });
  /* panneau ouvert ou replié, ou fin de geste au large : l'île se replace dans la partie visible, et s'agrandit si la place le permet */
  const settle = grow => {
    if (map.isMoving() || P === 'full') return; const z = Math.max(map.getZoom(), grow && P === 'peek' ? fitZ() : 0), c = map.transform.getConstrained(map.getCenter(), z).center, a = map.project(c), b = map.project(map.getCenter());
    if (z > map.getZoom() + .05 || Math.hypot(a.x - b.x, a.y - b.y) > 6) map.easeTo({ zoom: z, center: c, duration: calm ? 0 : 350 });
  };
  grown = () => setTimeout(settle, 380, true);
  map.on('moveend', e => { if (e.originalEvent) setTimeout(settle, 60); });
  const clamp = (v, a, b, h) => { const m = (a + b) / 2; return Math.max(Math.min(a + h, m - 30), Math.min(Math.max(b - h, m + 30), v)); };
  Object.getPrototypeOf(map.transform).getConstrained = function (c, z) {
    z = Math.max(this.minZoom, Math.min(this.maxZoom, +z));
    /* on borne le point vu au milieu de la partie visible, pas celui du milieu de l'écran, caché par le panneau */
    const p = pad(), [dx, dy] = seen(this, z), f = Math.max(.35, .95 - .3 * Math.max(0, z - fitZ())), /* serré quand l'île tient à l'écran, large quand on est près */
      h = f * Math.min(this.width - p.left - p.right, this.height - p.top - p.bottom) / 2 * 32 / 2 ** z / Math.cos(this.pitch * Math.PI / 180);
    const x = c.lng / 360 * 16384 + 512 + dx, y = 512 - Math.log(Math.tan(Math.PI / 4 + c.lat * Math.PI / 360)) / (2 * Math.PI) * 16384 + dy, X = clamp(x, B[0], B[1], h), Y = clamp(y, B[2], B[3], h);
    return { center: X === x && Y === y ? c : new maplibregl.LngLat(...LL((X - dx) * 32, (Y - dy) * 32)), zoom: z };
  };
}
/* long trajet : on cadre les prochains arrêts ; le bouton de cadrage montre tout */
function fitRoute(all) {
  if (!map || !R) return; const n = nextI(), near = !all && n >= 0 && R.ids.length - n > 30, o = near && n ? BY[R.ids[n - 1]] : { x: R.start[0], y: R.start[1] };
  frame([o, ...(near ? R.ids.slice(n, n + 8) : R.ids).map(i => BY[i])].flatMap(q => [q.x, q.y]), { max: 9 });
}
/* ---------- vue 3D : relief et immeubles. Si l'appareil peine, on baisse la définition, puis on revient en 2D ---------- */
let is3d = false;
/* définition : pleine à l'arrêt. En mouvement, LOW s'ajuste par petits pas à ce que l'appareil tient, sans descendre là où ça se verrait.
   On passe à côté de map.resize(), qui interromprait le geste en cours : la taille change juste avant le dessin de l'image suivante, donc sans clignoter. */
const FULL = Math.min(3, window.devicePixelRatio || 1), LOW0 = on => on ? Math.min(FULL, 2.3) : FULL; /* finesse du sol en 3D : la carte y est peinte sur des carreaux de 512 × ce nombre de points */
const FINE3D = +(new URLSearchParams(location.search).get('q3') || Math.min(3, Math.ceil(FULL)));
const ground = n => { try { const P = map.painter, C = P.renderToTexture.constructor; if (map.terrain.qualityFactor === n) return; map.terrain.qualityFactor = n; P.renderToTexture.destruct(); P.renderToTexture = new C(P, map.terrain); map.triggerRepaint(); } catch (e) {} };
let LITE = 0, LOST = 0, watchT = 0;
let LOW = FULL, sharpT = 0, want = 0;
const sharp = r => { clearTimeout(sharpT); if (Math.abs(map.getPixelRatio() - r) < .01) { want = 0; return; } want = r; map.triggerRepaint(); };
function sharpen() {
  const draw = map._render;
  map._render = function (t) {
    if (want) { this._overridePixelRatio = want; want = 0; const [w, h] = this._containerDimensions(), k = this._getClampedPixelRatio(w, h); this._resizeCanvas(w, h, k); this.painter.resize(w, h, k); }
    return draw.call(this, t);
  };
  map.on('movestart', () => sharp(LOW));
  map.on('moveend', () => { map.triggerRepaint(); clearTimeout(sharpT); sharpT = setTimeout(() => { if (!map.isMoving()) sharp(FULL); }, 160); });
}
/* ---------- décor de la 3D : immeubles étagés, ombres au sol, ponts au-dessus de l'eau, brume au loin ---------- */
let BAT = [];
const DECOR = ['ombre3', 'eau3', 'pile3', 'pont3', 'route3', 'bat3'], D3 = { on: false, h: null };
/* une tour : un socle, un corps un peu en retrait, un sommet plus étroit. Les petits immeubles restent d'un bloc */
function etages(h, p, e1) {
  const f = (z, b, r) => ({ type: 'Feature', properties: { h: z * MZ, b: b * MZ, e: e1 }, geometry: { type: 'Polygon', coordinates: r } });
  const L = p.map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(LL(r[i], r[i + 1])); o.push(o[0]); return o; });
  if (h < 34 || p.length > 1) return [f(h, 0, L)];
  const e = p[0], n = e.length / 2; let A = 0, X = 0, Y = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = e[2 * i] * e[2 * j + 1] - e[2 * j] * e[2 * i + 1]; A += c; X += (e[2 * i] + e[2 * j]) * c; Y += (e[2 * i + 1] + e[2 * j + 1]) * c; }
  X /= 3 * A; Y /= 3 * A; if (Math.abs(A) / 2 > 9000) return [f(h, 0, L)];
  const k = z => { const o = []; for (let i = 0; i < n; i++) o.push(LL(X + (e[2 * i] - X) * z, Y + (e[2 * i + 1] - Y) * z)); o.push(o[0]); return [o]; };
  return h < 80 ? [f(h * .88, 0, L), f(h, h * .88, k(.72))] : [f(12, 0, L), f(h * .82, 12, k(.9)), f(h * .95, h * .82, k(.74)), f(h, h * .95, k(.42))];
}
async function decor3() {
  D3.on = true;
  map.setLight({ anchor: 'map', position: [1.4, 335, 38], color: '#ffffff', intensity: .34 });
  map.setSky({ 'sky-color': '#7fc4e6', 'horizon-color': '#f6e3cf', 'fog-color': '#dcebf0', 'sky-horizon-blend': .7, 'horizon-fog-blend': .6, 'fog-ground-blend': .72 });
  if (!map.getSource('g-vol')) map.addSource('g-vol', { type: 'geojson', maxzoom: 10, tolerance: .3, data: FC(BAT.flatMap(b => b[0] > 0 ? etages(b[0], b.slice(1), b.e) : [])) });
  const bat = () => map.addLayer({ id: 'bat3', type: 'fill-extrusion', source: 'g-vol', minzoom: 6, paint: { 'fill-extrusion-color': ['match', ['get', 'e'], 1, ['interpolate', ['linear'], ['get', 'h'], 0, '#9aa6cb', 90 * MZ, '#8f9ecb', 250 * MZ, '#8595cb'], ['interpolate', ['linear'], ['get', 'h'], 0, '#c9d0e2', 90 * MZ, '#bac5e2', 250 * MZ, '#adbae0']], 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 6, 0, 6.8, ['get', 'h']], 'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 6, 0, 6.8, ['get', 'b']], 'fill-extrusion-vertical-gradient': true } }, 'sel');
  bat();
  if (!D3.h) {
    let o; try { const r = await fetch(fi('trois.json')); if (!r.ok) return; o = await r.json(); } catch (e) { return; }
    const ring = r => { const c = []; for (let i = 0; i < r.length; i += 2) c.push(LL(r[i], r[i + 1])); c.push(c[0]); return c; }, F = (p, r) => ({ type: 'Feature', properties: p, geometry: { type: 'Polygon', coordinates: r.map(ring) } }), S = (id, d) => map.addSource(id, { type: 'geojson', maxzoom: 11, tolerance: .2, data: FC(d) });
    if (!D3.h) {
      D3.h = {}; for (let i = 0; i < o.c.length; i += 3) { const h = o.c[i], x = o.c[i + 1], y = o.c[i + 2]; (D3.h[(x >> 5) + ',' + (y >> 5)] ||= []).push([x, y, h]); }
      S('g-ombre', o.o.map(r => F({}, r))); S('g-eau', o.e.map(([k, ...r]) => F({ k }, r))); S('g-pile', o.p.map(([h, ...r]) => F({ h: h * MZ }, r))); S('g-pont', o.t.map(([h, k, ...r]) => F({ h: h * MZ, k }, r))); S('g-route3', []);
    }
  }
  if (!D3.on || map.getLayer('pont3')) return;
  const ap = (a, b) => ['interpolate', ['linear'], ['zoom'], a, 0, a + .5, b];
  map.addLayer({ id: 'ombre3', type: 'fill', source: 'g-ombre', minzoom: 6.6, paint: { 'fill-color': '#25204a', 'fill-opacity': ap(6.6, .3), 'fill-antialias': false } }, 'rwc');
  map.addLayer({ id: 'eau3', type: 'fill', source: 'g-eau', minzoom: 7.8, paint: { 'fill-color': ['match', ['get', 'k'], 1, '#4aa6c2', '#2f86a6'], 'fill-opacity': ap(7.8, 1) } }, 'sdot');
  map.addLayer({ id: 'pile3', type: 'fill-extrusion', source: 'g-pile', minzoom: 7.8, paint: { 'fill-extrusion-color': '#b3a994', 'fill-extrusion-height': ['get', 'h'] } }, 'bat3');
  map.addLayer({ id: 'pont3', type: 'fill-extrusion', source: 'g-pont', minzoom: 7.8, paint: { 'fill-extrusion-color': ['match', ['get', 'k'], 1, '#e6d7a9', '#d2cede'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['max', 0, ['-', ['get', 'h'], 2.2 * MZ]], 'fill-extrusion-vertical-gradient': false } }, 'bat3');
  map.addLayer({ id: 'route3', type: 'fill-extrusion', source: 'g-route3', minzoom: 7.8, paint: { 'fill-extrusion-color': ['match', ['get', 's'], 2, '#d81e64', 1, '#7a2f8f', 3, '#8d57a0', '#9a8c9c'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-vertical-gradient': false } }, 'bat3');
  routePont();
}
/* le tracé passe sur le pont, pas dessous */
function routePont() {
  if (!D3.on || !D3.h || !map.getSource('g-route3')) return;
  const F = [], n = R ? nextI() : -1;
  const at = (x, y) => { let b = 0, m = 200; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of D3.h[((x >> 5) + i) + ',' + ((y >> 5) + j)] || []) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < m) { m = d; b = q[2]; } } return b; };
  if (R) R.legs.forEach((l, i) => {
    if (l.foot || n >= 0 && i > n && doneStop(R.ids[i])) return; const s = i === n ? 2 : i < n || n < 0 ? 0 : conf('nums', 0) ? 1 : 3, p = l.p;
    for (let j = 2; j < p.length; j += 2) {
      const dx = p[j] - p[j - 2], dy = p[j + 1] - p[j - 1], L = Math.hypot(dx, dy), k = Math.ceil(L / 8); if (!L) continue; const ux = dx / L, uy = dy / L;
      for (let q = 0; q < k; q++) { const a = L * q / k, c = L * (q + 1) / k, h = at(p[j - 2] + ux * (a + c) / 2, p[j - 1] + uy * (a + c) / 2); if (!h) continue;
        const P = (t, w) => LL(p[j - 2] + ux * t - uy * w, p[j - 1] + uy * t + ux * w), g = [P(a - .4, -3.4), P(c + .4, -3.4), P(c + .4, 3.4), P(a - .4, 3.4)]; g.push(g[0]);
        F.push({ type: 'Feature', properties: { s, h: (h + .7) * MZ, b: h * MZ }, geometry: { type: 'Polygon', coordinates: [g] } }); }
    }
  });
  src('g-route3', FC(F));
}
function set3d(on, quiet) {
  if (!map || !ready || on === is3d) return;
  is3d = on; setConf('3d', on ? 1 : 0); 
  const b = $('d3Btn'); b.textContent = on ? '2D' : '3D'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Revenir en vue 2D' : 'Vue 3D');
  try {
    if (on) {
      LOW = LOW0(true); map.setMaxPitch(62); map.setTerrain({ source: 'dem3', exaggeration: 1.25 });
      ground(LITE ? 2 : FINE3D);
      map.setLayoutProperty('building', 'visibility', 'none');
      /* roche, falaises et forêt de la montagne : seulement en 3D, la carte à plat garde ses teintes */
      map.addLayer({ id: 'roche', type: 'raster', source: 'roche', paint: { 'raster-fade-duration': 0, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 3.5, .7, 5, 1] } }, 'building');
      decor3();
      map.dragRotate.enable(); map.touchPitch.enable(); map.touchZoomRotate.enableRotation();
      map.easeTo({ pitch: 55, bearing: -12, zoom: Math.max(map.getZoom(), 5.4), duration: calm ? 0 : 900 });
      if (!conf('3dn', 0) && !quiet) { setConf('3dn', 1); toast('Deux doigts pour tourner et incliner. Routes, côtes et emprise des bâtiments : tracé du jeu. Relief et hauteurs : estimés.'); }
    } else {
      for (const id of [...DECOR, 'roche']) if (map.getLayer(id)) map.removeLayer(id);
      map.setSky(); D3.on = false;
      map.setLayoutProperty('building', 'visibility', 'visible'); map.dragRotate.disable(); map.touchPitch.disable(); map.touchZoomRotate.disableRotation();
      map.setTerrain(null); LOW = LOW0(false);
      if (calm) map.jumpTo({ pitch: 0, bearing: 0 }); else map.easeTo({ pitch: 0, bearing: 0, duration: 500 });
    }
  } catch (e) { if (on) { set3d(false); toast('La vue 3D ne marche pas sur cet appareil. Retour en 2D.'); } }
}
/* mesure la fluidité pendant les mouvements et ajuste LOW : moins fin sous 28 images par seconde, plus fin au-dessus de 50.
   Si la 3D reste sous 11 images par seconde au plus bas, retour en 2D */
function watch() {
  let T = [], last = 0, bad = 0;
  map.on('render', () => { const t = performance.now(); if (map.isMoving() && last && t - last < 1500) T.push(t - last); last = map.isMoving() ? t : 0; });
  clearInterval(watchT); watchT = setInterval(() => {
    if (T.length < 12) return;
    const m = T.sort((a, b) => a - b)[T.length >> 1], least = Math.min(FULL, 1.5); T = [];
    if (m > 36 && LOW > least) LOW = Math.max(least, LOW - .35); else if (m < 20 && LOW < FULL) LOW = Math.min(FULL, LOW + .2);
    if (m > 36 && LOW <= least && is3d) ground(2); // sol un peu moins fin plutôt que des saccades
    if (m < 90 || !is3d) { bad = 0; return; }
    if (++bad < 3 || LOW > least) return; bad = 0;
    const quit = () => { if (map.isMoving()) return setTimeout(quit, 300); if (!is3d) return; // jamais au milieu d'un geste
      if (is3d) set3d(false); toast('La vue 3D rame sur cet appareil. Retour en 2D.'); };
    quit();
  }, 1200);
}
/* de près : contours fins des rues et des autoroutes, chargés une fois la carte affichée. De loin, les formes simples restent */
const NEAR = 7.6;
async function fine() {
  try {
    const r = await fetch(fi('fin.json')); if (!r.ok) return; const o = await r.json(), k = 32 / o.u;
    const ring = r => { const c = []; let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) c.push(LL((x += r[i]) * k, (y += r[i + 1]) * k)); c.push(c[0]); return c; };
    for (const [id, a, c, under] of [['finr', o.r, T().street, 'r1'], ['finj', o.j, T().highway, 'motorway']]) {
      const F = []; for (const b of a) { F.push({ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: b.map(p => p.map(ring)) } }); }
      map.addSource('g-' + id, { type: 'geojson', maxzoom: 11, tolerance: .3, data: FC(F) });
      map.addLayer({ id, type: 'fill', source: 'g-' + id, minzoom: NEAR, paint: { 'fill-color': c } }, under);
      await new Promise(f => setTimeout(f, 60));
    }
    /* piscines et pontons */
    fetch(fi('rives.json')).then(r => r.ok && r.json()).then(v => { if (v) for (const [id, c] of [['ponton', T().urban], ['piscine', T().piscine]]) {
      map.addSource('g-' + id, { type: 'geojson', maxzoom: 11, tolerance: .3, data: FC(v[id].map(p => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: p.map(q => { const o = []; for (let i = 0; i < q.length; i += 2) o.push(LL(q[i] * 2, q[i + 1] * 2)); o.push(o[0]); return o; }) } }))) });
      map.addLayer({ id, type: 'fill', source: 'g-' + id, minzoom: 8, paint: { 'fill-color': c } }, 'building');
    } }).catch(() => {});
    /* les formes simples se retirent quand les fines sont prêtes */
    const done = () => {
      if (!map.isSourceLoaded('g-finr') || !map.isSourceLoaded('g-finj')) return map.once('idle', done);
      for (const id of ['streets', 'xstreets', 'motorway', 'xmotorway']) { const l = map.getLayer(id); map.setLayerZoomRange(id, l.minzoom, NEAR + .3); }
      for (const id of ['r1', 'r2']) map.setPaintProperty(id, 'line-opacity', ['interpolate', ['linear'], ['zoom'], 8, 1, 8.8, 0]);
    };
    map.once('idle', done);
  } catch (e) {}
}
/* vue de loin, les lieux proches se réunissent sous leur nombre */
function bulle(id, n) {
  const r = 3, s = n < 10 ? 28 : n < 50 ? 34 : n < 150 ? 40 : 46, c = document.createElement('canvas'); c.width = c.height = s * r; const x = c.getContext('2d'); x.scale(r, r);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - .5, 0, 7); x.fill(); x.fillStyle = '#5b2a63'; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 3, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = '700 ' + (s < 34 ? 13 : 14) + 'px Outfit, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, s / 2, s / 2 + 1);
  map.addImage(id, x.getImageData(0, 0, s * r, s * r), { pixelRatio: r });
}
/* le téléphone a repris la mémoire du dessin : la carte est refaite au même endroit, sans recharger la page */
let baseData = null, lostN = [];
async function rebuild() {
  if (!LOST || document.hidden) return; LOST = 0; if (FP) closeFind();
  lostN = [...lostN.filter(t => now() - t < 6e5), now()]; LITE = 1;
  try { back = JSON.parse(localStorage[VIEW]); } catch (e) { back = null; }
  if (back && lostN.length > 1) { back.d = 0; if (is3d) toast('La vue 3D demande trop à cet appareil. Retour en 2D.'); }
  const o = map; ready = false; is3d = false; D3.on = false; D3.h = null; startM = tankM = null; lastPins = ''; want = 0; clearTimeout(sharpT); LOW = LOW0(false);
  if (back && !back.d) { setConf('3d', 0); const b = $('d3Btn'); b.textContent = '3D'; b.setAttribute('aria-pressed', false); b.setAttribute('aria-label', 'Vue 3D'); }
  try { o.remove(); } catch (e) {}
  $('map').innerHTML = '';
  try { await initMap(baseData); } catch (e) { map = null; }
  setTimeout(() => { back = null; }, 6e3);
}
async function initMap(base) {
  baseData = base;
  const ring = r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(LL(r[i] * 2, r[i + 1] * 2)); return o; };
  const poly = a => ({ type: 'geojson', maxzoom: 11, tolerance: .5, data: FC((a || []).map(p => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: p.map(ring) } }))) });
  const src0 = {}; for (const k of ['mid', 'shallow', 'land', 'sand', 'park', 'urban', 'paved', 'streets', 'motorway']) src0['g-' + k] = poly(base[k]);
  /* bâtiments en mètres, avec leur hauteur ; relief en tuiles */
  { const o = new Set(base.ouvert); BAT = base.building; BAT.forEach((b, i) => { b.e = o.has(i) ? 1 : 0; }); } /* e : on peut y entrer, toit plus foncé comme dans le jeu */
  src0['g-building'] = { type: 'geojson', maxzoom: 10, tolerance: .3, data: FC(base.building.map(b => ({ type: 'Feature', properties: { e: b.e }, geometry: { type: 'Polygon', coordinates: b.slice(1).map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(LL(r[i], r[i + 1])); return o; }) } }))) };
  for (const k of ['dem', 'dem3']) src0[k] = { type: 'raster-dem', tiles: [new URL('dem/', document.baseURI).href + '{z}/{x}/{y}.png' + VQ], tileSize: 256, encoding: 'mapbox', minzoom: 4, maxzoom: 7, bounds: [...LL(128 * 32, 896 * 32), ...LL(640 * 32, 128 * 32)] };
  src0.roche = { type: 'raster', tiles: [new URL('roche/', document.baseURI).href + '{z}/{x}/{y}.webp' + VQ], tileSize: 512, minzoom: 6, maxzoom: 8, bounds: [...LL(225 * 32, 435 * 32), ...LL(600 * 32, 235 * 32)] };
  src0.rail = { type: 'geojson', data: FC(base.rails.map(r => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ring(r) } }))) };
  const g = [[], [], [], [], [], []], n = roadsData.n;
  for (const [k, a, b, , p] of roadsData.e) { if (k === 4) continue; const c = [LL(n[2 * a], n[2 * a + 1])]; for (let i = 0; i < p.length; i += 2) c.push(LL(p[i], p[i + 1])); c.push(LL(n[2 * b], n[2 * b + 1])); g[k].push(c); }
  src0.road = { type: 'geojson', maxzoom: 11, tolerance: .4, data: FC(g.map((c, k) => ({ type: 'Feature', properties: { k }, geometry: { type: 'MultiLineString', coordinates: c } }))) };
  for (const k of ['pins', 'reps', 'route', 'stops', 'sel', 'acc', 'find']) src0[k] = { type: 'geojson', data: FC([]), tolerance: .3 };
  src0.lab = { type: 'geojson', data: FC([]) };
  const st = startPoint();
  map = new maplibregl.Map({
    container: 'map', attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: false, fadeDuration: 0, maxTileCacheSize: 6, minZoom: 2.6, maxZoom: 11.4,
    pixelRatio: FULL, center: LL(st.x, st.y), zoom: 5.6,
    style: { version: 8, sources: src0, layers: [...layers(),
      { id: 'rc', type: 'line', source: 'route', filter: ['!=', ['get', 'w'], 1], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': W(4, 4, 8, 9, 11, 16), 'line-opacity': ['match', ['get', 's'], 0, .25, 3, .4, .95] } },
      { id: 'rwc', type: 'line', source: 'route', filter: ['==', ['get', 'w'], 1], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': W(4, 3, 8, 7, 11, 13), 'line-opacity': ['match', ['get', 's'], 0, .2, .6] } },
      { id: 'rw', type: 'line', source: 'route', filter: ['==', ['get', 'w'], 1], layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 's'] }, paint: { 'line-color': ['match', ['get', 's'], 2, '#d81e64', 1, '#7a2f8f', 3, '#8d57a0', '#9a8c9c'], 'line-width': W(4, 2, 8, 4.5, 11, 8), 'line-dasharray': [.05, 1.7] } },
      { id: 'rl', type: 'line', source: 'route', filter: ['!=', ['get', 'w'], 1], layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 's'] }, paint: { 'line-color': ['match', ['get', 's'], 2, '#d81e64', 1, '#7a2f8f', 3, '#8d57a0', '#9a8c9c'], 'line-width': W(4, 2.2, 8, 5.5, 11, 10), 'line-opacity': ['match', ['get', 's'], 0, .5, 3, .6, 1] } },
      /* couches posées au sol : toutes avant les pastilles, sinon la 3D les redessine à part à chaque image */
      { id: 'fz', type: 'fill', source: 'find', filter: ['==', ['get', 't'], 'z'], paint: { 'fill-color': '#d81e64', 'fill-opacity': .14, 'fill-outline-color': '#d81e64' } },
      { id: 'fl', type: 'line', source: 'find', filter: ['==', ['get', 't'], 'l'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#2c1231', 'line-width': 2.6, 'line-dasharray': [.2, 2.2] } },
      { id: 'sdot', type: 'circle', source: 'stops', filter: ['<', ['get', 'z'], 0], paint: { 'circle-color': ['get', 'c'], 'circle-radius': W(4, 2.6, 8, 6, 11, 8), 'circle-stroke-color': '#fff', 'circle-stroke-width': W(4, .8, 8, 2) } },
      { id: 'dots', type: 'circle', source: 'pins', maxzoom: 7.4, filter: ['!', ['has', 'point_count']], paint: { 'circle-color': ['get', 'c'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 3.5, 1.5, 5.5, 3, 7.4, 6.5, 7.5, 4.2, 8.7, 5.4], 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 4, .7, 6.5, 1], 'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 4, .5, 6.5, 1], 'circle-stroke-color': '#fff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 3.5, .5, 7, 1.4] } },
      { id: 'far', type: 'symbol', source: 'pins', maxzoom: 7.4, filter: ['!', ['has', 'point_count']], layout: { 'icon-image': ['get', 'm'], 'icon-allow-overlap': false, 'icon-ignore-placement': false, 'icon-padding': 3, 'symbol-sort-key': ['get', 'o'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 3.5, .56, 7.4, .72, 8.7, .88] } },
      { id: 'rep', type: 'symbol', source: 'reps', maxzoom: 8, layout: { 'icon-image': ['get', 'm'], 'icon-allow-overlap': false, 'icon-padding': 1, 'symbol-sort-key': ['get', 'o'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 4, .5, 8, .8] } },
      { id: 'fh', type: 'circle', source: 'find', filter: ['==', ['get', 't'], 'p'], paint: { 'circle-radius': 19, 'circle-color': '#d81e64', 'circle-opacity': .2, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } },
      { id: 'fp', type: 'circle', source: 'find', filter: ['==', ['get', 't'], 'p'], paint: { 'circle-radius': 7, 'circle-color': '#d81e64', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } },
      { id: 'sel', type: 'circle', source: 'sel', paint: { 'circle-radius': 24, 'circle-color': '#d81e64', 'circle-opacity': .28, 'circle-stroke-color': '#d81e64', 'circle-stroke-width': 3 } },
      { id: 'ic', type: 'symbol', source: 'pins', minzoom: 7.4, filter: ['!', ['has', 'point_count']], layout: { 'icon-image': ['get', 'm'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['-', 0, ['get', 'o']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 7.4, .72, 9, 1] } },
      { id: 'rep2', type: 'symbol', source: 'reps', minzoom: 8, layout: { 'icon-image': ['get', 'm'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 8, .8, 9.5, 1.05] } },
      /* les noms passent au-dessus des lieux et s'effacent entre eux ; plus on approche, plus ils sont précis */
      ...[[4, 3, 8], [0, 0, 5.4], [1, 3.6, 12], [2, 5.9, 12], [3, 7.3, 12]].map(([l, a, b]) => ({ id: 'lab' + l, type: 'symbol', source: 'lab', minzoom: a, maxzoom: b, filter: ['==', ['get', 'l'], l], layout: { 'icon-image': ['get', 'm'], 'icon-allow-overlap': false, 'icon-ignore-placement': false, 'icon-padding': 4, 'icon-size': l === 1 ? ['interpolate', ['linear'], ['zoom'], 3.6, .72, 7, 1, 9, 1.15] : l === 0 ? ['interpolate', ['linear'], ['zoom'], 3, .72, 5.4, 1] : 1 } })).reverse(),
      { id: 'clu', type: 'symbol', source: 'pins', filter: ['has', 'point_count'], layout: { 'icon-image': ['concat', 'g|', ['case', ['<', ['get', 'point_count'], 100], ['get', 'point_count'], ['*', 10, ['floor', ['/', ['get', 'point_count'], 10]]]]], 'icon-allow-overlap': true, 'icon-ignore-placement': false, 'icon-padding': 0 } },
      { id: 'seli', type: 'symbol', source: 'sel', filter: ['==', ['get', 's'], 0], layout: { 'icon-image': ['get', 'm'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-size': 1.1 } },
      { id: 'stops', type: 'symbol', source: 'stops', filter: ['>=', ['get', 'z'], 0], layout: { 'icon-image': ['get', 'm'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['-', 0, ['get', 'o']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 4.5, ['case', ['==', ['get', 'z'], 1], .95, .55], 7, ['case', ['==', ['get', 'z'], 1], 1.3, .9]] } },
      { id: 'acc', type: 'symbol', source: 'acc', minzoom: 7.5, layout: { 'icon-image': ['get', 'm'], 'icon-anchor': 'top', 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
    ] },
  });
  if (location.hostname === 'localhost') { window.__m = map; window.__t = { openMe, pages, lines, BY, S, conf, lockOf, waitOf, LAST, pos, refresh, setFound, route: () => R, has, full, repOf, cnt: () => CNT, td: () => TD, cand: (k, m) => candidates(k, m), picked, tidy, here: hereOf, find: i => FIND[BY[i].k], open: openPin, wet, deep, dives, tankOf, tankStop, legsOf, search, apply: applyCode, stay0, setCount, RQ, helpsOf, openHelp, val, VQ, fresh, setVal, goTo, canAdd, packR, extraN, moved, make: () => makeRoute(), left: leftOf, old: oldIt, parts: k => partsOf(TR[k]), busy: () => busyR, hint, }; } // essais
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  map.on('webglcontextlost', () => { if (!LOST) { LOST = now(); keepView(); if (!document.hidden) setTimeout(rebuild, 250); } });
  map.on('styleimagemissing', e => { const [a, n, c, l] = e.id.split('|'); if (l) multiBadge(e.id, c, n, l); else if (a === 'n') badge(e.id, c, n, c === '0'); else if (a === 'a') flag(e.id, n); else if (a === 'g') bulle(e.id, +n); });
  map.on('move', placeLm);
  map.on('click', e => {
    if (FP) return;
    if (picking) { const m = maplibregl.MercatorCoordinate.fromLngLat(e.lngLat); setStart([Math.round(((m.x - .5) * 16384 + 512) * 32), Math.round(((m.y - .5) * 16384 + 512) * 32)]); if (R) { R = null; saveRoute(); } go('route'); pos('mid'); refresh(); return; }
    const { x, y } = e.point, r = 22;
    const f = map.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers: ['clu', 'stops', 'sdot', 'rep', 'rep2', 'ic', 'far', 'dots'] });
    const G = f.filter(q => q.properties.point_count).map(q => [q, map.project(q.geometry.coordinates)]).map(([q, s]) => [q, Math.hypot(s.x - x, s.y - y)]).sort((a, b) => a[1] - b[1])[0];
    if (G && G[1] < 26) { const [q] = G; return map.getSource('pins').getClusterExpansionZoom(q.properties.cluster_id).then(z => map.easeTo({ center: q.geometry.coordinates, zoom: Math.min(z + .3, 9), padding: pad(), duration: calm ? 0 : 500 })).catch(() => {}); }
    let b = null, bd = 1e9; for (const q of f) { if (q.properties.point_count) continue; const p = PINS[q.properties.i], s = map.project(p.ll), d = Math.hypot(s.x - x, s.y - y) - (q.layer.id === 'stops' ? 6 : /^(far|rep)/.test(q.layer.id) ? 5 : 0); if (d < bd) { bd = d; b = p; } }
    /* points l'un sur l'autre : retoucher au même endroit ouvre le suivant */
    if (b && tab === 'map') { const L = [...new Set(f.filter(q => !q.properties.point_count).map(q => PINS[q.properties.i]))].filter(p => { const s = map.project(p.ll), t = map.project(b.ll); return Math.hypot(s.x - t.x, s.y - t.y) < 6; }), k = L.findIndex(p => p.id === sel); if (k >= 0 && L.length > 1) b = L[(k + 1) % L.length]; }
    if (b) openPin(b.id); else { if (sel) closeCard(); if (!wide() && P !== 'peek') pos('peek'); }
  });
  const show = async () => {
    try { await Promise.race([document.fonts.load('600 15px Outfit'), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
    const names = [...LABELS, ...(base.mers || []).map(m => [...m, 4])];
    labelImgs(names);
    await Promise.all(Object.keys(KIND).map(async k => { if (isRep(k)) repBadge('r-' + k, KIND[k][1], await glyphImg(k, KIND[k][1])); const g = await glyphImg(k); badge('k-' + k, KIND[k][1], g); badge('k-' + k + '-f', '', g, true); }));
    src('lab', FC(names.map((l, i) => ({ type: 'Feature', properties: { m: 'l' + i, l: l[3], o: l[3] === 1 ? 0 : l[3] === 0 ? 1 : l[3] }, geometry: { type: 'Point', coordinates: LL(l[1] * 2, l[2] * 2) } }))));
    ready = true; $('load').hidden = true; paint(); if (back) map.jumpTo({ center: back.c, zoom: back.z }); else if (R) fitRoute(); else fitAll(); setTimeout(autoNote, 500);
    setTimeout(fine, 300); const o = back;
    if (o && o.s && BY[o.s] && !sel) openPin(o.s);
    if (o ? o.d : conf('3d', 0)) map.once('idle', () => { set3d(true, true); if (o && is3d) { map.stop(); map.jumpTo({ center: o.c, zoom: o.z, bearing: o.b, pitch: o.i }); } });
  };
  map.once('load', show); limits(); sharpen(); watch();
}

/* ---------- démarrage ---------- */
$('findBtn').innerHTML = ico('search'); $('fitBtn').innerHTML = ico('locate');
if (SOLO && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
fresh(); document.addEventListener('visibilitychange', () => { if (document.hidden) { away = now(); return keepView(1); } if (away && now() - away > 6e5) touched = false; keepView(); fresh(); if (LOST) rebuild(); });
addEventListener('pageshow', e => { if (e.persisted) { keepView(); fresh(); } }); addEventListener('pagehide', () => keepView(1));
pos('mid', true);
(async () => {
  const sizes = { 'pins.json': 1.1e6, 'base.json': 3.26e6, 'roads.json': .95e6 }, got = {}, tot = 5.3e6;
  const prog = () => $('load').querySelector('i').style.width = Math.min(100, Object.values(got).reduce((a, b) => a + b, 0) / tot * 100) + '%';
  const get = async f => {
    const r = await fetch(fi(f)); if (!r.ok) throw new Error(f);
    if (!r.body || !r.body.getReader) { const j = await r.json(); got[f] = sizes[f]; prog(); return j; }
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got[f] = n += value.length; prog(); }
    return JSON.parse(await new Blob(parts).text());
  };
  try {
    const [pins, base, roads, code] = await Promise.all([get('pins.json'), get('base.json'), get('roads.json'), fetch(fi('router.js')).then(r => r.text())]);
    roadsData = roads; roads.formes = { land: base.land, building: base.building }; oldPick(); index(pins); for (const p of PINS) { p.ll = LL(p.x, p.y); (KC[p.k] = KC[p.k] || []).push(p); }
    for (const [o, n] of MOVED) if (S.f[o] > 0 && !S.f[n]) setFound(n, true); // points en double retirés : la coche passe au bon
    setPlaces(base); initRouter(code); readView(); refresh(); if (location.hash === '#reprise') getBack(); else if (NOTE.test(location.hash)) addNote(location.hash); else if (TN) localSave();
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) {}
    restoreRoute().then(() => { if (ready && R && !back) fitRoute(); if (back) $('body').scrollTop = back.y; setTimeout(() => { back = null; }, 6e3); });
    connect();
    try { await initMap(base); } catch (e) { $('load').innerHTML = '<p>La carte ne peut pas s\'afficher sur cet appareil. Le tracé et le suivi marchent quand même.</p>'; map = null; autoNote(); }
    /* après la carte, pour ne pas ralentir la première ouverture : garde tout sur le téléphone, pour ouvrir sans réseau */
    if (SOLO && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  } catch (e) {
    $('load').innerHTML = '<p>Chargement interrompu. Vérifie ta connexion.</p><button type="button" class="btn hot" onclick="location.reload()">Réessayer</button>';
  }
})();
}
