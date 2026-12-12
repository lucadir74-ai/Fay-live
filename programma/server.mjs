/* =====================================================================
   FAY LIVE — PC CENTRALE
   Programma che gira sul PC centrale in piscina. Fa tre cose:
   1) distribuisce le pagine (pc.html, report.html…) e le librerie che di solito
      arrivano da internet, così si aprono anche senza linea;
   2) risponde "nello stesso linguaggio di Supabase": pc.html non sa di parlare con
      il PC centrale invece che con il cloud, e resta UN SOLO FILE per locali e piscine;
   3) tiene database (dati/centrale.db) e foto (dati/file/) su questo PC.
   Avvio: doppio clic su Avvia Fay Live.bat (oppure: node server.mjs)
   ===================================================================== */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { exec, execFile } from "node:child_process";
import util from "node:util";

const PORTA = Number(process.env.FAY_PORTA || 8787);
const BASE = path.dirname(fileURLToPath(import.meta.url));
const DATI = path.join(BASE, "dati");
const FILE = path.join(DATI, "file");
const PAGINE = path.join(BASE, "pagine");
const LIB = path.join(BASE, "lib");
const SITO = process.env.FAY_SITO || "https://fay-live.vercel.app";   // FAY_SITO solo per le prove
// il cloud di Fay Live (stessi indirizzo e chiave pubblica che stanno dentro pc.html)
const CLOUD_URL = process.env.FAY_CLOUD_URL || "https://uqaddhbayyhudbmqixic.supabase.co";
const statoCloud = { online: false, ultimoContatto: null, avvisi: [] };
const CLOUD_KEY = process.env.FAY_CLOUD_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVxYWRkaGJheXlodWRibXFpeGljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxODE5NDAsImV4cCI6MjEwMDc1Nzk0MH0.KNW8Wo6b3l87cZWEUncaFVgnHYS_RVWx0GwX8B1rY50";
fs.mkdirSync(FILE, { recursive: true });
fs.mkdirSync(PAGINE, { recursive: true });

/* ---------------- REGISTRO DEI PROBLEMI (1 dic) ----------------
   A volte compare "PC centrale FERMO" e non si sapeva perché: quello che passava nella
   finestra nera si perdeva quando la si chiudeva. Ora:
   · tutto quello che il programma scrive nella finestra nera va ANCHE in dati\registro\
     (un file di testo per giorno, si tengono 60 giorni);
   · i fatti importanti (avvio, chiusura, spegnimento di colpo, programma bloccato, pagine che
     hanno visto "FERMO", errori) vanno anche in dati\registro\eventi.jsonl;
   · la pagina http://localhost:8787/registro li mette in fila e per ognuno dice il motivo
     più probabile e cosa fare (in Fay Live: Altro → "Registro problemi del PC centrale"). */
const REGISTRO = path.join(DATI, "registro");
fs.mkdirSync(REGISTRO, { recursive: true });
const due = n => String(n).padStart(2, "0");
const giornoDi = d => `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
const oraDi = d => `${due(d.getHours())}:${due(d.getMinutes())}:${due(d.getSeconds())}`;
function scriviRegistro(testo) {
  const d = new Date();
  try { fs.appendFileSync(path.join(REGISTRO, giornoDi(d) + ".txt"), oraDi(d) + "  " + testo + "\r\n"); } catch (_) {}
}
/* (6 dic) quello che va nel registro va anche in una coda per il cloud (vedi REGISTRO SUL CLOUD
   più sotto): così da casa si vede cosa succede al centrale senza disturbare chi lavora. */
const codaCloud = [];
let regCloudSpento = process.env.FAY_REGISTRO_CLOUD === "0";
const accodaCloud = (tipo, testo, e) => { if (!regCloudSpento && codaCloud.length < 5000) codaCloud.push({ t: (e && e.t) || Date.now(), tipo, testo, e }); };
/* un fatto importante: tipo = avvio | chiuso | spento | blocco | pagina | errore */
function evento(tipo, testo, extra) {
  const e = Object.assign({ t: Date.now(), tipo, testo }, extra || {});
  try { fs.appendFileSync(path.join(REGISTRO, "eventi.jsonl"), JSON.stringify(e) + "\n"); } catch (_) {}
  accodaCloud(tipo, testo, e);
  scriviRegistro(`[${tipo.toUpperCase()}] ${testo}`);
}
{ // la finestra nera si copia nel file: PRIMA nel file, poi a schermo (se lo schermo si ferma, il file c'è già)
  const testoDi = a => a.map(x => typeof x === "string" ? x : (x && x.stack) || util.inspect(x, { depth: 3 })).join(" ");
  for (const k of ["log", "error", "warn"]) {
    const orig = console[k].bind(console);
    console[k] = (...a) => { const t = testoDi(a).trim(); if (t) { scriviRegistro(t); accodaCloud("riga", t); } orig(...a); };
  }
  // pulizia: via i giorni più vecchi di 60, e eventi.jsonl non oltre ~2 MB
  try {
    const limite = giornoDi(new Date(Date.now() - 60 * 864e5));
    for (const f of fs.readdirSync(REGISTRO)) if (/^\d{4}-\d\d-\d\d\.txt$/.test(f) && f.slice(0, 10) < limite) fs.unlinkSync(path.join(REGISTRO, f));
    const ev = path.join(REGISTRO, "eventi.jsonl");
    if (fs.existsSync(ev) && fs.statSync(ev).size > 2e6) {
      const righe = fs.readFileSync(ev, "utf8").split("\n").filter(Boolean);
      fs.writeFileSync(ev, righe.slice(-3000).join("\n") + "\n");
    }
  } catch (_) {}
}
/* BATTITO: ogni 10 secondi si scrive l'ora in battito.txt; alla chiusura regolare ci si scrive
   "chiuso". Se all'avvio il battito NON dice "chiuso", la volta prima il programma è stato
   interrotto di colpo: dall'ora di accensione di Windows si capisce se il PC è stato spento. */
const BATTITO = path.join(REGISTRO, "battito.txt");
let registroAttivo = false;
/* parte solo quando il programma ha davvero preso la porta: una seconda finestra aperta per
   sbaglio (porta già occupata) non deve toccare il battito di quella che lavora */
function avviaRegistro() {
  registroAttivo = true;
  let prima = null;
  try { prima = fs.readFileSync(BATTITO, "utf8").trim(); } catch (_) {}
  const avvioPC = Date.now() - os.uptime() * 1000;
  if (prima && !prima.startsWith("chiuso")) {
    const ultimo = Number(prima.split(" ")[0]) || 0;
    const quando = ultimo ? `${giornoDi(new Date(ultimo))} ${oraDi(new Date(ultimo))}` : "?";
    const riavviato = ultimo && avvioPC > ultimo;
    evento("spento", riavviato
      ? `La volta prima il programma non è stato chiuso: il PC è stato spento o riavviato (ultimo segno di vita ${quando}, Windows riacceso alle ${oraDi(new Date(avvioPC))})`
      : `La volta prima il programma si è interrotto di colpo senza chiudersi (ultimo segno di vita ${quando}), con il PC rimasto acceso`,
      { ultimo, riavviato: !!riavviato });
  }
  battito();
  setInterval(battito, 10000).unref();
  evento("avvio", `Programma acceso (Windows acceso da ${Math.round(os.uptime() / 60)} minuti, node ${process.version})`);
}
const battito = () => { try { fs.writeFileSync(BATTITO, String(Date.now())); } catch (_) {} };
let chiusuraDetta = false, motivoChiusura = null;
function chiusura(motivo) {
  if (chiusuraDetta || !registroAttivo) return; chiusuraDetta = true; motivoChiusura = motivo;
  evento("chiuso", motivo);
  try { fs.writeFileSync(BATTITO, "chiuso " + Date.now()); } catch (_) {}
}
process.on("exit", code => chiusura(`Programma terminato (codice ${code})`));
// finestra nera chiusa con la X = SIGHUP; Ctrl+C = SIGINT; Ctrl+Interr = SIGBREAK
for (const [sig, motivo] of [["SIGHUP", "Finestra nera CHIUSA (con la X o chiudendo la sessione di Windows)"],
                             ["SIGINT", "Programma fermato con Ctrl+C nella finestra nera"],
                             ["SIGBREAK", "Programma fermato con Ctrl+Interr nella finestra nera"]])
  try { process.on(sig, () => { chiusura(motivo); process.exit(0); }); } catch (_) {}
/* GUARDIANO DEI BLOCCHI: un orologio che dovrebbe battere ogni secondo. Se fra due battiti
   passano più di 4 secondi, il programma è rimasto FERMO (nessuna pagina riceveva risposte):
   lo si scrive con quanto è durato. Se è durato a lungo si chiede a Windows se nel frattempo
   il PC era in sospensione. */
{
  let ultimo = Date.now();
  setInterval(() => {
    const ora = Date.now(), fermo = ora - ultimo - 1000;
    ultimo = ora;
    if (fermo < 4000 || !registroAttivo) return;
    const da = new Date(ora - fermo), s = Math.round(fermo / 1000);
    const base = { da: da.getTime(), a: ora, secondi: s, memoriaMB: Math.round(process.memoryUsage().rss / 1048576) };
    if (process.platform !== "win32" || s < 20) {
      return evento("blocco", `Programma BLOCCATO per ${s} s (dalle ${oraDi(da)} alle ${oraDi(new Date(ora))})`, base);
    }
    const ps = `$e = Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-Power-Troubleshooter'; Id=1; StartTime=(Get-Date).AddSeconds(-${s + 120})} -MaxEvents 1 -ErrorAction SilentlyContinue; if ($e) { 'SOSPENSIONE' }`;
    execFile("powershell", ["-NoProfile", "-Command", ps], { timeout: 20000, windowsHide: true }, (_, out) => {
      const sospeso = /SOSPENSIONE/.test(String(out || ""));
      evento("blocco", `Programma FERMO per ${s} s (dalle ${oraDi(da)} alle ${oraDi(new Date(ora))})` +
        (sospeso ? ": il PC era in SOSPENSIONE (coperchio chiuso o risparmio energia)" : ""), Object.assign(base, { sospeso }));
    });
  }, 1000).unref();
}
/* SPIA DELLE LENTEZZE (6 dic). Al Christmas le pagine vedevano «PC centrale FERMO» per 20 s,
   ma il guardiano qui sopra non scriveva niente: il programma non si fermava mai per 4 s di
   fila, rispondeva solo LENTO (più di 2,5 s, il tempo che la pagina aspetta). Qui si guarda
   ogni quarto di secondo: ogni volta che il programma resta occupato almeno 1 s si apre un
   «episodio», che si chiude dopo 5 s tranquilli e finisce nel registro (riga [LENTO]) con:
   quanto è durato, quanto è rimasto fermo in tutto e al massimo di fila, quanta CPU usava
   tutto il PC e quanta Fay Live (se il PC era pieno ma Fay Live no, il colpevole è un altro
   programma: antivirus, Windows Update…), e quali lavori e richieste erano in corso. */
let lavoroSpia = (da) => [];       // riempita più sotto, quando esistono le cose da guardare
{
  const PASSO = 250, SOGLIA = 1000, QUIETE = 5000;
  const tempiPC = () => { let occ = 0, tot = 0; for (const c of os.cpus()) { const x = c.times, t = x.user + x.nice + x.sys + x.idle + x.irq; tot += t; occ += t - x.idle; } return { occ, tot }; };
  const fotografia = () => ({ t: Date.now(), io: process.cpuUsage(), pc: tempiPC() });
  let ultimo = Date.now(), prima = fotografia(), ep = null, contaPassi = 0;
  setInterval(() => {
    const adesso = Date.now(), ritardo = adesso - ultimo - PASSO;
    ultimo = adesso;
    if (!registroAttivo) return;
    if (ritardo >= SOGLIA) {
      if (!ep) ep = { da: adesso - ritardo, inizio: prima, perso: 0, max: 0, volte: 0, cose: new Map() };
      ep.perso += ritardo; ep.max = Math.max(ep.max, ritardo); ep.volte++; ep.ultimoLento = adesso;
      try { for (const c of lavoroSpia(adesso - ritardo)) ep.cose.set(c, (ep.cose.get(c) || 0) + 1); } catch (_) {}
      return;
    }
    if (ep && adesso - ep.ultimoLento >= QUIETE) {
      const fine = fotografia(), e = ep; ep = null;
      const ms = Math.max(1, fine.t - e.inizio.t), ncpu = Math.max(1, os.cpus().length);
      const ioMs = ((fine.io.user - e.inizio.io.user) + (fine.io.system - e.inizio.io.system)) / 1000;
      const dTot = fine.pc.tot - e.inizio.pc.tot;
      const cpuPC = dTot > 0 ? Math.round(100 * (fine.pc.occ - e.inizio.pc.occ) / dTot) : null;
      const cpuIo = Math.round(100 * ioMs / (ms * ncpu));
      if (e.max < 1500 && e.perso < 3000) { prima = fine; return; }    // intoppi piccoli: niente riga
      const a = e.ultimoLento, s = Math.round((a - e.da) / 1000);
      const cose = [...e.cose].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([c]) => c);
      evento("lento", `Programma LENTO per ${s} s (dalle ${oraDi(new Date(e.da))} alle ${oraDi(new Date(a))}): ` +
        `occupato ${(e.perso / 1000).toFixed(1)} s in tutto, al massimo ${(e.max / 1000).toFixed(1)} s di fila` +
        (cpuPC !== null ? ` · CPU del PC ${cpuPC}%, di cui Fay Live ${cpuIo}%` : "") +
        ` · in corso: ${cose.length ? cose.join("; ") : "nessun lavoro di Fay Live"}`,
        { da: e.da, a, secondi: s, persoMs: e.perso, maxMs: e.max, cpuPC, cpuFayLive: cpuIo, inCorso: cose, memoriaMB: Math.round(process.memoryUsage().rss / 1048576) });
      prima = fine; return;
    }
    if (!ep && ++contaPassi % 4 === 0) prima = fotografia();          // base per la CPU, aggiornata ogni secondo
  }, PASSO).unref();
}

/* ---------------- database ----------------
   Una tabella sola: (tabella, chiave, riga in JSON). Tutto viene anche tenuto in
   memoria per rispondere subito; ogni modifica è scritta su disco PRIMA di rispondere,
   quindi uno spegnimento improvviso non perde quello che pc.html crede salvato. */
const db = new DatabaseSync(path.join(DATI, "centrale.db"));
db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;");
db.exec("CREATE TABLE IF NOT EXISTS righe (tab TEXT NOT NULL, chiave TEXT NOT NULL, dati TEXT NOT NULL, PRIMARY KEY(tab, chiave))");
/* Registro per lo SPECCHIO verso il cloud:
   da_inviare  = righe cambiate qui e non ancora mandate (ver cresce a ogni modifica)
   inviati     = righe già presenti sul cloud perché mandate da qui (solo queste si cancellano lassù)
   mappa       = giornate che sul cloud hanno un altro identificativo
   file_da_inviare = anteprime e originali da caricare sul cloud
   stato       = piccole impostazioni interne */
db.exec(`CREATE TABLE IF NOT EXISTS da_inviare (tab TEXT, chiave TEXT, op TEXT, ver INTEGER, PRIMARY KEY(tab, chiave));
         CREATE TABLE IF NOT EXISTS inviati (tab TEXT, chiave TEXT, PRIMARY KEY(tab, chiave));
         CREATE TABLE IF NOT EXISTS mappa (tab TEXT, locale TEXT, cloud TEXT, PRIMARY KEY(tab, locale));
         CREATE TABLE IF NOT EXISTS file_da_inviare (bucket TEXT, percorso TEXT, ver INTEGER, PRIMARY KEY(bucket, percorso));
         CREATE TABLE IF NOT EXISTS stato (k TEXT PRIMARY KEY, v TEXT);
         CREATE TABLE IF NOT EXISTS origine_cloud (tab TEXT, chiave TEXT, PRIMARY KEY(tab, chiave));`);
const SPECCHIATE = new Set(["sedi", "servizi", "rulli", "foto", "attivita"]);
/* INTERRUTTORE "CLOUD AUTOMATICO" (30 nov) — SPENTO DI SERIE.
   Agli eventi si lavora offline: il PC centrale non deve scaricare dal cloud le altre sedi
   e le loro giornate, e non deve mandare su niente da solo. Da spento:
   · niente sedi, giornate, mascherine scaricate dal cloud;
   · (fino al 6 dic) niente specchio verso il cloud; ora il report sale lo stesso, vedi sotto;
   · le giornate nuove nascono "solo numeri" (come senza linea);
   · la tendina delle sedi mostra solo le sedi di QUESTO PC (vedi sedeQui).
   Lo si accende da Fay Live sul PC centrale: Altro > "Cloud automatico" (serve per i tablet).
   Vale per questo PC, non per la sede.
   DAL 6 DIC (programma n.5) il REPORT sale SEMPRE, anche da spento: righe di sedi, giornate,
   rulli, foto (solo i numeri) e attività delle sedi di questo PC. Da spento restano fermi:
   lo scarico dal cloud e le CANCELLAZIONI (svuota giornata, cancella sede… restano in coda,
   così pulire il disco del PC non toglie niente dal report). Le FOTO (anteprime e originali)
   salgono solo per le sedi con «Carica le foto sul cloud» nelle impostazioni della sede
   (fotoCloudSede), o con il cloud automatico acceso come prima. */
const cloudAuto = () => { const r = db.prepare("SELECT v FROM stato WHERE k = 'cloud_auto'").get(); return !!r && r.v === "1"; };
/* impostazione della sede «Carica le foto sul cloud» (pc.html la salva in anteprime/impostazioni/ID.json) */
const fotoCloudCache = new Map();
function fotoCloudSede(idSede) {
  if (idSede === undefined || idSede === null) return false;
  const k = String(idSede), c = fotoCloudCache.get(k);
  if (c && Date.now() - c.t < 10000) return c.v;
  let v = false;
  try { v = JSON.parse(fs.readFileSync(path.join(FILE, "anteprime", "impostazioni", k + ".json"), "utf8").replace(/^﻿/, "")).fotoCloud === true; } catch (_) {}
  fotoCloudCache.set(k, { t: Date.now(), v });
  return v;
}
/* SEDI DI QUESTO PC: create qui, con almeno una giornata creata qui, o portate qui apposta
   dalla pagina Cloud. Le altre (arrivate dal cloud da sole) restano nel database ma, con il
   cloud automatico spento, non compaiono nella tendina. */
db.exec("CREATE TABLE IF NOT EXISTS sedi_qui (id TEXT PRIMARY KEY)");
const stSedeQui = db.prepare("INSERT OR IGNORE INTO sedi_qui (id) VALUES (?)");
const qSedeQui = db.prepare("SELECT 1 FROM sedi_qui WHERE id = ?");
const segnaSedeQui = id => { if (id !== undefined && id !== null) stSedeQui.run(String(id)); };
const sedeQui = id => !!qSedeQui.get(String(id));
const stSegna = db.prepare(`INSERT INTO da_inviare (tab, chiave, op, ver) VALUES (?, ?, ?, 1)
                            ON CONFLICT(tab, chiave) DO UPDATE SET op = excluded.op, ver = da_inviare.ver + 1`);
const stSegnaFile = db.prepare(`INSERT INTO file_da_inviare (bucket, percorso, ver) VALUES (?, ?, 1)
                                ON CONFLICT(bucket, percorso) DO UPDATE SET ver = file_da_inviare.ver + 1`);
/* FILE DI IMPOSTAZIONE DI UNA SEDE: mascherine, logo, impostazioni salvate.
   Prima, caricati dal PC centrale, restavano SOLO su questo PC: il cloud non li riceveva mai e
   al riavvio con la linea la copia (magari vecchia) del cloud tornava sopra a quella nuova.
   Ora ogni caricamento o rimozione fatta qui si segna e lo specchio lo ripete sul cloud;
   finché è in sospeso, la copia del cloud NON sovrascrive quella di questo PC. */
db.exec("CREATE TABLE IF NOT EXISTS sede_file_da_inviare (percorso TEXT PRIMARY KEY, op TEXT, ver INTEGER)");
const reFileSede = /^(mascherine|loghi|impostazioni)\/[0-9a-f-]{36}(-mask[HV])?\.(png|json)$/;
const MODELLI_FILE_SEDE = ["mascherine/ID-maskH.png", "mascherine/ID-maskV.png", "loghi/ID.png", "impostazioni/ID.json"];
const stSegnaFileSede = db.prepare(`INSERT INTO sede_file_da_inviare (percorso, op, ver) VALUES (?, ?, 1)
                                    ON CONFLICT(percorso) DO UPDATE SET op = excluded.op, ver = sede_file_da_inviare.ver + 1`);
const qFileSedeSospeso = db.prepare("SELECT 1 FROM sede_file_da_inviare WHERE percorso = ?");
const stFileSedeFatto = db.prepare("DELETE FROM sede_file_da_inviare WHERE percorso = ? AND ver = ?");
const stFileSedeVia = db.prepare("DELETE FROM sede_file_da_inviare WHERE percorso = ?");
const stIns = db.prepare("INSERT OR REPLACE INTO righe (tab, chiave, dati) VALUES (?, ?, ?)");
const stDel = db.prepare("DELETE FROM righe WHERE tab = ? AND chiave = ?");

const CHIAVI = { impostazioni: ["chiave"], tavoli: ["codice"], vetrina_foto: ["vetrina_id", "foto_id"] };
const UNICI = { sedi: [["codice"]], servizi: [["sede_id", "data_servizio"]], rulli: [["servizio_id", "lettera"]], foto: [["rullo_id", "codice"]], vetrine: [["codice"]] };
const ora = () => new Date().toISOString();
const PREDEFINITI = {
  sedi:     () => ({ creata_il: ora() }),
  servizi:  () => ({ creato_il: ora() }),
  rulli:    () => ({ ultimo_num: 0, creato_il: ora(), omaggi: 0, scarti: 0, file: 0, file_venduti: 0 }),
  foto:     () => ({ stampe: 0, esportata: false, creata_il: ora(), richiesta_originale: false, da_stampare: false,
                     omaggi: 0, scarti: 0, copie: 1, conserva: false }),
  attivita: () => ({ creato_il: ora() }),
};
// cancellazioni a cascata, come sul cloud
const FIGLI = { sedi: [["servizi", "sede_id"]], servizi: [["rulli", "servizio_id"]], rulli: [["foto", "rullo_id"]],
                vetrine: [["vetrina_foto", "vetrina_id"]] };
// relazioni per le select annidate (es. rulli!inner(servizi!inner(...)))
const FK = { rulli: "rullo_id", servizi: "servizio_id", sedi: "sede_id", vetrine: "vetrina_id", foto: "foto_id" };

const tabelle = new Map();
function tab(nome) {
  if (!tabelle.has(nome)) tabelle.set(nome, new Map());
  return tabelle.get(nome);
}
for (const r of db.prepare("SELECT tab, chiave, dati FROM righe").all()) tab(r.tab).set(r.chiave, JSON.parse(r.dati));
const pk = nome => CHIAVI[nome] || ["id"];
const chiaveDi = (nome, riga) => pk(nome).map(c => String(riga[c])).join("|");
const chiaveId = nome => pk(nome).length === 1 && pk(nome)[0] === "id";
/* INDICE DELLE FOTO PER RULLO (16 nov). Quasi tutte le domande delle postazioni riguardano i
   rulli della giornata aperta, ma per rispondere si scorrevano TUTTE le foto di TUTTE le
   giornate: con un mese di lavoro (144.000 foto) il PC centrale passava un quinto del tempo
   solo a rispondere ai controlli periodici, e peggiorava ogni giorno. Qui si tiene, rullo per
   rullo, l'elenco delle sue foto: una domanda su un rullo guarda solo quelle. L'indice segue
   ogni salvataggio e cancellazione, e si rifà da capo quando si rilegge il database. */
const fotoPerRullo = new Map();      // rullo_id -> insieme delle sue righe
const rulloDellaFoto = new Map();    // riga -> rullo sotto cui è segnata adesso
function indicizza(nome, riga) {
  if (nome !== "foto") return;
  const nuovo = riga.rullo_id == null ? "" : String(riga.rullo_id);
  const vecchio = rulloDellaFoto.get(riga);
  if (vecchio === nuovo) return;
  if (vecchio !== undefined) disindicizza(nome, riga);
  let s = fotoPerRullo.get(nuovo);
  if (!s) fotoPerRullo.set(nuovo, s = new Set());
  s.add(riga); rulloDellaFoto.set(riga, nuovo);
}
function disindicizza(nome, riga) {
  if (nome !== "foto") return;
  const v = rulloDellaFoto.get(riga);
  if (v === undefined) return;
  const s = fotoPerRullo.get(v);
  if (s) { s.delete(riga); if (!s.size) fotoPerRullo.delete(v); }
  rulloDellaFoto.delete(riga);
}
function rifaiIndice() {
  fotoPerRullo.clear(); rulloDellaFoto.clear();
  for (const r of tab("foto").values()) indicizza("foto", r);
}
rifaiIndice();
// la prima riga con quelle colonne uguali al modello (per chiave, per rullo, o scorrendo tutto)
function primaUguale(nome, colonne, modello) {
  if (colonne.length === 1 && colonne[0] === "id" && chiaveId(nome)) return tab(nome).get(String(modello.id)) || null;
  const dove = nome === "foto" && colonne.includes("rullo_id") ? (fotoPerRullo.get(String(modello.rullo_id)) || []) : tab(nome).values();
  for (const r of dove) if (colonne.every(c => String(r[c]) === String(modello[c]))) return r;
  return null;
}
/* attività di questa accensione, per la scheda da casa (assistenza.html): solo cose fatte su questo
   PC o dalle postazioni, non quelle arrivate dal cloud */
const attivita = { modifiche: 0, ultimaModifica: null, cosa: null, fotoNuove: 0, ultimaFotoNuova: null };
function segnaAttivita(nome, nuova) {
  attivita.modifiche++; attivita.ultimaModifica = new Date().toISOString(); attivita.cosa = nome;
  if (nuova) { attivita.fotoNuove++; attivita.ultimaFotoNuova = attivita.ultimaModifica; }
}
function salva(nome, riga, daCloud) {
  const k = chiaveDi(nome, riga);
  const nuovaFoto = nome === "foto" && !tab(nome).has(k);
  if (nome === "foto") { const prec = tab(nome).get(k); if (prec && prec !== riga) disindicizza(nome, prec); }
  stIns.run(nome, k, JSON.stringify(riga)); tab(nome).set(k, riga); indicizza(nome, riga);
  if (!daCloud && SPECCHIATE.has(nome)) stSegna.run(nome, k, "up");
  if (!daCloud) segnaAttivita(nome, nuovaFoto);
}
function elimina(nome, riga, daCloud) {
  for (const [figlio, col] of (FIGLI[nome] || []))
    for (const f of [...tab(figlio).values()]) if (String(f[col]) === String(riga.id)) elimina(figlio, f, daCloud);
  stDel.run(nome, chiaveDi(nome, riga)); tab(nome).delete(chiaveDi(nome, riga)); disindicizza(nome, riga);
  if (!daCloud && SPECCHIATE.has(nome)) stSegna.run(nome, chiaveDi(nome, riga), "del");
  if (!daCloud) segnaAttivita(nome, false);
}
function inTransazione(fn) {
  db.exec("BEGIN");
  try { const r = fn(); db.exec("COMMIT"); return r; }
  catch (e) { try { db.exec("ROLLBACK"); } catch (_) {} ricarica(); throw e; }
}
// dopo un errore a metà la memoria potrebbe essere avanti al disco: si riallinea dal disco
function ricarica() {
  tabelle.clear();
  for (const r of db.prepare("SELECT tab, chiave, dati FROM righe").all()) tab(r.tab).set(r.chiave, JSON.parse(r.dati));
  rifaiIndice();
}

/* Gli indirizzi delle foto scritti nelle righe diventano RELATIVI ("/storage/v1/…"):
   il PC centrale li vede come localhost, le postazioni come 192.168.x.x. Con l'indirizzo
   completo una postazione avrebbe cercato le anteprime su "localhost", cioè su sé stessa. */
const reOrigine = new RegExp("^https?://[^/]+:" + PORTA + "(?=/storage/v1/)");
function relativizza(v) {
  if (typeof v === "string") return v.replace(reOrigine, "");
  return v;
}

/* ---------------- select e filtri (sottoinsieme di PostgREST) ---------------- */
function spezza(s) {           // virgole al primo livello, rispettando le parentesi
  const out = []; let liv = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") liv++;
    if (ch === ")") liv--;
    if (ch === "," && liv === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map(x => x.trim()).filter(Boolean);
}
function leggiSelect(s) {
  if (!s) return [{ tipo: "tutto" }];
  return spezza(s).map(it => {
    const m = /^(?:(\w+):)?(\w+)((?:!\w+)*)\((.*)\)$/s.exec(it);
    if (m) return { tipo: "rel", alias: m[1] || m[2], nome: m[2], inner: m[3].includes("!inner"), figli: leggiSelect(m[4]) };
    if (it === "*") return { tipo: "tutto" };
    const c = /^(?:(\w+):)?(\w+)(?:::\w+)?$/.exec(it);
    if (c) return { tipo: "col", alias: c[1] || c[2], nome: c[2] };
    throw errore(400, "PGRST100", "select non supportata: " + it);
  });
}
// riga collegata: molti-a-uno (foto.rullo_id -> rulli) oppure uno-a-molti (rulli -> foto[])
function collegati(nomeTab, riga, rel) {
  const fk = FK[rel];
  if (fk && riga[fk] !== undefined) return (chiaveId(rel) ? tab(rel).get(String(riga[fk]))
                                           : [...tab(rel).values()].find(r => String(r.id) === String(riga[fk]))) || null;
  const fkMio = FK[nomeTab];
  if (rel === "foto" && fkMio === "rullo_id") return [...(fotoPerRullo.get(String(riga.id)) || [])];
  return [...tab(rel).values()].filter(r => fkMio && String(r[fkMio]) === String(riga.id));
}
function proietta(nomeTab, riga, voci) {
  const out = {};
  for (const v of voci) {
    if (v.tipo === "tutto") Object.assign(out, riga);
    else if (v.tipo === "col") out[v.alias] = riga[v.nome] === undefined ? null : riga[v.nome];
    else {
      const c = collegati(nomeTab, riga, v.nome);
      out[v.alias] = Array.isArray(c) ? c.map(x => proietta(v.nome, x, v.figli)) : (c ? proietta(v.nome, c, v.figli) : null);
    }
  }
  return out;
}
function innerOk(nomeTab, riga, voci) {
  for (const v of voci) if (v.tipo === "rel" && v.inner) {
    const c = collegati(nomeTab, riga, v.nome);
    if (!c || (Array.isArray(c) && !c.length)) return false;
    const sotto = Array.isArray(c) ? c : [c];
    if (!sotto.some(x => innerOk(v.nome, x, v.figli))) return false;
  }
  return true;
}
// valore di una colonna, anche annidata: "rulli.servizi.sede_id"
function valoreDi(nomeTab, riga, percorso) {
  const pezzi = percorso.split(".");
  let t = nomeTab, r = riga;
  for (let i = 0; i < pezzi.length - 1; i++) {
    const c = collegati(t, r, pezzi[i]);
    r = Array.isArray(c) ? c[0] : c; t = pezzi[i];
    if (!r) return undefined;
  }
  return r[pezzi[pezzi.length - 1]];
}
function uguale(a, b) {
  if (a === null || a === undefined) return false;
  if (typeof a === "boolean") return String(a) === b;
  if (typeof a === "number") return b !== "" && Number(b) === a;
  return String(a) === b;
}
function confronta(a, b) {
  if (typeof a === "number" && b !== "" && !isNaN(Number(b))) return a - Number(b);
  const x = String(a), y = String(b);
  return x < y ? -1 : x > y ? 1 : 0;
}
function listaIn(s) {
  const m = /^\((.*)\)$/s.exec(s); if (!m) return [];
  const out = []; let cur = "", q = false;
  for (const ch of m[1]) {
    if (ch === '"') { q = !q; continue; }
    if (ch === "," && !q) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out;
}
function provaFiltro(a, espr) {
  let neg = false;
  if (espr.startsWith("not.")) { neg = true; espr = espr.slice(4); }
  const i = espr.indexOf("."); const op = espr.slice(0, i), val = espr.slice(i + 1);
  let ok;
  switch (op) {
    case "eq": ok = uguale(a, val); break;
    case "neq": ok = a !== null && a !== undefined && !uguale(a, val); break;
    case "gt": ok = a != null && confronta(a, val) > 0; break;
    case "gte": ok = a != null && confronta(a, val) >= 0; break;
    case "lt": ok = a != null && confronta(a, val) < 0; break;
    case "lte": ok = a != null && confronta(a, val) <= 0; break;
    case "in": ok = listaIn(val).some(v => uguale(a, v)); break;
    case "is": ok = val === "null" ? a == null : val === "true" ? a === true : val === "false" ? a === false : false; break;
    case "like": case "ilike": {
      const re = new RegExp("^" + val.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[*%]/g, ".*") + "$", op === "ilike" ? "i" : "");
      ok = a != null && re.test(String(a)); break;
    }
    default: throw errore(400, "PGRST100", "filtro non supportato: " + op);
  }
  return neg ? !ok : ok;
}
const RISERVATI = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
/* Da quali righe partire per un filtro "uguale a" o "uno di questi": per identificativo si va
   diretti alla riga, per rullo si prendono solo le foto di quei rulli. Se il filtro è di un
   altro tipo (o il valore è scritto in modo strano) si torna a scorrere tutto, come prima. */
function candidate(nomeTab, col, espr) {
  let valori;
  if (espr.startsWith("eq.")) valori = [espr.slice(3)];
  else if (espr.startsWith("in.")) valori = listaIn(espr.slice(3));
  else return null;
  const perId = col === "id" && chiaveId(nomeTab), perRullo = nomeTab === "foto" && col === "rullo_id";
  if (!perId && !perRullo) return null;
  // un numero scritto in forma non "pulita" (05, 5.0) varrebbe 5 nel confronto ma non nell'indice
  if (valori.some(v => v !== "" && !isNaN(Number(v)) && String(Number(v)) !== v)) return null;
  const out = [];
  for (const v of new Set(valori)) {
    if (perId) { const r = tab(nomeTab).get(v); if (r) out.push(r); }
    else for (const r of (fotoPerRullo.get(v) || [])) out.push(r);
  }
  return out;
}
function righeFiltrate(nomeTab, q, voci) {
  const filtri = []; let base = null;
  for (const [k, v] of q) {
    if (RISERVATI.has(k)) continue;
    if (k === "or" || k === "and") throw errore(400, "PGRST100", "filtro or/and non supportato");
    filtri.push([k, preparaFiltro(v)]);
    const c = candidate(nomeTab, k, v);
    if (c && (!base || c.length < base.length)) base = c;
  }
  // i filtri si applicano comunque TUTTI: l'indice serve solo a partire da meno righe
  return (base || [...tab(nomeTab).values()]).filter(r =>
    filtri.every(([k, f]) => f(valoreDi(nomeTab, r, k))) && (!voci || innerOk(nomeTab, r, voci)));
}
/* Un filtro si prepara UNA volta per richiesta, non a ogni riga. Prima l'elenco di "in.(...)"
   veniva riletto carattere per carattere per OGNI foto del database: con 300 rulli e 60.000
   foto una sola richiesta teneva fermo il server per 10 secondi. Ora l'elenco diventa un insieme. */
function preparaFiltro(espr) {
  let e = espr, neg = false;
  if (e.startsWith("not.")) { neg = true; e = e.slice(4); }
  if (!e.startsWith("in.")) return a => provaFiltro(a, espr);
  const lista = listaIn(e.slice(3)), testi = new Set(lista), numeri = new Set(lista.filter(v => v !== "").map(Number));
  return a => {
    const ok = a === null || a === undefined ? false : typeof a === "number" ? numeri.has(a) : testi.has(String(a));
    return neg ? !ok : ok;
  };
}
function ordina(righe, ordine) {
  if (!ordine) return righe;
  const crit = ordine.split(",").map(s => { const p = s.split("."); return { col: p[0], desc: p.includes("desc"), nullsFirst: p.includes("nullsfirst") }; });
  return righe.sort((x, y) => {
    for (const c of crit) {
      const a = x[c.col], b = y[c.col];
      if (a == null || b == null) {
        if (a == null && b == null) continue;
        const n = (a == null ? -1 : 1) * (c.nullsFirst ? 1 : -1);
        return c.desc ? -n : n;
      }
      const d = typeof a === "number" && typeof b === "number" ? a - b : String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
      if (d) return c.desc ? -d : d;
    }
    return 0;
  });
}

/* ---------------- funzioni del database (rpc) ---------------- */
function rullo(id) { return tab("rulli").get(String(id)) || null; }
const FUNZIONI = {
  prossimo_codice_da({ p_rullo_id, p_quanti, p_minimo }) {
    const r = rullo(p_rullo_id); if (!r) return null;
    r.ultimo_num = Math.max(r.ultimo_num || 0, Number(p_minimo) || 0) + (Number(p_quanti) || 0);
    salva("rulli", r); return r.ultimo_num;
  },
  prossimo_codice_blocco({ p_rullo_id, p_quanti }) {
    const r = rullo(p_rullo_id); if (!r) return null;
    r.ultimo_num = (r.ultimo_num || 0) + (Number(p_quanti) || 0); salva("rulli", r); return r.ultimo_num;
  },
  prossimo_codice({ p_rullo_id }) {
    const r = rullo(p_rullo_id); if (!r) return null;
    r.ultimo_num = (r.ultimo_num || 0) + 1; salva("rulli", r); return r.ultimo_num;
  },
  segna_stat({ p_rullo, p_campo, p_delta }) {
    if (!["omaggi", "scarti", "file_venduti"].includes(p_campo)) throw errore(400, "P0001", "campo non ammesso");
    const r = rullo(p_rullo); if (!r) return null;
    r[p_campo] = Math.max(0, (r[p_campo] || 0) + (Number(p_delta) || 0)); salva("rulli", r); return null;
  },
};

/* ---------------- risposte ---------------- */
function errore(stato, code, message) { const e = new Error(message); e.stato = stato; e.code = code; return e; }
function json(res, stato, corpo, extra) {
  const t = corpo === undefined ? "" : JSON.stringify(corpo);
  res.writeHead(stato, Object.assign({ "Content-Type": "application/json; charset=utf-8" }, extra || {}));
  res.end(t);
}
function leggiCorpo(req) {
  return new Promise((ok, ko) => { const parti = []; req.on("data", c => parti.push(c)); req.on("end", () => ok(Buffer.concat(parti))); req.on("error", ko); });
}
function prefer(req) {
  const p = {}; String(req.headers["prefer"] || "").split(",").forEach(x => { const [k, v] = x.trim().split("="); if (k) p[k] = v; });
  return p;
}

async function rest(req, res, url) {
  const nome = decodeURIComponent(url.pathname.slice("/rest/v1/".length));
  const q = url.searchParams, pref = prefer(req);
  const oggetto = String(req.headers["accept"] || "").includes("vnd.pgrst.object");
  const metodo = req.method;

  if (nome.startsWith("rpc/")) {
    const fn = FUNZIONI[nome.slice(4)];
    if (!fn) throw errore(404, "PGRST202", "funzione sconosciuta: " + nome.slice(4));
    const corpo = await leggiCorpo(req);
    const args = corpo.length ? JSON.parse(corpo.toString("utf8")) : Object.fromEntries(q);
    const r = inTransazione(() => fn(args));
    if (r === null || r === undefined) { res.writeHead(204); return res.end(); }
    return json(res, 200, r);
  }
  if (!/^\w+$/.test(nome)) throw errore(404, "PGRST205", "tabella sconosciuta");
  const voci = leggiSelect(q.get("select"));
  const risposta = (righe, stato, totale) => {
    let out = righe.map(r => proietta(nome, r, voci));
    const testa = {};
    if (pref.count) testa["Content-Range"] = (out.length ? `0-${out.length - 1}` : "*") + "/" + (totale ?? out.length);
    if (metodo === "HEAD") { res.writeHead(200, testa); return res.end(); }
    if (oggetto) {
      if (out.length !== 1) return json(res, 406, { code: "PGRST116", details: `Results contain ${out.length} rows`, hint: null, message: "JSON object requested, multiple (or no) rows returned" });
      return json(res, stato, out[0], testa);
    }
    if ((metodo === "POST" || metodo === "PATCH" || metodo === "DELETE") && pref.return !== "representation") { res.writeHead(stato === 200 ? 204 : stato, testa); return res.end(); }
    return json(res, stato, out, testa);
  };

  if (metodo === "GET" || metodo === "HEAD") {
    let righe = ordina(righeFiltrate(nome, q, voci), q.get("order"));
    if (nome === "sedi" && !cloudAuto()) righe = righe.filter(r => sedeQui(r.id));   // cloud automatico spento: solo le sedi di questo PC
    const totale = righe.length;
    const da = Number(q.get("offset") || 0), lim = q.has("limit") ? Number(q.get("limit")) : Infinity;
    righe = righe.slice(da, da + lim);
    return risposta(righe, 200, totale);
  }

  if (metodo === "POST") {
    const corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "null");
    const lista = Array.isArray(corpo) ? corpo : [corpo];
    const unisci = pref.resolution === "merge-duplicates", ignora = pref.resolution === "ignore-duplicates";
    const bersaglio = q.get("on_conflict") ? q.get("on_conflict").split(",").map(s => s.trim()) : pk(nome);
    const fatte = inTransazione(() => {
      const out = [];
      for (const dato of lista) {
        const nuova = {};
        for (const [k, v] of Object.entries(dato || {})) nuova[k] = relativizza(v);
        const esistente = (unisci || ignora) && bersaglio.every(c => nuova[c] !== undefined)
          ? primaUguale(nome, bersaglio, nuova) : null;
        if (esistente) {
          if (ignora) continue;
          Object.assign(esistente, nuova); salva(nome, esistente); out.push(esistente); continue;
        }
        /* Mai due sedi con lo stesso nome (maiuscole, spazi e accenti non contano). Con il cloud
           automatico spento le sedi venute dal cloud sono nascoste: se qualcuno scrive lo stesso
           nome si riprende QUELLA (stesso identificativo, mascherine e logo) e torna visibile. */
        if (nome === "sedi" && nuova.nome) {
          const stessa = [...tab("sedi").values()].find(x => normNome(x.nome) === normNome(nuova.nome));
          if (stessa) { segnaSedeQui(stessa.id); out.push(stessa); continue; }
        }
        const riga = Object.assign({}, (PREDEFINITI[nome] || (() => ({})))(), nuova);
        /* REGOLA DELLE PISCINE: una giornata nata senza linea resta "solo numeri" per
           sempre (al cloud salgono solo i conteggi per il report); una nata con la linea
           viene specchiata tutta, anche se la linea poi cade (si rimette in pari dopo). */
        /* (6 dic) sede con «Carica le foto sul cloud»: la giornata nasce completa anche senza
           linea in quel momento, i file salgono appena la linea c'è */
        if (nome === "servizi" && riga.solo_locale === undefined) riga.solo_locale = !((statoCloud.online && cloudAuto()) || fotoCloudSede(riga.sede_id));
        if (pk(nome)[0] === "id" && (riga.id === undefined || riga.id === null)) riga.id = crypto.randomUUID();
        if (tab(nome).has(chiaveDi(nome, riga)))
          throw errore(409, "23505", `duplicate key value violates unique constraint "${nome}_pkey"`);
        for (const u of (UNICI[nome] || []))
          if (u.every(c => riga[c] != null) && primaUguale(nome, u, riga))
            throw errore(409, "23505", `duplicate key value violates unique constraint "${nome}_${u.join("_")}_key"`);
        salva(nome, riga); out.push(riga);
        if (nome === "sedi") segnaSedeQui(riga.id);              // creata qui: è di questo PC
        if (nome === "servizi") segnaSedeQui(riga.sede_id);      // una giornata creata qui: la sede è di questo PC
      }
      return out;
    });
    return risposta(fatte, 201);
  }

  if (metodo === "PATCH") {
    const corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}");
    const fatte = inTransazione(() => {
      const righe = righeFiltrate(nome, q, null);
      for (const r of righe) {
        const vecchiaChiave = chiaveDi(nome, r);
        for (const [k, v] of Object.entries(corpo)) r[k] = relativizza(v);
        if (chiaveDi(nome, r) !== vecchiaChiave) { stDel.run(nome, vecchiaChiave); tab(nome).delete(vecchiaChiave); }
        salva(nome, r);
      }
      return righe;
    });
    return risposta(fatte, 200);
  }

  if (metodo === "DELETE") {
    const fatte = inTransazione(() => { const righe = righeFiltrate(nome, q, null); righe.forEach(r => elimina(nome, r)); return righe; });
    return risposta(fatte, 200);
  }
  throw errore(405, "PGRST117", "metodo non supportato");
}

/* ---------------- storage (anteprime, originali, vetrine…) ---------------- */
function percorsoFile(bucket, p) {
  const pulito = path.normalize(decodeURIComponent(p)).replace(/^([/\\])+/, "");
  if (!/^[\w.-]+$/.test(bucket) || pulito.split(/[/\\]/).includes("..")) throw errore(400, "invalid", "percorso non valido");
  return path.join(FILE, bucket, pulito);
}
const TIPI = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
               ".json": "application/json", ".txt": "text/plain", ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
               ".css": "text/css", ".svg": "image/svg+xml", ".pdf": "application/pdf" };
function serviFile(res, f, extra) {
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) return json(res, 400, { statusCode: "404", error: "not_found", message: "Object not found" });
    /* Un file che non si riesce ad aprire (bloccato dall'antivirus o da un altro programma,
       cancellato un attimo prima) NON deve far cadere il PC centrale: prima l'errore di
       lettura non era gestito e fermava il programma, cioè tutte le postazioni. */
    const flusso = fs.createReadStream(f);
    flusso.on("error", e => {
      console.log("  ⚠ file non leggibile:", f, e.code || e.message);
      if (!res.headersSent) json(res, 503, { statusCode: "503", error: "busy", message: "file momentaneamente non leggibile" });
      else res.destroy();
    });
    flusso.on("open", () => {
      res.writeHead(200, Object.assign({ "Content-Type": TIPI[path.extname(f).toLowerCase()] || "application/octet-stream",
        "Content-Length": st.size, "Cache-Control": "no-cache" }, extra || {}));
      flusso.pipe(res);
    });
  });
}
async function storage(req, res, url) {
  const p = url.pathname.slice("/storage/v1/".length);
  let m;
  if ((m = /^object\/(?:public|authenticated)\/([^/]+)\/(.+)$/.exec(p)) && (req.method === "GET" || req.method === "HEAD"))
    return serviFile(res, percorsoFile(m[1], m[2]));
  if ((m = /^object\/sign\/([^/]+)\/(.+)$/.exec(p))) {
    if (req.method === "POST") { await leggiCorpo(req); return json(res, 200, { signedURL: `/object/sign/${m[1]}/${m[2]}?token=centrale` }); }
    return serviFile(res, percorsoFile(m[1], m[2]));
  }
  if ((m = /^object\/list\/([^/]+)$/.exec(p)) && req.method === "POST") {
    const corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}");
    const dir = percorsoFile(m[1], corpo.prefix || "");
    let voci = [];
    try { voci = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) {}
    voci.sort((a, b) => a.name < b.name ? -1 : 1);
    const da = Number(corpo.offset || 0), lim = Number(corpo.limit || 100);
    const out = voci.slice(da, da + lim).map(v => {
      if (v.isDirectory()) return { name: v.name, id: null, updated_at: null, created_at: null, last_accessed_at: null, metadata: null };
      const st = fs.statSync(path.join(dir, v.name));
      return { name: v.name, id: crypto.createHash("md5").update(path.join(dir, v.name)).digest("hex"), updated_at: st.mtime.toISOString(),
               created_at: st.birthtime.toISOString(), last_accessed_at: st.atime.toISOString(),
               metadata: { size: st.size, mimetype: TIPI[path.extname(v.name).toLowerCase()] || "application/octet-stream" } };
    });
    return json(res, 200, out);
  }
  if ((m = /^object\/([^/]+)$/.exec(p)) && req.method === "DELETE") {
    const corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}");
    const tolti = [];
    for (const pr of (corpo.prefixes || [])) {
      try { fs.unlinkSync(percorsoFile(m[1], pr)); tolti.push({ name: pr, bucket_id: m[1] }); } catch (_) {}
      if (m[1] === "anteprime" && reFileSede.test(pr)) stSegnaFileSede.run(pr, "del");   // "Rimuovi" vale anche sul cloud
    }
    return json(res, 200, tolti);
  }
  if ((m = /^object\/([^/]+)\/(.+)$/.exec(p))) {
    const f = percorsoFile(m[1], m[2]);
    if (req.method === "GET" || req.method === "HEAD") return serviFile(res, f);
    if (req.method === "POST" || req.method === "PUT") {
      const corpo = await leggiCorpo(req);
      const ct = String(req.headers["content-type"] || "");
      let dati = corpo;
      if (ct.startsWith("multipart/form-data")) {
        const fd = await new Request("http://centrale/", { method: "POST", headers: { "content-type": ct }, body: corpo }).formData();
        let trovato = null;
        for (const [, v] of fd) if (typeof v === "object" && v && typeof v.arrayBuffer === "function") { trovato = v; break; }
        if (!trovato) throw errore(400, "invalid", "nessun file nel caricamento");
        dati = Buffer.from(await trovato.arrayBuffer());
      }
      const sovrascrivi = String(req.headers["x-upsert"] || "") === "true" || req.method === "PUT";
      if (fs.existsSync(f) && !sovrascrivi) return json(res, 400, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const impSede = m[1] === "anteprime" && /^impostazioni\/([0-9a-f-]{36})\.json$/.exec(decodeURIComponent(m[2]));
      if (impSede) fotoCloudCache.delete(impSede[1]);
      const fotoPrima = impSede ? fotoCloudSede(impSede[1]) : false;
      const tmp = f + ".tmp-" + process.pid;
      fs.writeFileSync(tmp, dati); fs.renameSync(tmp, f);       // mai un file mezzo scritto
      if (impSede) { fotoCloudCache.delete(impSede[1]); if (!fotoPrima && fotoCloudSede(impSede[1])) accendiFotoSede(impSede[1]); }
      if (m[1] === "originali") collegaLeggibile(decodeURIComponent(m[2]), true);   // copia leggibile in Archivio
      if (m[1] === "anteprime") avvisaVolti(decodeURIComponent(m[2]));              // ricerca per volto (se accesa)
      if ((m[1] === "anteprime" || m[1] === "originali") && /^[0-9a-f-]{36}\//.test(decodeURIComponent(m[2])))
        stSegnaFile.run(m[1], decodeURIComponent(m[2]));
      if (m[1] === "anteprime" && reFileSede.test(decodeURIComponent(m[2])))
        stSegnaFileSede.run(decodeURIComponent(m[2]), "up");          // mascherina/logo/impostazioni: va anche sul cloud
      return json(res, 200, { Key: `${m[1]}/${m[2]}`, Id: crypto.randomUUID() });
    }
  }
  throw errore(404, "not_found", "percorso storage sconosciuto");
}

/* ---------------- ARCHIVIO LEGGIBILE (8 ott) ----------------
   Dentro dati\file\originali le cartelle e i file hanno gli identificativi di giornata e
   rullo (servono: i codici si ripetono ogni giorno e senza identificativi un rullo nuovo
   finiva sopra le foto di un'altra sera). Per le persone c'è in più la cartella
       FayCentrale\Archivio\<Sede>\<data>\<lettera>\L-001.jpg
   con ogni originale sotto il suo codice vero. Non occupa spazio doppio: è un
   "collegamento fisico" di Windows, cioè lo STESSO file con un secondo nome (se il disco
   non li supporta si fa una copia). Si crea a ogni import e, ogni 10 minuti e all'avvio,
   si sistemano quelli mancanti (anche le foto importate prima di questa versione).
   Cancellare qualcosa in Archivio non tocca i dati del programma. Svuotando una giornata
   o cancellando una sede da Fay Live le foto in Archivio RESTANO, come in C:\FayLive:
   gli originali sul PC non si cancellano mai da soli. */
const ARCHIVIO = process.env.FAY_ARCHIVIO || path.join(BASE, "Archivio");
const nomeCartella = s => String(s || "").replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "");
function percorsoLeggibile(percorso, rulliDelGiorno) {
  const parti = String(percorso).split("/");
  if (parti.length !== 2) return null;
  const [idGiornata, nomeFile] = parti;
  const g = tab("servizi").get(idGiornata);
  if (!g || !g.data_servizio) return null;
  const sede = tab("sedi").get(String(g.sede_id));
  const nomeSede = sede && nomeCartella(sede.nome);
  if (!nomeSede) return null;                       // sede non ancora nota: ci pensa il giro successivo
  const m = /^(?:([0-9a-f]{8})-)?(.+)\.(jpe?g|png|webp|tiff?)$/i.exec(nomeFile);
  if (!m) return null;
  const codice = nomeCartella(m[2]);
  let lettera = null;
  if (m[1]) {
    const r = (rulliDelGiorno || [...tab("rulli").values()]).find(x => String(x.servizio_id) === idGiornata &&
                                                  String(x.id).replace(/-/g, "").startsWith(m[1]));
    if (r) lettera = r.lettera;
  }
  if (!lettera) lettera = codice.split("-")[0];
  lettera = nomeCartella(lettera);
  if (!codice || !lettera) return null;
  return path.join(ARCHIVIO, nomeSede, nomeCartella(g.data_servizio), lettera, codice + "." + m[3].toLowerCase());
}
// crea (o rifà, se l'originale è stato reimportato) il nome leggibile.
// true = fatto adesso · false = era già a posto · null = non si può (sede non ancora nota, errore)
function collegaLeggibile(percorso, forza, rulliDelGiorno) {
  try {
    const dest = percorsoLeggibile(percorso, rulliDelGiorno);
    if (!dest) return null;
    const src = percorsoFile("originali", percorso);
    const st = fs.statSync(src);
    if (!forza) {
      try {
        const sd = fs.statSync(dest);
        if (sd.size === st.size && sd.mtimeMs >= st.mtimeMs) return false;     // già a posto
      } catch (_) {}
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const tmp = dest + ".tmp-" + process.pid;
    try { fs.unlinkSync(tmp); } catch (_) {}
    try { fs.linkSync(src, tmp); } catch (_) { fs.copyFileSync(src, tmp); }
    fs.renameSync(tmp, dest);
    return true;
  } catch (e) {
    console.log("  ⚠ archivio leggibile:", percorso, e.message);
    return null;
  }
}
/* IL RIORDINO NON FERMA PIU' IL PC CENTRALE (16 nov). Prima ogni 10 minuti si ricontrollavano
   tutti gli originali di tutte le giornate in un colpo solo, e finché non finiva il programma
   non rispondeva a nessuno: con un mese di foto erano 8 secondi, e sulle postazioni compariva
   "COLLEGAMENTO PERSO" a cavo perfettamente collegato. Ora:
   · si lavora a piccoli passi (pochi millesimi di secondo), lasciando passare le richieste;
   · una giornata già controllata per intero NON si ricontrolla finché nella sua cartella non
     entra, esce o cambia un file. All'avvio si ricontrolla comunque tutto, una volta. */
const archivioVisto = new Map();     // giornata -> data di modifica della cartella all'ultimo controllo completo
let riordinoInCorso = false;
async function riordinaArchivio() {
  if (riordinoInCorso) return;
  riordinoInCorso = true;
  try {
    const base = path.join(FILE, "originali");
    let giornate = [], nuove = 0, fiato = Date.now();
    try { giornate = fs.readdirSync(base, { withFileTypes: true }).filter(d => d.isDirectory()); } catch (_) { return; }
    for (const d of giornate) {
      const dir = path.join(base, d.name);
      let modificata;
      try { modificata = fs.statSync(dir).mtimeMs; } catch (_) { continue; }
      if (archivioVisto.get(d.name) === modificata) continue;
      let nomi = [];
      try { nomi = await fs.promises.readdir(dir); } catch (_) { continue; }
      const rulliDelGiorno = [...tab("rulli").values()].filter(x => String(x.servizio_id) === d.name);
      let tutteAPosto = true;
      for (const n of nomi) {
        if (n.includes(".tmp-")) { tutteAPosto = false; continue; }       // caricamento in corso: si ripassa
        const esito = collegaLeggibile(d.name + "/" + n, false, rulliDelGiorno);
        if (esito === true) nuove++;
        else if (esito === null) tutteAPosto = false;
        if (Date.now() - fiato > 12) { await new Promise(r => setTimeout(r, 4)); fiato = Date.now(); }
      }
      if (tutteAPosto) archivioVisto.set(d.name, modificata);
    }
    if (nuove) console.log(`  ✓ Archivio leggibile: ${nuove} ${nuove === 1 ? "foto sistemata" : "foto sistemate"} in ${ARCHIVIO}`);
  } catch (e) {
    console.log("  ⚠ riordino dell'archivio:", e && e.message || e);
  } finally {
    riordinoInCorso = false;
  }
}

/* SPAZIO SUL DISCO (16 nov). Gli originali non si cancellano mai da soli e nessuno avvisava
   quando il disco stava per finire: a disco pieno gli import falliscono e il database non
   riesce più a scrivere. Lo spazio libero si legge al massimo ogni 30 secondi, finisce in
   /stato e, sotto la soglia, compare un avviso su tutte le pagine (PC centrale e postazioni). */
const DISCO_AVVISO_GB = Number(process.env.FAY_DISCO_AVVISO_GB || 40);
const DISCO_ROSSO_GB = Number(process.env.FAY_DISCO_ROSSO_GB || 15);
const disco = { gb: null, letto: 0, detto: null };
function discoLiberoGB() {
  if (Date.now() - disco.letto < 30000) return disco.gb;
  disco.letto = Date.now();
  try { const s = fs.statfsSync(DATI); disco.gb = Math.floor(Number(s.bavail) * Number(s.bsize) / 1073741824); }
  catch (_) { disco.gb = null; }
  const livello = disco.gb === null ? null : disco.gb < DISCO_ROSSO_GB ? "rosso" : disco.gb < DISCO_AVVISO_GB ? "avviso" : "ok";
  if (livello !== disco.detto) {
    disco.detto = livello;
    if (livello === "rosso") console.log(`  ⛔ DISCO QUASI PIENO: restano ${disco.gb} GB. Sposta le giornate vecchie su un altro disco prima di importare ancora.`);
    else if (livello === "avviso") console.log(`  ⚠ Spazio sul disco: restano ${disco.gb} GB. E' ora di spostare le giornate vecchie su un altro disco.`);
  }
  return disco.gb;
}
const AVVISO_DISCO = `<script>(function(){
  /* (3 dic) L'avviso si può chiudere con la ×: resta chiuso finché la pagina è aperta e
     ricompare al nuovo avvio (o ricaricando la pagina). Se però lo spazio scende sotto la
     soglia ROSSA dopo che era stato chiuso l'avviso arancione, ricompare comunque. */
  var b=null, t=null, chiusoLivello=null, AVVISO=${DISCO_AVVISO_GB}, ROSSO=${DISCO_ROSSO_GB};
  function togli(){ if(b){ b.remove(); b=null; t=null; } }
  async function giro(){
    try{
      var r=await fetch("/stato?nc="+Date.now(),{cache:"no-store"}); if(!r.ok) return;
      var g=(await r.json()).discoLiberoGB;
      if(typeof g!=="number" || g>=AVVISO){ togli(); chiusoLivello=null; return; }
      var livello = g<ROSSO ? "rosso" : "avviso";
      if(chiusoLivello==="rosso" || chiusoLivello===livello){ togli(); return; }
      if(!b){ b=document.createElement("div");
        b.style.cssText="position:fixed;right:12px;bottom:48px;z-index:99999;max-width:440px;padding:9px 38px 9px 14px;border-radius:8px;font:700 13px system-ui,sans-serif;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.4)";
        t=document.createElement("span"); b.appendChild(t);
        var x=document.createElement("button"); x.type="button"; x.title="Chiudi"; x.textContent="\u00D7";
        x.style.cssText="position:absolute;top:50%;right:6px;transform:translateY(-50%);width:26px;height:26px;border:0;border-radius:6px;background:rgba(255,255,255,.22);color:#fff;font:700 18px/26px system-ui,sans-serif;cursor:pointer;padding:0";
        x.addEventListener("click", function(){ chiusoLivello = b && b.dataset.livello || "avviso"; togli(); });
        b.appendChild(x);
        document.body.appendChild(b); }
      b.dataset.livello = livello;
      b.style.background = livello==="rosso" ? "#c62828" : "#c56a00";
      t.textContent = livello==="rosso"
        ? "\u26D4 Disco del PC centrale quasi pieno: restano "+g+" GB. Avvisa subito chi segue Fay Live prima di importare altre schede."
        : "\u26A0 Disco del PC centrale: restano "+g+" GB. Vanno spostate le giornate vecchie.";
    }catch(_){}
  }
  addEventListener("load", function(){ giro(); setInterval(giro, 60000); });
})();</script>`;

/* ---------------- pagine ----------------
   Le pagine sono le stesse del sito: al volo si cambiano solo gli indirizzi delle
   librerie (copie locali) e quello del "cloud" (questo PC). */
function adattaPagina(html) {
  return html
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2[^"']*/g, "/lib/supabase.js")
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/qrcode-generator@[^"']*/g, "/lib/qrcode.js")
    .replace(/const SB_URL\s*=\s*"[^"]*";/, "const SB_URL = location.origin;")
    .replace(/<head>/i, () => "<head><script>window.FAY_CENTRALE = true;</script>" + AVVISO_DISCO);
}
const MESI = { gen: 0, feb: 1, mar: 2, apr: 3, mag: 4, giu: 5, lug: 6, ago: 7, set: 8, ott: 9, nov: 10, dic: 11 };
function dataVersione(html) {          // legge  const VERSIONE = "26 ott 2026";  → numero confrontabile (0 se non c'è)
  const m = /const VERSIONE\s*=\s*"(\d{1,2})\s+([a-z]{3})[a-z]*\s+(\d{4})/i.exec(html || "");
  if (!m || !(m[2].toLowerCase() in MESI)) return 0;
  return Date.UTC(Number(m[3]), MESI[m[2].toLowerCase()], Number(m[1]));
}
async function aggiornaPagine() {
  /* le due pagine si chiedono INSIEME e si aspetta al massimo 6 secondi: prima una dopo l'altra
     (fino a 8 secondi ciascuna) e con la linea lenta il PC centrale restava fermo a lungo */
  await Promise.all(["pc.html", "report.html"].map(async nome => {
    try {
      const r = await fetch(`${SITO}/${nome}?nc=${Date.now()}`, { signal: AbortSignal.timeout(6000) });
      const t = await r.text();
      if (!(r.ok && t.includes("Fay Live"))) return;
      /* MAI TORNARE INDIETRO: se la pagina su questo PC porta una data di versione più nuova
         di quella del sito (correzione consegnata nella cartella ma non ancora pubblicata),
         si tiene questa. Prima il sito vinceva sempre e cancellava la correzione al primo avvio. */
      let qui = ""; try { qui = fs.readFileSync(path.join(PAGINE, nome), "utf8"); } catch (_) {}
      if (dataVersione(qui) > dataVersione(t)) { console.log(`  · ${nome}: la copia su questo PC è più nuova di quella del sito, tengo questa`); return; }
      fs.writeFileSync(path.join(PAGINE, nome), t); console.log(`  ✓ ${nome} aggiornata dal sito`);
    } catch (_) {
      console.log(`  · ${nome}: sito non raggiungibile, uso la copia salvata`);
    }
  }));
}

/* ---------------- dal cloud al PC centrale ----------------
   All'avvio, se c'è linea, si copiano dal cloud TUTTE le sedi con lo STESSO
   identificativo, più le loro impostazioni (mascherine, logo, impostazioni salvate).
   Le giornate e le foto dei locali NON si copiano: pesano e in piscina non servono.
   Stesso identificativo = stessa sede da tutte e due le parti: quando i dati della
   piscina risaliranno sul cloud, si agganciano alla sede giusta senza confrontare nomi.
   Una sede creata qui offline con lo stesso nome di una del cloud viene UNITA a quella
   del cloud (le sue giornate passano alla sede del cloud): mai due sedi con lo stesso nome. */
const normNome = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
async function chiediCloud(percorso) {
  const r = await fetch(CLOUD_URL + percorso, { headers: { apikey: CLOUD_KEY, Authorization: "Bearer " + CLOUD_KEY },
                                                 signal: AbortSignal.timeout(10000) });
  return r;
}
async function scaricaDalCloud(silenzioso, soloNome) {
  let sedi;
  try {
    const r = await chiediCloud("/rest/v1/sedi?select=*");
    if (!r.ok) throw new Error("risposta " + r.status);
    sedi = await r.json();
  } catch (e) {
    if (!silenzioso) console.log("  · cloud non raggiungibile: sedi non aggiornate (" + e.message + ")");
    statoCloud.online = false;
    return;
  }
  if (!Array.isArray(sedi)) return;
  statoCloud.online = true;
  /* UNA SOLA SEDE (pagina Cloud, "Porta qui una sede"): si prende solo quella, con le sue
     mascherine, e non si cancella niente delle altre. */
  if (soloNome !== undefined) {
    sedi = sedi.filter(x => normNome(x.nome) === normNome(soloNome));
    if (!sedi.length) return { trovata: false };
  } else statoCloud.ultimeSedi = Date.now();
  let nuove = 0, unite = 0, tolte = 0;
  const sediNuove = [];
  inTransazione(() => {
    for (const sc of sedi) {
      if (soloNome !== undefined) segnaSedeQui(sc.id);       // portata qui apposta: è di questo PC
      const locale = tab("sedi").get(String(sc.id));
      if (locale) { Object.assign(locale, sc); salva("sedi", locale, true); continue; }
      // stessa sede creata qui con un altro identificativo: si unisce a quella del cloud
      const doppia = [...tab("sedi").values()].find(x => normNome(x.nome) === normNome(sc.nome));
      if (doppia && sedeQui(doppia.id)) segnaSedeQui(sc.id); // la sede di questo PC resta di questo PC
      salva("sedi", Object.assign({}, sc), true); nuove++; sediNuove.push(sc);
      db.prepare("INSERT OR IGNORE INTO inviati (tab, chiave) VALUES ('sedi', ?)").run(String(sc.id));
      if (doppia) {
        for (const g of [...tab("servizi").values()].filter(g => String(g.sede_id) === String(doppia.id))) {
          const stessaData = [...tab("servizi").values()].find(x => String(x.sede_id) === String(sc.id) && x.data_servizio === g.data_servizio);
          if (stessaData) {
            // la stessa data esiste già anche sotto la sede del cloud: i rulli passano lì (lettere diverse) o restano separati
            for (const r of [...tab("rulli").values()].filter(r => String(r.servizio_id) === String(g.id))) {
              const conflitto = [...tab("rulli").values()].some(x => String(x.servizio_id) === String(stessaData.id) && x.lettera === r.lettera);
              if (!conflitto) { r.servizio_id = stessaData.id; salva("rulli", r); }
              else console.log(`  ⚠ ${sc.nome} ${g.data_servizio}: rullo ${r.lettera} presente due volte, lasciato separato`);
            }
            if (![...tab("rulli").values()].some(r => String(r.servizio_id) === String(g.id))) elimina("servizi", g);
          } else { g.sede_id = sc.id; salva("servizi", g); }
        }
        if (![...tab("servizi").values()].some(g => String(g.sede_id) === String(doppia.id))) elimina("sedi", doppia);
        /* mascherine, logo e impostazioni caricati qui sotto la sede "di qui" passano alla sede
           del cloud (prima restavano sotto il vecchio identificativo e sparivano dalla stampa) */
        for (const modello of MODELLI_FILE_SEDE) {
          try {
            const da = modello.replace("ID", doppia.id), a = modello.replace("ID", sc.id);
            if (!fs.existsSync(percorsoFile("anteprime", da))) continue;
            fs.copyFileSync(percorsoFile("anteprime", da), percorsoFile("anteprime", a));
            stSegnaFileSede.run(a, "up"); stFileSedeVia.run(da);
          } catch (_) {}
        }
        unite++;
      }
    }
  });

  /* SEDI CANCELLATE SUL CLOUD ("Cancella sede" dal sito): si tolgono anche qui, con le
     loro giornate e i loro file. Si tocca solo una sede che il cloud conosceva (mandata da
     qui o arrivata da lì). Due protezioni:
     · se la sede ha qui dati MAI arrivati al cloud (giornata offline non ancora inviata),
       non si cancella niente: la sede viene rimandata su e lo si segnala;
     · se sparisce di colpo più di metà delle sedi (risposta strana del cloud) non si
       cancella niente. */
  const idsCloud = new Set(sedi.map(x => String(x.id)));
  /* "conosciuta dal cloud" = segnata come inviata, OPPURE senza un invio in sospeso.
     Una sede creata qui e mai arrivata lassù ha sempre il suo invio in sospeso, quindi non
     si tocca. Prima contava solo il segno "inviata", che mancava alle sedi arrivate col
     primissimo avvio: cancellate dal sito, qui restavano. */
  const qSospesa = db.prepare("SELECT 1 FROM da_inviare WHERE tab = 'sedi' AND chiave = ? AND op = 'up'");
  const sparite = soloNome !== undefined ? [] : [...tab("sedi").values()].filter(x => !idsCloud.has(String(x.id)) &&
    (inviato("sedi", x.id) || !qSospesa.get(String(x.id))));
  if (sparite.length && (sedi.length === 0 || sparite.length > Math.max(2, tab("sedi").size / 2))) {
    console.log(`  ⚠ il cloud non elenca ${sparite.length} sedi: per prudenza non cancello niente`);
  } else {
    for (const sd of sparite) {
      const giornate = [...tab("servizi").values()].filter(g => String(g.sede_id) === String(sd.id)).map(g => String(g.id));
      const gSet = new Set(giornate);
      const inSospeso = db.prepare("SELECT tab, chiave FROM da_inviare WHERE op = 'up'").all().some(v => {
        const riga = tab(v.tab).get(v.chiave); if (!riga) return false;
        const g = giornataDi(v.tab, riga); return g && gSet.has(String(g.id));
      }) || db.prepare("SELECT percorso FROM file_da_inviare").all().some(f => gSet.has(f.percorso.split("/")[0]));
      if (inSospeso) {
        qTogliInviato.run("sedi", String(sd.id)); stSegna.run("sedi", String(sd.id), "up");
        console.log(`  ⚠ La sede "${sd.nome}" è stata cancellata sul cloud ma qui ha dati non ancora inviati: la rimando su, non perdo niente.`);
        continue;
      }
      inTransazione(() => { elimina("sedi", sd, true); qTogliInviato.run("sedi", String(sd.id)); });
      for (const g of giornate) for (const b of ["anteprime", "originali"]) {
        try { fs.rmSync(path.join(FILE, b, g), { recursive: true, force: true }); } catch (_) {}
      }
      tolte++;
      console.log(`  − sede "${sd.nome}" cancellata sul cloud: tolta anche qui`);
    }
  }
  if (silenzioso) {
    if (nuove || unite) console.log(`  ✓ sedi dal cloud: ${nuove} nuove` + (unite ? ` · ${unite} unite` : ""));
  }
  // impostazioni generali (codice di accesso dei tablet, filigrana vetrine…)
  try {
    const r = await chiediCloud("/rest/v1/impostazioni?select=*");
    if (r.ok) { const righe = await r.json(); inTransazione(() => righe.forEach(x => salva("impostazioni", x, true))); }
  } catch (_) {}
  // impostazioni di ogni sede: mascherine, logo, impostazioni salvate (se ci sono)
  let file = 0;
  const daCopiare = silenzioso ? [] : ["mascherine/nosede-maskH.png", "mascherine/nosede-maskV.png"];
  for (const sc of (silenzioso ? sediNuove : sedi)) daCopiare.push(`mascherine/${sc.id}-maskH.png`, `mascherine/${sc.id}-maskV.png`, `loghi/${sc.id}.png`, `impostazioni/${sc.id}.json`);
  {
    // 6 file alla volta (prima uno per uno: con la linea lenta ci voleva quasi un minuto)
    const uno = async rel => {
      if (qFileSedeSospeso.get(rel)) return;      // cambiato QUI e non ancora salito: vale la copia di questo PC
      try {
        const r = await chiediCloud(`/storage/v1/object/public/anteprime/${rel}`);
        if (!r.ok) return;
        const dati = Buffer.from(await r.arrayBuffer());
        if (qFileSedeSospeso.get(rel)) return;    // cambiato qui proprio mentre arrivava: vale quello di qui
        const f = percorsoFile("anteprime", rel);
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f + ".tmp", dati); fs.renameSync(f + ".tmp", f); file++;
      } catch (_) {}
    };
    for (let i = 0; i < daCopiare.length; i += 6) await Promise.all(daCopiare.slice(i, i + 6).map(uno));
  }
  if (!silenzioso) console.log(`  ✓ sedi dal cloud: ${sedi.length}` + (nuove ? ` (${nuove} nuove)` : "") + (unite ? ` · ${unite} unite a quelle del cloud` : "") + (tolte ? ` · ${tolte} tolte` : "") + ` · ${file} file di impostazioni`);
  return { trovata: true, nome: sedi[0] ? sedi[0].nome : null, unite, file };
}

/* ---------------- dal PC centrale al cloud: lo SPECCHIO ----------------
   Ogni 20 secondi, se c'è linea, manda al cloud quello che è cambiato qui.
   · giornata nata CON la linea  → tutto: righe, anteprime e originali (tablet, sito e
     report la vedono come una giornata normale);
   · giornata nata SENZA linea   → solo i numeri: righe senza anteprime né originali,
     quanto basta al report (foto, stampe, omaggi, scarti, file). Le foto restano qui.
   Regole contro le sovrapposizioni:
   · la sede ha lo stesso identificativo qui e sul cloud (copiata all'avvio);
   · se sul cloud esiste già la giornata di quella sede e quella data, ci si aggancia a
     quella (mai una seconda giornata);
   · se in quella giornata il cloud ha già un rullo con la stessa lettera che NON viene da
     qui, quel rullo NON si manda: due rulli A di origine diversa non si mescolano mai.
     Resta segnalato nella finestra nera e in /stato. */
const COLONNE = {
  sedi: ["id", "nome", "codice", "creata_il"],
  servizi: ["id", "sede_id", "data_servizio", "nome", "logo_url", "scritta", "riga_prezzi", "creato_il", "solo_locale"],
  rulli: ["id", "servizio_id", "lettera", "descrizione", "ultimo_num", "creato_il", "omaggi", "scarti", "file", "file_venduti"],
  foto: ["id", "rullo_id", "codice", "scattata_il", "anteprima_url", "originale_url", "stampe", "esportata", "creata_il",
         "richiesta_originale", "da_stampare", "gruppo", "mini_url", "omaggi", "scarti", "copie", "ritaglio",
         "file_origine", "consegna", "consegna_dove", "conserva", "salvata_su"],
  attivita: ["id", "servizio_id", "rullo_lettera", "codici", "azione", "quante", "creato_il", "postazione", "esito", "dettaglio"],
};
const ORDINE = ["sedi", "servizi", "rulli", "foto", "attivita"];
const qInviato = db.prepare("SELECT 1 FROM inviati WHERE tab = ? AND chiave = ?");
const qSegnaInviato = db.prepare("INSERT OR IGNORE INTO inviati (tab, chiave) VALUES (?, ?)");
const qTogliInviato = db.prepare("DELETE FROM inviati WHERE tab = ? AND chiave = ?");
const qMappa = db.prepare("SELECT cloud FROM mappa WHERE tab = ? AND locale = ?");
const qSetMappa = db.prepare("INSERT OR REPLACE INTO mappa (tab, locale, cloud) VALUES (?, ?, ?)");
const qFatto = db.prepare("DELETE FROM da_inviare WHERE tab = ? AND chiave = ? AND ver = ?");
const inviato = (t, k) => !!qInviato.get(t, String(k));
const giornataCloud = idLocale => { const m = qMappa.get("servizi", String(idLocale)); return m ? m.cloud : String(idLocale); };
const conflittiRulli = new Set();         // rulli che NON si mandano (lettera già usata sul cloud da altri)
const rifiutate = new Map();              // "tab|chiave" -> versione che il cloud ha rifiutato (si riprova quando cambia)
const spiegaErrore = r => r.dati ? [r.dati.code, r.dati.message, r.dati.details, r.dati.hint].filter(Boolean).join(" · ") : "";

async function cloudJson(metodo, percorso, corpo, extra) {
  const r = await fetch(CLOUD_URL + percorso, {
    method: metodo, signal: AbortSignal.timeout(20000),
    headers: Object.assign({ apikey: CLOUD_KEY, Authorization: "Bearer " + CLOUD_KEY, "Content-Type": "application/json" }, extra || {}),
    body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  const testo = await r.text();
  let dati = null; try { dati = testo ? JSON.parse(testo) : null; } catch (_) {}
  return { ok: r.ok, stato: r.status, dati };
}
function giornataDi(t, riga) {
  if (t === "servizi") return riga;
  if (t === "attivita") return tab("servizi").get(String(riga.servizio_id)) || null;
  if (t === "rulli") return tab("servizi").get(String(riga.servizio_id)) || null;
  if (t === "foto") { const r = tab("rulli").get(String(riga.rullo_id)); return r ? tab("servizi").get(String(r.servizio_id)) || null : null; }
  return null;
}
const chiaveFile = url => { const m = /\/storage\/v1\/object\/public\/([^/]+)\/([^?]+)/.exec(String(url || "")); return m ? [m[1], decodeURIComponent(m[2])] : null; };
const qFileInviato = db.prepare("SELECT 1 FROM inviati WHERE tab = 'file' AND chiave = ?");
const fileInviato = (bucket, p) => !!qFileInviato.get(bucket + "/" + p);

/* Il cloud (PostgREST) rifiuta un invio di più righe se non hanno TUTTE le stesse
   colonne: ogni riga esce quindi con tutte le colonne, quelle mancanti col loro valore
   predefinito (o vuote). */
const PREDEF_CLOUD = { stampe: 0, esportata: false, omaggi: 0, scarti: 0, copie: 1, conserva: false, richiesta_originale: false,
                       da_stampare: false, ultimo_num: 0, file: 0, file_venduti: 0, quante: 1 };
/* Date impossibili (macchina fotografica senza data, anno 0000…): il cloud le rifiuta e con
   loro tutto il pacco. Si mandano "aggiustate": l'ora di scatto diventa quella di import. */
const dataBuona = v => { const d = new Date(v); const a = d.getUTCFullYear(); return !isNaN(d) && a >= 1900 && a <= 2200; };
function rigaPerCloud(t, riga) {
  const out = {};
  for (const c of COLONNE[t]) out[c] = riga[c] !== undefined && riga[c] !== null ? riga[c] : (c in PREDEF_CLOUD ? PREDEF_CLOUD[c] : null);
  for (const c of ["scattata_il", "creata_il", "creato_il"])
    if (c in out && out[c] !== null && !dataBuona(out[c])) out[c] = (c === "scattata_il" && riga.creata_il && dataBuona(riga.creata_il)) ? riga.creata_il : ora();
  if (t === "servizi" && riga.solo_locale === undefined) out.solo_locale = true;
  if (t === "servizi") out.id = giornataCloud(riga.id);
  if (t === "rulli" || t === "attivita") out.servizio_id = giornataCloud(riga.servizio_id);
  if (t === "foto") {
    const g = giornataDi("foto", riga);
    const soloNumeri = !g || g.solo_locale !== false;
    for (const c of ["mini_url", "anteprima_url"]) {
      const k = chiaveFile(riga[c]);
      out[c] = (!soloNumeri && k && fileInviato(k[0], k[1])) ? CLOUD_URL + String(riga[c]).replace(/^https?:\/\/[^/]+/, "") : null;
    }
    out.originale_url = (!soloNumeri && riga.originale_url && fileInviato("originali", riga.originale_url)) ? riga.originale_url : null;
    if (soloNumeri) { out.richiesta_originale = false; out.da_stampare = false; }
  }
  return out;
}

async function inviaServizio(riga) {
  // c'è già sul cloud una giornata di questa sede in questa data? allora è quella
  // (solo la prima volta: dopo, la giornata trovata sul cloud è quella mandata da qui)
  if (!qMappa.get("servizi", String(riga.id)) && !inviato("servizi", riga.id)) {
    const r = await cloudJson("GET", `/rest/v1/servizi?select=id&sede_id=eq.${riga.sede_id}&data_servizio=eq.${riga.data_servizio}`);
    if (!r.ok) return false;
    if (r.dati && r.dati.length) {
      // esisteva già (anche con lo stesso identificativo): è "del cloud", non la si cancella né la si marca
      qSetMappa.run("servizi", String(riga.id), String(r.dati[0].id));
      console.log(`  ↔ giornata ${riga.data_servizio}: sul cloud esisteva già, mi aggancio a quella`);
    }
  }
  const corpo = rigaPerCloud("servizi", riga);
  if (qMappa.get("servizi", String(riga.id))) delete corpo.solo_locale;   // la giornata è del cloud: non la si cambia
  const r = await cloudJson("POST", "/rest/v1/servizi?on_conflict=id", [corpo], { Prefer: "resolution=merge-duplicates,return=minimal" });
  return r.ok;
}
async function inviaRullo(riga) {
  const g = giornataCloud(riga.servizio_id);
  const r = await cloudJson("GET", `/rest/v1/rulli?select=id&servizio_id=eq.${g}&lettera=eq.${encodeURIComponent(riga.lettera)}`);
  if (!r.ok) return false;
  if (r.dati && r.dati.length && String(r.dati[0].id) !== String(riga.id)) {
    if (!conflittiRulli.has(riga.id)) {
      conflittiRulli.add(riga.id);
      const sv = tab("servizi").get(String(riga.servizio_id));
      const sd = sv ? tab("sedi").get(String(sv.sede_id)) : null;
      const nomeSede = sd && sd.nome ? `sede «${sd.nome}», ` : "";
      const msg = `⚠ Rullo ${riga.lettera} (${nomeSede}${sv ? sv.data_servizio : "?"}): sul cloud c'è già un rullo ${riga.lettera} fatto da un'altra parte. NON lo mando per non mescolarli.`;
      statoCloud.avvisi.push(msg); console.log("  " + msg);
    }
    return "conflitto";
  }
  const w = await cloudJson("POST", "/rest/v1/rulli?on_conflict=id", [rigaPerCloud("rulli", riga)], { Prefer: "resolution=merge-duplicates,return=minimal" });
  // la giornata non c'è più sul cloud: la si rimanda (se è di questo PC) prima del rullo
  if (!w.ok && w.dati && String(w.dati.code) === "23503") rimandaGiornata(riga.servizio_id);
  return w.ok;
}
const giaRimandati = new Set();
function rimandaGiornata(idServizio) {
  const k = String(idServizio);
  if (qMappa.get("servizi", k)) return;              // giornata del cloud a cui ci si era agganciati: non la si ricrea da qui
  if (!tab("servizi").get(k)) return;
  qTogliInviato.run("servizi", k); stSegna.run("servizi", k, "up");
  if (!giaRimandati.has("servizi|" + k)) { giaRimandati.add("servizi|" + k); console.log(`  ↻ giornata ${k}: sul cloud non c'è più, la rimando`); }
}
function rimandaRullo(idRullo) {
  const k = String(idRullo), r = tab("rulli").get(k);
  if (!r) return;
  qTogliInviato.run("rulli", k); stSegna.run("rulli", k, "up");
  if (!giaRimandati.has("rulli|" + k)) {
    giaRimandati.add("rulli|" + k);
    const msg = `↻ Rullo ${r.lettera}: sul cloud non c'era più, lo rimando insieme alle sue foto`;
    console.log("  " + msg);
  }
}

// toglie dal cloud tutti i file sotto una cartella (es. le anteprime di una giornata)
async function svuotaCloud(bucket, prefisso) {
  for (let giro = 0; giro < 50; giro++) {
    const l = await cloudJson("POST", `/storage/v1/object/list/${bucket}`, { prefix: prefisso, limit: 1000, offset: 0 });
    const nomi = (l.ok && Array.isArray(l.dati) ? l.dati : []).filter(x => x.id !== null).map(x => prefisso + "/" + x.name);
    if (!nomi.length) return;
    const r = await cloudJson("DELETE", `/storage/v1/object/${bucket}`, { prefixes: nomi });
    if (!r.ok) return;
  }
}

let specchioInCorso = false;
const sediDaUnire = new Set();
async function specchio() {
  if (specchioInCorso) return;
  /* (6 dic) gira SEMPRE: il report sale anche col cloud automatico spento. Da spento si salta
     solo quello che scarica dal cloud e le cancellazioni (restano in coda). */
  const auto = cloudAuto();
  specchioInCorso = true;
  try {
    const ping = await cloudJson("GET", "/rest/v1/sedi?select=id&limit=1").catch(() => ({ ok: false }));
    statoCloud.online = !!ping.ok;
    if (!ping.ok) return;
    statoCloud.ultimoContatto = ora();
    if (auto && Date.now() - ultimaAuto > Number(process.env.FAY_AUTO_MS || 300000)) { ultimaAuto = Date.now(); autoScarica(); }
    let nRighe = 0, nFile = 0, nCanc = 0;
    // ogni 2 minuti: sedi nuove o cancellate sul cloud
    if (auto && Date.now() - (statoCloud.ultimeSedi || 0) > Number(process.env.FAY_SEDI_MS || 120000)) { statoCloud.ultimeSedi = Date.now(); await scaricaDalCloud(true); }

    const coda = db.prepare("SELECT tab, chiave, op, ver FROM da_inviare").all();
    // 1) aggiornamenti, nell'ordine delle dipendenze
    for (const t of ORDINE) {
      const righe = coda.filter(x => x.tab === t && x.op === "up");
      const gruppo = [];
      for (const v of righe) {
        const riga = tab(t).get(v.chiave);
        if (!riga) { qFatto.run(t, v.chiave, v.ver); continue; }
        if (t === "sedi") {
          const r = await cloudJson("POST", "/rest/v1/sedi?on_conflict=id", [rigaPerCloud("sedi", riga)], { Prefer: "resolution=merge-duplicates,return=minimal" });
          if (r.ok) { qSegnaInviato.run(t, v.chiave); qFatto.run(t, v.chiave, v.ver); }
          else if (r.dati && String(r.dati.code) === "23505") {
            // stesso nome di una sede del cloud: la si unisce a quella al prossimo avvio
            if (auto) console.log(`  ⚠ La sede "${riga.nome}" esiste già sul cloud con un altro identificativo: verrà unita al prossimo avvio con la linea.`);
            else if (!sediDaUnire.has(String(riga.id))) {
              /* cloud automatico spento: lo scarico delle sedi non gira, quindi la si unisce subito
                 a quella del cloud (solo questa sede, come «Porta qui una sede»), se no il suo
                 report non salirebbe mai */
              sediDaUnire.add(String(riga.id));
              console.log(`  ↔ La sede "${riga.nome}" esiste già sul cloud con un altro identificativo: la unisco a quella.`);
              await scaricaDalCloud(true, riga.nome).catch(() => {});
            }
          }
          continue;
        }
        const g = giornataDi(t, riga);
        if (!g) { qFatto.run(t, v.chiave, v.ver); continue; }
        if (t !== "servizi" && !inviato("servizi", g.id)) continue;      // prima deve salire la giornata
        if (t === "servizi") {
          if (!inviato("sedi", riga.sede_id)) continue;
          if (await inviaServizio(riga)) { qSegnaInviato.run(t, v.chiave); qFatto.run(t, v.chiave, v.ver); }
          continue;
        }
        if (t === "rulli") {
          const e = await inviaRullo(riga);
          if (e === true) { qSegnaInviato.run(t, v.chiave); qFatto.run(t, v.chiave, v.ver); }
          continue;
        }
        if (t === "foto" && (conflittiRulli.has(riga.rullo_id) || !inviato("rulli", riga.rullo_id))) continue;
        if (rifiutate.get(t + "|" + v.chiave) === v.ver) continue;     // già rifiutata così com'è: si riprova solo se cambia
        gruppo.push({ v, corpo: rigaPerCloud(t, riga) });
      }
      const pref = t === "attivita" ? "resolution=ignore-duplicates,return=minimal" : "resolution=merge-duplicates,return=minimal";
      for (let i = 0; i < gruppo.length; i += 300) {
        const pezzo = gruppo.slice(i, i + 300);
        const r = await cloudJson("POST", `/rest/v1/${t}?on_conflict=id`, pezzo.map(x => x.corpo), { Prefer: pref });
        if (r.ok) {
          inTransazione(() => pezzo.forEach(x => { qSegnaInviato.run(t, x.v.chiave); qFatto.run(t, x.v.chiave, x.v.ver); }));
          nRighe += pezzo.length;
          continue;
        }
        console.log(`  ⚠ invio ${t} non riuscito (${r.stato}): ${spiegaErrore(r)}`);
        /* PACCO RIFIUTATO (1 dic). Prima ci si fermava qui e al giro dopo si riprovava lo STESSO
           pacco: una sola riga difettosa bloccava per sempre tutte le altre (Christmas, 28-30 nov:
           nessuna foto arrivata al cloud, report degli organizzatori a zero). Ora si riprova una
           riga alla volta: le buone passano, quelle rifiutate restano qui, scritte nel registro. */
        if (!r.stato || r.stato >= 500 || r.stato === 401) break;      // problema del cloud, non delle righe
        let buone = 0, problemaCloud = false;
        for (const x of pezzo) {
          const r1 = await cloudJson("POST", `/rest/v1/${t}?on_conflict=id`, [x.corpo], { Prefer: pref });
          if (r1.ok) { qSegnaInviato.run(t, x.v.chiave); qFatto.run(t, x.v.chiave, x.v.ver); buone++; continue; }
          if (!r1.stato || r1.stato >= 500 || r1.stato === 401) { problemaCloud = true; break; }
          /* (9 dic) RULLO SPARITO DAL CLOUD: questo PC lo crede già mandato, ma lassù non c'è più
             (giornata o rullo cancellati dal sito, o cloud ripulito). Prima la foto restava
             rifiutata per sempre (Christmas world, 9 dic: C-011 e altre 68 in coda). Ora si
             toglie il segno "mandato" al rullo (e alla sua giornata) e lo si rimette in coda:
             al giro dopo risale e le sue foto passano. */
          if (t === "foto" && r1.dati && String(r1.dati.code) === "23503" && /rullo/.test(String(r1.dati.message || ""))) {
            rimandaRullo(x.corpo.rullo_id);
            continue;
          }
          rifiutate.set(t + "|" + x.v.chiave, x.v.ver);
          const msg = `⚠ ${t} ${x.corpo.codice || x.corpo.azione || x.v.chiave}: rifiutata dal cloud (${r1.stato}) ${spiegaErrore(r1)}`;
          if (statoCloud.avvisi.length < 50) statoCloud.avvisi.push(msg);
          console.log("  " + msg);
        }
        nRighe += buone;
        console.log(`  ↑ ${t}: ${buone} righe mandate una alla volta`);
        if (problemaCloud) break;
      }
    }
    /* 2) cancellazioni fatte qui (svuota giornata, cancella sede…): si ripetono sul cloud.
          Solo righe che il cloud ha perché mandate da qui, più le SEDI: "Cancella sede"
          vale ovunque, come se l'avessi fatto dal sito (lassù spariscono anche le sue
          giornate e i suoi file). Le giornate del cloud a cui ci si era agganciati invece
          non si cancellano da qui. */
    for (const t of (auto ? [...ORDINE].reverse() : [])) {     // spento: le cancellazioni aspettano in coda
      const lista = [];
      for (const v of coda.filter(x => x.tab === t && x.op === "del")) {
        if (!inviato(t, v.chiave)) { qFatto.run(t, v.chiave, v.ver); continue; }
        // righe scaricate dal cloud (fatte da un altro PC): cancellarle QUI non le cancella LASSU'
        if (t !== "sedi" && qOrigineCloud.get(t, v.chiave)) { qFatto.run(t, v.chiave, v.ver); continue; }
        if (t === "servizi" && qMappa.get("servizi", v.chiave)) { qTogliInviato.run(t, v.chiave); qFatto.run(t, v.chiave, v.ver); continue; }
        lista.push(v);
      }
      if (t === "sedi") {
        for (const v of lista) {
          const g = await cloudJson("GET", `/rest/v1/servizi?select=id&sede_id=eq.${v.chiave}`);
          if (!g.ok) break;
          for (const sv of (g.dati || [])) for (const b of ["anteprime", "originali"]) await svuotaCloud(b, String(sv.id));
          const r = await cloudJson("DELETE", `/rest/v1/sedi?id=eq.${v.chiave}`, undefined, { Prefer: "return=minimal" });
          if (r.ok) { qTogliInviato.run(t, v.chiave); qFatto.run(t, v.chiave, v.ver); nCanc++; }
        }
        continue;
      }
      for (let i = 0; i < lista.length; i += 150) {
        const pezzo = lista.slice(i, i + 150);
        if (t === "servizi") for (const v of pezzo) for (const b of ["anteprime", "originali"]) await svuotaCloud(b, v.chiave);
        const r = await cloudJson("DELETE", `/rest/v1/${t}?id=in.(${pezzo.map(v => v.chiave).join(",")})`, undefined, { Prefer: "return=minimal" });
        if (!r.ok) break;
        inTransazione(() => pezzo.forEach(v => { qTogliInviato.run(t, v.chiave); qFatto.run(t, v.chiave, v.ver); }));
        nCanc += pezzo.length;
      }
    }
    // 2 bis) mascherine, logo e impostazioni di sede caricati o rimossi da questo PC
    for (const f of db.prepare("SELECT percorso, op, ver FROM sede_file_da_inviare").all()) {
      if (f.op === "del") {
        const r = await cloudJson("DELETE", "/storage/v1/object/anteprime", { prefixes: [f.percorso] });
        if (!r.ok) break;
        stFileSedeFatto.run(f.percorso, f.ver); nCanc++;
        continue;
      }
      let dati;
      try { dati = fs.readFileSync(percorsoFile("anteprime", f.percorso)); } catch (_) { stFileSedeFatto.run(f.percorso, f.ver); continue; }
      const r = await fetch(`${CLOUD_URL}/storage/v1/object/anteprime/${f.percorso}`, {
        method: "POST", signal: AbortSignal.timeout(60000),
        headers: { apikey: CLOUD_KEY, Authorization: "Bearer " + CLOUD_KEY, "x-upsert": "true",
                   "Content-Type": TIPI[path.extname(f.percorso).toLowerCase()] || "application/octet-stream" },
        body: dati }).catch(() => null);
      if (!r || !r.ok) break;
      stFileSedeFatto.run(f.percorso, f.ver); nFile++;
      console.log(`  ↑ ${f.percorso}: mandato al cloud`);
    }
    // 3) file delle giornate "con linea": prima le anteprime, poi gli originali (pochi per giro)
    /* prima si tolgono dalla coda, in blocco, i file delle giornate «solo numeri» (restano sul
       disco): col cloud spento se ne accumulano decine di migliaia e 40 per giro non finirebbero mai */
    inTransazione(() => {
      const via = db.prepare("DELETE FROM file_da_inviare WHERE bucket = ? AND percorso = ? AND ver = ?");
      for (const f of db.prepare("SELECT bucket, percorso, ver FROM file_da_inviare").all()) {
        const g = tab("servizi").get(f.percorso.split("/")[0]);
        if (!g || g.solo_locale !== false) via.run(f.bucket, f.percorso, f.ver);
      }
    });
    const files = db.prepare("SELECT bucket, percorso, ver FROM file_da_inviare ORDER BY CASE bucket WHEN 'anteprime' THEN 0 ELSE 1 END LIMIT 40").all();
    for (const f of files) {
      const idGiornata = f.percorso.split("/")[0];
      const g = tab("servizi").get(idGiornata);
      const fatto = () => db.prepare("DELETE FROM file_da_inviare WHERE bucket = ? AND percorso = ? AND ver = ?").run(f.bucket, f.percorso, f.ver);
      if (!g || g.solo_locale !== false) { fatto(); continue; }          // giornata "solo numeri": i file restano qui
      let dati;
      try { dati = fs.readFileSync(percorsoFile(f.bucket, f.percorso)); } catch (_) { fatto(); continue; }
      const r = await fetch(`${CLOUD_URL}/storage/v1/object/${f.bucket}/${f.percorso.split("/").map(encodeURIComponent).join("/")}`, {
        method: "POST", signal: AbortSignal.timeout(120000),
        headers: { apikey: CLOUD_KEY, Authorization: "Bearer " + CLOUD_KEY, "x-upsert": "true",
                   "Content-Type": TIPI[path.extname(f.percorso).toLowerCase()] || "application/octet-stream" },
        body: dati }).catch(() => null);
      if (!r || !r.ok) break;
      nFile++;
      inTransazione(() => {
        fatto();
        qSegnaInviato.run("file", f.bucket + "/" + f.percorso);
        // le foto che usano questo file vanno rimandate: ora l'indirizzo si può scrivere
        for (const ft of tab("foto").values()) {
          const usa = f.bucket === "originali" ? ft.originale_url === f.percorso
                    : [ft.mini_url, ft.anteprima_url].some(u => { const k = chiaveFile(u); return k && k[0] === f.bucket && k[1] === f.percorso; });
          if (usa) stSegna.run("foto", chiaveDi("foto", ft), "up");
        }
      });
    }
    if (nRighe || nFile || nCanc) console.log(`  ↑ ${new Date().toLocaleTimeString("it-IT")} cloud aggiornato: ${nRighe} righe` + (nFile ? `, ${nFile} file` : "") + (nCanc ? `, ${nCanc} cancellazioni` : ""));
  } catch (e) {
    console.log("  ⚠ specchio:", e.message);
  } finally {
    specchioInCorso = false;
  }
}
/* Accendere / spegnere il cloud automatico (solo da questo PC, Altro > Cloud automatico). */
function impostaCloudAuto(acceso) {
  db.prepare("INSERT OR REPLACE INTO stato (k, v) VALUES ('cloud_auto', ?)").run(acceso ? "1" : "0");
  let giornate = 0;
  if (acceso) {
    /* Le giornate di oggi e di ieri nate "solo numeri" (cloud spento) diventano complete:
       anteprime e originali salgono, così i tablet le vedono. Le più vecchie restano
       "solo numeri" (si mandano a mano dalla pagina Cloud). */
    const ieri = new Date(Date.now() - 864e5);
    const da = `${ieri.getFullYear()}-${String(ieri.getMonth() + 1).padStart(2, "0")}-${String(ieri.getDate()).padStart(2, "0")}`;
    for (const g of [...tab("servizi").values()])
      if (g.solo_locale !== false && String(g.data_servizio) >= da && !qOrigineCloud.get("servizi", String(g.id))) {
        try { mandaFotoGiornata(g.id); giornate++; } catch (_) {}
      }
    statoCloud.ultimeSedi = 0;                       // al primo giro si riallineano subito le sedi
    console.log(`  ☁ Cloud automatico ACCESO` + (giornate ? ` · ${giornate} giornate recenti salgono complete (anteprime e originali)` : ""));
    setTimeout(specchio, 500);
  } else console.log("  ☁ Cloud automatico SPENTO: niente sedi dal cloud e niente cancellazioni lassù. Il report sale lo stesso; le foto solo per le sedi con «Carica le foto sul cloud».");
  return { acceso, giornate };
}
/* «Carica le foto sul cloud» appena acceso in una sede: le sue giornate di oggi e di ieri fatte
   qui diventano complete (anteprime e originali salgono), come accendendo il cloud automatico */
function accendiFotoSede(idSede) {
  const ieri = new Date(Date.now() - 864e5);
  const da = `${ieri.getFullYear()}-${String(ieri.getMonth() + 1).padStart(2, "0")}-${String(ieri.getDate()).padStart(2, "0")}`;
  let n = 0;
  for (const g of [...tab("servizi").values()])
    if (String(g.sede_id) === String(idSede) && g.solo_locale !== false && String(g.data_servizio) >= da && !qOrigineCloud.get("servizi", String(g.id))) {
      try { mandaFotoGiornata(g.id); n++; } catch (_) {}
    }
  const sd = tab("sedi").get(String(idSede));
  console.log(`  ☁ ${sd ? sd.nome : "sede"}: foto sul cloud ACCESE` + (n ? ` · ${n} giornate recenti salgono complete` : " (dalle prossime giornate)"));
}
function prepariSpecchio() {
  // la prima volta con questa versione: tutto quello che c'è già va mandato
  if (!db.prepare("SELECT v FROM stato WHERE k = 'specchio_avviato'").get()) {
    inTransazione(() => {
      for (const t of ORDINE) for (const [k] of tab(t)) stSegna.run(t, k, "up");
      for (const g of tab("servizi").values()) if (g.solo_locale === undefined) { g.solo_locale = true; salva("servizi", g); }
      db.prepare("INSERT INTO stato (k, v) VALUES ('specchio_avviato', ?)").run(ora());
    });
  }
  const ogni = Number(process.env.FAY_SPECCHIO_MS || 20000);
  setInterval(specchio, ogni);
  setTimeout(specchio, Math.min(3000, ogni));
}

/* ---------------- FOTO DELLE GIORNATE NATE SENZA LINEA ----------------
   Una giornata nata senza internet è "solo numeri": al cloud salgono i conteggi, non le foto.
   Qui si può cambiare idea più tardi: la giornata diventa "con linea" e lo specchio manda
   righe, anteprime e originali (pagina: /foto-cloud.html, solo da questo PC). */
const soloQui = req => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
  && !(req.headers.origin && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.origin));
function contaFile(bucket, idGiornata) {
  try { return fs.readdirSync(path.join(FILE, bucket, String(idGiornata))).filter(n => !n.includes(".tmp-")).length; } catch (_) { return 0; }
}
function giornateSoloNumeri() {
  const out = [];
  for (const g of tab("servizi").values()) {
    if (g.solo_locale === false) continue;
    const rulli = [...tab("rulli").values()].filter(r => String(r.servizio_id) === String(g.id));
    const idRulli = new Set(rulli.map(r => String(r.id)));
    const sede = tab("sedi").get(String(g.sede_id));
    out.push({ id: g.id, data: g.data_servizio, sede: sede ? sede.nome : "?", rulli: rulli.length,
               foto: [...tab("foto").values()].filter(f => idRulli.has(String(f.rullo_id))).length,
               file: contaFile("anteprime", g.id) + contaFile("originali", g.id) });
  }
  return out.sort((a, b) => String(b.data).localeCompare(String(a.data)));
}
function mandaFotoGiornata(id) {
  const g = tab("servizi").get(String(id));
  if (!g) throw errore(404, "non_trovata", "giornata sconosciuta");
  if (g.solo_locale === false) return { gia: true, file: 0 };
  let file = 0;
  inTransazione(() => {
    g.solo_locale = false; salva("servizi", g);
    const rulli = [...tab("rulli").values()].filter(r => String(r.servizio_id) === String(g.id));
    const idRulli = new Set(rulli.map(r => String(r.id)));
    rulli.forEach(r => salva("rulli", r));
    for (const f of tab("foto").values()) if (idRulli.has(String(f.rullo_id))) salva("foto", f);
    for (const a of tab("attivita").values()) if (String(a.servizio_id) === String(g.id)) salva("attivita", a);
    for (const b of ["anteprime", "originali"]) {
      let nomi = []; try { nomi = fs.readdirSync(path.join(FILE, b, String(g.id))); } catch (_) {}
      for (const n of nomi) if (!n.includes(".tmp-")) { stSegnaFile.run(b, g.id + "/" + n); file++; }
    }
  });
  return { gia: false, file };
}
/* ---------------- DAL CLOUD A QUESTO PC (a richiesta) ----------------
   Di solito il centrale non copia le giornate del cloud: pesano e in piscina non servono.
   Con internet, però, si possono voler vedere qui: la pagina /foto-cloud.html elenca le
   giornate del cloud e ne porta una su questo PC (righe + anteprime, a scelta gli originali).
   Le righe arrivano già "inviate": lo specchio non le rimanda al cloud. */
const scarico = { attivo: false, id: null, fase: "", fatte: 0, totale: 0, errori: [], finito: null };
const qOrigineCloud = db.prepare("SELECT 1 FROM origine_cloud WHERE tab = ? AND chiave = ?");
const qSegnaOrigine = db.prepare("INSERT OR IGNORE INTO origine_cloud (tab, chiave) VALUES (?, ?)");
/* Le sedi che hanno almeno una giornata creata qui (non scaricata dal cloud) sono di questo
   PC. Vale anche per i database di prima di questa versione. */
for (const g of tab("servizi").values()) if (!qOrigineCloud.get("servizi", String(g.id))) segnaSedeQui(g.sede_id);
for (const r of db.prepare("SELECT chiave FROM da_inviare WHERE tab = 'sedi' AND op = 'up'").all()) segnaSedeQui(r.chiave);
const aLocale = u => typeof u === "string" ? u.replace(/^https?:\/\/[^/]+(?=\/storage\/v1\/)/, "") : u;
async function jsonCloud(percorso) {
  const r = await chiediCloud(percorso);
  if (!r.ok) throw new Error("cloud: risposta " + r.status);
  return r.json();
}
async function righeCloud(percorso) {          // tutte le righe, a pagine da 1000
  const out = [];
  for (let da = 0; ; da += 1000) {
    const p = await jsonCloud(`${percorso}&limit=1000&offset=${da}`);
    out.push(...p);
    if (p.length < 1000) return out;
  }
}
async function giornateDelCloud() {
  const g = await jsonCloud("/rest/v1/servizi?select=id,sede_id,data_servizio,solo_locale&order=data_servizio.desc&limit=60");
  const sedi = new Map((await jsonCloud("/rest/v1/sedi?select=id,nome")).map(s => [String(s.id), s.nome]));
  return g.map(x => ({ id: x.id, data: x.data_servizio, sede: sedi.get(String(x.sede_id)) || "?",
                       soloNumeri: x.solo_locale === true, qui: tab("servizi").has(String(x.id)) || !!qMappata.get(String(x.id)) }));
}
async function scaricaGiornata(id, conOriginali) {
  id = String(id);
  const g = (await jsonCloud(`/rest/v1/servizi?select=*&id=eq.${encodeURIComponent(id)}`))[0];
  if (!g) throw new Error("giornata non trovata sul cloud");
  if ([...tab("servizi").values()].some(x => String(x.id) !== id && String(x.sede_id) === String(g.sede_id) && x.data_servizio === g.data_servizio))
    throw new Error("su questo PC esiste già una giornata di quella sede e di quel giorno, creata qui: non la sovrascrivo");
  scarico.fase = "righe";
  const sedeRiga = tab("sedi").has(String(g.sede_id)) ? null : (await jsonCloud(`/rest/v1/sedi?select=*&id=eq.${g.sede_id}`))[0];
  const rulli = await righeCloud(`/rest/v1/rulli?select=*&servizio_id=eq.${id}`);
  const foto = [];
  for (const r of rulli) foto.push(...await righeCloud(`/rest/v1/foto?select=*&rullo_id=eq.${r.id}&order=id.asc`));
  const attivita = await righeCloud(`/rest/v1/attivita?select=*&servizio_id=eq.${id}&order=id.asc`);
  const file = new Map();                        // i file che il cloud ha già (chiave "bucket/percorso")
  for (const f of foto) {
    for (const c of ["mini_url", "anteprima_url"]) { const k = chiaveFile(f[c]); if (k) file.set(k[0] + "/" + k[1], k); }
    if (conOriginali && f.originale_url) file.set("originali/" + f.originale_url, ["originali", f.originale_url]);
  }
  inTransazione(() => {
    const metti = (t, riga) => {
      if (tab(t).has(chiaveDi(t, riga))) return;       // già qui: resta com'è
      salva(t, riga, true); qSegnaInviato.run(t, chiaveDi(t, riga));
      if (t !== "sedi") qSegnaOrigine.run(t, chiaveDi(t, riga));
    };
    if (sedeRiga) metti("sedi", sedeRiga);
    metti("servizi", g);
    rulli.forEach(r => metti("rulli", r));
    foto.forEach(f => metti("foto", Object.assign({}, f, { mini_url: aLocale(f.mini_url), anteprima_url: aLocale(f.anteprima_url) })));
    attivita.forEach(a => metti("attivita", a));
    for (const k of file.keys()) qSegnaInviato.run("file", k);
  });
  const mancanti = [...file.values()].filter(([b, p]) => { try { return !fs.statSync(percorsoFile(b, p)).isFile(); } catch (_) { return true; } });
  scarico.fase = "file"; scarico.totale = mancanti.length; scarico.fatte = 0;
  const uno = async ([b, p]) => {
    try {
      const r = await fetch(`${CLOUD_URL}/storage/v1/object/public/${b}/${p.split("/").map(encodeURIComponent).join("/")}`,
                            { headers: { apikey: CLOUD_KEY, Authorization: "Bearer " + CLOUD_KEY }, signal: AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error("risposta " + r.status);
      const dati = Buffer.from(await r.arrayBuffer());
      const f = percorsoFile(b, p);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const tmp = f + ".tmp-" + process.pid; fs.writeFileSync(tmp, dati); fs.renameSync(tmp, f);
      if (b === "originali") collegaLeggibile(p, true);
    } catch (e) { scarico.errori.push(`${b}/${p}: ${e.message}`); }
    scarico.fatte++;
  };
  for (let i = 0; i < mancanti.length; i += 6) await Promise.all(mancanti.slice(i, i + 6).map(uno));
}
function avviaScarico(id, conOriginali, aMano) {
  if (scarico.attivo) throw errore(409, "occupato", "c'è già uno scarico in corso");
  Object.assign(scarico, { attivo: true, id: String(id), fase: "avvio", fatte: 0, totale: 0, errori: [], finito: null });
  scaricaGiornata(id, conOriginali)
    .then(() => { if (aMano) { const g = tab("servizi").get(String(id)) || tab("servizi").get(String((db.prepare("SELECT locale FROM mappa WHERE tab = 'servizi' AND cloud = ?").get(String(id)) || {}).locale)); if (g) segnaSedeQui(g.sede_id); } })
    .catch(e => scarico.errori.push(e.message))
    .finally(() => { scarico.attivo = false; scarico.fase = "finito"; scarico.finito = ora(); });
}

/* SCARICO AUTOMATICO: con internet, ogni 5 minuti, le giornate RECENTI del cloud che questo PC
   non ha ancora vengono portate qui (righe + anteprime; gli originali solo dalla pagina).
   Cautele:
   · una sola volta per giornata e per PC: se la togli da qui (svuota giornata) non torna da sola;
   · mai su una giornata che c'è già qui, né se qui ne esiste una della stessa sede e data;
   · solo gli ultimi FAY_AUTO_GIORNI giorni (14), così un PC nuovo non scarica mezzo archivio;
   · prima si manda su quello che c'è qui (se la coda di invio non è vuota si aspetta);
   · spegnibile con FAY_AUTO_SCARICO=0. */
const AUTO_GIORNI = Number(process.env.FAY_AUTO_GIORNI || 14);
const qVista = db.prepare("SELECT 1 FROM stato WHERE k = ?");
const qSegnaVista = db.prepare("INSERT OR IGNORE INTO stato (k, v) VALUES (?, ?)");
const qMappata = db.prepare("SELECT 1 FROM mappa WHERE tab = 'servizi' AND cloud = ?");
let ultimaAuto = 0, autoInCorso = false;
async function autoScarica() {
  if (autoInCorso || scarico.attivo || process.env.FAY_AUTO_SCARICO === "0" || !statoCloud.online) return;
  if (db.prepare("SELECT COUNT(*) AS n FROM file_da_inviare").get().n > 0) return;
  autoInCorso = true;
  try {
    const da = new Date(Date.now() - AUTO_GIORNI * 864e5).toISOString().slice(0, 10);
    for (const g of (await giornateDelCloud()).filter(x => String(x.data) >= da)) {
      if (g.qui || qMappata.get(String(g.id)) || qVista.get("auto:" + g.id)) continue;
      Object.assign(scarico, { attivo: true, id: String(g.id), fase: "avvio", fatte: 0, totale: 0, errori: [], finito: null });
      try {
        await scaricaGiornata(g.id, false);
        qSegnaVista.run("auto:" + g.id, ora());
        console.log(`  ↓ ${g.sede} ${g.data}: scaricata dal cloud` + (scarico.errori.length ? ` (${scarico.errori.length} file non arrivati: usa la pagina Cloud)` : ""));
      } catch (e) {
        if (/esiste già/.test(e.message)) qSegnaVista.run("auto:" + g.id, ora());     // inutile riprovare
        console.log(`  · ${g.sede} ${g.data}: non scaricata (${e.message})`);
      } finally { scarico.attivo = false; scarico.fase = "finito"; scarico.finito = ora(); }
    }
  } catch (_) { /* senza linea si riprova al giro dopo */ }
  finally { autoInCorso = false; }
}

async function comandiCentrale(req, res, url) {
  if (!soloQui(req)) throw errore(403, "vietato", "comando ammesso solo da questo PC");
  if (url.pathname === "/centrale/cloud-giornate" && req.method === "GET") {
    try { return json(res, 200, { cloud: true, giornate: await giornateDelCloud() }); }
    catch (e) { return json(res, 200, { cloud: false, giornate: [], motivo: e.message }); }
  }
  if (url.pathname === "/centrale/scarico" && req.method === "GET") return json(res, 200, scarico);
  if (url.pathname === "/centrale/cloud-auto" && req.method === "POST") {
    const corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}");
    return json(res, 200, impostaCloudAuto(!!corpo.acceso));
  }
  if (url.pathname === "/centrale/porta-sede" && req.method === "POST") {
    const corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}");
    if (!String(corpo.nome || "").trim()) throw errore(400, "nome_mancante", "scrivi il nome della sede");
    const r = await scaricaDalCloud(false, String(corpo.nome));
    if (!r) return json(res, 200, { trovata: false, motivo: "cloud non raggiungibile" });
    return json(res, 200, r);
  }
  if (url.pathname === "/centrale/scarica" && req.method === "POST") {
    const corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}");
    avviaScarico(corpo.id, !!corpo.originali, true);
    return json(res, 200, { avviato: true });
  }
  if (url.pathname === "/centrale/giornate" && req.method === "GET") return json(res, 200, { cloud: statoCloud.online, giornate: giornateSoloNumeri() });
  if (url.pathname === "/centrale/invia-foto" && req.method === "POST") {
    const corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}");
    return json(res, 200, mandaFotoGiornata(corpo.id));
  }
  throw errore(404, "non_trovato", "comando sconosciuto");
}

/* Rete di sicurezza: un errore imprevisto in un punto qualunque si scrive nella finestra nera
   ma NON spegne il PC centrale a metà servizio. */
function erroreImprevisto(e) {
  console.log("  ⚠ errore imprevisto (il PC centrale continua):", e && e.stack || e);
  const ev = { t: Date.now(), tipo: "errore",
    testo: "Errore imprevisto nel programma: " + String(e && e.message || e).slice(0, 300), dettaglio: String(e && e.stack || "").slice(0, 1500) };
  try { fs.appendFileSync(path.join(REGISTRO, "eventi.jsonl"), JSON.stringify(ev) + "\n"); } catch (_) {}
  accodaCloud("errore", ev.testo, ev);
}
process.on("uncaughtException", erroreImprevisto);
process.on("unhandledRejection", erroreImprevisto);

/* ---------------- POSTAZIONI COLLEGATE (spia del cavo) ----------------
   Ogni pagina aperta su una postazione chiede "/stato" ogni 3 secondi. Qui si tiene conto di
   chi si è fatto sentire: una postazione muta da 10 secondi è scollegata (cavo staccato,
   pagina chiusa, PC spento). Lo si scrive nella finestra nera e la pagina del PC centrale lo
   mostra nella barra in basso ("Postazioni collegate: N"). */
const postazioni = new Map();      // indirizzo -> { nome, visto, viva }
const oraBreve = () => new Date().toLocaleTimeString("it-IT");
function vistaPostazione(ip, url) {
  let p = postazioni.get(ip);
  if (!p) { p = { nome: null, visto: 0, viva: false }; postazioni.set(ip, p); }
  p.visto = Date.now();
  const nome = url.pathname === "/stato" ? url.searchParams.get("p") : null;
  if (nome) p.nome = nome.slice(0, 24);
  if (!p.viva) { p.viva = true; console.log(`  ＋ ${oraBreve()} postazione collegata: ${p.nome || "(senza nome)"} — ${ip}`); }
}
setInterval(() => {
  for (const [ip, p] of postazioni) if (p.viva && Date.now() - p.visto > 10000) {
    p.viva = false;
    console.log(`  − ${oraBreve()} la postazione ${p.nome || ""} (${ip}) NON risponde più: cavo staccato, pagina chiusa o PC spento`);
  }
}, 2000).unref();
const postazioniVive = () => [...postazioni].filter(([, p]) => p.viva && Date.now() - p.visto <= 10000).map(([ip, p]) => ({ ip, nome: p.nome }));

/* ---------------- DIARIO DELLE RICHIESTE LENTE (29 nov) ----------------
   All'evento del 29 nov la pagina del PC centrale diceva "PC centrale FERMO", la stampa
   restava bianca e l'import era fermo, mentre questo programma era acceso. Chrome manda al
   massimo 6 richieste insieme allo stesso indirizzo: se alcune restano appese, tutte le
   altre aspettano in fila. Per sapere QUALI, ogni richiesta che dura più di 15 secondi si
   scrive qui nella finestra nera (e quando finisce, dopo quanto), e /stato dice quante
   richieste sono in corso. */
const LENTA_MS = Number(process.env.FAY_LENTA_MS || 15000);
const inCorso = new Map();           // numero -> { metodo, percorso, chi, inizio, detta }
const finiteDiRecente = [];          // per la spia delle lentezze: le ultime richieste chiuse
let numeroRichiesta = 0;
const chiRichiesta = ip => (!ip || ip === "127.0.0.1" || ip === "::1") ? "questo PC"
  : ((postazioni.get(ip) && postazioni.get(ip).nome) || "postazione") + " " + ip;
function seguiRichiesta(req, res, url, ip) {
  if (url.pathname === "/stato") return;
  const n = ++numeroRichiesta;
  const r = { metodo: req.method, percorso: decodeURIComponent(url.pathname).slice(0, 110), chi: chiRichiesta(ip), inizio: Date.now(), detta: false };
  inCorso.set(n, r);
  res.on("close", () => {
    inCorso.delete(n);
    if (Date.now() - r.inizio >= 800) finiteDiRecente.push({ fine: Date.now(), testo: `${r.metodo} ${r.percorso.slice(0, 60)} (${r.chi}, ${((Date.now() - r.inizio) / 1000).toFixed(1)} s)` });
    if (finiteDiRecente.length > 40) finiteDiRecente.shift();
    if (r.detta) {
      const s = Math.round((Date.now() - r.inizio) / 1000);
      console.log(`  ${res.writableFinished ? "✓" : "✗"} ${oraBreve()} ${res.writableFinished ? "finita" : "INTERROTTA (chi l'aveva chiesta ha smesso di aspettare)"} dopo ${s} s: ${r.metodo} ${r.percorso}`);
    }
  });
}
setInterval(() => {
  for (const r of inCorso.values()) if (!r.detta && Date.now() - r.inizio > LENTA_MS) {
    r.detta = true;
    console.log(`  ⏳ ${oraBreve()} richiesta lenta (${Math.round((Date.now() - r.inizio) / 1000)} s, ${inCorso.size} in corso): ${r.metodo} ${r.percorso} — da ${r.chi}`);
  }
}, 2000).unref();
lavoroSpia = (da) => {
  const out = [];
  // il lavoro che ha tenuto occupato il programma spesso è già finito quando la spia se ne accorge:
  // si guardano anche le richieste chiuse durante l'intoppo
  for (const f of finiteDiRecente) if (f.fine >= da - 300) out.push("finita: " + f.testo);
  if (typeof riordinoInCorso !== "undefined" && riordinoInCorso) out.push("riordino dell'archivio");
  if (typeof specchioInCorso !== "undefined" && specchioInCorso) out.push("invio del report al cloud");
  for (const r of inCorso.values()) out.push(`${r.metodo} ${r.percorso.slice(0, 60)} (${r.chi})`);
  return out;
};
const richiesteInCorso = () => ({ n: inCorso.size,
  lente: [...inCorso.values()].filter(r => Date.now() - r.inizio > LENTA_MS)
          .map(r => ({ metodo: r.metodo, percorso: r.percorso, chi: r.chi, secondi: Math.round((Date.now() - r.inizio) / 1000) })) });

/* ---------------- INVIO EMAIL (Filemail) DAL PC CENTRALE ----------------
   L'invio dei digitali lo fa il sito (/api/invia… su Vercel): scarica gli originali dal
   cloud e li passa a Filemail. Dal centrale la pagina chiedeva /api/invia a QUESTO PC, che
   non l'aveva: "404 non trovato". Ora la richiesta passa di qui: gli originali indicati
   (che qui hanno indirizzi del PC, irraggiungibili da internet) vengono caricati sul cloud
   se non ci sono già, si chiede al cloud un indirizzo firmato valido 15 minuti, e la
   richiesta va al sito con quegli indirizzi. Serve internet sul centrale. */
async function apiDalCentrale(req, res, url) {
  let corpo = {};
  try { corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}"); }
  catch (_) { return json(res, 400, { errore: "richiesta non valida" }); }
  try {
    if (Array.isArray(corpo.files)) {
      const nuovi = [];
      for (const f of corpo.files) {
        const m = /\/object\/sign\/originali\/([^?]+)/.exec(String(f && f.url || ""));
        if (!m || /^https:\/\//i.test(String(f.url)) && String(f.url).startsWith(CLOUD_URL)) { nuovi.push(f); continue; }
        const percorso = decodeURIComponent(m[1]);
        const enc = percorso.split("/").map(encodeURIComponent).join("/");
        if (!qFileInviato.get("originali/" + percorso)) {
          let dati;
          try { dati = fs.readFileSync(percorsoFile("originali", percorso)); }
          catch (_) { return json(res, 404, { errore: `Originale di ${f.nome || percorso} non trovato su questo PC` }); }
          const up = await fetch(`${CLOUD_URL}/storage/v1/object/originali/${enc}`, {
            method: "POST", signal: AbortSignal.timeout(120000),
            headers: { apikey: CLOUD_KEY, Authorization: "Bearer " + CLOUD_KEY, "x-upsert": "true",
                       "Content-Type": TIPI[path.extname(percorso).toLowerCase()] || "image/jpeg" },
            body: dati });
          if (!up.ok) return json(res, 502, { errore: `Non riesco a mettere ${f.nome || percorso} sul cloud (risposta ${up.status})` });
          qSegnaInviato.run("file", "originali/" + percorso);
        }
        const s = await cloudJson("POST", `/storage/v1/object/sign/originali/${enc}`, { expiresIn: 900 });
        if (!s.ok || !s.dati || !s.dati.signedURL) return json(res, 502, { errore: `Il cloud non dà l'indirizzo di ${f.nome || percorso} (risposta ${s.stato})` });
        nuovi.push(Object.assign({}, f, { url: CLOUD_URL + "/storage/v1" + s.dati.signedURL }));
      }
      corpo.files = nuovi;
    }
    const r = await fetch(SITO + url.pathname, { method: "POST", signal: AbortSignal.timeout(170000),
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    const testo = await r.text();
    res.writeHead(r.status, { "Content-Type": r.headers.get("content-type") || "application/json" });
    return res.end(testo);
  } catch (e) {
    console.log("  ⚠ invio email:", e && e.message || e);
    return json(res, 503, { errore: "Il PC centrale non riesce a raggiungere internet: per inviare le foto via email serve la linea.",
                            dettaglio: String(e && e.message || e) });
  }
}

/* ---------------- PAGINA DEL REGISTRO (1 dic) ----------------
   GET  /registro              → pagina con i problemi degli ultimi 14 giorni, il motivo e cosa fare
   GET  /registro?giorno=AAAA-MM-GG&testo=1 → il registro completo di quel giorno, in testo
   POST /registro              → una pagina (PC centrale o postazione) racconta cosa ha visto:
                                 { cosa: "fermo"|"coda"|"cavo"|"errore", da, a, postazione, versione, testo } */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function leggiEventi(giorni) {
  const dal = Date.now() - giorni * 864e5, out = [];
  try {
    for (const r of fs.readFileSync(path.join(REGISTRO, "eventi.jsonl"), "utf8").split("\n")) {
      if (!r) continue;
      try { const e = JSON.parse(r); if (e.t >= dal) out.push(e); } catch (_) {}
    }
  } catch (_) {}
  return out;
}
/* per ogni fatto: titolo, perché e cosa fare. Per quello che hanno visto le pagine si guarda
   cosa faceva il programma in quel momento: è questo che dice dove sta il problema. */
function spiega(e, tutti) {
  const ora = oraDi(new Date(e.t));
  if (e.tipo === "avvio") return null;
  if (e.tipo === "chiuso") {
    const x = /CHIUSA/.test(e.testo);
    return { grave: x, titolo: e.testo,
      perche: x ? "Qualcuno ha chiuso la finestra nera: con lei si spegne il programma del PC centrale e tutte le pagine restano senza risposte."
                : "Il programma è stato fermato a mano.",
      fare: x ? "Non chiudere mai la finestra nera durante l'evento (si può ridurre a icona con il trattino _). Per riaprire: icona «Fay Live» e tasto 1." : "" };
  }
  if (e.tipo === "spento") return { grave: true, titolo: e.testo,
    perche: e.riavviato ? "Il PC centrale si è spento o riavviato: batteria scarica, tasto di accensione, oppure un aggiornamento automatico di Windows."
                        : "Il programma è stato terminato da fuori senza chiudere la finestra: Gestione attività, antivirus, oppure Windows senza memoria.",
    fare: e.riavviato ? "Tenere il PC centrale sempre attaccato all'alimentatore e rimandare gli aggiornamenti di Windows nei giorni di evento (Impostazioni → Windows Update → Sospendi aggiornamenti)."
                      : "Se ricapita, mandare questa pagina all'assistenza (tasto in alto)." };
  if (e.tipo === "blocco") {
    if (e.sospeso) return { grave: true, titolo: e.testo,
      perche: "Il PC centrale è andato in sospensione: si chiude il coperchio o scatta il risparmio energia. In quel tempo il programma non può rispondere a nessuno.",
      fare: "Sul PC centrale: Impostazioni → Sistema → Alimentazione → con alimentatore «Sospensione: Mai»; e in «Chiusura del coperchio» scegliere «Non fare nulla»." };
    if (e.secondi < 20) return { grave: false, titolo: e.testo,
      perche: "Il programma è stato occupato per qualche secondo da un lavoro pesante (import di molte foto, disco lento). Di solito si riprende da solo.",
      fare: e.secondi >= 8 ? "Se capita spesso: controllare che il disco non sia quasi pieno e che l'antivirus non stia controllando la cartella dati." : "" };
    return { grave: true, titolo: e.testo,
      perche: "Il programma è rimasto fermo a lungo con il PC acceso. Il motivo più comune: qualcuno ha CLICCATO DENTRO la finestra nera (Windows mette in pausa il programma finché non si preme Esc). Altrimenti il PC era sovraccarico.",
      fare: "Non cliccare dentro la finestra nera; se è evidenziato del testo, premere Esc. Dalla versione del 1 dic il clic non dovrebbe più bloccarla." };
  }
  if (e.tipo === "lento") {
    const altri = e.cpuPC != null && e.cpuPC >= 80 && (e.cpuFayLive || 0) < e.cpuPC / 2;
    return { grave: e.secondi >= 10, titolo: e.testo,
      perche: altri ? "Il PC centrale era quasi tutto occupato da ALTRI programmi (Fay Live ne usava poco): antivirus che controlla le foto, aggiornamenti di Windows, Chrome con tante finestre."
                    : "Il programma del PC centrale era impegnato: le righe «in corso» dicono con cosa. Le pagine in quel momento vedono «PC centrale LENTO».",
      fare: "NON chiudere la finestra nera: torna da sola. Se capita spesso, mandare questa pagina all'assistenza." };
  }
  if (e.tipo === "errore") return { grave: true, titolo: e.testo, perche: "Errore nel programma del PC centrale (il programma è andato avanti).",
    fare: "Mandare questa pagina all'assistenza (tasto in alto).", dettaglio: e.dettaglio };
  if (e.tipo === "pagina") {
    const chi = e.postazione ? `«${e.postazione}»` : "una pagina";
    if (e.cosa === "errore") return { grave: false, titolo: `Errore nella pagina${e.postazione ? " di " + chi : ""}: ${e.testo || ""}`,
      perche: "Un errore dentro Fay Live su quel PC (versione " + (e.versione || "?") + ").", fare: "Se si ripete, mandare questa pagina all'assistenza.", dettaglio: e.dettaglio };
    const da = e.da || e.t, a = e.a || e.t, s = Math.round((a - da) / 1000);
    // cosa faceva il programma in quel momento (con 15 s di margine per i ritardi della spia)
    const bloccato = tutti.find(x => (x.tipo === "blocco" || x.tipo === "lento") && x.da <= a + 15000 && x.a >= da - 15000);
    const riaperto = tutti.find(x => x.tipo === "avvio" && x.t >= da - 3000 && x.t <= a + 15000);
    const chiuso = tutti.find(x => (x.tipo === "chiuso" && x.t >= da - 15000 && x.t <= a) ||
                                   (x.tipo === "spento" && x.ultimo && x.ultimo <= a && x.t >= da));
    const titolo = (e.cosa === "cavo" ? `${chi} ha perso il collegamento col PC centrale` :
                    e.cosa === "coda" ? `${chi}: "PC centrale acceso — pagina in attesa"` :
                    `${chi} ha visto "PC centrale ${e.lento ? "LENTO" : "FERMO"}"`) + ` per ${s} s (dalle ${oraDi(new Date(da))})`;
    if (bloccato) return { grave: true, titolo, perche: "In quel momento il programma del PC centrale era " + (bloccato.tipo === "lento" ? "lento" : "bloccato") + ": " + bloccato.testo.toLowerCase() + ".",
      fare: "Vedi la riga «Programma " + (bloccato.tipo === "lento" ? "LENTO" : "bloccato") + "» con lo stesso orario: lì c'è cosa fare. Non chiudere la finestra nera." };
    if (riaperto || chiuso) return { grave: true, titolo,
      perche: "In quel momento il programma del PC centrale era spento: " + (chiuso ? chiuso.testo.toLowerCase() : "è stato riacceso alle " + oraDi(new Date(riaperto.t))) + ".",
      fare: "Vedi la riga del programma spento con lo stesso orario: lì c'è cosa fare." };
    if (e.cosa === "cavo") return { grave: true, titolo,
      perche: "Il programma del PC centrale era acceso e libero: il problema era nel collegamento di quella postazione (cavo, switch, scheda di rete, PC in sospensione).",
      fare: "Controllare il cavo di quella postazione e dello switch; sulla postazione togliere la sospensione automatica." };
    return { grave: true, titolo,
      perche: "Il programma del PC centrale era acceso e libero: le risposte si sono fermate DENTRO Chrome (richieste rimaste in fila, oppure Chrome rallentato con la finestra ridotta a icona o il PC sotto sforzo).",
      fare: "Ricaricare la pagina (F5). Se capita spesso, mandare questa pagina all'assistenza: le righe ⏳ del registro completo dicono quale richiesta si era fermata." };
  }
  return { grave: false, titolo: e.testo || e.tipo, perche: "", fare: "" };
}
function paginaRegistro(res) {
  const tutti = leggiEventi(14);
  // in ordine di QUANDO è cominciato il problema (una pagina lo racconta solo quando è finito)
  const righe = tutti.map(e => ({ e, s: spiega(e, tutti), q: e.da || e.t })).filter(x => x.s).map(x => (x.e.tipo === "spento" && x.e.ultimo ? Object.assign(x, { q: x.e.ultimo }) : x)).sort((x, y) => y.q - x.q);
  const accensioni = tutti.filter(e => e.tipo === "avvio").length;
  let giorni = [];
  try { giorni = fs.readdirSync(REGISTRO).filter(f => /^\d{4}-\d\d-\d\d\.txt$/.test(f)).map(f => f.slice(0, 10)).sort().reverse(); } catch (_) {}
  let html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Registro problemi</title><style>
body{font:15px/1.45 system-ui,sans-serif;margin:0;background:#f4f4f2;color:#222}main{max-width:900px;margin:0 auto;padding:16px}
h1{font-size:22px;margin:4px 0}h2{font-size:17px;margin:22px 0 8px}.nota{color:#666;font-size:13px}
.c{background:#fff;border-radius:10px;padding:10px 14px;margin:8px 0;border-left:5px solid #bbb}.c.g{border-left-color:#c62828}
.t{font-weight:600}.o{color:#666;font-weight:400;margin-right:8px}.p{margin:4px 0 0}.f{margin:4px 0 0;color:#1b5e20}
pre{white-space:pre-wrap;background:#fff;padding:10px;border-radius:8px;font-size:12px;max-height:60vh;overflow:auto}
button,a.b{font:inherit;padding:7px 12px;border-radius:8px;border:1px solid #999;background:#fff;cursor:pointer;color:#222;text-decoration:none;display:inline-block;margin:2px}
details summary{cursor:pointer;color:#555;font-size:13px}</style></head><body><main>
<h1>Registro problemi del PC centrale</h1>
<p class="nota">Ultimi 14 giorni · ${accensioni} accensioni del programma · i più recenti in alto. Ogni riga dice cosa è successo, il motivo più probabile e cosa fare.</p>
<p class="nota">Registro sul cloud (si vede da casa su fay-live.vercel.app/assistenza.html): ${
  !statoRegCloud.acceso ? "spento" : statoRegCloud.collegato ? `collegato, ultimo invio alle ${oraDi(new Date(statoRegCloud.ultimoInvio))}`
  : esc(statoRegCloud.motivo || "in attesa del primo invio")}${statoRegCloud.coda ? ` · ${statoRegCloud.coda} righe in attesa` : ""} · nome di questo PC: ${esc(os.hostname())}</p>
<p><button id="copia">Copia per l'assistenza</button> <a class="b" href="/registro">Aggiorna</a></p>`;
  if (!righe.length) html += `<div class="c"><span class="t">Nessun problema registrato.</span></div>`;
  let giornoPrima = "";
  for (const { s, q } of righe) {
    const g = giornoDi(new Date(q));
    if (g !== giornoPrima) { html += `<h2>${esc(new Date(q).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }))}</h2>`; giornoPrima = g; }
    html += `<div class="c${s.grave ? " g" : ""}"><div class="t"><span class="o">${oraDi(new Date(q))}</span>${esc(s.titolo)}</div>` +
      (s.perche ? `<p class="p"><b>Perché:</b> ${esc(s.perche)}</p>` : "") + (s.fare ? `<p class="f"><b>Cosa fare:</b> ${esc(s.fare)}</p>` : "") +
      (s.dettaglio ? `<details><summary>dettagli tecnici</summary><pre>${esc(s.dettaglio)}</pre></details>` : "") + `</div>`;
  }
  html += `<h2>Registro completo (tutto quello che passa nella finestra nera)</h2><p>` +
    giorni.slice(0, 14).map(g => `<a class="b" href="/registro?giorno=${g}&testo=1" target="_blank">${g}</a>`).join(" ") + `</p>
<p class="nota">I file sono anche in ${esc(REGISTRO)}</p>
<script>
document.getElementById("copia").onclick = async function(){
  var t = document.querySelector("main").innerText;
  try{ var r = await fetch("/registro?giorno=${giornoDi(new Date())}&testo=1"); if(r.ok){ var x = await r.text(); t += "\\n\\n=== REGISTRO DI OGGI (ultime 400 righe) ===\\n" + x.split("\\n").slice(-400).join("\\n"); } }catch(_){}
  try{ await navigator.clipboard.writeText(t); this.textContent = "Copiato ✓ — incollalo nel messaggio"; }
  catch(_){ var ta=document.createElement("textarea"); ta.value=t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); this.textContent = "Copiato ✓"; }
};
</script></main></body></html>`;
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
  res.end(html);
}
async function registroDaPagina(req, res) {
  let c = {};
  try { c = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}"); } catch (_) { return json(res, 400, { errore: "non valido" }); }
  const lista = Array.isArray(c) ? c.slice(0, 30) : [c];
  for (const x of lista) {
    if (!x || typeof x !== "object") continue;
    const cosa = ["fermo", "coda", "cavo", "errore"].includes(x.cosa) ? x.cosa : "errore";
    const pulito = { cosa, postazione: String(x.postazione || "").slice(0, 30), versione: String(x.versione || "").slice(0, 30),
      da: Number(x.da) || undefined, a: Number(x.a) || undefined, dettaglio: x.dettaglio ? String(x.dettaglio).slice(0, 1500) : undefined,
      lento: cosa === "fermo" && x.lento === true ? true : undefined };
    const s = pulito.da && pulito.a ? Math.round((pulito.a - pulito.da) / 1000) : null;
    const testo = cosa === "errore" ? String(x.testo || "").slice(0, 300)
      : `${pulito.postazione || "pagina"}: ${cosa === "cavo" ? "collegamento perso" : cosa === "coda" ? "pagina in attesa" : pulito.lento ? "PC centrale LENTO" : "PC centrale FERMO"}` +
        (s !== null ? ` per ${s} s (dalle ${oraDi(new Date(pulito.da))} alle ${oraDi(new Date(pulito.a))})` : "");
    evento("pagina", testo, cosa === "errore" ? Object.assign(pulito, { testo }) : pulito);
  }
  return json(res, 200, { ok: true });
}

/* ---------------- REGISTRO SUL CLOUD (6 dic) ----------------
   Per capire da casa cosa succede al PC centrale, senza disturbare chi lavora:
   · ogni minuto il centrale manda al cloud un "battito" (tabella centrali): sede, versioni,
     postazioni collegate, disco libero, cose ancora da inviare, richieste lente;
   · e il registro (tabella centrali_registro): i fatti (avvio, blocco, FERMO, errori...) con
     il perché e cosa fare, più le righe della finestra nera.
   Va anche con il cloud automatico SPENTO: sono poche righe di testo, niente foto né dati delle
   giornate. Senza internet la coda resta su questo PC (in centrale.db, al massimo 20.000 righe:
   se serve si buttano prima le righe più vecchie della finestra nera) e sale quando la linea
   torna. Gli indirizzi email nel testo si mascherano.
   Si guarda da https://fay-live.vercel.app/assistenza.html — si spegne con FAY_REGISTRO_CLOUD=0.
   Le tabelle si creano una volta con strumenti\registro-remoto.sql (nel sito). */
db.exec("CREATE TABLE IF NOT EXISTS registro_cloud (n INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER, tipo TEXT, testo TEXT, dati TEXT)");
const REG_CLOUD_MS = Number(process.env.FAY_REGISTRO_CLOUD_MS || 60000);
const REG_CLOUD_MAX = Number(process.env.FAY_REGISTRO_CLOUD_MAX || 20000);
const statoRegCloud = { acceso: false, collegato: false, ultimoInvio: null, motivo: null, inviate: 0, coda: 0 };
const pcId = (() => {
  const r = db.prepare("SELECT v FROM stato WHERE k = 'pc_id'").get();
  if (r) return r.v;
  const id = crypto.randomUUID();
  db.prepare("INSERT INTO stato (k, v) VALUES ('pc_id', ?)").run(id);
  return id;
})();
const maschera = s => String(s == null ? "" : s).replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "***@***");
const stCodaIns = db.prepare("INSERT INTO registro_cloud (t, tipo, testo, dati) VALUES (?, ?, ?, ?)");
const qCodaN = db.prepare("SELECT COUNT(*) AS n FROM registro_cloud");
/* dalla memoria al disco (ogni 10 s e alla chiusura): se il programma si spegne di colpo si perdono
   al massimo 10 secondi, che comunque restano nel file di testo del registro */
function salvaCodaCloud() {
  if (!codaCloud.length) return;
  if (db.isTransaction) return;                  // c'è un salvataggio a metà: si riprova al giro dopo
  const lista = codaCloud.splice(0);
  const eventi = lista.some(x => x.tipo !== "riga") ? leggiEventi(1) : [];
  try {
    db.exec("BEGIN");
    for (const x of lista) {
      let dati = null;
      if (x.e) {
        const d = Object.assign({}, x.e); delete d.t; delete d.tipo; delete d.testo;
        if (x.tipo !== "riga" && x.tipo !== "avvio") {
          try { const s = spiega(x.e, eventi); if (s) d.spiega = { grave: !!s.grave, titolo: s.titolo, perche: s.perche, fare: s.fare }; } catch (_) {}
        }
        let j = maschera(JSON.stringify(d));
        if (j.length > 8000) j = JSON.stringify({ troppo_lungo: true, spiega: d.spiega });
        dati = j;
      }
      stCodaIns.run(x.t, x.tipo, maschera(x.testo).slice(0, 1000), dati);
    }
    const n = qCodaN.get().n;
    if (n > REG_CLOUD_MAX)       // troppa coda (giorni senza linea): via prima le righe della finestra nera più vecchie
      db.prepare("DELETE FROM registro_cloud WHERE n IN (SELECT n FROM registro_cloud ORDER BY (tipo = 'riga') DESC, n LIMIT ?)").run(n - REG_CLOUD_MAX);
    db.exec("COMMIT");
  } catch (_) { try { db.exec("ROLLBACK"); } catch (_) {} }
}
process.on("exit", () => { try { salvaCodaCloud(); } catch (_) {} });
/* (12 dic) Con più giornate nella stessa data (es. «prova» e la sede vera) si prendeva la prima
   trovata: un PC che lavorava ad «amendola» si presentava come «prova» nella pagina di assistenza.
   Ora, fra le giornate dell'ultima data, vince quella su cui si è lavorato per ultimo: foto
   importate, rulli creati, stampe e altre azioni (attivita). A parità resta la prima, come prima. */
const msDi = v => { const t = v ? new Date(v).getTime() : 0; return Number.isFinite(t) ? t : 0; };
function ultimoLavoro(s) {
  const id = String(s.id);
  let t = msDi(s.creato_il);
  for (const r of tab("rulli").values()) {
    if (String(r.servizio_id) !== id) continue;
    t = Math.max(t, msDi(r.creato_il));
    for (const f of fotoPerRullo.get(String(r.id)) || []) t = Math.max(t, msDi(f.creata_il));
  }
  for (const a of tab("attivita").values()) if (String(a.servizio_id) === id) t = Math.max(t, msDi(a.creato_il));
  return t;
}
function sedeInCorso() {
  const tutti = [...tab("servizi").values()];
  const qui = tutti.filter(s => sedeQui(s.sede_id));
  const lista = qui.length ? qui : tutti;
  if (!lista.length) return null;
  const ultimaData = lista.reduce((m, s) => String(s.data_servizio) > m ? String(s.data_servizio) : m, "");
  const stessa = lista.filter(s => String(s.data_servizio) === ultimaData);
  let g = stessa[0];
  if (stessa.length > 1) {
    let tg = ultimoLavoro(g);
    for (const s of stessa.slice(1)) { const t = ultimoLavoro(s); if (t > tg) { g = s; tg = t; } }
  }
  const sd = tab("sedi").get(String(g.sede_id));
  return (sd ? sd.nome : "?") + (String(g.data_servizio) === giornoDi(new Date()) ? "" : ` (ultima giornata ${g.data_servizio})`);
}
let versioniFatte = { t: 0, v: "" };
function versioni() {
  if (Date.now() - versioniFatte.t < 300000) return versioniFatte.v;
  let prog = "?", pag = "?";
  try { prog = JSON.parse(fs.readFileSync(path.join(BASE, "versione.json"), "utf8").replace(/^﻿/, "")).data || "?"; } catch (_) {}
  try { const m = /const VERSIONE\s*=\s*"([^"]+)"/.exec(fs.readFileSync(path.join(PAGINE, "pc.html"), "utf8")); if (m) pag = m[1]; } catch (_) {}
  versioniFatte = { t: Date.now(), v: `programma ${prog} · pagina ${pag}` };
  return versioniFatte.v;
}
/* Aggiornamento rimasto a metà? Confronta i file del programma con le impronte di versione.json
   (aggiorna.ps1 lo riscrive solo alla fine) e, per quelli diversi, prova se si possono scrivere
   (apertura in lettura+scrittura, senza cambiare niente). Più l'esito scritto da aggiorna.ps1. */
let aggFatto = { t: 0, v: null };
function statoAggiornamento() {
  if (Date.now() - aggFatto.t < 300000) return aggFatto.v;
  const v = { diversi: [], ultimo: null };
  try {
    const elenco = JSON.parse(fs.readFileSync(path.join(BASE, "versione.json"), "utf8").replace(/^﻿/, "")).file || {};
    for (const [nome, impronta] of Object.entries(elenco)) {
      if (!/^[\w .\/-]+$/.test(nome) || nome.includes("..")) continue;
      const p = path.join(BASE, nome);
      let h = "";
      try { h = crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"); } catch (_) { h = "manca"; }
      if (h === String(impronta).toLowerCase()) continue;
      let scrivibile = "sì";
      if (h === "manca") scrivibile = "-";
      else {
        try { fs.closeSync(fs.openSync(p, "r+")); }
        catch (e) { scrivibile = e.code === "EPERM" || e.code === "EACCES" ? "no: protetto (sola lettura o antivirus)" : e.code === "EBUSY" ? "no: in uso" : "no: " + (e.code || e.message); }
      }
      v.diversi.push({ nome, scrivibile });
      if (v.diversi.length >= 10) break;
    }
  } catch (_) { v.diversi = null; }        // niente versione.json: PC installato a mano
  try { v.ultimo = JSON.parse(fs.readFileSync(path.join(BASE, "aggiornamento-ultimo.json"), "utf8").replace(/^﻿/, "")); } catch (_) {}
  aggFatto = { t: Date.now(), v };
  return v;
}
function segnaRegCloud(ok, motivo) {
  const prima = statoRegCloud.collegato ? "ok" : statoRegCloud.motivo;
  statoRegCloud.collegato = ok; statoRegCloud.motivo = ok ? null : motivo;
  if (ok) statoRegCloud.ultimoInvio = ora();
  const adesso = ok ? "ok" : motivo;
  if (adesso === prima) return;                  // nella finestra nera solo quando cambia qualcosa
  if (ok) console.log("  ☁ Registro sul cloud: collegato (da casa: fay-live.vercel.app/assistenza.html)");
  else console.log(`  · Registro sul cloud non inviato: ${motivo}. Resta su questo PC e sale quando si può.`);
}
let regCloudInCorso = false, accesoIl = null;
async function inviaRegistroCloud() {
  if (regCloudInCorso || regCloudSpento) return;
  regCloudInCorso = true;
  try {
    salvaCodaCloud();
    statoRegCloud.coda = qCodaN.get().n;
    const stato = { postazioni: postazioniVive(), discoLiberoGB: discoLiberoGB(), foto: tab("foto").size,
      cloudAuto: cloudAuto(), cloudOnline: statoCloud.online, ultimoContattoCloud: statoCloud.ultimoContatto,
      daInviare: db.prepare("SELECT COUNT(*) AS n FROM da_inviare").get().n,
      fileDaInviare: db.prepare("SELECT COUNT(*) AS n FROM file_da_inviare").get().n,
      richieste: richiesteInCorso(), memoriaMB: Math.round(process.memoryUsage().rss / 1048576),
      windowsAccesoDaMin: Math.round(os.uptime() / 60), codaRegistro: statoRegCloud.coda,
      avvisi: statoCloud.avvisi.slice(-5), chiuso: motivoChiusura,
      attivita, aggiornamento: statoAggiornamento() };
    const b = await cloudJson("POST", "/rest/v1/centrali?on_conflict=pc",
      [{ pc: pcId, nome_pc: os.hostname(), sede: sedeInCorso(), versione: versioni(), acceso_il: accesoIl, ultimo: ora(), stato }],
      { Prefer: "resolution=merge-duplicates,return=minimal" });
    if (!b.ok) return segnaRegCloud(false, b.stato === 404 ? "sul cloud manca la tabella «centrali» (va creata una volta)" : `il cloud risponde ${b.stato} ${spiegaErrore(b)}`.trim());
    for (let giro = 0; giro < 20 && !regCloudSpento; giro++) {
      const righe = db.prepare("SELECT n, t, tipo, testo, dati FROM registro_cloud ORDER BY n LIMIT 500").all();
      if (!righe.length) break;
      const perCloud = r => { let d = null; try { d = r.dati ? JSON.parse(r.dati) : null; } catch (_) { d = { testo: r.dati }; }
        return { pc: pcId, n: r.n, t: new Date(r.t).toISOString(), tipo: r.tipo, testo: r.testo, dati: d }; };
      const manda = lista => cloudJson("POST", "/rest/v1/centrali_registro?on_conflict=pc,n", lista.map(perCloud),
        { Prefer: "resolution=ignore-duplicates,return=minimal" });
      const w = await manda(righe);
      if (!w.ok) {
        if (w.stato === 404) return segnaRegCloud(false, "sul cloud manca la tabella «centrali_registro» (va creata una volta)");
        if (w.stato !== 400 && w.stato !== 422) return segnaRegCloud(false, `il cloud risponde ${w.stato} ${spiegaErrore(w)}`.trim());
        // una riga che il cloud non vuole non deve fermare tutte le altre: si riprova una per una
        for (const r of righe) {
          const u = await manda([r]);
          if (!u.ok && u.stato !== 400 && u.stato !== 422) return segnaRegCloud(false, `il cloud risponde ${u.stato}`);
          if (!u.ok) process.stdout.write(`  · riga ${r.n} del registro rifiutata dal cloud: ${spiegaErrore(u)}\n`);
          db.prepare("DELETE FROM registro_cloud WHERE n = ?").run(r.n);
        }
      } else db.prepare("DELETE FROM registro_cloud WHERE n <= ?").run(righe[righe.length - 1].n);
      statoRegCloud.inviate += righe.length;
    }
    statoRegCloud.coda = qCodaN.get().n;
    segnaRegCloud(true);
  } catch (e) {
    segnaRegCloud(false, "niente internet");
  } finally { regCloudInCorso = false; }
}
function avviaRegistroCloud() {
  accesoIl = ora();
  if (process.env.FAY_TEST === "1" && !process.env.FAY_CLOUD_URL) regCloudSpento = true;   // prove senza cloud
  if (regCloudSpento) { codaCloud.length = 0; return; }
  statoRegCloud.acceso = true;
  setInterval(salvaCodaCloud, 10000).unref();
  setTimeout(inviaRegistroCloud, 5000);
  setInterval(inviaRegistroCloud, REG_CLOUD_MS).unref();
}

/* ---------------- AGGIORNAMENTO DELLE POSTAZIONI ----------------
   All'avvio ogni portatile lancia aggiorna.ps1: se il sito ha una versione più nuova del
   programma (server.mjs, rete.ps1, .bat…) la scarica. Le postazioni di solito non hanno
   internet: chiedono i file a questo PC centrale, qui sotto. Si consegnano SOLO i file
   elencati in versione.json (quelli installati qui), e mai la cartella dati. */
function serviProgramma(res, nome) {
  let elenco = {};
  try { elenco = JSON.parse(fs.readFileSync(path.join(BASE, "versione.json"), "utf8").replace(/^﻿/, "")).file || {}; } catch (_) {}
  if (nome !== "versione.json" && !Object.prototype.hasOwnProperty.call(elenco, nome)) return json(res, 404, { message: "non trovato" });
  return serviFile(res, path.join(BASE, ...nome.split("/")), { "Cache-Control": "no-store" });
}

/* ---------------- RICERCA PER VOLTO (prototipo, 7 dic) ----------------
   «Trova simili» in Fay Live: chi apre una foto può chiedere le altre foto della giornata con lo
   stesso volto. Il lavoro pesante lo fa volti\volti.mjs, un programma SEPARATO a priorità bassa:
   se si blocca o va in crash il PC centrale non se ne accorge nemmeno (al massimo il tasto dice
   «ricerca non disponibile»). Si accende SOLO con FAY_VOLTI=1 e se la cartella volti\ ha i suoi
   moduli: senza, nulla cambia rispetto a prima.
   Qui non si tocca nessun codice né nessuna riga delle foto: si rispondono solo percorsi di
   anteprime, ed è la pagina a mostrare le foto che ha già. */
import { fork } from "node:child_process";
const VOLTI_DIR = path.join(BASE, "volti");
const volti = { proc: null, pronto: false, attese: new Map(), n: 0, riavvii: 0, motivo: null };
const voltiPossibile = () => process.env.FAY_VOLTI === "1"
  && fs.existsSync(path.join(VOLTI_DIR, "volti.mjs")) && fs.existsSync(path.join(VOLTI_DIR, "node_modules"))
  && fs.existsSync(path.join(VOLTI_DIR, "modelli", "sface.onnx"));
function avviaVolti() {
  if (!voltiPossibile() || volti.proc) return;
  volti.pronto = false;
  let p;
  try {
    p = fork(path.join(VOLTI_DIR, "volti.mjs"), [], { cwd: VOLTI_DIR, stdio: ["ignore", "ignore", "pipe", "ipc"],
      env: Object.assign({}, process.env, { FAY_FILE: FILE, FAY_VOLTI_DB: path.join(DATI, "volti.db") }) });
  } catch (e) { volti.motivo = "non partito: " + e.message; return; }
  volti.proc = p;
  p.stderr.on("data", d => { const t = String(d).trim(); if (t && !/onnxruntime|W:onnx/.test(t)) console.log("  [volti]", t.slice(0, 300)); });
  p.on("message", m => {
    if (m && m.tipo === "pronto") { volti.pronto = true; volti.motivo = null; return; }
    if (m && m.tipo === "log") return console.log("  " + m.testo);
    const a = m && volti.attese.get(m.id);
    if (a) { volti.attese.delete(m.id); clearTimeout(a.timer); a.ok(m); }
  });
  p.on("exit", code => {
    volti.proc = null; volti.pronto = false;
    for (const [, a] of volti.attese) { clearTimeout(a.timer); a.ok({ ok: false, motivo: "ricerca riavviata, riprova" }); }
    volti.attese.clear();
    // 75 = ripartenza voluta per liberare memoria: subito. Altrimenti con calma, e non all'infinito.
    if (code === 75) return avviaVolti();
    volti.riavvii++;
    volti.motivo = volti.riavvii <= 5 ? "la ricerca per volto si è fermata e riparte da sola tra mezzo minuto"
                                      : "la ricerca per volto si è fermata troppe volte: riaprire Fay Live";
    console.log(`  ⚠ ricerca per volto: programma volti chiuso (codice ${code}), riavvio n.${volti.riavvii}`);
    if (volti.riavvii <= 5) setTimeout(avviaVolti, 30000).unref();
  });
}
function chiediVolti(msg, ms = 30000) {
  return new Promise(ok => {
    if (!volti.proc || !volti.pronto) return ok({ ok: false, motivo: volti.motivo || (voltiPossibile() ? "ricerca in avvio, riprova tra poco" : "ricerca per volto non attiva") });
    const id = ++volti.n;
    const timer = setTimeout(() => { volti.attese.delete(id); ok({ ok: false, motivo: "la ricerca ci mette troppo, riprova" }); }, ms);
    volti.attese.set(id, { ok, timer });
    try { volti.proc.send({ ...msg, id }); } catch (e) { volti.attese.delete(id); clearTimeout(timer); ok({ ok: false, motivo: e.message }); }
  });
}
function avvisaVolti(percorso) {                 // anteprima nuova salvata qui: in coda per l'analisi
  if (volti.proc && volti.pronto && /^[0-9a-zA-Z-]{1,64}\/[^/]+\.jpg$/i.test(percorso) && !/_m\.jpg$/i.test(percorso))
    try { volti.proc.send({ tipo: "nuovo", percorso }); } catch (_) {}
}
async function richiestaVolti(req, res, url) {
  if (url.pathname === "/volti/stato") return json(res, 200, { attivo: !!(volti.proc && volti.pronto), possibile: voltiPossibile(), motivo: volti.motivo });
  if (url.pathname === "/volti/cerca" && req.method === "POST") {
    const corpo = JSON.parse((await leggiCorpo(req)).toString("utf8") || "{}");
    const percorso = String(corpo.percorso || "");
    return json(res, 200, await chiediVolti({ tipo: "cerca", percorso, volto: Number.isInteger(corpo.volto) ? corpo.volto : null }));
  }
  if (url.pathname === "/volti/ritaglio" && req.method === "GET") {
    const r = await chiediVolti({ tipo: "ritaglio", percorso: url.searchParams.get("percorso") || "", i: Number(url.searchParams.get("i") || 0) }, 15000);
    if (!r.ok) return json(res, 404, r);
    res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "max-age=60" });
    return res.end(Buffer.from(r.jpg, "base64"));
  }
  return json(res, 404, { message: "non trovato" });
}

/* ---------------- server ---------------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://centrale");
  if (process.env.FAY_LOG) res.on("finish", () => { if (res.statusCode >= 400) console.log("  [" + res.statusCode + "]", req.method, url.pathname + url.search); });
  { const ip = String(req.socket.remoteAddress || "").replace(/^::ffff:/, "");
    if (ip && ip !== "127.0.0.1" && ip !== "::1" && !url.pathname.startsWith("/programma/")) vistaPostazione(ip, url);
    seguiRichiesta(req, res, url, ip); }
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,HEAD,OPTIONS");
  res.setHeader("Access-Control-Expose-Headers", "Content-Range");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  try {
    if (url.pathname.startsWith("/rest/v1/")) return await rest(req, res, url);
    if (url.pathname.startsWith("/storage/v1/")) return await storage(req, res, url);
    if (url.pathname.startsWith("/auth/v1/") || url.pathname.startsWith("/realtime/v1/")) return json(res, 404, { message: "non disponibile sul PC centrale" });
    if (url.pathname.startsWith("/centrale/")) return await comandiCentrale(req, res, url);
    if (url.pathname.startsWith("/volti/")) return await richiestaVolti(req, res, url);
    if (/^\/api\/invia(-apri|-pezzo|-chiudi)?$/.test(url.pathname) && req.method === "POST") return await apiDalCentrale(req, res, url);
    /* (1 dic) Fay Live chiuso con la X: il guardiano nascosto di rete.ps1 se ne accorge e chiede
       qui di spegnere il PC centrale. Solo da questo PC. Il codice 77 dice a _motore.bat di chiudere
       anche la finestra nera, senza "premi un tasto". */
    if (url.pathname === "/centrale-spegni" && req.method === "POST") {
      if (!soloQui(req)) return json(res, 403, { errore: "solo dal PC centrale" });
      json(res, 200, { ok: true });
      console.log("  Fay Live e' stato chiuso: chiudo anche il PC centrale.");
      chiusura("Fay Live chiuso dalla sua finestra: chiuso anche il PC centrale");
      // (6 dic) prima di uscire si prova a mandare al cloud l'ultima parte del registro (al massimo 2 s)
      Promise.race([new Promise(r => setTimeout(r, 300)).then(() => inviaRegistroCloud()), new Promise(r => setTimeout(r, 2000))])
        .finally(() => process.exit(77));
      return;
    }
    if (url.pathname === "/stato") return json(res, 200, { centrale: true, ora: ora(), foto: tab("foto").size,
      cloud: statoCloud.online, cloudAuto: cloudAuto(), ultimoContatto: statoCloud.ultimoContatto, postazioni: postazioniVive(),
      discoLiberoGB: discoLiberoGB(),
      daInviare: db.prepare("SELECT COUNT(*) AS n FROM da_inviare").get().n,
      fileDaInviare: db.prepare("SELECT COUNT(*) AS n FROM file_da_inviare").get().n, avvisi: statoCloud.avvisi,
      richieste: richiesteInCorso(), registroCloud: statoRegCloud });
    if (url.pathname === "/registro") {
      if (req.method === "POST") return await registroDaPagina(req, res);
      const g = url.searchParams.get("giorno");
      if (g && /^\d{4}-\d\d-\d\d$/.test(g)) {
        let t = "";
        try { t = fs.readFileSync(path.join(REGISTRO, g + ".txt"), "utf8"); } catch (_) { t = "(nessun registro per " + g + ")"; }
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
        return res.end(t);
      }
      return paginaRegistro(res);
    }
    if (url.pathname === "/" ) { res.writeHead(302, { Location: "/pc.html" }); return res.end(); }
    if (url.pathname.startsWith("/lib/")) return serviFile(res, path.join(LIB, path.basename(url.pathname)));
    if (url.pathname.startsWith("/programma/")) return serviProgramma(res, decodeURIComponent(url.pathname.slice("/programma/".length)));
    const pagina = path.join(PAGINE, path.basename(url.pathname));
    if (/\.html$/.test(pagina) && fs.existsSync(pagina)) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(adattaPagina(fs.readFileSync(pagina, "utf8")));
    }
    return json(res, 404, { message: "non trovato" });
  } catch (e) {
    if (e instanceof SyntaxError) { e.stato = 400; e.code = "PGRST102"; e.message = "corpo della richiesta non valido"; }
    if (!e.stato) console.error("errore", req.method, url.pathname, e);
    if (!res.headersSent) json(res, e.stato || 500, { code: e.code || "500", message: e.message, details: null, hint: null });
    else res.end();
  }
});
// il tempo reale di Supabase non c'è: la richiesta di collegamento si chiude e pc.html usa il controllo periodico
server.on("upgrade", (req, socket) => socket.destroy());

function indirizzi() {
  const out = [];
  for (const lista of Object.values(os.networkInterfaces())) for (const a of lista || [])
    if (a.family === "IPv4" && !a.internal) out.push(a.address);
  return out;
}

/* Le pagine si aspettano (al massimo 6 secondi) perché pc.html si apre subito dopo.
   Il cloud (sedi, mascherine, loghi) invece NON blocca più l'avvio: si scarica mentre il PC
   centrale e' gia' acceso, come fa comunque ogni 2 minuti durante il servizio. Prima si
   aspettava tutto e con la linea lenta la finestra nera restava ferma quasi un minuto. */
if (process.env.FAY_TEST !== "1") await aggiornaPagine();
function cloudInSottofondo() {
  if (process.env.FAY_TEST === "1" && !process.env.FAY_CLOUD_URL) return;
  if (!cloudAuto()) {
    console.log("  · Cloud automatico SPENTO: niente sedi dal cloud. Il report sale lo stesso; le foto solo per le sedi con «Carica le foto sul cloud»");
    return prepariSpecchio();
  }
  scaricaDalCloud()
    .catch(e => console.log("  · cloud: sedi non aggiornate (" + (e && e.message || e) + ")"))
    .then(prepariSpecchio);
}
server.listen(PORTA, "0.0.0.0", () => {
  avviaRegistro();
  avviaRegistroCloud();
  cloudInSottofondo();
  avviaVolti();
  console.log("");
  console.log("  FAY LIVE — PC CENTRALE acceso");
  console.log(`  Su questo PC:   http://localhost:${PORTA}/pc.html`);
  for (const ip of indirizzi()) console.log(`  Dalle postazioni: http://${ip}:${PORTA}/pc.html`);
  console.log(`  Dati e foto in: ${DATI}`);
  console.log(`  Originali leggibili (sede, giorno, rullo, codice): ${ARCHIVIO}`);
  { const gb = discoLiberoGB(); if (gb !== null) console.log(`  Spazio libero sul disco: ${gb} GB`); }
  console.log("  Non chiudere questa finestra finché si lavora.");
  console.log("");
  setTimeout(riordinaArchivio, 3000);
  setInterval(riordinaArchivio, 10 * 60 * 1000);
  // apre da solo la pagina su questo PC
  // (non quando parte dall'icona: lì apre già il Chrome con la stampa diretta, niente doppia pagina)
  if (process.platform === "win32" && process.env.FAY_TEST !== "1" && process.env.FAY_NO_APRI !== "1") exec(`start "" "http://localhost:${PORTA}/pc.html"`);
});
server.on("error", e => {
  if (e.code === "EADDRINUSE") console.log(`\n  ⚠ Il PC centrale è GIÀ acceso (porta ${PORTA} occupata): chiudi l'altra finestra nera e riprova.\n`);
  else console.log("\n  ⚠ Errore di avvio:", e.message, "\n");
});
