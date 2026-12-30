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
  async function clean(file) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('image')); img.src = url; });
      const k = Math.min(2400 / img.naturalWidth, Math.sqrt(8e6 / (img.naturalWidth * img.naturalHeight))), W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k);
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, W, H);
      const out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d'), S = 400, M = 64;
      for (let y0 = 0; y0 < H; y0 += S) {
        const a = Math.max(0, y0 - M), b = Math.min(H, y0 + S + M), h = b - a, d = x.getImageData(0, a, W, h).data, g = new Float32Array(W * h);
        for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
        const m = blur(g, W, h, 22), v = new Float32Array(g.length); for (let i = 0; i < g.length; i++) { m[i] = g[i] - m[i]; v[i] = m[i] * m[i]; }
        const s = blur(v, W, h, 40), n = Math.min(S, H - y0), I = o.createImageData(W, n), D = I.data, off = (y0 - a) * W;
        for (let i = 0; i < W * n; i++) { const q = 255 - Math.max(0, Math.min(255, (m[i + off] / (Math.sqrt(s[i + off]) + 8) - .2) * 130)); D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = q; D[i * 4 + 3] = 255; }
        o.putImageData(I, 0, y0); await new Promise(r => setTimeout(r));
      }
      c.width = c.height = 0; const blob = await new Promise(r => out.toBlob(r, 'image/png')); out.width = out.height = 0; return blob;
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
  let libP = null;
  const lib = base => libP = libP || new Promise((ok, no) => { const s = document.createElement('script'); s.src = base + 'tesseract.min.js'; s.onload = ok; s.onerror = () => { libP = null; no(new Error('lib')); }; document.head.append(s); });
  /* rend { clé: true si obtenu, false si vu sans date } */
  window.lirePhotos = async (files, trophies, tick, stop) => {
    const base = new URL('ocr7/', location.href).href, simd = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
    const names = trophies.map(t => ({ k: t.k, v: [...new Set([t.n, t.en].filter(Boolean).map(plain))].filter(v => v.length > 3) })), seen = {};
    await lib(base);
    const w = await Tesseract.createWorker('fra', 1, { workerPath: base + 'worker.min.js', corePath: base + (simd ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'), langPath: base.slice(0, -1), cacheMethod: 'none', gzip: true });
    try {
      let i = 0; for (const f of files) { if (stop && stop()) break;
        tick && tick(++i, files.length); let png; try { png = await clean(f); } catch (e) { continue; }
        for (const psm of ['11', '6']) { await w.setParameters({ tessedit_pageseg_mode: psm }); const r = await w.recognize(png, {}, { blocks: true, text: false }), g = match(r.data.blocks, names); for (const k in g) seen[k] = seen[k] || g[k].on; }
      }
    } finally { await w.terminate(); }
    return seen;
  };
})();
