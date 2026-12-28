/* Calcul d'itinéraire. Fonctionne dans un Web Worker ou directement dans la page.
   Unités : 1 = 1 mètre de jeu. roads.json : n = nœuds [x,y,...], e = [type, a, b, longueur, points]. */
(function (root) {
  'use strict';
  // vitesses moyennes estimées en m/s : autoroute, axe, rue, piste, traversée, sentier
  const V = [40, 26, 19, 12, 7, 9], FOOT = 6, SWIM = 7, AIR = 55;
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

  /* couper à pied, seulement sur de courtes distances et sans contourner un accès imposé ; ou faute de route */
  const walk = (a, b, road) => { const e = euclid(a, b); return e < (a.acc || b.acc ? 60 : 250) || !isFinite(road) ? e / FOOT : Infinity; };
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
        const direct = walk(P[i], P[j], row[j]);
        M[i * n + j] = Math.min(direct, row[j] + P[i].a + P[j].a);
      }
      if (tick && i % 20 === 0) tick(i / n);
    }
    return M;
  }

  /* Choisit les arrêts puis leur ordre. P[0] est le départ.
     P[i] = {s: durée sur place, v: gain, q: quota, w: unités, g: groupe} */
  function plan(P, M, quotas, budget, quick) {
    const n = P.length, inR = new Uint8Array(n), next = new Int32Array(n).fill(-1);
    const left = { ...quotas }, used = new Set();
    const bc = new Float32Array(n).fill(Infinity), bp = new Int32Array(n).fill(-1);
    const m = (i, j) => M[i * n + j];
    const cost = (p, c) => next[p] < 0 ? m(p, c) : m(p, c) + m(c, next[p]) - m(p, next[p]);
    let route = [0], time = 0;
    /* arrêt « late » : il n'apparaît dans le jeu qu'une fois tous les arrêts « need » faits, donc jamais avant eux */
    const lt = P.findIndex(p => p.late), pre = lt > 0 ? P[lt].need.map(id => P.findIndex(p => p.id === id)) : [];
    inR[0] = 1;
    const full = c => {
      bc[c] = Infinity;
      for (const p of route) { const d = cost(p, c); if (d < bc[c]) { bc[c] = d; bp[c] = p; } }
    };
    const open = c => c !== lt && !inR[c] && left[P[c].q] > 0 && !(P[c].g && used.has(P[c].g));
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
    /* meilleur ordre d'un ensemble d'arrêts fixé. Jusqu'à 16 arrêts : toutes les possibilités (Held-Karp), donc le vrai minimum.
       Au-delà : améliorations locales, puis secousses répétées en gardant le meilleur ordre trouvé. */
    function exact() {
      const L = route.length - 1, F = 1 << L, D = new Float64Array(F * L).fill(Infinity), B = new Int8Array(F * L).fill(-1), at = i => route[i + 1];
      const lb = lt > 0 ? route.indexOf(lt) - 1 : -1, pm = lb < 0 ? 0 : pre.reduce((a, i) => a | 1 << route.indexOf(i) - 1, 0);
      for (let i = 0; i < L; i++) if (i !== lb || !pm) D[(1 << i) * L + i] = m(0, at(i));
      for (let S = 1; S < F; S++) for (let i = 0; i < L; i++) {
        const d = D[S * L + i]; if (d === Infinity) continue;
        for (let j = 0; j < L; j++) if (!(S >> j & 1) && (j !== lb || (S & pm) === pm)) { const k = (S | 1 << j) * L + j, t = d + m(at(i), at(j)); if (t < D[k]) { D[k] = t; B[k] = i; } }
      }
      let e = 0; for (let i = 1; i < L; i++) if (D[(F - 1) * L + i] < D[(F - 1) * L + e]) e = i;
      const o = []; for (let S = F - 1, i = e; i >= 0;) { o.push(at(i)); const q = B[S * L + i]; S ^= 1 << i; i = q; }
      route = [0, ...o.reverse()];
    }
    function local(r, end) {
      const L = r.length;
      let ok = true;
      while (ok && Date.now() < end) {
        ok = false;
        for (let i = 1; i < L - 1; i++) {                       // 2-opt
          for (let j = i + 1; j < L; j++) {
            const a = r[i - 1], b = r[i], c = r[j], d = j + 1 < L ? r[j + 1] : -1;
            const g = m(a, b) + (d < 0 ? 0 : m(c, d)) - m(a, c) - (d < 0 ? 0 : m(b, d));
            if (g > .01) { for (let x = i, y = j; x < y; x++, y--) { const t = r[x]; r[x] = r[y]; r[y] = t; } ok = true; }
          }
          if (Date.now() > end) break;
        }
        for (let k = 1; k <= 3; k++) for (let i = 1; i + k <= L; i++) { // déplacement de blocs
          const a = r[i - 1], s = r[i], e = r[i + k - 1], z = i + k < L ? r[i + k] : -1;
          const rem = m(a, s) + (z < 0 ? 0 : m(e, z) - m(a, z));
          let bg = .01, bj = -1, rv = false;
          for (let j = 0; j < L; j++) {
            if (j >= i - 1 && j < i + k) continue;
            const p = r[j], q = j + 1 < L ? r[j + 1] : -1;
            const base = q < 0 ? 0 : m(p, q);
            const f = rem - (m(p, s) + (q < 0 ? 0 : m(e, q)) - base), v = rem - (m(p, e) + (q < 0 ? 0 : m(s, q)) - base);
            if (f > bg) { bg = f; bj = j; rv = false; }
            if (v > bg) { bg = v; bj = j; rv = true; }
          }
          if (bj >= 0) {
            const blk = r.splice(i, k); if (rv) blk.reverse();
            r.splice((bj > i ? bj - k : bj) + 1, 0, ...blk); ok = true;
          }
          if (Date.now() > end) break;
        }
      }
      return r;
    }
    const drive = r => { let t = 0; for (let i = 1; i < r.length; i++) t += m(r[i - 1], r[i]); return t; };
    let seed = 7; const rnd = k => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 * k | 0;
    function improve(ms) {
      const L = route.length;
      if (L > 2 && L <= 17) exact();
      else if (L > 17) {
        const end = Date.now() + ms;
        route = local(route, end); let best = drive(route);
        const max = L < 60 ? 3000 : 600;
        for (let n = 0; n < max && Date.now() < end; n++) {     // échange de deux tronçons voisins, puis nouvelle descente
          const w = Math.min(L - 1, 50), o = 1 + rnd(L - w), c = [o + rnd(w), o + rnd(w), o + rnd(w)].sort((a, b) => a - b);
          if (c[0] === c[1] || c[1] === c[2]) continue;
          const r = local([...route.slice(0, c[0]), ...route.slice(c[1], c[2]), ...route.slice(c[0], c[1]), ...route.slice(c[2])], end), t = drive(r);
          if (t < best - .01) { best = t; route = r; }
        }
      }
      next.fill(-1);
      for (let i = 1; i < route.length; i++) next[route[i - 1]] = route[i];
      time = len();
    }
    /* remplace un arrêt par un autre qui remplit le même objectif en faisant gagner du temps */
    function swap() {
      let any = false;
      for (let x = 1; x < route.length; x++) {
        const o = route[x], O = P[o], a = route[x - 1], z = x + 1 < route.length ? route[x + 1] : -1;
        const gain = m(a, o) + (z < 0 ? 0 : m(o, z) - m(a, z)) + O.s;
        let b = -1, bg = 1, bi = 0;
        for (let c = 1; c < n; c++) {
          const Q = P[c];
          if (c === lt || inR[c] || Q.q !== O.q || Q.w !== O.w || Q.v < O.v || Q.g && Q.g !== O.g && used.has(Q.g)) continue;
          for (let y = 0; y < route.length; y++) {
            if (y === x) continue;
            const p = route[y], q = y === x - 1 ? z : y + 1 < route.length ? route[y + 1] : -1;
            const g = gain - Q.s - m(p, c) - (q < 0 ? 0 : m(c, q) - m(p, q));
            if (g > bg) { bg = g; b = c; bi = p; }
          }
        }
        if (b >= 0) {
          route.splice(x, 1); route.splice(route.indexOf(bi) + 1, 0, b); inR[o] = 0; inR[b] = 1;
          if (O.g) used.delete(O.g); if (P[b].g) used.add(P[b].g); any = true;
        }
      }
      return any;
    }
    fill();
    for (let r = 0; r < 4; r++) {
      const k = route.length;
      improve(quick ? 350 : r ? 500 : 1500);
      const sw = swap(); if (sw) improve(400);
      if (budget === Infinity) { if (!sw) break; continue; }
      fill();
      if (route.length === k && !sw) break;
    }
    if (budget < Infinity) improve(300);
    if (lt > 0 && left[P[lt].q] > 0 && pre.every(i => i > 0 && inR[i])) {
      const r = route.slice();
      if (route.length <= 16) { route.push(lt); exact(); }
      else {
        let b = 0, bd = Infinity;
        for (let i = Math.max(...pre.map(x => route.indexOf(x))); i < route.length; i++) { const d = m(route[i], lt) + (i + 1 < route.length ? m(lt, route[i + 1]) - m(route[i], route[i + 1]) : 0); if (d < bd) { bd = d; b = i; } }
        route.splice(b + 1, 0, lt);
      }
      if (len() > budget) route = r;
    }
    return route;
  }

  /* A.acc = [x, y de l'endroit où se garer, puis points du chemin à pied]. Un tronçon rend aussi u et v : nombre de points hors route au début et à la fin */
  const hop = (P, back) => { const q = P.acc ? [...P.acc, P.x, P.y] : [P.x, P.y]; if (!back) return q; const r = []; for (let i = q.length - 2; i >= 0; i -= 2) r.push(q[i], q[i + 1]); return r; };
  function leg(A, B, air) {
    const e = euclid(A, B);
    if (air) return { m: Math.round(e), t: e / AIR + 12, p: [A.x, A.y, B.x, B.y] };
    dijkstra(A.n, new Set([B.n]), true);
    const t = G.dist[B.n] + A.a + B.a;
    if (walk(A, B, t) <= t) return { m: Math.round(e), t: e / FOOT, p: [A.x, A.y, B.x, B.y], foot: 1 };
    const rev = []; let d = 0;
    for (let u = B.n; u !== A.n; u = G.prev[u]) {
      const ed = G.e[G.pe[u]], pts = ed[4]; d += ed[3];
      rev.push([G.xy[2 * u], G.xy[2 * u + 1]]);
      if (ed[2] === u) for (let i = pts.length - 2; i >= 0; i -= 2) rev.push([pts[i], pts[i + 1]]);
      else for (let i = 0; i < pts.length; i += 2) rev.push([pts[i], pts[i + 1]]);
    }
    rev.push([G.xy[2 * A.n], G.xy[2 * A.n + 1]]);
    const u = hop(A, true), v = hop(B), p = u.slice(); for (let i = rev.length - 1; i >= 0; i--) p.push(rev[i][0], rev[i][1]); p.push(...v);
    const off = P => P.acc || P.d > 30;
    return { m: Math.round(d + A.d + B.d), t, p, u: off(A) ? u.length / 2 : 0, v: off(B) ? v.length / 2 : 0 };
  }

  function snap(p, air) {
    if (air) return p;
    const c = p.acc, [n, d0] = c ? nearest(c[0], c[1]) : nearest(p.x, p.y);
    if (c) { const q = [...c, p.x, p.y]; let w = 0; for (let i = 2; i < q.length; i += 2) w += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]); p.n = n; p.d = d0 + w; p.a = d0 / 12 + 5 + w / 3; return p; }
    const d = d0;
    p.n = n; p.d = d; p.a = d < 60 ? d / 12 : 5 + (d - 60) / (p.wet ? SWIM : FOOT);
    return p;
  }

  /* temps approché entre tous les points, sans passer par les routes : assez bon pour décider quoi faire où */
  const rough = (P, air) => {
    const n = P.length, M = new Float32Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) M[i * n + j] = air ? euclid(P[i], P[j]) / AIR + 12 : euclid(P[i], P[j]) * 1.35 / 24 + P[i].a + P[j].a;
    return M;
  };
  /* Séance pensée pour le temps total jusqu'au platine, et pas pour elle seule.
     1. grand tour de tout ce qui reste à faire (q.cand) : il dit quels lieux garder et ce que chacun coûtera en route si on le laisse ;
     2. sans q.main, la séance est le début de ce tour : on vide un coin avant d'en partir ;
        avec q.main (les objectifs choisis), on trace ces objectifs, puis on ajoute les lieux du tour dont le détour coûte moins que d'y revenir. */
  function tour(q, S, C, air, budget, tick) {
    const say = f => tick && tick(f);
    const P = [S, ...C], n = P.length, M = rough(P, air); say(.05);
    const g = plan(P, M, q.quotas, Infinity); say(.3);
    /* ordre le plus court d'un ensemble de lieux déjà choisi, avec les vrais temps de route, coupé au temps disponible */
    const settle = (L, M2, b) => {
      const Q = {}, X = L.map((p, i) => { if (!i) return p; Q['r' + i] = 1; return { ...p, q: 'r' + i, w: 1, v: 1, g: '' }; });
      const r = plan(X, M2, Q, Infinity), o = []; let T = 0;
      for (let i = 1; i < r.length; i++) { T += M2[r[i - 1] * L.length + r[i]] + L[r[i]].s; if (T > b) break; o.push(L[r[i]]); }
      return o;
    };
    const out = L => { say(.95); let prev = S; return { ids: L.map(p => p.id), legs: L.map(p => { const l = leg(prev, p, air); prev = p; return l; }) }; };
    const start = () => {
      let t = 0, k = 1;
      for (; k < g.length && t < budget * 1.05; k++) t += M[g[k - 1] * n + g[k]] + P[g[k]].s;
      const L = [S, ...g.slice(1, k).map(i => P[i])];
      return out(settle(L, matrix(L, air, f => say(.3 + f * .5)), budget));
    };
    const main = new Set(q.main || []), A = C.filter(c => main.has(c.id));
    if (!A.length) return start();
    const share = {}; for (let i = 1; i < g.length; i++) share[P[g[i]].id] = (M[g[i - 1] * n + g[i]] + (i + 1 < g.length ? M[g[i] * n + g[i + 1]] : 0)) / 2;
    const base = run({ ...q, tour: 0, cand: q.cand.filter(c => main.has(c.id)), budget: budget < Infinity ? budget / 2 : 0 }); say(.5);
    if (!base.ids.length) return start();
    const by = {}; C.forEach(c => by[c.id] = c);
    const B = base.ids.map(i => by[i]), near = [];
    for (let i = 1; i < g.length; i++) {
      const c = P[g[i]]; if (main.has(c.id) || c.late) continue;
      let d = Infinity; for (const l of base.legs) for (let j = 0; j < l.p.length; j += 2) { const x = Math.hypot(l.p[j] - c.x, l.p[j + 1] - c.y); if (x < d) d = x; }
      if (d < 900) near.push([d, c]);
    }
    const L = [S, ...B, ...near.sort((a, b) => a[0] - b[0]).slice(0, 380).map(x => x[1])], N = L.length, M2 = matrix(L, air, f => say(.5 + f * .4)), m = (i, j) => M2[i * N + j];
    const r = [0, ...B.map((_, i) => i + 1)], inn = new Set(r);
    let T = 0; for (let i = 1; i < r.length; i++) T += m(r[i - 1], r[i]) + L[r[i]].s;
    const cap = budget < Infinity ? budget : T * 2;
    for (;;) {
      let bs = 0, b = -1, at = 0, bd = 0;
      for (let c = B.length + 1; c < N; c++) if (!inn.has(c)) for (let i = 0; i < r.length; i++) {
        const d = m(r[i], c) + (i + 1 < r.length ? m(c, r[i + 1]) - m(r[i], r[i + 1]) : 0);
        if (T + d + L[c].s > cap) continue;
        const s = (share[L[c].id] - d) / (Math.max(d, 0) + L[c].s); if (s > bs) { bs = s; b = c; at = i; bd = d; }
      }
      if (b < 0) break;
      r.splice(at + 1, 0, b); inn.add(b); T += bd + L[b].s;
    }
    const K = r.length, M3 = new Float32Array(K * K); for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) M3[i * K + j] = m(r[i], r[j]);
    const o = settle(r.map(i => L[i]), M3, Infinity);
    return out(o);
  }

  function run(q, tick) {
    const air = q.mode === 'air', S = snap({ x: q.start[0], y: q.start[1], s: 0 }, air);
    let C = q.cand.map(c => snap({ ...c }, air));
    const budget = q.budget || Infinity;
    if (q.fixed) { // ordre imposé : seulement les tronçons
      const P = [S, ...C];
      return { ids: C.map(c => c.id), legs: C.map((c, i) => leg(P[i], c, air)) };
    }
    if (q.tour) return tour(q, S, C, air, budget, tick);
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
      const r = plan(P, M, q.quotas, Infinity, q.quick), inn = new Set(r);
      // garde aussi les remplaçants les plus proches du trajet, pour choisir ensuite avec les vrais temps de route
      const alt = []; for (let c = 1; c < P.length; c++) if (!inn.has(c) && !P[c].late) { let d = Infinity; for (const p of r) d = Math.min(d, M[p * P.length + c]); alt.push([d, c]); }
      alt.sort((a, b) => a[0] - b[0]);
      if (P.some(p => p.late) && !r.some(i => P[i].late)) alt.unshift([0, P.findIndex(p => p.late)]);
      C = [...r.slice(1), ...alt.slice(0, Math.max(0, Math.min(200, 420 - r.length))).map(x => x[1])].map(i => P[i]);
      if (tick) tick(.15);
    }
    const P = [S, ...C];
    const M = matrix(P, air, tick && (f => tick(.15 + f * .65)));
    if (tick) tick(.82);
    const r = plan(P, M, q.quotas, budget, q.quick).slice(1);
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
