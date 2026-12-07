/* =====================================================================
   FAY LIVE — RICERCA PER VOLTO (prototipo, 7 dic 2026)
   Programma SEPARATO che il PC centrale avvia solo con FAY_VOLTI=1 (vedi server.mjs, «RICERCA PER
   VOLTO»). Gira a parte e con priorità bassa: se si blocca o va in crash, il PC centrale continua a
   servire foto e stampe come prima.

   Cosa fa: legge le anteprime da 1280 delle foto (dati\file\anteprime\<giornata>\…jpg), trova i volti
   (Human: rilevamento + punti del viso) e per ognuno calcola un'impronta con SFace (OpenCV, licenza
   Apache 2.0). Le impronte stanno in dati\volti.db, che è di questo programma e di nessun altro.

   REGOLA: qui non si tocca MAI un codice né una riga delle foto. Si risponde solo «queste anteprime
   somigliano a quella»: è la pagina a mostrarle, e le stampe restano legate al codice di sempre.

   Parla col PC centrale per messaggi (process.send):
     {tipo:"nuovo", percorso}            anteprima appena salvata: da analizzare
     {tipo:"giornata", srv}              analizza quelle della giornata che mancano
     {tipo:"cerca", id, percorso, volto} → {id, ok, volti, scelto, risultati, fatte, totale}
     {tipo:"ritaglio", id, percorso, i}  → {id, ok, jpg (base64)}
     {tipo:"stato", id}                  → {id, ok, fatte, coda, inCorso}
   ===================================================================== */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const QUI = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(QUI, "package.json"));
const FILE = process.env.FAY_FILE;                   // dati\file del PC centrale
const DBV = process.env.FAY_VOLTI_DB;                // dati\volti.db
if (!FILE || !DBV || !process.send) { console.log("volti.mjs si avvia solo dal PC centrale"); process.exit(2); }
const ANTE = path.join(FILE, "anteprime");

try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (_) {}
const log = (...a) => process.send({ tipo: "log", testo: a.join(" ") });

/* --- database delle impronte --- */
const db = new DatabaseSync(DBV);
/* (7 dic) l'indice ora tiene anche il colore della cuffia: un indice vecchio senza quella colonna
   si butta e si rifà (sono solo impronte, si ricalcolano dalle anteprime) */
try {
  const col = db.prepare("PRAGMA table_info(volti)").all().map(c => c.name);
  if (col.length && !col.includes("cuffia")) db.exec("DROP TABLE volti; DROP TABLE IF EXISTS fatte;");
} catch (_) {}
db.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS fatte (percorso TEXT PRIMARY KEY, mtime INTEGER, size INTEGER, n INTEGER);
  CREATE TABLE IF NOT EXISTS volti (percorso TEXT, i INTEGER, box TEXT, lato INTEGER, emb BLOB, cuffia TEXT, PRIMARY KEY (percorso, i));`);
const qFatta = db.prepare("SELECT mtime, size, n FROM fatte WHERE percorso = ?");
const stFatta = db.prepare("INSERT OR REPLACE INTO fatte (percorso, mtime, size, n) VALUES (?, ?, ?, ?)");
const stViaVolti = db.prepare("DELETE FROM volti WHERE percorso = ?");
const stVolto = db.prepare("INSERT OR REPLACE INTO volti (percorso, i, box, lato, emb, cuffia) VALUES (?, ?, ?, ?, ?, ?)");
const qVoltiDi = db.prepare("SELECT i, box, lato, emb, cuffia FROM volti WHERE percorso = ? ORDER BY i");
const qVoltiGiornata = db.prepare("SELECT percorso, i, emb, cuffia FROM volti WHERE percorso LIKE ? ESCAPE '\\'");
const qFatteGiornata = db.prepare("SELECT COUNT(*) AS n FROM fatte WHERE percorso LIKE ? ESCAPE '\\'");

/* --- modelli (caricati una volta) --- */
const sharp = require("sharp");
const tf = require("@tensorflow/tfjs");
require("@tensorflow/tfjs-backend-wasm");
const ort = require("onnxruntime-node");
const H = require(path.join(QUI, "node_modules/@vladmandic/human/dist/human.node-wasm.js"));
const Human = H.default || H.Human;
// i modelli di Human si leggono da disco con un piccolo server su 127.0.0.1 (porta a caso, solo questo PC)
const DIR_MODELLI_HUMAN = path.join(QUI, "node_modules/@vladmandic/human/models");
const srvModelli = http.createServer((q, r) => {
  const f = path.join(DIR_MODELLI_HUMAN, path.basename(decodeURIComponent(q.url.split("?")[0])));
  if (fs.existsSync(f)) { r.writeHead(200); return fs.createReadStream(f).pipe(r); }
  r.writeHead(404); r.end();
});
await new Promise(ok => srvModelli.listen(0, "127.0.0.1", ok));
const human = new Human({
  backend: "wasm", wasmPath: path.join(QUI, "node_modules/@tensorflow/tfjs-backend-wasm/dist") + path.sep, wasmPlatformFetch: false,
  modelBasePath: `http://127.0.0.1:${srvModelli.address().port}/`, debug: false, filter: { enabled: false },
  face: { enabled: true, detector: { enabled: true, rotation: true, maxDetected: 30, minConfidence: 0.35, minSize: 24, return: false },
    mesh: { enabled: true }, iris: { enabled: false }, attention: { enabled: false }, description: { enabled: false },
    emotion: { enabled: false }, antispoof: { enabled: false }, liveness: { enabled: false } },
  body: { enabled: false }, hand: { enabled: false }, object: { enabled: false }, gesture: { enabled: false }, segmentation: { enabled: false },
});
await human.load(); await human.warmup();
const sf = await ort.InferenceSession.create(path.join(QUI, "modelli", "sface.onnx"), { intraOpNumThreads: 2, logSeverityLevel: 3 });

/* --- allineamento a 5 punti (occhi, naso, angoli della bocca) sul modello 112x112 --- */
const TPL = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];
function similarita(src, dst) {
  const n = src.length; let sx = 0, sy = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { sx += src[i][0]; sy += src[i][1]; dx += dst[i][0]; dy += dst[i][1]; }
  sx /= n; sy /= n; dx /= n; dy /= n;
  let a1 = 0, a2 = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const x = src[i][0] - sx, y = src[i][1] - sy, u = dst[i][0] - dx, v = dst[i][1] - dy;
    a1 += x * u + y * v; a2 += x * v - y * u; den += x * x + y * y;
  }
  const a = a1 / den, b = a2 / den;
  return { a, b, tx: dx - (a * sx - b * sy), ty: dy - (b * sx + a * sy) };
}
function allinea(raw, W, Hh, pts) {
  const { a, b, tx, ty } = similarita(pts, TPL), k = 1 / (a * a + b * b);
  const out = new Float32Array(3 * 112 * 112);
  for (let v = 0; v < 112; v++) for (let u = 0; u < 112; u++) {
    const X = k * (a * (u - tx) + b * (v - ty)), Y = k * (-b * (u - tx) + a * (v - ty));
    const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0;
    for (let c = 0; c < 3; c++) {
      const px = (xx, yy) => (xx < 0 || yy < 0 || xx >= W || yy >= Hh) ? 0 : raw[(yy * W + xx) * 3 + c];
      out[c * 12544 + v * 112 + u] = px(x0, y0) * (1 - fx) * (1 - fy) + px(x0 + 1, y0) * fx * (1 - fy)
                                   + px(x0, y0 + 1) * (1 - fx) * fy + px(x0 + 1, y0 + 1) * fx * fy;
    }
  }
  return out;
}
const media2 = (m, i, j) => [(m[i][0] + m[j][0]) / 2, (m[i][1] + m[j][1]) / 2];

/* --- colore della cuffia: i 2 colori principali della zona sopra la fronte (in Lab, pelle esclusa).
   Nella stessa giornata un bambino tiene quasi sempre la stessa cuffia: serve a scartare le foto
   «forse» con una cuffia diversa (prova del 7 dic: da 12% a 59% di proposte giuste). --- */
function lab(r, g, b) {
  const f = c => (c /= 255, c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92);
  r = f(r); g = f(g); b = f(b);
  let X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, Y = r * 0.2126 + g * 0.7152 + b * 0.0722, Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  X = h(X); Y = h(Y); Z = h(Z);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}
function coloriZona(raw, W, Hh, x0, y0, x1, y1, pelle) {
  x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(W, Math.round(x1)); y1 = Math.min(Hh, Math.round(y1));
  if (x1 - x0 < 4 || y1 - y0 < 4) return null;
  const pts = [], passo = Math.max(1, Math.round(Math.sqrt((x1 - x0) * (y1 - y0) / 1500)));
  for (let y = y0; y < y1; y += passo) for (let x = x0; x < x1; x += passo) {
    const i = (y * W + x) * 3, L = lab(raw[i], raw[i + 1], raw[i + 2]);
    if (pelle && Math.hypot(L[0] - pelle[0], L[1] - pelle[1], L[2] - pelle[2]) < 12) continue;
    pts.push(L);
  }
  if (pts.length < 20) return null;
  let c = [pts[0], pts[pts.length >> 1]];
  for (let it = 0; it < 10; it++) {
    const s = [[0, 0, 0, 0], [0, 0, 0, 0]];
    for (const p of pts) {
      const d0 = (p[0] - c[0][0]) ** 2 + (p[1] - c[0][1]) ** 2 + (p[2] - c[0][2]) ** 2, d1 = (p[0] - c[1][0]) ** 2 + (p[1] - c[1][1]) ** 2 + (p[2] - c[1][2]) ** 2;
      const k = d0 <= d1 ? 0 : 1; s[k][0] += p[0]; s[k][1] += p[1]; s[k][2] += p[2]; s[k][3]++;
    }
    c = s.map((q, k) => q[3] ? [q[0] / q[3], q[1] / q[3], q[2] / q[3], q[3] / pts.length] : [...c[k].slice(0, 3), 0]);
  }
  return c.map(v => v.map(x => +x.toFixed(2)));
}
function cuffiaDi(raw, W, Hh, m) {
  const top = m[10], chin = m[152], fh = Math.max(10, chin[1] - top[1]);
  const xl = Math.min(m[234][0], m[454][0]), xr = Math.max(m[234][0], m[454][0]), fw = xr - xl;
  const ci = (Math.round(m[50][1]) * W + Math.round(m[50][0])) * 3;          // guancia
  const pelle = (ci >= 0 && ci + 2 < raw.length) ? lab(raw[ci], raw[ci + 1], raw[ci + 2]) : null;
  return coloriZona(raw, W, Hh, xl + fw * 0.15, top[1] - fh * 0.40, xr - fw * 0.15, top[1] - fh * 0.04, pelle);
}
function distCuffia(X, Y) {     // distanza media pesata fra i colori principali (null = non si sa)
  if (!X || !Y) return null;
  const xs = X.filter(p => p[3] > 0.05), ys = Y.filter(q => q[3] > 0.05);
  if (!xs.length || !ys.length) return null;
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  let s = 0, w = 0;
  for (const p of xs) { s += p[3] * Math.min(...ys.map(q => d(p, q))); w += p[3]; }
  for (const q of ys) { s += q[3] * Math.min(...xs.map(p => d(p, q))); w += q[3]; }
  return s / w;
}

/* --- analisi di un'anteprima --- */
const LATO_MIN = 40;           // volti più piccoli (sfondo) non si cercano
const RIAVVIO_OGNI = Number(process.env.FAY_VOLTI_RIAVVIO || 150);   // il motore wasm cresce di memoria: ogni tanto si riparte puliti
let analizzate = 0;
const fileDi = percorso => path.join(ANTE, ...percorso.split("/"));
const giaFatta = (percorso, st) => { const r = qFatta.get(percorso); return r && r.mtime === Math.round(st.mtimeMs) && r.size === st.size; };

/* una analisi alla volta: la coda in sottofondo e una ricerca urgente non devono usare il motore insieme */
let catena = Promise.resolve();
function analizza(percorso) {
  const giro = catena.then(() => analizzaOra(percorso));
  catena = giro.catch(() => {});
  return giro;
}
async function analizzaOra(percorso) {
  const f = fileDi(percorso);
  let st; try { st = fs.statSync(f); } catch (_) { return false; }
  if (giaFatta(percorso, st)) return true;
  const { data, info } = await sharp(f).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, Hh = info.height;
  const t = tf.tensor3d(new Uint8Array(data), [Hh, W, 3], "int32").expandDims(0);
  let res; try { res = await human.detect(t); } finally { tf.dispose(t); }
  const righe = [];
  for (const fc of res.face) {
    if (!fc.mesh || fc.mesh.length < 468) continue;
    const [x, y, w, h] = fc.box, lato = Math.round(Math.min(w, h));
    if (lato < LATO_MIN) continue;
    const m = fc.mesh;
    const pts = [media2(m, 33, 133), media2(m, 362, 263), [m[1][0], m[1][1]], [m[61][0], m[61][1]], [m[291][0], m[291][1]]];
    const r = await sf.run({ [sf.inputNames[0]]: new ort.Tensor("float32", allinea(data, W, Hh, pts), [1, 3, 112, 112]) });
    const e = Float32Array.from(r[sf.outputNames[0]].data); let n = 0; for (const v of e) n += v * v; n = Math.sqrt(n);
    for (let i = 0; i < e.length; i++) e[i] /= n;
    // il riquadro si salva in proporzione (0-1): vale qualunque sia la misura dell'anteprima
    let cuffia = null; try { cuffia = cuffiaDi(data, W, Hh, m); } catch (_) {}
    righe.push({ box: [x / W, y / Hh, w / W, h / Hh].map(v => +v.toFixed(4)), lato, emb: Buffer.from(e.buffer), cuffia });
  }
  righe.sort((a, b) => b.lato - a.lato);           // volto 0 = il più grande
  db.exec("BEGIN");
  try {
    stViaVolti.run(percorso);
    righe.forEach((r, i) => stVolto.run(percorso, i, JSON.stringify(r.box), r.lato, r.emb, r.cuffia ? JSON.stringify(r.cuffia) : null));
    stFatta.run(percorso, Math.round(st.mtimeMs), st.size, righe.length);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  analizzate++;
  return true;
}

/* --- coda: prima le richieste di chi aspetta, poi il resto in sottofondo --- */
const coda = [];               // percorsi da analizzare
const inCoda = new Set();
let lavora = false;
const eAnteprima = nome => /\.jpg$/i.test(nome) && !/_m\.jpg$/i.test(nome);
function accoda(percorso, davanti) {
  if (!eAnteprima(percorso)) return;
  if (inCoda.has(percorso)) { if (!davanti) return; coda.splice(coda.indexOf(percorso), 1); }
  inCoda.add(percorso); davanti ? coda.unshift(percorso) : coda.push(percorso);
  if (!lavora) giro();
}
async function giro() {
  lavora = true;
  while (coda.length) {
    const p = coda.shift(); inCoda.delete(p);
    try { await analizza(p); } catch (e) { log("⚠ volti: anteprima non analizzata", p, e && e.message || e); stFattaVuota(p); }
    await new Promise(r => setImmediate(r));       // si lascia respirare il resto
    if (analizzate >= RIAVVIO_OGNI && !attese.size) { log("volti: riparto per liberare memoria"); process.exit(75); }
  }
  lavora = false;
}
// un'anteprima che fa fallire l'analisi non deve essere ripresa all'infinito
function stFattaVuota(p) { try { const st = fs.statSync(fileDi(p)); stViaVolti.run(p); stFatta.run(p, Math.round(st.mtimeMs), st.size, 0); } catch (_) {} }

const srvValido = s => /^[0-9a-zA-Z-]{1,64}$/.test(String(s || ""));
function anteprimeGiornata(srv) {
  try { return fs.readdirSync(path.join(ANTE, srv)).filter(eAnteprima).map(n => srv + "/" + n); } catch (_) { return []; }
}
function preparaGiornata(srv) {
  if (!srvValido(srv)) return;
  for (const p of anteprimeGiornata(srv)) {
    let st; try { st = fs.statSync(fileDi(p)); } catch (_) { continue; }
    if (!giaFatta(p, st)) accoda(p, false);
  }
}

/* --- ricerca --- */
const SOGLIA = 0.5;            // sotto: non si mostra mai
const SICURA = 0.65;           // da qui in su: «sicura»
const CUFFIA_SIMILE = 12;      // distanza di colore (Lab) sotto cui la cuffia è «la stessa»
const attese = new Map();
function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
const vettore = buf => new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
async function cerca({ percorso, volto }) {
  const srv = String(percorso || "").split("/")[0];
  if (!srvValido(srv) || !eAnteprima(percorso) || String(percorso).includes("..")) return { ok: false, motivo: "foto non valida" };
  if (!fs.existsSync(fileDi(percorso))) return { ok: false, motivo: "anteprima non ancora sul PC centrale" };
  await analizza(percorso);                       // quella cercata si fa subito, anche se è in coda
  preparaGiornata(srv);                           // le altre della giornata in sottofondo
  const miei = qVoltiDi.all(percorso);
  const totale = anteprimeGiornata(srv).length, fatte = qFatteGiornata.get(srv.replace(/[\\%_]/g, "\\$&") + "/%").n;
  const volti = miei.map(v => ({ i: v.i, box: JSON.parse(v.box), lato: v.lato }));
  if (!miei.length) return { ok: true, volti, scelto: null, risultati: [], fatte, totale };
  const scelto = Math.max(0, Math.min(miei.length - 1, Number.isInteger(volto) ? volto : 0));
  const q = vettore(miei[scelto].emb);
  const cq = miei[scelto].cuffia ? JSON.parse(miei[scelto].cuffia) : null;
  /* (7 dic, dopo la prova dell'utente) due livelli:
     · «sicura»   = volto ≥ 0,65 (su 465 foto: giuste il 100%)
     · «possibile» = volto 0,50–0,65 E cuffia dello stesso colore (giuste il 59%; senza il controllo
       della cuffia erano giuste solo il 12%: bambini diversi con cuffie diverse).
     Tutto il resto non si propone. */
  const migliori = new Map();                     // per ogni foto vale il suo volto migliore
  for (const r of qVoltiGiornata.iterate(srv.replace(/[\\%_]/g, "\\$&") + "/%")) {
    if (r.percorso === percorso) continue;
    const s = dot(q, vettore(r.emb));
    let livello = null;
    if (s >= SICURA) livello = 2;
    else if (s >= SOGLIA) {
      const dc = distCuffia(cq, r.cuffia ? JSON.parse(r.cuffia) : null);
      if (dc != null && dc < CUFFIA_SIMILE) livello = 1;
    }
    if (!livello) continue;
    const prima = migliori.get(r.percorso);
    if (!prima || livello > prima.livello || (livello === prima.livello && s > prima.s)) migliori.set(r.percorso, { livello, s, i: r.i });
  }
  // i = quale volto di quella foto è stato riconosciuto (la pagina ne mostra il ritaglio)
  const risultati = [...migliori].sort((a, b) => (b[1].livello - a[1].livello) || (b[1].s - a[1].s)).slice(0, 120)
    .map(([p, v]) => ({ percorso: p, s: +v.s.toFixed(3), sicura: v.livello === 2, i: v.i }));
  return { ok: true, volti, scelto, risultati, fatte, totale };
}
async function ritaglio({ percorso, i }) {
  const v = qVoltiDi.all(percorso).find(x => x.i === Number(i));
  if (!v) return { ok: false, motivo: "volto non trovato" };
  const meta = await sharp(fileDi(percorso)).rotate().metadata();
  const [bx, by, bw, bh] = JSON.parse(v.box);
  const W = meta.autoOrient ? meta.autoOrient.width : meta.width, Hh = meta.autoOrient ? meta.autoOrient.height : meta.height;
  const L = Math.max(0, Math.round((bx - bw * 0.25) * W)), T = Math.max(0, Math.round((by - bh * 0.45) * Hh));
  const w = Math.min(W - L, Math.round(bw * 1.5 * W)), h = Math.min(Hh - T, Math.round(bh * 1.7 * Hh));
  const jpg = await sharp(fileDi(percorso)).rotate().extract({ left: L, top: T, width: Math.max(1, w), height: Math.max(1, h) })
    .resize(96, 112, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
  return { ok: true, jpg: jpg.toString("base64") };
}

process.on("message", async msg => {
  try {
    if (msg.tipo === "nuovo") return accoda(String(msg.percorso || ""), false);
    if (msg.tipo === "giornata") return preparaGiornata(String(msg.srv || ""));
    let r;
    attese.set(msg.id, true);
    try {
      if (msg.tipo === "cerca") r = await cerca(msg);
      else if (msg.tipo === "ritaglio") r = await ritaglio(msg);
      else if (msg.tipo === "stato") r = { ok: true, coda: coda.length, inCorso: lavora, analizzate };
      else r = { ok: false, motivo: "richiesta sconosciuta" };
    } finally { attese.delete(msg.id); }
    process.send({ id: msg.id, ...r });
  } catch (e) {
    if (msg && msg.id) process.send({ id: msg.id, ok: false, motivo: String(e && e.message || e) });
  }
});
process.on("disconnect", () => process.exit(0));   // il PC centrale si è chiuso: si chiude anche questo
process.send({ tipo: "pronto" });
/* Ripartenza (memoria, crash, PC riacceso): la coda era in memoria ed è persa. Si riprendono da
   sole le giornate toccate nelle ultime 36 ore; quelle vecchie solo se qualcuno ci cerca. */
try {
  const limite = Date.now() - 36 * 3600e3;
  for (const d of fs.readdirSync(ANTE, { withFileTypes: true }))
    if (d.isDirectory() && srvValido(d.name) && fs.statSync(path.join(ANTE, d.name)).mtimeMs >= limite) preparaGiornata(d.name);
} catch (_) {}
log("volti: pronto (SFace)");
