/* lecture des photos de la liste des trophées, sur le téléphone : aucune image ne sort de la page.
   Chargé seulement quand le joueur choisit des photos. Lecture : Tesseract.js (Apache 2.0). */
(() => {
  const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  /* distance d'édition, abandonnée dès qu'elle dépasse m */
  function gap(a, b, m) {
    if (Math.abs(a.length - b.length) > m) return m + 1; let P = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const C = [i]; let lo = i; for (let j = 1; j <= b.length; j++) { C[j] = Math.min(P[j] + 1, C[j - 1] + 1, P[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (C[j] < lo) lo = C[j]; } if (lo > m) return m + 1; P = C; }
    return P[b.length];
  }
  /* photo ramenée à 2 400 points de large, texte clair en noir sur blanc : chaque point est comparé à ce qui l'entoure, donc ni le fond des lignes ni un reflet ne gênent */
  async function clean(file, box) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('image')); img.src = url; });
      const X = box ? box.x * img.naturalWidth : 0, Y = box ? box.y * img.naturalHeight : 0, w = box ? box.w * img.naturalWidth : img.naturalWidth, h0 = box ? box.h * img.naturalHeight : img.naturalHeight, k = Math.min(box && box.k ? box.k * box.r : 9, 2400 / w, Math.sqrt(8e6 / (w * h0))), W = Math.round(w * k), H = Math.round(h0 * k);
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, X, Y, w, h0, 0, 0, W, H);
      const out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d'), S = 400, M = 64;
      for (let y0 = 0; y0 < H; y0 += S) {
        const a = Math.max(0, y0 - M), b = Math.min(H, y0 + S + M), h = b - a, d = x.getImageData(0, a, W, h).data, g = new Float32Array(W * h);
        for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
        const m = blur(g, W, h, 22), v = new Float32Array(g.length); for (let i = 0; i < g.length; i++) { m[i] = g[i] - m[i]; v[i] = m[i] * m[i]; }
        const s = blur(v, W, h, 40), n = Math.min(S, H - y0), I = o.createImageData(W, n), D = I.data, off = (y0 - a) * W;
        for (let i = 0; i < W * n; i++) { const q = 255 - Math.max(0, Math.min(255, (m[i + off] / (Math.sqrt(s[i + off]) + 8) - .2) * 130)); D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = q; D[i * 4 + 3] = 255; }
        o.putImageData(I, 0, y0); await new Promise(r => setTimeout(r));
      }
      c.width = c.height = 0; const blob = await new Promise(r => out.toBlob(r, 'image/png')); out.width = out.height = 0; blob.W = W; blob.H = H; blob.k = k; return blob;
    } finally { URL.revokeObjectURL(url); img.src = ''; }
  }
  /* moyenne glissante, en largeur puis en hauteur */
  function blur(g, W, H, r) {
    const t = new Float32Array(g.length), o = new Float32Array(g.length);
    for (let y = 0; y < H; y++) { let s = 0, n = 0; const l = y * W; for (let x = 0; x < Math.min(r, W); x++) { s += g[l + x]; n++; } for (let x = 0; x < W; x++) { if (x + r < W) { s += g[l + x + r]; n++; } if (x - r - 1 >= 0) { s -= g[l + x - r - 1]; n--; } t[l + x] = s / n; } }
    const s = new Float32Array(W); let n = 0; for (let y = 0; y < Math.min(r, H); y++) { n++; for (let x = 0; x < W; x++) s[x] += t[y * W + x]; }
    for (let y = 0; y < H; y++) { if (y + r < H) { n++; const l = (y + r) * W; for (let x = 0; x < W; x++) s[x] += t[l + x]; } if (y - r - 1 >= 0) { n--; const l = (y - r - 1) * W; for (let x = 0; x < W; x++) s[x] -= t[l + x]; } const l = y * W; for (let x = 0; x < W; x++) o[l + x] = s[x] / n; }
    return o;
  }
  const WHEN = /(^|\D)\d{1,2}[:.]\d{2}(\D|$)|20[23]\d|\d{1,2}\/\d{1,2}|\/20/;
  /* un trophée obtenu porte la date et l'heure à droite de son nom, sur la même ligne */
  function match(blocks, names) {
    const lines = []; for (const b of blocks || []) for (const p of b.paragraphs) for (const l of p.lines) if (l.words.length) lines.push(l.words);
    const all = lines.flat(), got = {};
    for (const L of lines) for (const n of names) for (const v of n.v) {
      const m = Math.floor(v.length * (v.length < 9 ? .15 : .27)); let hit = null;
      for (let i = 0; i < L.length; i++) { let s = ''; for (let j = i; j < L.length && s.length <= v.length + m; j++) { s += plain(L[j].text); const d = gap(s, v, m); if (d <= m && (!hit || d < hit.d)) hit = { d, a: L[i].bbox, b: L[j].bbox }; } }
      if (!hit) continue;
      const y = (hit.b.y0 + hit.b.y1) / 2, h = Math.max(14, hit.b.y1 - hit.b.y0), on = all.some(w => w.bbox.x0 > hit.b.x1 && Math.abs((w.bbox.y0 + w.bbox.y1) / 2 - y) < h * .5 + (w.bbox.x0 - hit.b.x1) * .035 && WHEN.test(w.text));
      const o = got[n.k]; if (!o || on && !o.on || on === o.on && hit.d < o.d) got[n.k] = { on, d: hit.d };
    }
    return got;
  }
  /* pages du menu Progression : le titre dit la rubrique, puis chaque ligne porte « n / total » à droite. Un nombre n'est gardé que si le total est celui du jeu */
  const FIG = /(\d{1,3})\s*[\/|Il1]?\s*[\/|Il]\s*(\d{1,3})\s*$/;
  function figures(blocks, page, x0) {
    const out = []; for (const b of blocks || []) for (const p of b.paragraphs) for (const l of p.lines) {
      const W = l.words.filter(w => w.bbox.x0 >= x0); if (!W.length) continue; const s = W.map(w => w.text).join(' ').replace(/[Oo]/g, '0').replace(/[\\]/g, '/'), m = s.match(FIG); if (!m) continue;
      if (page.t.includes(+m[2]) && +m[1] <= +m[2]) out.push({ b: W[W.length - 1].bbox, y: W[W.length - 1].bbox.y0, n: +m[1], t: +m[2], l: plain(W.map(w => w.text).join('')) });
    }
    return out.sort((a, b) => a.y - b.y);
  }
  /* page « Progression à 100 % » : une ligne par objectif, libellé à gauche, « n / objectif » à droite */
  function rowsOf(blocks, lines) {
    const W = []; for (const b of blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) W.push(w);
    const L = []; for (const b of blocks || []) for (const p of b.paragraphs) for (const l of p.lines) { const t = l.words.filter(w => plain(w.text)); if (t.length) L.push(t); }
    const hit = {}; for (const t of L) for (const g of lines) for (let i = 0; i < t.length; i++) { let s = ''; const m = Math.floor(g.v.length * .2); for (let j = i; j < t.length && s.length <= g.v.length + m; j++) { s += plain(t[j].text); const d = gap(s, g.v, m); if (d <= m && (!hit[g.k] || d < hit[g.k].d)) hit[g.k] = { d, g, a: t[i].bbox, b: t[j].bbox }; } }
    /* deux libellés proches sur la même ligne : le plus ressemblant */
    const H = Object.values(hit).filter(h => !Object.values(hit).some(o => o !== h && Math.abs(o.a.y0 - h.a.y0) < (h.a.y1 - h.a.y0) * .7 && o.d / o.g.v.length < h.d / h.g.v.length)), out = [];
    /* la pente des lignes, d'après l'écart entre un libellé et ses nombres, est la même partout : on prend le nombre le plus proche sous une pente faible */
    for (const h of H) {
      const y = (h.b.y0 + h.b.y1) / 2, e = Math.max(10, h.a.y1 - h.a.y0), R = W.filter(w => w.bbox.x0 > h.b.x1 + e * 2 && /[\d/OoIl|]/.test(w.text)); let best = null;
      for (const w of R) { const c = (w.bbox.y0 + w.bbox.y1) / 2, near = R.filter(o => Math.abs((o.bbox.y0 + o.bbox.y1) / 2 - c - (o.bbox.x0 - w.bbox.x0) * .03) < e * .45).sort((a, b) => a.bbox.x0 - b.bbox.x0), s = near.map(o => o.text).join('').replace(/[Oo]/g, '0').replace(/[^\d/|Il]/g, ''), m = s.match(/^(\d+)[/|Il]+(\d+)$/); if (!m || +m[2] !== h.g.n || +m[1] > h.g.n) continue; const q = Math.abs(c - y); if (q < e * 1.6 && (!best || q < best.q)) best = { q, n: +m[1], y: c }; }
      out.push({ k: h.g.k, n: best && best.n, y: best && best.y, x: h.a.x0, y0: h.a.y0, h: e });
    }
    /* un même nombre ne sert qu'à une ligne */
    return out.map(o => o.n != null && out.some(p => p !== o && p.y === o.y) ? { ...o, n: null } : o);
  }
  function titleOf(blocks, pages) {
    let best = null; for (const b of blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const g of pages) {
      const v = plain(g.n), m = v.length < 7 ? 1 : Math.floor(v.length * .2); for (let i = 0; i < l.words.length; i++) { let s = ''; for (let j = i; j < l.words.length && s.length <= v.length + m; j++) { s += plain(l.words[j].text); const d = gap(s, v, m); if (d > m) continue;
        const B = l.words[i].bbox, big = l.words.slice(i, j + 1).every(w => !/[a-z]{2}/.test(w.text)); if (!big) continue; const q = d / v.length; if (!best || q < best.q || q === best.q && v.length > best.v) best = { q, v: v.length, g, x: B.x0, y: B.y0, h: Math.max(...l.words.slice(i, j + 1).map(w => w.bbox.y1 - w.bbox.y0)) }; } }
    }
    return best;
  }
  let libP = null;
  const lib = base => libP = libP || new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + 'tesseract.min.js'; s.onload = ok; s.onerror = () => { libP = null; no(new Error('lib')); }; document.head.append(s); });
  /* rend { clé: true si obtenu, false si vu sans date }, et dans « totaux » les nombres lus : { page, n } */
  window.lirePhotos = async (files, trophies, tick, stop, pages, lines) => {
    const base = new URL('ocr7/', location.href).href, simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
    const names = trophies.map(t => ({ k: t.k, v: [...new Set([t.n, t.en].filter(Boolean).map(plain))].filter(v => v.length > 3) })), seen = {}, tot = [], miss = [], V = {};
    await lib(base);
    const w = await Tesseract.createWorker('fra', 1, { workerPath: base + 'worker.min.js', corePath: base + (simd ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'), langPath: base.slice(0, -1), cacheMethod: 'none', gzip: true });
    try {
      let i = 0; for (const f of files) { if (stop && stop()) break;
        tick && tick(++i, files.length); let png; try { png = await clean(f); } catch (e) { continue; }
        let T = null, G = null; lines = lines && lines.map(l => l.v ? l : { ...l, v: plain(l.name) }); const see = async (png, psm) => { await w.setParameters({ tessedit_pageseg_mode: psm }); return (await w.recognize(png, {}, { blocks: true, text: false })).data.blocks; };
        for (const psm of ['11', '6']) { const B = await see(png, psm), g = match(B, names); for (const k in g) seen[k] = seen[k] || g[k].on; if (lines) { const r = rowsOf(B, lines); if (r.length > 2 && (!G || r.length > G.length)) G = r; } const t = pages && titleOf(B, pages); if (t && (!T || t.q < T.q)) T = t; if (T && !Object.keys(g).length) break; }
        if (G) {
          const e = Math.max(...G.map(g => g.h)), x = Math.max(0, Math.min(...G.map(g => g.x)) - e) / png.W, y = Math.max(0, Math.min(...G.map(g => g.y0)) - e * 4) / png.H, add = r => { for (const g of r) { const o = V[g.k] = V[g.k] || {}; if (g.n != null) o[g.n] = (o[g.n] || 0) + 1; } }; png = await clean(f, { x, y, w: Math.min(1 - x, .62), h: 1 - y });
          for (const psm of ['6', '4', '11']) add(rowsOf(await see(png, psm), lines));
          continue;
        }
        if (!T) continue;
        /* colonne de droite relue de plus près */
        const x = Math.max(0, T.x - T.h) / png.W, y = T.y / png.H; png = await clean(f, { x, y, w: Math.min(1 - x, .62), h: 1 - y });
        const R = T.g.q.map(() => ({})), vote = F => T.g.q.forEach((q, i) => { const n = q.pick(F); if (n != null) R[i][n] = (R[i][n] || 0) + 1; }); let S = null;
        for (const psm of ['6', '4', '11']) { const F = figures(await see(png, psm), T.g, 0); if (F.length && (!S || F.length > S.length)) S = F; vote(F); }
        /* puis les nombres seuls, en grand */
        if (S) {
          const K = png.k, x1 = Math.max(...S.map(f => f.b.x1)), y0 = Math.min(...S.map(f => f.b.y0)), y1 = Math.max(...S.map(f => f.b.y1)), e = Math.max(12, S[0].b.y1 - S[0].b.y0), W = png.W, H = png.H, q = Math.min(1 - x, .62), X = Math.max(0, x1 - e * 9), Y = Math.max(0, y0 - e * 4);
          for (const z of [38, 60]) { try { png = await clean(f, { x: x + X / W * q, y: y + Y / H * (1 - y), w: (Math.min(W, x1 + e * 1.5) - X) / W * q, h: (Math.min(H, y1 + e * 2.5) - Y) / H * (1 - y), k: z / e, r: K }); } catch (e) { break; } vote(figures(await see(png, '6'), T.g, 0)); }
        }
        T.g.q.forEach((q, i) => { const best = Object.entries(R[i]).sort((a, b) => b[1] - a[1]); if (best.length && best[0][1] > 1 && (best.length === 1 || best[0][1] > best[1][1] + 1)) tot.push({ page: T.g, r: q.r, n: +best[0][0] }); else miss.push(T.g.n); });
      }
      /* les photos se recouvrent : leurs lectures s'additionnent */
      for (const k in V) { const b = Object.entries(V[k]).sort((a, b) => b[1] - a[1]), g = lines.find(l => l.k === k); if (b.length && b[0][1] > 1 && (b.length === 1 || b[0][1] > b[1][1])) tot.push({ page: g, r: k, n: +b[0][0], whole: 1 }); else miss.push(g.name); }
    } finally { await w.terminate(); }
    seen.totaux = tot; seen.rates = [...new Set(miss)].filter(n => !tot.some(t => (t.page.name || t.page.n) === n)); return seen;
  };
})();
