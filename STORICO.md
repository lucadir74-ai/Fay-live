# Fay Live – storico delle versioni

## Come funziona

- Ogni **Commit + Push** (GitHub Desktop o lavori dal telefono) è già una versione salvata: niente si perde.
- Quando una versione è **provata sul PC vero** e va bene, si segna come *funzionante*:
  `.\strumenti\versioni.ps1 -Segna -Note "cosa è stato provato"` → poi **Push origin**.
  Le versioni segnate sono scritte in `strumenti\funzionanti.txt` (si può anche aggiungere una riga a mano, anche dal telefono su GitHub).
- Il numero in basso a destra in Fay Live (`const VERSIONE` in pc.html) dice quale versione è caricata.
  Va alzato a ogni consegna, anche dal telefono.

## Se qualcosa si rompe

**Dal PC di casa**

1. Doppio clic su `strumenti\Torna all'ultima funzionante.bat` (oppure `versioni.ps1 -Torna -A <nome>` per sceglierne un'altra).
2. GitHub Desktop → **Push origin**.
3. Dopo circa un minuto riavvia il PC centrale (riscarica pc.html da Vercel).

Non si cancella niente: il ritorno è una versione nuova. Le modifiche tolte restano nello storico e si possono riprendere.
La cartella `programma` (server, rete) non viene toccata: per quella ogni portatile ha già *Torna alla versione di prima.bat*.

**Dal telefono, in emergenza**

- **Vercel** (fay-live) → *Deployments* → la pubblicazione che funzionava → menu ⋯ → **Instant Rollback**.
  È immediato, ma vale finché non arriva il Push successivo: poi bisogna sistemare anche su GitHub.
- **GitHub** → *Pull requests* → *Closed* → la modifica che ha rotto → tasto **Revert** → unisci la nuova richiesta.

Elenco delle versioni e dei segnalibri: doppio clic su `strumenti\Storico versioni.bat`.

---

## Diario

### 29 nov 2026 (5) – da pubblicare
- **Caselle:** Chrome non apre più la tendina bianca dei suggerimenti (sigla, sede, email…) che copriva i tasti. Anche su tablet e vetrina.
- **Copie:** i tasti 1-5 scelgono solo il numero; la stampa parte con "Stampa N" o con Invio (prima un clic sul numero stampava subito).
- Queste due correzioni erano state fatte dal telefono ma non erano mai entrate nella versione pubblicata.

### 29 nov 2026 (4) – ✅ funzionante (con alcuni problemi da sistemare) – segnalibro `funzionante-2026-11-29`
- **Monitor cliente:** le frecce non si incastrano più sul PC centrale (#11).
- **Importa cartella:** la cartella ricordata non blocca più l'import (#9); se Chrome rifiuta la scelta della cartella si chiede un clic nuovo (#6).
- **Import:** l'errore si legge dentro la finestra Importa (#5); traccia dei passi nella Console, righe `[import]` (#8).
- Numero di versione in basso, per vedere se il PC ha preso la correzione (#7).

### 28 nov 2026
- **Stampa:** non apre più la finestra del QR di fine vendita (#1).
- **Import:** le foto non salvate in archivio non passano più in silenzio (#2); una foto è "completa" solo se l'originale è davvero in archivio (#4).
- **Barra rulli:** frecce ai lati al posto della barra di scorrimento (#3).

### Problemi ancora aperti
- (da scrivere: quelli visti oggi sulla versione (4))
