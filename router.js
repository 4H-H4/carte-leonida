/* Calcul d'itinéraire. Fonctionne dans un Web Worker ou directement dans la page.
   Unités : 1 = 1 mètre de jeu. roads.json : n = nœuds [x,y,...], e = [type, a, b, longueur, points]. */
(function (root) {
  'use strict';
  // vitesses moyennes estimées en m/s : autoroute, axe, rue, piste, traversée
  const V = [40, 26, 19, 12, 7], FOOT = 6, SWIM = 7, AIR = 55;
  let G = null;

  function load(r) {
    const N = r.n.length / 2, deg = new Int32Array(N + 1);
    for (const e of r.e) { deg[e[1] + 1]++; deg[e[2] + 1]++; }
    for (let i = 0; i < N; i++) deg[i + 1] += deg[i];
    const pos = deg.slice(), to = new Int32Array(r.e.length * 2), w = new Float32Array(to.length), ed = new Int32Array(to.length);
    r.e.forEach((e, i) => {
      const t = e[3] / V[e[0]];
      let p = pos[e[1]]++; to[p] = e[2]; w[p] = t; ed[p] = i;
      p = pos[e[2]]++; to[p] = e[1]; w[p] = t; ed[p] = i;
    });
    const grid = new Map(), C = 400;
    for (let i = 0; i < N; i++) {
      const k = Math.floor(r.n[2 * i] / C) * 1000 + Math.floor(r.n[2 * i + 1] / C);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    }
    G = { N, xy: r.n, e: r.e, off: deg, to, w, ed, grid, C, dist: new Float64Array(N), prev: new Int32Array(N), pe: new Int32Array(N) };
  }

  function nearest(x, y) {
    const cx = Math.floor(x / G.C), cy = Math.floor(y / G.C);
    let best = -1, bd = Infinity;
    for (let r = 0; r < 60; r++) {
      if (best >= 0 && (r - 1) * G.C > bd) break;
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        for (const n of G.grid.get((cx + i) * 1000 + cy + j) || []) {
          const d = Math.hypot(G.xy[2 * n] - x, G.xy[2 * n + 1] - y);
          if (d < bd) { bd = d; best = n; }
        }
      }
    }
    return [best, bd];
  }

  // Dijkstra avec tas binaire ; s'arrête quand toutes les cibles sont atteintes
  function dijkstra(src, targets, wantPath) {
    const { dist, prev, pe, off, to, w, ed } = G;
    dist.fill(Infinity); dist[src] = 0;
    if (wantPath) { prev.fill(-1); pe.fill(-1); }
    const hk = [0], hv = [src];
    let left = targets.size;
    while (hk.length) {
      const d = hk[0], u = hv[0], lk = hk.pop(), lv = hv.pop(), n = hk.length;
      if (n) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= n) break;
          if (c + 1 < n && hk[c + 1] < hk[c]) c++;
          if (hk[c] >= lk) break;
          hk[i] = hk[c]; hv[i] = hv[c]; i = c;
        }
        hk[i] = lk; hv[i] = lv;
      }
      if (d > dist[u]) continue;
      if (targets.has(u) && --left <= 0) break;
      for (let p = off[u]; p < off[u + 1]; p++) {
        const v = to[p], nd = d + w[p];
        if (nd < dist[v]) {
          dist[v] = nd;
          if (wantPath) { prev[v] = u; pe[v] = ed[p]; }
          let i = hk.length; hk.push(nd); hv.push(v);
          while (i) {
            const q = (i - 1) >> 1;
            if (hk[q] <= nd) break;
            hk[i] = hk[q]; hv[i] = hv[q]; i = q;
          }
          hk[i] = nd; hv[i] = v;
        }
      }
    }
    return dist;
  }

  const euclid = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function matrix(P, air, tick) {
    const n = P.length, M = new Float32Array(n * n);
    if (air) {
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) M[i * n + j] = euclid(P[i], P[j]) / AIR + 12;
      return M;
    }
    const T = new Set(P.map(p => p.n));
    const rows = new Map();
    for (let i = 0; i < n; i++) {
      let row = rows.get(P[i].n);
      if (!row) {
        const d = dijkstra(P[i].n, T);
        row = new Float32Array(n);
        for (let j = 0; j < n; j++) row[j] = d[P[j].n];
        rows.set(P[i].n, row);
      }
      for (let j = 0; j < n; j++) if (i !== j) {
        const direct = euclid(P[i], P[j]) / FOOT;
        M[i * n + j] = Math.min(direct, row[j] + P[i].a + P[j].a);
      }
      if (tick && i % 20 === 0) tick(i / n);
    }
    return M;
  }

  /* Choisit les arrêts puis leur ordre. P[0] est le départ.
     P[i] = {s: durée sur place, v: gain, q: quota, w: unités, g: groupe} */
  function plan(P, M, quotas, budget) {
    const n = P.length, inR = new Uint8Array(n), next = new Int32Array(n).fill(-1);
    const left = { ...quotas }, used = new Set();
    const bc = new Float32Array(n).fill(Infinity), bp = new Int32Array(n).fill(-1);
    const m = (i, j) => M[i * n + j];
    const cost = (p, c) => next[p] < 0 ? m(p, c) : m(p, c) + m(c, next[p]) - m(p, next[p]);
    let route = [0], time = 0;
    inR[0] = 1;
    const full = c => {
      bc[c] = Infinity;
      for (const p of route) { const d = cost(p, c); if (d < bc[c]) { bc[c] = d; bp[c] = p; } }
    };
    const open = c => !inR[c] && left[P[c].q] > 0 && !(P[c].g && used.has(P[c].g));
    function fill() {
      for (let c = 1; c < n; c++) if (open(c)) full(c);
      for (;;) {
        let b = -1, bs = Infinity;
        for (let c = 1; c < n; c++) {
          if (!open(c) || time + bc[c] + P[c].s > budget) continue;
          const s = (Math.max(bc[c], 0) + P[c].s) / P[c].v;
          if (s < bs) { bs = s; b = c; }
        }
        if (b < 0) break;
        const p = bp[b];
        time += bc[b] + P[b].s;
        next[b] = next[p]; next[p] = b; inR[b] = 1; route.push(b);
        left[P[b].q] -= P[b].w; if (P[b].g) used.add(P[b].g);
        for (let c = 1; c < n; c++) {
          if (!open(c)) continue;
          if (bp[c] === p) { full(c); continue; }
          let d = cost(p, c); if (d < bc[c]) { bc[c] = d; bp[c] = p; }
          d = cost(b, c); if (d < bc[c]) { bc[c] = d; bp[c] = b; }
        }
      }
      const o = [0]; for (let i = next[0]; i >= 0; i = next[i]) o.push(i);
      route = o;
    }
    const len = () => { let t = 0; for (let i = 1; i < route.length; i++) t += m(route[i - 1], route[i]) + P[route[i]].s; return t; };
    function improve(ms) {
      const end = Date.now() + ms, L = route.length;
      let ok = true;
      while (ok && Date.now() < end) {
        ok = false;
        for (let i = 1; i < L - 1; i++) {                       // 2-opt
          for (let j = i + 1; j < L; j++) {
            const a = route[i - 1], b = route[i], c = route[j], d = j + 1 < L ? route[j + 1] : -1;
            const g = m(a, b) + (d < 0 ? 0 : m(c, d)) - m(a, c) - (d < 0 ? 0 : m(b, d));
            if (g > .01) { for (let x = i, y = j; x < y; x++, y--) { const t = route[x]; route[x] = route[y]; route[y] = t; } ok = true; }
          }
          if (Date.now() > end) break;
        }
        for (let k = 1; k <= 3; k++) for (let i = 1; i + k <= L; i++) { // déplacement de blocs
          const a = route[i - 1], s = route[i], e = route[i + k - 1], z = i + k < L ? route[i + k] : -1;
          const rem = m(a, s) + (z < 0 ? 0 : m(e, z) - m(a, z));
          let bg = .01, bj = -1, rv = false;
          for (let j = 0; j < L; j++) {
            if (j >= i - 1 && j < i + k) continue;
            const p = route[j], q = j + 1 < L ? route[j + 1] : -1;
            const base = q < 0 ? 0 : m(p, q);
            const f = rem - (m(p, s) + (q < 0 ? 0 : m(e, q)) - base), r = rem - (m(p, e) + (q < 0 ? 0 : m(s, q)) - base);
            if (f > bg) { bg = f; bj = j; rv = false; }
            if (r > bg) { bg = r; bj = j; rv = true; }
          }
          if (bj >= 0) {
            const blk = route.splice(i, k); if (rv) blk.reverse();
            route.splice((bj > i ? bj - k : bj) + 1, 0, ...blk); ok = true;
          }
          if (Date.now() > end) break;
        }
      }
      next.fill(-1);
      for (let i = 1; i < route.length; i++) next[route[i - 1]] = route[i];
      time = len();
    }
    fill();
    for (let r = 0; r < 3; r++) {
      const k = route.length;
      improve(r ? 700 : 2500);
      if (budget === Infinity) break;
      fill();
      if (route.length === k) break;
    }
    return route;
  }

  function leg(A, B, air) {
    const e = euclid(A, B);
    if (air) return { m: Math.round(e), t: e / AIR + 12, p: [A.x, A.y, B.x, B.y] };
    dijkstra(A.n, new Set([B.n]), true);
    const t = G.dist[B.n] + A.a + B.a;
    if (e / FOOT <= t || !isFinite(t)) return { m: Math.round(e), t: e / FOOT, p: [A.x, A.y, B.x, B.y], foot: 1 };
    const rev = []; let d = 0;
    for (let u = B.n; u !== A.n; u = G.prev[u]) {
      const ed = G.e[G.pe[u]], pts = ed[4]; d += ed[3];
      rev.push([G.xy[2 * u], G.xy[2 * u + 1]]);
      if (ed[2] === u) for (let i = pts.length - 2; i >= 0; i -= 2) rev.push([pts[i], pts[i + 1]]);
      else for (let i = 0; i < pts.length; i += 2) rev.push([pts[i], pts[i + 1]]);
    }
    rev.push([G.xy[2 * A.n], G.xy[2 * A.n + 1]]);
    const p = [A.x, A.y]; for (let i = rev.length - 1; i >= 0; i--) p.push(rev[i][0], rev[i][1]); p.push(B.x, B.y);
    return { m: Math.round(d + A.d + B.d), t, p };
  }

  function snap(p, air) {
    if (air) return p;
    const [n, d] = nearest(p.x, p.y);
    p.n = n; p.d = d; p.a = d < 60 ? d / 12 : 5 + (d - 60) / (p.wet ? SWIM : FOOT);
    return p;
  }

  function run(q, tick) {
    const air = q.mode === 'air', S = snap({ x: q.start[0], y: q.start[1], s: 0 }, air);
    let C = q.cand.map(c => snap({ ...c }, air));
    const budget = q.budget || Infinity;
    if (q.fixed) { // ordre imposé : seulement les tronçons
      const P = [S, ...C];
      return { ids: C.map(c => c.id), legs: C.map((c, i) => leg(P[i], c, air)) };
    }
    const cheap = (list) => {
      const P = [S, ...list], n = P.length, M = new Float32Array(n * n);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) M[i * n + j] = air ? euclid(P[i], P[j]) / AIR + 12 : euclid(P[i], P[j]) * 1.35 / 24 + P[i].a + P[j].a;
      return [P, M];
    };
    if (budget < Infinity) {
      const reach = budget * (air ? AIR : 26);
      C = C.filter(c => euclid(S, c) < reach);
      if (C.length > 420) C = C.map(c => [(euclid(S, c) / (air ? 50 : 18) + c.s + 60) / Math.sqrt(c.v), c]).sort((a, b) => a[0] - b[0]).slice(0, 420).map(x => x[1]);
    } else {
      const [P, M] = cheap(C);
      C = plan(P, M, q.quotas, Infinity).slice(1).map(i => P[i]);
      if (tick) tick(.15);
    }
    const P = [S, ...C];
    const M = matrix(P, air, tick && (f => tick(.15 + f * .65)));
    if (tick) tick(.82);
    const r = plan(P, M, q.quotas, budget).slice(1);
    if (tick) tick(.95);
    const legs = []; let prev = S;
    for (const i of r) { legs.push(leg(prev, P[i], air)); prev = P[i]; }
    return { ids: r.map(i => P[i].id), legs };
  }

  root.Router = { load, run, ready: () => !!G };
  if (typeof document === 'undefined' && typeof root.postMessage === 'function' && typeof module === 'undefined') {
    root.onmessage = ev => {
      const d = ev.data;
      try {
        if (d.roads) load(d.roads);
        else root.postMessage({ k: d.k, r: run(d.q, f => root.postMessage({ k: d.k, f })) });
      } catch (e) { root.postMessage({ k: d.k, err: String(e && e.message || e) }); }
    };
  }
  if (typeof module !== 'undefined') module.exports = root.Router;
})(typeof self !== 'undefined' ? self : globalThis);
