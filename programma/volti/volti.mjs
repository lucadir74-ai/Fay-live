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
db.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS fatte (percorso TEXT PRIMARY KEY, mtime INTEGER, size INTEGER, n INTEGER);
  CREATE TABLE IF NOT EXISTS volti (percorso TEXT, i INTEGER, box TEXT, lato INTEGER, emb BLOB, PRIMARY KEY (percorso, i));`);
const qFatta = db.prepare("SELECT mtime, size, n FROM fatte WHERE percorso = ?");
const stFatta = db.prepare("INSERT OR REPLACE INTO fatte (percorso, mtime, size, n) VALUES (?, ?, ?, ?)");
const stViaVolti = db.prepare("DELETE FROM volti WHERE percorso = ?");
const stVolto = db.prepare("INSERT OR REPLACE INTO volti (percorso, i, box, lato, emb) VALUES (?, ?, ?, ?, ?)");
const qVoltiDi = db.prepare("SELECT i, box, lato, emb FROM volti WHERE percorso = ? ORDER BY i");
const qVoltiGiornata = db.prepare("SELECT percorso, i, emb FROM volti WHERE percorso LIKE ? ESCAPE '\\'");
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
    righe.push({ box: [x / W, y / Hh, w / W, h / Hh].map(v => +v.toFixed(4)), lato, emb: Buffer.from(e.buffer) });
  }
  righe.sort((a, b) => b.lato - a.lato);           // volto 0 = il più grande
  db.exec("BEGIN");
  try {
    stViaVolti.run(percorso);
    righe.forEach((r, i) => stVolto.run(percorso, i, JSON.stringify(r.box), r.lato, r.emb));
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
const SOGLIA = 0.5;            // sotto: non si mostra. Da 0,65 in su: «sicura»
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
  const migliori = new Map();                     // per ogni foto vale il suo volto più somigliante
  for (const r of qVoltiGiornata.iterate(srv.replace(/[\\%_]/g, "\\$&") + "/%")) {
    if (r.percorso === percorso) continue;
    const s = dot(q, vettore(r.emb));
    if (s >= SOGLIA && s > (migliori.get(r.percorso) ?? -1)) migliori.set(r.percorso, s);
  }
  const risultati = [...migliori].sort((a, b) => b[1] - a[1]).slice(0, 120).map(([p, s]) => ({ percorso: p, s: +s.toFixed(3) }));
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
