// Scanner Tascabile – calcoli sulle immagini (licenza MIT, FreeShelf)
// Tutto scritto da zero: rilevamento dei bordi, raddrizzamento, pulizia della pagina.

export function nuovaTela(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

/* Grigio ridotto (lato lungo ~lato px) per i calcoli veloci */
function grigioRidotto(sorgente, lato) {
  const k = Math.min(1, lato / Math.max(sorgente.width, sorgente.height));
  const w = Math.max(8, Math.round(sorgente.width * k)), h = Math.max(8, Math.round(sorgente.height * k));
  const c = nuovaTela(w, h), ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(sorgente, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2];
  return { g, w, h, k };
}
function sfoca(g, w, h, r) { // sfocatura a scatola, separabile
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = -r; x < w + r; x++) { if (x + r < w) { s += g[y * w + x + r]; n++; } if (x - r - 1 >= 0) { s -= g[y * w + x - r - 1]; n--; } if (x >= 0 && x < w) t[y * w + x] = s / n; } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = -r; y < h + r; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } if (y >= 0 && y < h) o[y * w + x] = s / n; } }
  return o;
}
function otsu(g) {
  const hist = new Float64Array(256); for (const v of g) hist[Math.max(0, Math.min(255, v | 0))]++;
  const tot = g.length; let somma = 0; for (let i = 0; i < 256; i++) somma += i * hist[i];
  let sB = 0, wB = 0, meglio = 0, soglia = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue; const wF = tot - wB; if (!wF) break;
    sB += t * hist[t]; const mB = sB / wB, mF = (somma - sB) / wF, v = wB * wF * (mB - mF) ** 2;
    if (v > meglio) { meglio = v; soglia = t; }
  }
  return soglia;
}

/* Componenti connesse di una maschera: restituisce etichette e la più grande */
function componenti(maschera, w, h) {
  const etichetta = new Int32Array(w * h).fill(-1), coda = new Int32Array(w * h), aree = [];
  for (let i = 0, id = 0; i < w * h; i++) {
    if (!maschera[i] || etichetta[i] >= 0) continue;
    let testa = 0, fine = 0, n = 0; coda[fine++] = i; etichetta[i] = id;
    while (testa < fine) {
      const p = coda[testa++]; n++;
      const x = p % w, y = (p / w) | 0;
      if (x > 0 && maschera[p - 1] && etichetta[p - 1] < 0) { etichetta[p - 1] = id; coda[fine++] = p - 1; }
      if (x < w - 1 && maschera[p + 1] && etichetta[p + 1] < 0) { etichetta[p + 1] = id; coda[fine++] = p + 1; }
      if (y > 0 && maschera[p - w] && etichetta[p - w] < 0) { etichetta[p - w] = id; coda[fine++] = p - w; }
      if (y < h - 1 && maschera[p + w] && etichetta[p + w] < 0) { etichetta[p + w] = id; coda[fine++] = p + w; }
    }
    aree.push(n); id++;
  }
  return { etichetta, aree };
}
/* Dai pixel di una zona ai suoi quattro punti estremi, con un voto su quanto somiglia a un rettangolo */
function candidato(etichetta, id, area, w, h) {
  let tl = [0, 0, Infinity], tr = [0, 0, -Infinity], br = [0, 0, -Infinity], bl = [0, 0, Infinity];
  for (let i = 0; i < w * h; i++) {
    if (etichetta[i] !== id) continue;
    const x = i % w, y = (i / w) | 0, s1 = x + y, s2 = x - y;
    if (s1 < tl[2]) tl = [x, y, s1]; if (s1 > br[2]) br = [x, y, s1];
    if (s2 > tr[2]) tr = [x, y, s2]; if (s2 < bl[2]) bl = [x, y, s2];
  }
  const q = [tl, tr, br, bl].map(([x, y]) => [x + .5, y + .5]);
  const aq = areaQuad(q);
  return { q, frazione: aq / (w * h), rettangolarita: aq ? Math.min(1, area / aq) : 0 };
}
/* Trova i quattro angoli del foglio, con due metodi:
   1) la zona chiara più grande (foglio chiaro su piano scuro)
   2) la zona chiusa dai contorni più grande (funziona anche su piani chiari) */
export function trovaAngoli(sorgente) {
  const { g: g0, w, h, k } = grigioRidotto(sorgente, 520);
  const g = sfoca(g0, w, h, 2);
  const candidati = [];
  // metodo 1: luminosità
  const s = otsu(g);
  const chiaro = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) chiaro[i] = g[i] > s ? 1 : 0;
  { const { etichetta, aree } = componenti(chiaro, w, h); const id = aree.indexOf(Math.max(...aree, 0)); if (id >= 0) candidati.push(candidato(etichetta, id, aree[id], w, h)); }
  // metodo 2: contorni (gradiente), poi riempimento dall'esterno
  const gr = new Float32Array(w * h); let somma = 0, somma2 = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const gx = g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1];
    const gy = g[i + w - 1] + 2 * g[i + w] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - w] - g[i - w + 1];
    const m = Math.hypot(gx, gy); gr[i] = m; somma += m; somma2 += m * m;
  }
  const media = somma / (w * h), dev = Math.sqrt(Math.max(0, somma2 / (w * h) - media * media));
  const sogliaBordo = Math.max(24, media + 1.2 * dev);
  const bordo = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (gr[i] > sogliaBordo) { const x = i % w, y = (i / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) bordo[yy * w + xx] = 1; } }
  const fuori = new Uint8Array(w * h), coda = new Int32Array(w * h); let testa = 0, fine = 0;
  const semina = i => { if (!bordo[i] && !fuori[i]) { fuori[i] = 1; coda[fine++] = i; } };
  for (let x = 0; x < w; x++) { semina(x); semina((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { semina(y * w); semina(y * w + w - 1); }
  while (testa < fine) { const p = coda[testa++], x = p % w, y = (p / w) | 0; if (x > 0) semina(p - 1); if (x < w - 1) semina(p + 1); if (y > 0) semina(p - w); if (y < h - 1) semina(p + w); }
  const dentro = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) dentro[i] = !fuori[i] ? 1 : 0;
  { const { etichetta, aree } = componenti(dentro, w, h); const id = aree.indexOf(Math.max(...aree, 0)); if (id >= 0) candidati.push(candidato(etichetta, id, aree[id], w, h)); }
  // si sceglie il candidato più rettangolare tra quelli abbastanza grandi
  const validi = candidati.filter(c => c.frazione > .12 && c.frazione < .985 && c.rettangolarita > .8);
  const W = sorgente.width, H = sorgente.height;
  if (!validi.length) {
    if (candidati.some(c => c.frazione >= .985)) return { angoli: [[0, 0], [W, 0], [W, H], [0, H]], trovato: true };
    return { angoli: [[W * .04, H * .04], [W * .96, H * .04], [W * .96, H * .96], [W * .04, H * .96]], trovato: false };
  }
  validi.sort((a, b) => b.rettangolarita - a.rettangolarita || b.frazione - a.frazione);
  // gli angoli rientrano di poco verso il centro: meglio perdere un millimetro di carta che tenere una striscia di tavolo
  const q = validi[0].q.map(([x, y]) => [x / k, y / k]);
  const cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
  const rientro = .006 * Math.hypot(W, H);
  return { angoli: q.map(([x, y]) => { const d = Math.hypot(cx - x, cy - y) || 1; return [x + (cx - x) / d * rientro, y + (cy - y) / d * rientro]; }), trovato: true };
}
export function areaQuad(p) { let a = 0; for (let i = 0; i < 4; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % 4]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* Omografia: dai punti del rettangolo d'uscita ai punti del quadrilatero nella foto */
function omografia(da, a) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = da[i], [u, v] = a[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  // eliminazione di Gauss con pivot
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  const hh = b.map((v, i) => v / A[i][i]);
  return [...hh, 1];
}

/* Raddrizza il foglio: restituisce una tela con la pagina vista dall'alto */
/* Proporzioni vere del foglio da una foto in prospettiva (Zhang e He, "Whiteboard scanning", 2007).
   Se la stima è vicina ad A4 o Lettera, si arrotonda a quel formato. */
export function proporzione(angoli, W, H) {
  const [tl, tr, br, bl] = angoli;
  const lati = Math.max(dist(tl, tr), dist(bl, br)) / Math.max(dist(tl, bl), dist(tr, br));
  const u0 = W / 2, v0 = H / 2;
  const m1 = [...tl, 1], m2 = [...tr, 1], m3 = [...bl, 1], m4 = [...br, 1];
  const x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const p = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let r = lati;
  const k2 = p(x(m1, m4), m3) / p(x(m2, m4), m3), k3 = p(x(m1, m4), m2) / p(x(m3, m4), m2);
  const n2 = m2.map((v, i) => k2 * v - m1[i]), n3 = m3.map((v, i) => k3 * v - m1[i]);
  if (Math.abs(n2[2]) > 1e-6 && Math.abs(n3[2]) > 1e-6) {
    const f2 = -((n2[0] * n3[0] - (n2[0] * n3[2] + n2[2] * n3[0]) * u0 + n2[2] * n3[2] * u0 * u0) + (n2[1] * n3[1] - (n2[1] * n3[2] + n2[2] * n3[1]) * v0 + n2[2] * n3[2] * v0 * v0)) / (n2[2] * n3[2]);
    if (f2 > 0) {
      const f = Math.sqrt(f2);
      const t = n => [(n[0] - u0 * n[2]) / f, (n[1] - v0 * n[2]) / f, n[2]];
      const stima = Math.sqrt(p(t(n2), t(n2)) / p(t(n3), t(n3)));
      // una focale assurda (più di 4 volte la foto o meno di 0,3) vuol dire stima inaffidabile
      if (isFinite(stima) && f > .3 * Math.max(W, H) && f < 4 * Math.max(W, H)) r = stima;
    }
  }
  for (const formato of [1 / Math.SQRT2, 8.5 / 11]) {
    if (Math.abs(r / formato - 1) < .045) return formato;
    if (Math.abs(r * formato - 1) < .045) return 1 / formato;
  }
  return r;
}
export function raddrizza(sorgente, angoli, latoMax = 2600) {
  const [tl, tr, br, bl] = angoli;
  let w = Math.max(dist(tl, tr), dist(bl, br)), h = Math.max(dist(tl, bl), dist(tr, br));
  // proporzioni corrette: si tiene il lato più lungo misurato e si ricava l'altro
  const r = proporzione(angoli, sorgente.width, sorgente.height);
  if (w / h > r) h = w / r; else w = h * r;
  const k = Math.min(1, latoMax / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
  const H = omografia([[0, 0], [w, 0], [w, h], [0, h]], angoli);
  const sw = sorgente.width, sh = sorgente.height;
  const sd = sorgente.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, sw, sh).data;
  const out = nuovaTela(w, h), octx = out.getContext("2d");
  const od = octx.createImageData(w, h), o = od.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const den = H[6] * x + H[7] * y + 1;
      let u = (H[0] * x + H[1] * y + H[2]) / den, v = (H[3] * x + H[4] * y + H[5]) / den;
      u = Math.max(0, Math.min(sw - 1.001, u)); v = Math.max(0, Math.min(sh - 1.001, v));
      const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0;
      const i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4, j = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        o[j + c] = (sd[i00 + c] * (1 - fx) + sd[i10 + c] * fx) * (1 - fy) + (sd[i01 + c] * (1 - fx) + sd[i11 + c] * fx) * fy;
      }
      o[j + 3] = 255;
    }
  }
  octx.putImageData(od, 0, 0);
  return out;
}

export function ruota(tela, quarti) {
  quarti = ((quarti % 4) + 4) % 4;
  if (!quarti) return tela;
  const w = tela.width, h = tela.height, out = quarti % 2 ? nuovaTela(h, w) : nuovaTela(w, h), c = out.getContext("2d");
  c.translate(out.width / 2, out.height / 2); c.rotate(quarti * Math.PI / 2); c.drawImage(tela, -w / 2, -h / 2);
  return out;
}

/* Filtri: "documento" toglie ombre e luce storta stimando il colore della carta */
export function filtra(tela, filtro) {
  if (filtro === "originale") return tela;
  const w = tela.width, h = tela.height;
  const ctx = tela.getContext("2d", { willReadFrequently: true });
  const id = ctx.getImageData(0, 0, w, h), d = id.data;
  // carta stimata: grigio ridotto, massimo locale (toglie il testo), poi sfocato
  const piccolo = grigioRidotto(tela, 160);
  let m = piccolo.g;
  for (let passo = 0; passo < 3; passo++) {
    const n = new Float32Array(m.length);
    for (let y = 0; y < piccolo.h; y++) for (let x = 0; x < piccolo.w; x++) {
      let v = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = Math.min(piccolo.w - 1, Math.max(0, x + dx)), yy = Math.min(piccolo.h - 1, Math.max(0, y + dy)); v = Math.max(v, m[yy * piccolo.w + xx]); }
      n[y * piccolo.w + x] = v;
    }
    m = n;
  }
  m = sfoca(m, piccolo.w, piccolo.h, 3);
  const out = nuovaTela(w, h), oc = out.getContext("2d"), od = oc.createImageData(w, h), o = od.data;
  const kx = piccolo.w / w, ky = piccolo.h / h;
  for (let y = 0; y < h; y++) {
    const py = Math.min(piccolo.h - 1.001, Math.max(0, y * ky - .5)), y0 = py | 0, fy = py - y0;
    for (let x = 0; x < w; x++) {
      const px = Math.min(piccolo.w - 1.001, Math.max(0, x * kx - .5)), x0 = px | 0, fx = px - x0;
      const a = m[y0 * piccolo.w + x0], b = m[y0 * piccolo.w + x0 + 1], c = m[(y0 + 1) * piccolo.w + x0], dd = m[(y0 + 1) * piccolo.w + x0 + 1];
      const carta = Math.max(40, (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + dd * fx) * fy);
      const i = (y * w + x) * 4;
      let r = d[i] / carta * 255, g = d[i + 1] / carta * 255, bl = d[i + 2] / carta * 255;
      // contrasto: il bianco resta bianco, l'inchiostro si scurisce
      const curva = v => { v = Math.min(255, v * 1.04); return v > 235 ? 255 : 255 * Math.pow(v / 235, 1.6); };
      if (filtro === "documento") { o[i] = curva(r); o[i + 1] = curva(g); o[i + 2] = curva(bl); }
      else {
        const l = curva(.299 * r + .587 * g + .114 * bl);
        const v = filtro === "bn" ? (l > 165 ? 255 : 0) : l;
        o[i] = o[i + 1] = o[i + 2] = v;
      }
      o[i + 3] = 255;
    }
  }
  oc.putImageData(od, 0, 0);
  return out;
}

export function riduci(sorgente, lato) {
  const k = Math.min(1, lato / Math.max(sorgente.width, sorgente.height));
  const c = nuovaTela(sorgente.width * k, sorgente.height * k), ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high"; ctx.drawImage(sorgente, 0, 0, c.width, c.height);
  return c;
}
