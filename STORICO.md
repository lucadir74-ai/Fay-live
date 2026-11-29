# Fay Live â€“ storico delle versioni

## Come funziona

- Ogni **Commit + Push** (GitHub Desktop o lavori dal telefono) Ã¨ giÃ  una versione salvata: niente si perde.
- Quando una versione Ã¨ **provata sul PC vero** e va bene, si segna come *funzionante*:
  doppio clic su `strumenti\Segna come funzionante.bat` (chiede cosa hai provato e conferma S/N),
  oppure `.\strumenti\versioni.ps1 -Segna -Note "cosa Ã¨ stato provato"` â†’ poi **Push origin**.
  Si segna solo una versione giÃ  pubblicata: se ci sono modifiche non ancora passate col Push, il file lo dice e non segna niente.
  Le versioni segnate sono scritte in `strumenti\funzionanti.txt` (si puÃ² anche aggiungere una riga a mano, anche dal telefono su GitHub).
- Il numero in basso a destra in Fay Live (`const VERSIONE` in pc.html) dice quale versione Ã¨ caricata.
  Va alzato a ogni consegna, anche dal telefono.

## Se qualcosa si rompe

**Dal PC di casa**

1. Doppio clic su `strumenti\Torna all'ultima funzionante.bat` (oppure `versioni.ps1 -Torna -A <nome>` per sceglierne un'altra).
2. GitHub Desktop â†’ **Push origin**.
3. Dopo circa un minuto riavvia il PC centrale (riscarica pc.html da Vercel).

Non si cancella niente: il ritorno Ã¨ una versione nuova. Le modifiche tolte restano nello storico e si possono riprendere.
La cartella `programma` (server, rete) non viene toccata: per quella ogni portatile ha giÃ  *Torna alla versione di prima.bat*.

**Dal telefono, in emergenza**

- **Vercel** (fay-live) â†’ *Deployments* â†’ la pubblicazione che funzionava â†’ menu â‹¯ â†’ **Instant Rollback**.
  Ãˆ immediato, ma vale finchÃ© non arriva il Push successivo: poi bisogna sistemare anche su GitHub.
- **GitHub** â†’ *Pull requests* â†’ *Closed* â†’ la modifica che ha rotto â†’ tasto **Revert** â†’ unisci la nuova richiesta.

Elenco delle versioni e dei segnalibri: doppio clic su `strumenti\Storico versioni.bat`.

---

## Diario

### 29 nov 2026 (15) + report da telefono â€“ da provare
- **Turno sotto gli incassi**, una persona per riga (casella su piÃ¹ righe; i nomi scritti prima con la virgola si dividono da soli). Ordine ovunque: incasso, quota Frame, turno.
- **Omaggi alla Frame a 1,00 â‚¬** (prima avevo messo 1,50 come le vendute): quota Frame = stampe vendute Ã— 1,50 â‚¬ + omaggi Ã— 1,00 â‚¬, piÃ¹ IVA 22 %. Il prezzo dell'omaggio Ã¨ una voce nuova nelle Impostazioni.
- Provato: 26 vendute e 3 omaggi â†’ Frame 39,00 + 3,00 = 42,00 + IVA 9,24 = 51,24 â‚¬; PC, PDF e telefono.
- **Turno proposto:** in una giornata nuova la casella si riempie con l'ultimo turno della stessa sede, gialla, con "Come l'ultima giornata (data): se Ã¨ cambiato correggi, se va bene conferma" e il tasto **Conferma turno**. Si salva solo confermando o correggendo (scrivere solo la cassa non lo salva). FinchÃ© non Ã¨ confermato, PDF, WhatsApp e CSV scrivono "come l'ultima giornata, non confermato"; il report da telefono mostra solo i turni confermati. Provato: proposta, cassa senza turno, conferma, correzione.

### 29 nov 2026 (14) + report da telefono 29 nov
- **Turno e incasso nel Report giornata**, solo per le sedi che lo accendono: Impostazioni â†’ "Report giornata: turno e incasso" (spento di partenza; prezzo stampa 6 â‚¬, quota Frame 1,50 â‚¬ senza IVA, IVA 22 %, modificabili).
  - Si scrivono a mano: chi era in turno (nome e cognome) e, se si vuole, la cassa vera.
  - Si calcolano: **incasso** = stampe vendute (stampe âˆ’ omaggi âˆ’ scarti, i file no) Ã— 6 â‚¬, con la differenza dalla cassa vera; **quota Frame** = (stampe vendute + omaggi) Ã— 1,50 â‚¬ + IVA 22 %.
  - Compaiono nel Report giornata del PC, nel PDF, nel messaggio WhatsApp, nel CSV e nel report da telefono (sola lettura).
  - Turno e cassa si salvano come riga "~giornata" dell'attivitÃ  della giornata (l'ultima vince): funzionano anche senza linea e sul PC centrale.
- Provato con una sede finta: 2 rulli (20 stampe, 2 omaggi, 1 scarto; 10 stampe, 1 omaggio) â†’ 26 vendute, incasso 156,00 â‚¬, cassa 150 â†’ differenza âˆ’6,00 â‚¬; Frame 29 Ã— 1,50 = 43,50 + IVA 9,57 = 53,07 â‚¬. Con l'interruttore spento non compare niente.

### 29 nov 2026 (13) â€“ da provare
- **Due icone diverse nella barra:** Fay Live aperto ha l'otturatore **con un pallino verde** ("acceso"); il collegamento per aprirlo resta l'otturatore normale. Cambia solo l'icona della pagina. Provato con una finestra di prova: si vede.

### 29 nov 2026 (12) + programma 29 nov 2026 n.5 â€“ âœ… provato su questo PC (Fay Live come app, icona sua)
- **Fay Live come app di Chrome:** si apre in una finestra senza schede nÃ© barra degli indirizzi, a tutto schermo, con **la sua icona** (l'otturatore di faylive.ico) nella barra di Windows. Prima c'erano due icone di Chrome uguali, Fay Live e il Chrome normale del PC. Il monitor cliente finisce sotto la stessa icona di Fay Live.
- La pagina (12) aggiunge solo l'icona; il cambio vero Ã¨ nel programma n.5 (come si apre Chrome). Provato su questo PC con una finestra di prova: icona a otturatore, separata da Chrome.

### 29 nov 2026 (11) â€“ da provare
- **La casella di ricerca non lampeggia piÃ¹** quando si selezionano le foto: il clic su una foto le toglieva il cursore per un attimo (bordo giallo spento) e subito glielo ridava. Ora il clic nella griglia non sposta il cursore. Provato con un clic vero: selezione, doppio clic per aprire la foto in grande e cursore sempre nella casella.

### Programma 29 nov 2026 n.4 â€“ da provare
- **Niente piÃ¹ "Ripristinare le pagine?"** riaprendo Fay Live: la chiusura con la finestra del PC centrale chiude Chrome per forza, e Chrome alla riapertura lo segnalava. Ora, prima di aprire Chrome, Fay Live segna nelle sue impostazioni che si Ã¨ chiuso bene (insieme a "dimentica l'ultima stampante", che c'era giÃ ). Provato su una copia delle impostazioni.

### 29 nov 2026 (10) â€“ da provare
- **Foto stampate escono dalla selezione** anche quando la stampa parte dalla foto aperta in grande o dall'anteprima stampa (dalla barra di selezione e dalla vista insieme succedeva giÃ ). Le altre foto selezionate restano. Solo se la stampa parte davvero: annullando non cambia niente.

### Programma 29 nov 2026 n.3 â€“ âœ… provato su questo PC (29 nov, 18:04)
- Chiusa la finestra nera: prima si chiude il monitor cliente, la pagina mostra per qualche secondo la fascia rossa "FERMO", poi si chiude anche lei (chiusura forzata dopo 8 s, in tutto circa 10 s).
- **Chiudere Fay Live con una finestra sola:** chiudendo la finestra nera si dovevano chiudere da soli anche Chrome e il monitor cliente (dal 16 nov), ma non succedeva mai. Il controllore che deve chiudere Chrome sbagliava a contare: con un solo Chrome di Fay Live acceso (cioÃ¨ sempre) il conteggio era vuoto, concludeva "niente da chiudere" e finiva in 1 secondo. Corretto e provato: il Chrome rimasto aperto si Ã¨ chiuso in 1 secondo. Se Chrome non risponde, dopo 8 secondi (prima 15) viene chiuso per forza.
- La n.2 dava la colpa al Terminale di Windows 11 e faceva lanciare il controllore da Windows (WMI): ipotesi sbagliata, tolta nella n.3.

### 29 nov 2026 (9) â€“ da provare
- **Monitor cliente dopo un F5:** prima, se si ricaricava la pagina, la finestra del monitor restava aperta con le ultime foto ma la pagina diceva "Monitor cliente chiuso" e la TV restava ferma per sempre (visto anche all'evento). Ora la finestra del monitor si fa ritrovare: appena la giornata Ã¨ caricata la pagina la riprende e fa ripartire lo slideshow ("Monitor cliente ritrovato"). Vale per i monitor aperti dalla (9) in poi; uno aperto con una versione vecchia va chiuso a mano una volta.
- Il monitor mostra le foto affiancate **del momento in cui le mandi**: se poi cambi la selezione, va ripremuto "Mostra sul monitor" (scelta rimasta com'era).

### 29 nov 2026 (8)
- **Tasto "-" nella griglia:** non scrive piÃ¹ il trattino nella casella della ricerca (con il trattino dentro i tasti dopo non comandavano piÃ¹). Se nessuna foto Ã¨ evidenziata con le frecce ma ci sono foto selezionate, manda sul monitor quelle selezionate (prima non faceva niente). Con una foto evidenziata manda quella, come prima. Scrivere un codice come "A-012" nella casella funziona come prima.

### 29 nov 2026 (7) â€“ da provare all'evento
- **Finestra di stampa:** non resta piÃ¹ bianca. Scrive "Preparo la stampaâ€¦ foto 1 di 3 (AF-091)". Se un originale non arriva entro 30 s si ferma e lo dice in rosso: non stampa niente a metÃ  e non conta la stampa. Consiglio scritto nella finestra: chiudi e riprova, prima F5 se c'Ã¨ la fascia arancione o rossa.
- La scritta sparisce prima della stampa, quindi non finisce sulla carta. Provato: con l'originale che non arriva compare l'avviso dopo 30 s; con 2 foto (una da 2 copie) escono 3 fogli puliti.

### 29 nov 2026 (6) + programma 29 nov 2026 n.1
- **Spia del PC centrale:** se il programma Ã¨ acceso ma la pagina ha la fila di Chrome piena, la fascia Ã¨ **arancione** e dice "PC centrale acceso â€” pagina in attesa" (consiglio: F5 se dura piÃ¹ di un minuto). La fascia rossa "FERMO" compare solo se il programma Ã¨ davvero spento. Il trucco: la domanda si rifÃ  con l'altro nome dello stesso PC (127.0.0.1), che per Chrome Ã¨ un'altra fila.
- **Finestra nera (programma):** scrive ogni richiesta che dura piÃ¹ di 15 s (â³), e quando finisce (âœ“) o viene abbandonata (âœ—). Se il blocco ricapita, lÃ¬ c'Ã¨ scritto cosa l'ha causato.
- Provato su una copia di prova: con 8 richieste appese ne arrivano al programma solo 6 (limite di Chrome confermato). La pagina vecchia avrebbe detto "FERMO", questa dice "in attesa", torna normale appena la fila si libera e diventa rossa se il programma si spegne.
- Il programma si aggiorna da solo sui portatili al primo avvio con internet.

### 29 nov 2026 (5)
- **Caselle:** Chrome non apre piÃ¹ la tendina bianca dei suggerimenti (sigla, sede, emailâ€¦) che copriva i tasti. Anche su tablet e vetrina.
- **Copie:** i tasti 1-5 scelgono solo il numero; la stampa parte con "Stampa N" o con Invio (prima un clic sul numero stampava subito).
- Queste due correzioni erano state fatte dal telefono ma non erano mai entrate nella versione pubblicata.

### 29 nov 2026 (4) â€“ âœ… funzionante (con alcuni problemi da sistemare) â€“ segnalibro `funzionante-2026-11-29`
- **Monitor cliente:** le frecce non si incastrano piÃ¹ sul PC centrale (#11).
- **Importa cartella:** la cartella ricordata non blocca piÃ¹ l'import (#9); se Chrome rifiuta la scelta della cartella si chiede un clic nuovo (#6).
- **Import:** l'errore si legge dentro la finestra Importa (#5); traccia dei passi nella Console, righe `[import]` (#8).
- Numero di versione in basso, per vedere se il PC ha preso la correzione (#7).

### 28 nov 2026
- **Stampa:** non apre piÃ¹ la finestra del QR di fine vendita (#1).
- **Import:** le foto non salvate in archivio non passano piÃ¹ in silenzio (#2); una foto Ã¨ "completa" solo se l'originale Ã¨ davvero in archivio (#4).
- **Barra rulli:** frecce ai lati al posto della barra di scorrimento (#3).

### Problemi ancora aperti
- **29 nov, evento, circa 16:30 â€“ PC centrale "FERMO" ma acceso.** Sulla pagina del centrale c'erano la fascia rossa "Il programma del PC centrale si Ã¨ fermato" e "PC centrale FERMO". L'import era fermo a "salvataggio 2/26" e la finestra di stampa restava bianca (about:blank). La finestra nera perÃ² era aperta e continuava a scrivere (16:34). Riaprendo Fay Live risultava "giÃ  acceso".
  Ipotesi: il programma era vivo ma le richieste della pagina restavano appese e intasavano il collegamento. Chrome tiene al massimo 6 richieste insieme verso lo stesso indirizzo, e lo stato, la stampa e l'import aspettavano tutti in coda. La causa precisa non Ã¨ ancora trovata.
- **Il centrale all'evento girava con la versione (2).** Senza internet all'avvio usa la copia salvata di pc.html ("sito non raggiungibile, uso la copia salvata"). Le correzioni (3), (4) e (5) arrivano solo riavviandolo con internet.
