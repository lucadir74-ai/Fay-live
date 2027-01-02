# Fay Live – storico delle versioni

## Come funziona

- Ogni **Commit + Push** (GitHub Desktop o lavori dal telefono) è già una versione salvata: niente si perde.
- Quando una versione è **provata sul PC vero** e va bene, si segna come *funzionante*:
  doppio clic su `strumenti\Segna come funzionante.bat` (chiede cosa hai provato e conferma S/N),
  oppure `.\strumenti\versioni.ps1 -Segna -Note "cosa è stato provato"` → poi **Push origin**.
  Si segna solo una versione già pubblicata: se ci sono modifiche non ancora passate col Push, il file lo dice e non segna niente.
  Le versioni segnate sono scritte in `strumenti\funzionanti.txt` (si può anche aggiungere una riga a mano, anche dal telefono su GitHub).
- Il numero in basso a sinistra in Fay Live (scritta "Versione:") (`const VERSIONE` in pc.html) dice quale versione è caricata.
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

### 2 gen 2027 – pagina 2 gen 2027 (1) – la finestra delle copie dice quante foto stai stampando – da provare

- Dal Christmas: a volte escono foto non richieste. Nel codice non c'è un modo per stampare foto non selezionate; la causa più probabile è questa: si sceglie un gruppo, si stampa una foto sola da quella aperta, **le altre restano selezionate** ed escono con la stampa dopo.
- La finestra delle copie ora dice in grande **«Stai stampando 4 foto»**, in arancione quando sono più di una. Con una foto sola resta tranquilla.
- Le foto **già selezionate prima dell'ultima stampa** fatta da quel PC hanno il bordo arancione. La **✕** su una miniatura la toglie da quella stampa; se poi si annulla, la selezione resta com'era.
- Il tasto dice «Stampa 4 foto» oppure «Stampa 4 foto × 2 copie = 8 fogli». Prima diceva «Stampa 1» anche con 4 foto: era il numero delle copie.
- Le miniature si vedono tutte (prima oltre 10 compariva «+N»): se sono tante il riquadro scorre. Invio, Esc, numeri e tasto L come prima.
- Nel registro delle stampe, se si usa la ✕, c'è «tolte dalla finestra: …».
- Provato in un centrale di prova con foto e stampante finte, compreso il caso del 1° gennaio e lo schermo basso dei portatili. Non provato su una stampante vera. Nessun file di `programma` toccato.

### 30 dic 2026 – pagina 30 dic 2026 (1) – occhi rossi: pennello piccolo, niente macchia sulla pelle, zoom che si sposta – da provare

- Segnalato da Ersilia: il pennello più piccolo era ancora più grande dell'occhio, prendeva il rosa della pelle e lasciava la macchia; ingrandendo, il viso finiva fuori dallo schermo e non ci si poteva spostare.
- **Pelle:** Fay Live guarda quanto è rossa la pelle lì intorno e corregge solo quello che è più rosso. Anche col pennello troppo grande la pelle resta com'è.
- **Pennello:** negli occhi rossi scende fino a 3 (prima 10) e parte da 14. Un **cerchio** sotto il mouse mostra quanto è grande. Occhi rossi e Ritocco ricordano ognuno la propria misura.
- **Zoom:** la rotella ingrandisce dove sta il mouse, fino a 12 volte (prima 6). La foto ingrandita si sposta **trascinandola** (occhi rossi) o con le **frecce**; nel Ritocco frecce o Maiusc + trascina. Negli occhi rossi la correzione parte quando si rilascia il tasto senza aver trascinato.
- **Foto tagliate:** Ritocco e Occhi rossi lavoravano in un punto diverso da quello toccato. Corretto.
- Provato in Chrome con visi disegnati (pelle chiara, arrossata, scura, foto sgranata), pagina vecchia e nuova a confronto. Non provato su foto vere. Nessun file di `programma` toccato.

### 28 dic 2026 – pagina 28 dic 2026 (2) – freccette ai lati del cursore del bordo – da provare

- Impostazioni della sede (⚙), «Cornice bianca in stampa»: ai due lati del cursore ci sono le **freccette ◀ ▶**, che cambiano il bordo di mezzo punto a ogni clic (da 0 a 6%). Il cursore funziona come prima.
- Le stampe non cambiano: il bordo è calcolato come prima. Nessun file di `programma` toccato.

### 28 dic 2026 – pagina 28 dic 2026 (1) – il cursore del bordo mostra il valore – da provare

- Impostazioni della sede (⚙), «Cornice bianca in stampa»: accanto a «Bordo» ora si legge il **valore del cursore** (es. 2,5%), che cambia mentre lo si muove. Togliendo la spunta si legge «spento».
- Le stampe non cambiano: il bordo è calcolato come prima. Nessun file di `programma` toccato.

### 25 dic 2026 – pagina 25 dic 2026 (1) – lo slideshow riprende da dove era – da provare

- **Dopo una foto mandata sul monitor lo slideshow ripartiva sempre dalla prima schermata, e chi lo stava guardando ricominciava da capo.** Ora riprende dalla schermata a cui era arrivato, comunque ci si torni (Invio, Esc, «+», chiusura della foto, clic sulla scritta in basso, stampa dalla foto aperta), anche se nel frattempo sono entrate foto nuove.
- Riparte dall'inizio solo con «Riavvia slideshow» / «Trasmetti rullo», riaprendo il monitor, dopo un F5 o cambiando giornata.
- La stampa non comanda il monitor: le foto affiancate restano finché non si preme Invio o Esc (scelta dell'utente: monitor indipendente dal PC).
- **Annullando una stampa dalla barra o dalla vista insieme le foto si deselezionavano lo stesso.** Ora restano selezionate, anche se la stampa si ferma per un errore.
- Provato in Chrome con foto e stampante finte, pagina vecchia e nuova a confronto.

### 22 dic 2026 (3) - solo report.html – da provare

- Il **turno** si può scrivere e correggere anche dalla pagina report (tasto «✎ Modifica turno» sotto Incasso), solo dal sito e solo per le sedi con i conti accesi. La cassa resta solo in Fay Live. Aggiunge una riga «~giornata» con da:«report»; non cancella niente.
- Se dopo il PC salva solo la cassa, il turno scritto dal report resta. Se il PC scrive dei nomi, valgono i suoi.

### 22 dic 2026 (2) - solo report.html

- In «€ Totali» il tasto PDF ora si chiama **«PDF totale»** (è lo stesso documento da data a data di prima) e c'è anche **«⇩ Documento unico»**: i report di tutti i giorni fra «dal» e «al», uno dopo l'altro in un solo PDF.

### 22 dic 2026 (1) - solo report.html

- Nuovo tasto **«⇩ Report separati»**: un PDF per ogni report, in un solo .zip. Con «Tutte le sedi» e una data: uno per sede. In «€ Totali»: uno per ogni giorno fra «dal» e «al». Le giornate senza rulli non ci sono; se una lettura non riesce non scarica niente e lo dice.
- Casella della data: cambiando data in fretta potevano restare i numeri di un altro giorno; ora no. La data scelta resta cambiando sede, con ↻ e tornando dai totali. Sul telefono si legge intera.
- Totali: «al» non resta più fermo all'ultimo giorno della sede guardata prima; se «dal» supera «al» le due caselle si allineano.

### 19 dic 2026 – pagina 19 dic 2026 (3) – vista insieme: la foto stampata diventa verde subito – da provare

- **Dalla vista insieme, aprendo una foto in grande e stampandola, il codice nella vista insieme restava senza il verde di «stampata»; si vedeva solo chiudendo la vista.** Il colore veniva deciso solo all'apertura della vista.
- Ora il colore del codice (verde stampata, azzurro esportata) si aggiorna da solo, anche per stampe fatte da un'altra postazione.
- Corretti anche due difetti vicini: una foto stampata esce dalla selezione (regola del 29 nov) ma resta nella vista insieme; **toccandola si apriva un'altra foto** (la prima del gruppo) e la sua **X la rimetteva nella selezione**. Ora si apre quella giusta e la X la toglie dalla vista.
- I tasti Stampa, Esporta e Invia della vista insieme lavorano come prima sulla selezione, cioè sulle foto non ancora stampate.
- Provato con un centrale di prova: tre foto, vista insieme, A-002 aperta e stampata. Prima: A-002 senza verde, il tocco apriva A-001, la X la rimetteva in selezione. Ora: A-002 verde subito, il tocco apre A-002, la X la toglie.

### 19 dic 2026 – pagina 19 dic 2026 (2) – correzione occhi rossi – da provare

- Nuovo tasto **👁 Occhi rossi**, nella foto aperta: nel menu accanto a «Ritocco (pennello)» e nel pannello luce e colore accanto a «Ritocco».
- Si **tocca al centro dell'occhio rosso**: Fay Live prende solo la macchia rossa attaccata al punto toccato, dentro il cerchio del pennello, e toglie il rosso lasciando il riflesso e l'iride. Poi l'altro occhio, poi **Fine**. **Annulla** toglie l'ultimo tocco.
- Toccando dove non c'è rosso non succede niente e compare l'avviso. Per i visi piccoli: Zoom, o pennello più piccolo.
- Nessuna correzione automatica su tutta la foto: cuffie, costumi e labbra rosse verrebbero scuriti.
- Usa lo stesso strato del ritocco: vale in stampa (sull'originale), in miniatura e sul monitor cliente; si toglie con «Ripristina originale».
- Provato con un centrale di prova su una foto con due occhi rossi, una cuffia rossa e labbra rosse: pupille diventate scure, riflesso, iride, cuffia, labbra e pelle invariati; tocco sulla pelle senza effetto; Annulla riporta il rosso; il Ritocco normale funziona come prima.

### 19 dic 2026 – pagina 19 dic 2026 (1) – a Kolbe una postazione mostrava in griglia le foto della Romanina – da provare

- **A Kolbe, su una postazione (non sul centrale), cercando un codice si vedeva in anteprima la foto con lo stesso codice della Romanina di domenica 13.**
- Causa: ogni postazione tiene sul suo disco una copia delle anteprime, per non riscaricarle. Il nome della copia era «giornata aperta ADESSO + codice», deciso solo DOPO che l'immagine era arrivata dal centrale. Se mentre le anteprime della Romanina stavano arrivando si passava a Kolbe (es. portatile riaperto ancora sulla Romanina di domenica), le foto della Romanina venivano salvate col nome di Kolbe A-001, A-002… Da lì quella postazione le mostrava sempre, anche ricaricando la pagina. Il centrale non lo faceva perché non aveva cambiato giornata in quel modo.
- **Correzione 1:** la copia sul disco porta il nome della giornata DELLA FOTO, fissato quando la foto nasce, mai quella aperta in quel momento.
- **Correzione 2:** se si cambia sede o giornata mentre si sta leggendo (apertura della giornata o controllo «foto nuove» ogni 15 s), quello che arriva dopo viene buttato e non entra nella griglia nuova.
- **Correzione 3:** la memoria delle anteprime vecchia viene cancellata una volta, da sola, su ogni PC: può contenere copie sbagliate. Le anteprime si riprendono dal centrale via cavo (qualche secondo in più alla prima apertura).
- La foto aperta in grande, la stampa e gli originali non erano toccati (usano altri percorsi): sbagliava l'anteprima piccola, che è però quella su cui si sceglie.
- Provato con un centrale di prova, Romanina 13/12 (foto rosse) e Kolbe oggi (foto blu) con gli stessi codici, immagini della Romanina rallentate e cambio sede a metà: con la versione di prima Kolbe A-001…A-003 erano rosse anche dopo il ricarico; con questa sono blu. Una postazione già «sporcata» dalla versione vecchia torna giusta appena prende questa.

### 13 dic 2026 – pagina 13 dic 2026 (3) – zoom col touchpad sulla foto aperta – da provare

- **Sulla foto aperta in grande non si poteva ingrandire** (solo dentro Ritocco), e alle postazioni non si usa il mouse.
- Ora, col touchpad del portatile: **due dita che si allargano** ingrandiscono nel punto dove sono le dita (fino a 6 volte), **due dita che si stringono** rimpiccioliscono, **due dita che scorrono** spostano la foto ingrandita.
- **Un tocco** sulla foto ingrandita la rimette intera (non chiude); un tocco sulla foto intera la chiude, come prima. Passando a un'altra foto si riparte intera.
- Cambia solo cosa vedi sul PC: monitor cliente, stampa, taglio e ritocco non cambiano (entrando in taglio o ritocco la foto torna intera; il ritocco ha già il suo zoom).
- Prima il pizzico sul touchpad ingrandiva tutta la pagina di Fay Live: con la foto aperta ora ingrandisce solo la foto.
- Provato in Chrome simulando il touchpad: ingrandisce, si sposta senza uscire dallo schermo, il tocco la rimette intera, la foto dopo parte intera, a foto intera il tocco chiude.

### 13 dic 2026 – pagina 13 dic 2026 (2) – togliendo una foto dalla vista insieme sparisce anche dal monitor – da provare

- **Mandate sul monitor le foto della vista insieme, togliendone una con la X il cliente continuava a vederla sul monitor.** Prima bisognava ripremere «Mostra sul monitor».
- Ora la foto tolta sparisce anche dal monitor e le altre si ridispongono da sole. Tolta l'ultima, il monitor torna allo slideshow.
- Non aggiunge mai foto al monitor: se il monitor mostra lo slideshow o un altro gruppo senza quella foto, non cambia niente. Togliere la selezione dalla griglia (non dalla vista insieme) resta come prima.
- Provato in Chrome con un monitor finto: 3 foto → tolta la seconda → sul monitor restano la prima e la terza (anche la scritta in basso si aggiorna) → tolte le altre → slideshow.

### 13 dic 2026 – pagina 13 dic 2026 (1) – foto aperta: mai la vecchia al posto della nuova, e il registro dice cosa faceva la pagina – da provare

- **Alla Romanina (FayA5, ore 12:03) aprendo una foto restava sullo schermo per circa 15 s quella aperta prima, con in alto il codice della nuova, poi per qualche secondo era sgranata. Alle 12:08 è stata chiusa la finestra nera e riaperto Fay Live: si è sistemato.**
- Dal registro: il programma (finestra nera) rispondeva bene, nessuna riga LENTO o BLOCCATO. Era la PAGINA in Chrome a essere occupata: 47 s su 60 nell'ultimo minuto, fino a 7,7 s di fila, con 537 foto. Il registro però non diceva perché.
- **Correzione 1:** aprendo una foto, se la nuova non è ancora pronta dopo 0,15 s la vecchia si spegne e compare «Carico C-xxx…». Scorrendo con le frecce non lampeggia. Cambia solo cosa si vede: stampa e dati usano sempre la foto scelta.
- **Correzione 2:** l'avviso «pagina in attesa» nel registro (e nella pagina di assistenza) porta anche: memoria usata dalla pagina, da quanti minuti è aperta, import in corso, foto grandi in memoria, code delle anteprime e delle scritture, monitor cliente e visualizzatore aperti. Solo lettura: non cambia niente.
- Se ricapita: sul centrale premere **F5** sulla pagina, senza chiudere la finestra nera (chiudendola le postazioni restano scollegate per qualche secondo). Si perdono solo correzioni di luce o ritocchi non ancora stampati, come col riavvio.
- Provato con un centrale di prova: con la pagina rallentata apposta la foto vecchia si spegne, la scritta dice il codice giusto e poi compare la foto nuova; le nuove voci del registro escono tutte.

### 12 dic 2026 – programma 12 dic 2026 n.3 – l'avviso del rullo doppio dice la sede – da pushare

- **LAPTOP-20L2IMB1 avvisava «Rullo A del 2026-12-05: sul cloud c'è già un rullo A fatto da un'altra parte» senza dire la sede: sembrava il Christmas, invece era la sede «prova».**
- Ora l'avviso dice anche la sede: «Rullo A (sede «prova», 2026-12-05): …». Cambia solo il testo dell'avviso; cosa si manda e cosa si blocca resta uguale.
- Provato con un centrale di prova e un cloud finto che ha già un rullo A: l'avviso esce col nome della sede, nella pagina di stato e nella finestra nera.

### 12 dic 2026 – pagina 12 dic 2026 (2) – la fascia rossa "SENZA ORIGINALE" si può chiudere – da pushare

- **Durante l'evento una foto (F-171) aveva il file rovinato sulla scheda: non si copiava, "Riprova adesso" non serviva e la fascia rossa restava per sempre.**
- Nella finestra che si apre cliccando la fascia c'è ora il tasto **Lascia perdere (file rovinato)**: chiede conferma, chiude la fascia, la foto resta in griglia solo come anteprima (niente stampa né alta qualità). La scelta viene scritta nel registro.

### 12 dic 2026 – programma 12 dic 2026 n.2 – il centrale dichiara la sede giusta all'assistenza – da pushare

- **Un PC con due giornate nella stessa data (es. «prova» e «amendola 12/12») si presentava nella pagina di assistenza con la prima trovata: LAPTOP-K9J5IGIT stampava ad amendola ma compariva sotto «prova».**
- Ora fra le giornate dell'ultima data vince quella su cui si è lavorato per ultimo: foto importate, rulli creati, stampe e altre azioni. Cambia solo il nome mostrato nell'assistenza, non i dati.
- Provato con un centrale di prova e un cloud finto: rullo, foto o stampa su una giornata la fanno diventare quella dichiarata; una giornata di un altro giorno non conta. Con 200.000 azioni il calcolo dura 13 millesimi, una volta al minuto.
- Vale solo dopo che il PC ha preso l'aggiornamento. Il nome resta quello scelto dai ragazzi per la sede.

### 12 dic 2026 – assistenza – selettore della sede – da pushare

- **Con tanti PC centrali la pagina di assistenza mostrava troppe schede e non si trovava quella giusta.**
- Ora in alto c'è «Sede:»: scegli la sede e compaiono solo i PC di quella sede. In cima le sedi con un PC acceso (pallino ●), con quanti PC e quanti accesi. «Tutte le sedi» mostra tutto come prima. La scelta si ricorda alla prossima apertura.
- La sede di un PC è quella che il centrale ha aperta in quel momento: se nello stesso giorno ha più giornate (es. «prova» e un'altra), può comparire sotto «prova».

### 12 dic 2026 – pagina 12 dic 2026 (1) – omaggi e scarti si vedono e si cambiano dalla finestra – da provare

- **Un omaggio o uno scarto segnato per sbaglio si toglieva solo con «Annulla» nei pochi secondi del messaggio, oppure a fine serata dal Report giornata.**
- Ora selezioni una foto e premi 🎁 Omaggio o 🗑 Scarto: la finestra mostra «Rullo A» con il numero già segnato (lo stesso del Report giornata) e i tasti − e +. Cambi il numero e premi «Salva». Il messaggio dice «Scarti: rullo A 2 → 1» e ha «Annulla». Con foto di più rulli c'è una riga per rullo.
- Scelta dell'utente: numero per RULLO, non per foto (omaggi e scarti sono sempre stati salvati così; per foto servirebbe cambiare cloud, centrale e tablet).
- Si salva solo la differenza (da 2 a 1 = −1) nella solita coda: niente attese, con il cavo staccato si salva su quel PC e parte appena torna (provato: finestra chiusa in 4 millesimi). Se un'altra postazione cambia il numero mentre la finestra è aperta, il suo cambio non si perde; mai sotto zero. Il + si ferma alle stampe del rullo (omaggi + scarti non possono superarle). Si apre anche su foto non stampate.
- Pagina di assistenza: nuove righe «omaggio TOLTO» / «scarto TOLTO» (e «tolto e RIMESSO» se si preme Annulla).
- Da provare: segnare 2 scarti, riaprire Scarto sulla stessa foto (deve dire 2), premere − e Salva; il numero in cima al rullo e nel Report deve diventare 1.

### 12 dic 2026 – programma n.1 (2026121201) – stampante predefinita impostata da Fay Live – da provare

- **All'avvio compariva l'avviso giallo «Nessuna stampante predefinita: le foto non verrebbero stampate» e bisognava andare a mano nelle Impostazioni di Windows.**
- Ora, se la predefinita non è una DNP o una Mitsubishi, Fay Live elenca quelle installate (con il numero; segna quelle che risultano spente o scollegate) e chiede «Quale metto come predefinita?». Premi il numero e Invio: la imposta lui e toglie la spunta «Consenti a Windows di gestire la stampante predefinita», così Windows non la cambia più da solo. Con 0 non cambia niente.
- È la stessa cosa che si fa a mano da Impostazioni > Stampanti e scanner: vale solo per l'utente di Windows, niente permesso da amministratore, e si può sempre cambiare da lì. Fay Live controlla subito che il cambio sia andato; se Windows non lo accetta restano le istruzioni a mano e la domanda «Apro Fay Live lo stesso?» di prima.
- Se sul PC non c'è nessuna DNP o Mitsubishi installata (driver mancante), da Fay Live non si può fare: lo dice chiaramente.
- Da provare: avviare Fay Live con internet (si aggiorna da solo), sul PC con l'avviso giallo deve comparire l'elenco; scelto il numero deve dire «[OK] Stampante predefinita: …» e aprirsi senza altre domande.

### 11 dic 2026 – pagina 11 dic 2026 (2) – «sede cancellata» dopo lo scambio centrale/postazione – da provare

- Prova dei ragazzi: scambiati PC centrale e postazione, sul nuovo centrale (cloud automatico spento) la tendina era vuota e hanno ricreato «prova2». Alle 17:53 il centrale l'ha unita a quella già sul cloud (nuovo identificativo, stesse giornate e foto) e la pagina ha detto «La sede prova2 è stata cancellata da un'altra postazione». Non era cancellata niente.
- Ora, se la sede aperta sparisce ma ce n'è una con lo stesso nome, la pagina passa da sola a quella, sulla stessa giornata, con un avviso breve. Una sede cancellata davvero dà ancora l'avviso di prima.
- Prudenze: aspetta la fine dell'import; se ci sono anteprime in coda aspetta che finiscano (al massimo 2 minuti); con le Impostazioni aperte si chiudono come a ogni cambio sede (messaggio «chiuse senza salvare»). Una stampa che si stava preparando proprio in quel momento viene annullata con un messaggio, mai stampata sbagliata.
- Tolto anche il messaggio rosso «Errore: Cannot read properties of null (reading 'unsubscribe')», che c'era già prima: il centrale non ha il collegamento in tempo reale, la pagina riprova di continuo e, se nel frattempo si cambiava sede o giornata, usciva quel messaggio (innocuo).
- Provato con copia del centrale + cloud finto: unione → nessun avviso, stessa giornata (anche una giornata passata); anteprime in coda → aspetta, poi cambia; import in corso → aspetta; Impostazioni aperte → chiuse col messaggio; nome con accento; sede cancellata davvero → avviso come prima, subito anche con anteprime in coda.

### 11 dic 2026 – report 11 dic 2026 (2) – numeri del report che cambiavano da soli – da provare

- Il report leggeva le foto dal cloud a blocchi da 1000 **senza un ordine fisso**: con più di 1000 foto alcune venivano lette due volte e altre saltate (28-29 nov Christmas: 846 su 5054), quindi stampe e incasso cambiavano da una lettura all'altra. Nessuna foto era sparita dal cloud. Ora i blocchi sono in ordine di id.
- Anche le stampe registrate (~stampa) si leggono a blocchi: prima ne arrivavano al massimo 1000 (al Christmas sono 3401) e le «foto di altri giorni» potevano restare fuori. Per gli altri giorni si leggono solo quelle con «giorno=» di quel giorno.
- Christmas 28/11-10/12 ora: 4189 stampe, 4130 vendute, 24.780 €, Frame 7.572,54 €, uguali a ogni rilettura. pc.html e tablet.html ordinavano già: non toccati.

### 11 dic 2026 – report 11 dic 2026 – riga «dal / al» nascosta – da provare

- La riga «dal / al» degli incassi totali si vedeva vuota anche nel report giornata (lo stile della barra vinceva su «nascosto»): ora compare solo dopo «€ Totali». Il conteggio «Carico le giornate…» compare subito.

### 10 dic 2026 – report 10 dic 2026 – incassi totali – da provare

- Nel report (report.html) nuovo tasto **«€ Totali»**: tutte le giornate di una sede sommate, con «dal / al». Niente rulli: per ogni giorno stampe fatte, omaggi, scarti, vendute, incasso e quota Frame (IVA compresa), con la riga Totale e il riquadro «Quota Frame del periodo» (vendute × 1,50, omaggi × 1, imponibile, IVA, totale). PDF con lo stesso tasto PDF. Euro solo per le sedi con i conti accesi (Christmas), con i prezzi di adesso.
- I numeri di ogni giorno sono quelli del report giornata (stessa funzione): provato sui dati veri del Christmas, 6 dic uguale al centesimo.

### 10 dic 2026 – pagina 10 dic (1) – QR del Report giornata per Frame Turni – da provare

- Nel **Report giornata** c'è il tasto nuovo **«📱 QR per scheda incassi»**: apre un QR grande con i totali della giornata (stampe, omaggi, scarti, file, vendute e prezzo), gli stessi della riga TOTALE.
- Lo stampatore lo inquadra dal telefono in Frame Turni (I miei turni → Incassi del turno → «📷 Leggi QR di Fay Live»): là i numeri si confrontano con i contatori delle stampanti e con contanti + POS. Non serve internet: i numeri passano dallo schermo al telefono.
- Se dopo la lettura si correggono omaggi, scarti o file, basta riaprire il QR e farlo rileggere.
- Pagina 10 dic (2): il tasto si chiama **«📱 QR per scheda incassi»** (prima «QR per Frame Turni»).
- Da provare: aprire il Report giornata, toccare il tasto, controllare che il QR compaia e che i numeri sotto siano quelli della riga TOTALE.

### 9 dic 2026 – programma n.1 (2026120901) – foto rifiutate dal cloud: «il rullo non c'è» – da provare

- **Christmas world, 9 dic: la foto C-011 (e in tutto 69 righe in coda) restava ferma con l'avviso «rifiutata dal cloud (409) … Key is not present in table rulli».** Il PC centrale ricordava di aver già mandato quel rullo al cloud, ma lassù il rullo non c'era più (giornata o rullo cancellati dal sito, o cloud ripulito). Il PC quindi non lo rimandava, e il cloud rifiutava le sue foto per sempre. Sul lavoro in sede non cambia niente (foto, stampe e postazioni vanno via cavo); manca solo il report sul cloud.
- Ora, quando il cloud risponde così, il PC toglie il segno «già mandato» a quel rullo, lo rimette in coda e al giro dopo lo rimanda; poi le sue foto passano da sole. Se manca anche la giornata, rimanda prima la giornata (solo se è nata su questo PC). Nel registro compare una riga «↻ Rullo …: sul cloud non c'era più, lo rimando».
- Questa versione del programma porta con sé anche il prototipo «Trova simili» per volto del 7 dic, che resta spento (parte solo se lo si accende apposta).
- Da provare: riavviare il PC centrale (si aggiorna da solo con internet); nel registro deve comparire «↻ Rullo …» e, entro un paio di minuti, «da inviare» nello stato deve scendere verso 0 senza più l'avviso della C-011.

### 8 dic 2026 – programma n.1 (2026120801) – inserendo la scheda SD non si apre più la finestra sopra lo slideshow – da provare

- **Al Christmas, inserendo una nuova scheda SD, si apriva la finestra con la cartella della scheda, ma sul monitor dello slideshow (davanti ai clienti) e non sul PC.** È la finestra automatica di Windows (AutoPlay), non di Fay Live; le foto si prendono già con «Importa cartella», quindi non serve. Ora a ogni avvio di Fay Live (centrale e postazione) si spegne AutoPlay per l'utente di Windows: è la stessa cosa di Impostazioni > Dispositivi > AutoPlay > Disattivato. Niente permesso da amministratore, vale subito e resta spento anche a Fay Live chiuso. Per riaccenderlo: Impostazioni > Bluetooth e dispositivi > AutoPlay.
- Da provare: aprire Fay Live sul centrale (si aggiorna da solo con internet), inserire una scheda: non deve aprirsi nessuna finestra; poi «Importa cartella» come sempre.

### 7 dic 2026 – pagina 7 dic (5) – cambiando rullo la selezione si svuota – da provare

- **Le foto selezionate su un rullo restavano selezionate passando a un altro, e la stampa faceva uscire anche quelle.** Scelta dell'utente: cambiando rullo (clic sulla scheda, o import che apre il rullo nuovo) la selezione si svuota.

### 7 dic 2026 – pagina 7 dic (4) – il tasto «-» nella griglia manda tutte le selezionate – da provare

- **Selezionando più foto col mouse e premendo «-» andava sul monitor solo l'ultima cliccata:** il clic la rendeva anche la foto «evidenziata», e la regola del 29 nov mandava solo quella. Nuova scelta dell'utente: nella griglia il «-» manda **tutte le selezionate**; senza selezionate non manda niente (avviso). Una foto da sola si manda dall'anteprima aperta (Invio, poi «-»), come prima.

### 7 dic 2026 – pagina 7 dic (3) – esportazioni, file venduti, omaggi e scarti con i codici – da provare

- **Al Christmas un file esportato e un «file venduto» non si trovavano nell'assistenza:** l'esportazione metteva solo il segno «esportata» sulla foto e il file venduto solo +1 sul rullo, senza codice, ora e PC (oggi: BA-032 esportata, 1 file venduto sul rullo BB). Ora PC e tablet scrivono anche una riga «~esporta», «~file venduto», «~omaggio», «~scarto», «~stampa tolta» (e «… annullato» col tasto Annulla), una per rullo, con codici, postazione, ora e «giorno=…» in testa; l'esportazione dice anche la cartella e le foto in bassa qualità. Omaggi ripetuti della stessa foto: «AG-100 ×2». Contatori e report non cambiano.
- Assistenza: il tasto si chiama **Stampe e file** e mostra insieme stampe, esportazioni (anche dal tablet), invii email (senza l'indirizzo), file venduti, omaggi, scarti, con un colore per tipo e il totale «Altro» in cima. Legge per ORA (giorno di servizio dalle 6:00 alle 6:00, come Fay Live): stesse stampe di prima (7/6/5 dic: 377/568/389 sia con «giorno=» sia per ora).
- Prove: scratchpad\prova-azioni.mjs (funzioni vere di pc.html e tablet.html: una riga per rullo, Annulla, ×2, senza cloud, tablet solo se il conteggio riesce) + prova-traccia.mjs ancora OK + pagina di assistenza con righe finte nel browser.

### 7 dic 2026 – pagina 7 dic (2) – traccia di ogni stampa – da provare

- **Al Christmas (16:44:56, PC-YUO) è uscita AG-206 insieme ad AG-242**: AG-206 era nel PC da dieci minuti e non si poteva capire se fosse rimasta selezionata. Ora ogni stampa scrive nella sua riga «~stampa», dopo «giorno=…»: **da dove è partita** (barra selezione / confronto / foto aperta / anteprima / lista tablet), per la selezione **da che ora era selezionata ogni foto** e se **non si vedeva nella griglia** (altro rullo o ricerca), e quali foto **restavano selezionate** (es. stampa dalla foto aperta con AG-206 ancora selezionata). Nessun cambiamento per gli operatori.
- Pagina di assistenza, tasto Stampe: sotto ogni stampa «partita da…» e segni arancioni «selezionata da prima: X (N min prima)» e «non si vedeva: X». Legge le stampe con like giorno=…* (anche quelle vecchie senza traccia).
- Il report e il conteggio delle stampe di altri giorni leggono il giorno con una regex: non cambiano. Simulazione scratchpad\prova-traccia.mjs (funzioni vere estratte, caso AG-206/AG-242, riselezione, 30 foto, errore interno → la stampa va avanti) + lettura vera dal cloud (eq 365 = like 365).

### 7 dic 2026 – assistenza.html: tasto «Stampe» – da pubblicare

- **Al Christmas «mandata una foto in stampa, ne sono uscite due diverse»:** nella pagina di assistenza c'è un terzo tasto **Stampe**: tutte le stampe del giorno nella sede del PC scelto (tutte le postazioni), con ora, postazione, codici mandati in stampa e fogli, le più recenti in alto. Segni: arancione = più foto diverse nella stessa stampa; giallo = foto già stampata nei 3 minuti prima (ristampa); grigio = foto di un altro giorno. Casella «cerca codice» (filtra senza riscaricare) e «Copia per l'assistenza». I dati sono le righe «~stampa» della tabella attivita (salgono sempre, anche con il cloud automatico spento): dicono cosa Fay Live ha MANDATO alla stampante, non cosa è uscito.
- Corretto anche: cambiando vista mentre una lettura lenta era in viaggio, la risposta vecchia copriva quella nuova; con internet lento il rinfresco ogni 30 s non si accavalla più al precedente.
- Provato con i dati veri del Christmas (7 dic: 353 stampe, 37 con più foto diverse, es. 17:11:00 AG-326 + AG-327 e subito dopo solo AG-327), giorno senza stampe, sede «Phi Beach (ultima giornata …)», larghezza telefono 375 px.

### 7 dic 2026 – pagina 7 dic (1) – da provare

- **Fascia arancione «PC centrale LENTO» che non spariva e copriva il menù (prova del 7 dic, PC «prova»):** nel registro del programma non c'era nessuna lentezza: era la PAGINA a essere occupata (PC poco potente, tante foto) e non leggeva in tempo la risposta di /stato. Ora un orologio ogni 200 ms misura quanto la pagina resta ferma: se mentre aspettava /stato è rimasta ferma almeno 0,7 s, quella domanda non conta (né «lento», né «pagina in attesa»). Con la finestra nascosta la misura non vale (Chrome rallenta apposta gli orologi) e si fa come prima.
- **La fascia arancione sta in basso**, sopra la barra di stato, più piccola e con la **✕** per nasconderla (la spia nella barra resta). In alto resta solo la rossa (programma chiuso, cavo staccato). Il testo del LENTO ora dice anche: se dura più di un minuto, Esc nella finestra nera e poi F5.
- **Avviso subito al registro:** prima la pagina lo raccontava solo quando il problema finiva, e chiudendo Fay Live con la fascia accesa non restava niente (né in /registro né su assistenza.html). Ora «LENTO» e «pagina in attesa» si scrivono appena compaiono («SEGNALATO APPENA COMPARSO»), alla fine («FINITO») e, se si chiude la pagina prima, alla chiusura («PAGINA CHIUSA…»), con quanto era occupata la pagina, finestra visibile o no, processori, memoria, foto. Durante «pagina in attesa» il registro passa dall'altro nome del PC (l'altra fila di Chrome). Il programma non cambia.
- Prova nella copia di prova (porta 8798): /stato rallentato a 4 s → fascia in basso, menù libero, ✕ la nasconde, al ritorno sparisce; pagina occupata 3 s ogni 3,5 s per 49 s → nessuna fascia (la pagina del 6 dic (5), stessa prova → «PC centrale LENTO»); programma bloccato 20 s → fascia arancione, poi «PC centrale di nuovo attivo»; pagina chiusa con la fascia accesa → riga «PAGINA CHIUSA»; programma spento → fascia rossa in alto, senza ✕.
### 6 dic 2026 – programma n.6 (2026120606) + pagina 6 dic (5) – da provare

- **«PC centrale FERMO» quando era solo LENTO (Christmas, 15:33 e 18:27):** la fascia rossa diceva «finestra nera chiusa: riapri Fay Live» anche con la finestra nera aperta. Gli operatori la chiudevano e riaprivano, interrompendo stampe e import, quando il rallentamento era già passato da solo. Ora la pagina distingue: se il programma non risponde in tempo → fascia arancione «PC centrale LENTO, ma è acceso: NON chiudere la finestra nera, aspetta»; se il programma è proprio spento (connessione rifiutata) → la fascia rossa di prima, «riapri Fay Live».
- **Spia delle lentezze nel programma del centrale:** il guardiano dei blocchi scriveva solo i fermi di almeno 4 s di fila; al Christmas il programma restava occupato a tratti più corti e nel registro non c'era niente. Ora ogni episodio con almeno 1,5 s di fila (o 3 s in tutto) diventa una riga `[LENTO]`: quanto è durato, la CPU di tutto il PC e quella di Fay Live (se il PC è pieno e Fay Live no, il colpo è di un altro programma: antivirus, Windows Update…), i lavori e le richieste in corso o appena finite. La pagina /registro la spiega; la riga «ha visto PC centrale LENTO» delle pagine si aggancia a quella.
- Pagina nuova con programma vecchio: funziona (il segno «lento» in più viene ignorato).
- Prova nella copia di prova: programma fermato 12 s → fascia arancione LENTO e righe [BLOCCO], [PAGINA] «LENTO per 7 s», [LENTO]; programma spento → fascia rossa dopo ~6 s. Programma rallentato a tratti di 3,6 s per 20 s → [LENTO] 22 s, nessun [BLOCCO] (come al Christmas), pagina con la fascia arancione «pagina in attesa».
- **`prepara-aggiornamento.ps1` non torna più indietro:** se FayLive-Unico è a una versione più vecchia del sito si ferma, dice quali file cancellerebbe e non cambia niente (per aggiornarla: aprire Fay Live da FayLive-Unico con internet); `-Forza` per passare sopra. Il numero nuovo ora supera anche quello già sul sito (prima partiva da quello di FayLive-Unico e poteva uscire uguale, e i portatili non lo prendevano).

### 6 dic 2026 – pagina 6 dic (4) – da provare

- **Stampava foto non selezionate (Christmas):** le caselle della griglia si riusano per posizione. Quando dal PC centrale arrivano le foto importate da un'altra postazione, non in ordine di codice, il rullo si riordina e nella stessa casella compare un'altra foto, ma il clic restava legato a quella di prima: si vedeva una foto, se ne selezionava un'altra (che non si vedeva spuntata) e in stampa usciva quella. Ora il clic usa sempre la foto che la casella mostra in quel momento; anche l'ancora del Maiusc+clic ricorda la foto e non la posizione.
- Prova nel browser: rullo A-001, 002, 004, 005; arriva dal PC centrale la A-003 e si clicca la casella che la mostra → prima selezionava A-004, ora A-003.
- Simulazione con il programma del PC centrale vero (copia di prova, cloud staccato): un'altra postazione importa 60 foto 4 alla volta, come fa Fay Live, e qui si clicca una foto ogni 0,7 s. Versione in uso: 6 clic sbagliati su 52 (sempre la foto accanto: A-039 → A-040, A-037 → A-039…). Con la correzione: 0 su 60.
- **Stampe mescolate tra un cliente e l'altro:** tutte le stampe usavano la stessa finestra («faylive_print»). Se si lanciava una stampa mentre la precedente stava ancora preparando le foto (originali che arrivano lenti dal PC centrale), Chrome ridava la stessa finestra, la svuotava, e la stampa di prima continuava ad aggiungerci le sue foto. Con `--kiosk-printing` escono subito, senza dialogo. Simulazione: cliente 1 (A-001, A-002) e un secondo dopo cliente 2 (A-005) → uscivano [A-001, A-005] e [A-001, A-005, A-002]. Ora ogni stampa ha la sua finestra: [A-005] e [A-001, A-002].

### 6 dic 2026 – programma n.5 (2026120605) + pagina 6 dic (3) – da provare

- **Il report sale sempre**, su tutti i PC centrali, anche con il cloud automatico spento: sedi, giornate, rulli, numeri delle foto, attività. Niente tasto.
- **Foto sul cloud solo per le sedi che lo chiedono:** nuova spunta «Carica le foto sul cloud» in Impostazioni della sede (otoCloud). Accesa: le giornate nuove della sede salgono complete (anteprime e originali); accendendola salgono anche quelle di oggi e di ieri. Pensata per la Sardegna.
- Con il cloud automatico spento non salgono le **cancellazioni** (svuota giornata, cancella sede…): restano in coda, così pulire il disco del PC non toglie niente dal report. Non si scarica niente dal cloud.
- Sede con lo stesso nome di una già sul cloud: unita da sola a quella (prima restava ferma e il suo report non saliva).
- Il cloud automatico ora serve solo per i tablet (tutte le sedi dal cloud, foto di tutte le giornate).
- Prova con finto cloud: Christmas senza spunta → numeri sì, file no; Sardegna con spunta → numeri e file; giornata svuotata sul PC resta sul cloud; spunta accesa dopo → foto di oggi salgono; sede doppia unita.
### 6 dic 2026 – pagina 6 dic (2) – da provare

- **«Importa cartella» chiedeva la cartella a ogni rullo (Christmas):** dal 5 dic una sottocartella della macchina (100NIKON, 100MSDCF…) non veniva più ricordata, e gli operatori scelgono proprio quella. Ora si ricorda di nuovo; si dimentica (e si riapre la scelta) solo se TUTTE le foto lette sono già importate oggi e complete, cioè è la cartella vecchia e le foto nuove stanno altrove (il caso del 5 dic). Una foto rimasta senza originale non la fa scartare, così la ripresa di un import interrotto funziona come prima.
- Prova: funzione e flusso simulati in node (3 rulli con schede diverse = 1 sola scelta; scheda vecchia già importata = scelta riaperta).

### 6 dic 2026 – programma n.4 (2026120604) – da provare

- **Scheda da casa più completa (assistenza.html):** foto sul PC, ora dell'ultima attività e quante modifiche/foto nuove da quando è acceso (scritta gialla se nessuna).
- **Aggiornamento rimasto a metà:** il Christmas mostrava «programma 3 dic n.2» ma aveva già il server del 6 dic: l'aggiornamento copia i file uno per uno e scrive il numero solo alla fine, quindi si era fermato dopo server.mjs. Ora il centrale confronta i suoi file con versione.json e per quelli diversi dice se si possono scrivere («in uso», «protetto (sola lettura o antivirus)»); aggiorna.ps1 scrive l'esito di ogni tentativo in ggiornamento-ultimo.json (con il passo: «copiando rete.ps1 - …»). Tutto visibile nella scheda in rosso.
- Prova: copia in scratchpad con rete.ps1 tenuto aperto da un altro processo → stesso stato del Christmas (numero fermo a 3 dic n.2), esito «NON riuscito — copiando rete.ps1 - in uso»; senza blocco aggiorna; senza novità «nessuna versione nuova».
### 6 dic 2026 – logo dell'assistenza – da provare

- **Logo per l'assistenza:** l'otturatore di Fay Live con un bollino fucsia e la chiave inglese bianca (al posto del pallino verde). È l'icona della pagina assistenza.html (scheda del browser e icona sulla schermata del telefono) e del collegamento sul desktop. File in `icone\`; si ridisegna con `strumenti\logo-assistenza.ps1`.

### 6 dic 2026 – programma n.3 (2026120603) – da provare

- **Correzione della n.2.** La n.2 è uscita due volte con lo stesso numero: alcuni PC (almeno quello di casa, alle 12:21) avevano preso la prima, con un solo controllo di Windows vecchio, e poi non prendevano la seconda perché il numero era uguale. La n.3 ha gli stessi file della seconda n.2 (doppio controllo). Simulato su una copia di C:\FayLive con un sito finto: passa da n.2 a n.3 scaricando solo rete.ps1 e aggiorna.ps1. Regola: dopo un Push il numero non si riusa mai.
### 6 dic 2026 – programma n.2 (2026120602) – da provare

- **PC vecchi solo come postazione.** Su Windows 7/8 il motore del PC centrale non parte (serve Windows 10 o 11): premendo 1 compariva «Permesso negato», un messaggio in inglese e «Il PC centrale si è fermato». Ora su quei PC la scelta 1/2 dice subito che possono fare solo da postazione, e il tasto 1 spiega di premere 2. Inoltre `aggiorna.ps1` su quei PC non controlla più server.mjs con node (lì node non parte e l'aggiornamento sarebbe sempre fallito). Il PC conta come vecchio solo se lo dicono sia Windows sia il registro (CurrentMajorVersionNumber): così un PC nuovo in «modalità compatibilità» non viene mai bloccato come centrale. Simulati: Win11 vero, Win10 in compatibilità, Windows 8 (tasto 1→2, 1→Esc, 2), registro illeggibile; aggiornamento con file rotto rifiutato sui PC nuovi.
### 6 dic 2026 – report 6 dic 2026 – da provare

- **Report e assistenza collegati.** Nel report (aperto dal sito con il codice) c'è in fondo «Assistenza PC centrali →»; nella pagina assistenza compare il tasto «Report →» sui telefoni/PC dove il report è già stato aperto almeno una volta con il codice giusto (il codice resta solo nel telefono, non nella pagina). Non compare dal PC centrale né dalle postazioni.

### 6 dic 2026 – programma n.1 (2026120601) – da provare

- **Registro dei problemi visibile da casa.** Il PC centrale manda al cloud, ogni minuto e senza disturbare chi lavora, come sta (sede, versioni, postazioni collegate, disco libero, cose da inviare, richieste appese) e il registro: i fatti (avvio, chiusura, spegnimento, blocco, «FERMO», errori) con il perché e cosa fare, più le righe della finestra nera. Si guarda da **fay-live.vercel.app/assistenza.html** (anche dal telefono). Va anche con il cloud automatico spento (sono solo righe di testo); senza internet la coda resta sul PC e sale quando la linea torna. Le email nel testo si mascherano. Prima volta: creare le tabelle con `strumenti\registro-remoto.sql` (Supabase → SQL Editor). Nel registro del centrale c'è la riga «Registro sul cloud: collegato / motivo».
### 6 dic 2026 (1) – da provare

- **Stampa senza logo, solo per questa volta.** Nella finestra «Quante copie?» c'è la casella «Senza logo (solo questa stampa)» (anche col tasto L): la foto esce con la cornice bianca ma senza mascherina/logo. A ogni nuova stampa la casella riparte spenta, così non resta accesa per sbaglio. Le stampe chieste dal tablet escono sempre col logo. Nessun file di `programma` toccato.

### 5 dic 2026 (1) – da provare

- **Scheda non formattata usata da un'altra macchina: le foto nuove non entravano più.** Se «Importa cartella» si ricordava una sottocartella della macchina (es. `100NIKON`) invece della scheda intera, leggeva solo quella: le foto erano tutte già importate, il programma si fermava con «hanno già l'originale in archivio» e la cartella nuova (es. `101NIKON`) non veniva mai letta. Ora una sottocartella della macchina non si ricorda più (si ricorda solo la scheda intera o DCIM), quella ricordata dalle versioni vecchie si dimentica da sola, e se non c'è niente di nuovo il programma lo dice in una finestra spiegando di scegliere la scheda intera. Con la scheda intera o DCIM le foto nuove venivano già importate e le vecchie saltate (provato in simulazione). Nessun file di `programma` toccato.

### 4 dic 2026 (1) – da provare

- **Menù in alto riordinato**: Sede, ingranaggio ⚙ (al posto del tasto «Impostazioni…»), Importa cartella (gialla), ◀ Avvia slideshow ▶, Cerca codice, Da stampare, Da inviare, Report giornata (ora fuori da Altro), Altro ▾. «Vetrine» è passato dentro Altro (in cima). Il menù Altro si apre sotto il suo tasto. Nessun file di `programma` toccato.

### 3 dic 2026 – programma n.2 – da provare
- **Stampante:** all'avvio è accettata come predefinita anche una Mitsubishi (CP-D70/D80/D90, CP-K60, CP-M1...), non solo la DNP: niente più avviso giallo «Apro Fay Live lo stesso?». Anche «Prepara questo PC» la mette come predefinita.

### 3 dic 2026 (2) – da provare

- **Impostazioni della sede aggiornate da sole su tutti i PC**: se si cambia la riga dello slideshow (o secondi per scatto, cornice, conti…) su un PC, gli altri PC con la stessa sede aperta la prendono entro circa 20 secondi, senza riaprire la sede (avviso «Impostazioni della sede aggiornate da un altro PC»). Se su quel PC è aperto il pannello Impostazioni, aspetta che venga chiuso. Nessun file di `programma` toccato.

### 3 dic 2026 (1) – da provare

- **Stampe di foto di altri giorni contano nell'incasso di oggi**: se oggi si apre una giornata passata della stessa sede e si stampa una foto, quei fogli ora entrano nelle stampe, nelle vendute e nell'incasso di OGGI (riga «Foto di altri giorni» nel Report giornata, nel PDF, nel CSV, su WhatsApp e nel report degli organizzatori). Nel report della giornata delle foto restano tolti (colonna «Altri giorni»), come prima. Funziona anche senza internet con il PC centrale. Nessun file di `programma` toccato.
### 1 dic 2026 – programma n.5 – ritorno alla n.3

- La n.4 non funzionava alla prova dell'utente: tolta. La n.5 ha gli stessi file della n.3 (cambia solo il numero, perché gli aggiornamenti vanno solo avanti). Si torna a premere 2 sulla postazione.

### 2 dic 2026 (1) – da provare

- **PC sempre sveglio finché Fay Live è aperto**: a volte un PC (centrale o postazione) andava in sospensione o spegneva lo schermo a metà servizio, e la rete via cavo cadeva. Ora pc.html chiede a Chrome di tenere acceso lo schermo (Wake Lock): finché la finestra di Fay Live è aperta, Windows non spegne lo schermo e non sospende il PC per inattività. Nessuna impostazione di Windows cambiata: chiuso Fay Live il PC torna come prima. Il coperchio chiuso sospende ancora (scelta di Luca). Ridotta a icona la finestra, la richiesta cade e si riprende appena torna visibile. Nessun file di `programma` toccato.

### 1 dic 2026 – programma n.4 – ❌ non funzionava, tolta con la n.5

- Postazione automatica: mentre la schermata 1/2 aspetta il tasto, ogni 2 s si guarda se sul cavo risponde un altro PC centrale (169.254.50.1); se sì, il portatile parte da solo come postazione. Il tasto 1/2 resta per la scelta a mano.
- Un secondo centrale sullo stesso cavo viene bloccato anche se ha già l'indirizzo fisso da centrale.
- Queste due modifiche erano state fatte il 1/12 ma erano rimaste sul ramo `fix/secondo-centrale-sul-cavo`, mai unito a main: per questo «non funzionava». Ora unite e pubblicate come n.4.

### 1 dic 2026 – programma n.3 – da provare

- **Report degli organizzatori a zero (Christmas, 28-30 nov)**: sul cloud arrivavano rulli, stampe e turno ma nessuna riga «foto», quindi il report web contava 0. Il PC centrale manda le foto a pacchi da 300: se il cloud ne rifiutava uno, si fermava e riprovava lo stesso pacco per sempre, così una sola foto difettosa bloccava tutte le altre (di tutti i giorni). Ora, se un pacco viene rifiutato, le righe si mandano una alla volta: le buone passano, quelle rifiutate restano sul PC e finiscono nel registro col motivo («⚠ foto X: rifiutata dal cloud …»). Le date impossibili (anno 0000, macchina senza data) si aggiustano prima di partire. Provato nella copia di prova con un cloud finto: 599 foto su 600 arrivate, quella rifiutata scritta nel registro.

### 1 dic 2026 (3) + programma n.2 – da provare

- Tasto «Avvia slideshow» giallo come «Importa cartella» (✅ provato dall'utente).
- Programma n.2: chiudendo la finestra di Fay Live (Chrome, compreso il monitor cliente) il guardiano nascosto di rete.ps1 chiede al server di spegnersi (`/centrale-spegni`, solo da questo PC, uscita 77) e _motore.bat chiude la finestra nera senza «premi un tasto». Nel registro risulta chiusura regolare. Provato nella copia di prova: finestra nera chiusa in 5 s; chiudere la finestra nera chiude ancora Chrome.

### 1 dic 2026 (2) + programma n.1 – da provare
- **Registro dei problemi del PC centrale**: Altro > "Registro problemi del PC centrale" (solo sul centrale e sulle postazioni via cavo).
  Il programma annota da solo accensioni, chiusure della finestra nera, spegnimenti di colpo (PC spento/riavviato o programma terminato),
  blocchi di più di 4 secondi (con la sospensione del PC, chiesta a Windows) ed errori. Le pagine, quando finisce un "PC centrale FERMO",
  "pagina in attesa" o "cavo staccato", lo raccontano al centrale con l'orario: la pagina del registro li mette accanto e dice il motivo
  più probabile e cosa fare. Tasto "Copia per l'assistenza". File in dati\registro\ (un .txt per giorno + eventi.jsonl, 60 giorni).
- **Finestra nera che non si blocca più con un clic** (modifica rapida di Windows spenta da _motore.bat → 
ete.ps1 -Azione finestra,
  lanciato in parallelo perché cmd rimette la finestra com'era alla fine di ogni comando). Vale per la finestra classica; con Terminale Windows il problema non c'è.
- FayLive-Unico riallineata alla versione pubblicata del 30 nov (server, LEGGIMI, foto-cloud.html erano rimasti indietro; copie in _prima-1dic).

### 1 dic 2026 (1) – da provare
- **Tasto "Importa cartella" che sembrava non funzionare** (soprattutto sui PC nuovi; si sbloccava solo con "Cambia cartella della scheda").
  Causa: Chrome a volte non risponde mai alla domanda sul permesso della cartella scheda ricordata, e il tasto restava appeso lì.
  Ora si aspetta al massimo 1,5 s (20 s se Chrome mostra la richiesta "Consentire di vedere i file?"): se tace, la cartella si dimentica
  e si apre la scelta della cartella come la prima volta (eventualmente con la finestrella "clicca di nuovo"). Anche la lettura della cartella ricordata ha un limite di 30 s.
### 30 nov 2026 (1) – da provare
- **Cloud automatico SPENTO di serie sul PC centrale** (Altro > "Cloud automatico", si cambia solo dal centrale; le postazioni vedono lo stato).
  Spento: niente sedi né giornate scaricate dal cloud, niente invii (resta tutto in coda, non si perde), le giornate nuove nascono "solo numeri",
  nella tendina ci sono solo le sedi di questo PC (create qui o con giornate fatte qui).
  Acceso: tutto come prima; le giornate di oggi e di ieri salgono complete, così i tablet le vedono.
- Pagina Cloud (Cloud.bat): nuovo riquadro **"Porta qui una sede"**: scrivi il nome, arriva solo quella con mascherine, logo e impostazioni.
- Scrivendo all'import il nome di una sede che c'è già (anche nascosta) si riprende quella: mai sedi doppie.
- **Programma del centrale aggiornato** (server.mjs, foto-cloud.html, LEGGIMI): copiare gli stessi file anche in FayLive-Unico,
  altrimenti il prossimo `prepara-aggiornamento.ps1` li riporta alla versione di prima.

### 29 nov 2026 (17)-(18) – da provare
- (17) Impostazioni: le quattro caselle di turno e incasso due per riga, il pannello non scorre più di lato.
- (18) **Finestra "Quante copie?"**: in cima le foto che stai stampando, in piccolo con il codice sotto (le miniature della griglia). Oltre 10 foto l'ultimo riquadro dice "+N". Invio ed Esc funzionano come prima.

### 29 nov 2026 (15)-(16) + report da telefono – da provare
- **Turno sotto gli incassi**, una persona per riga (casella su più righe; i nomi scritti prima con la virgola si dividono da soli). Ordine ovunque: incasso, quota Frame, turno.
- **Omaggi alla Frame a 1,00 €** (prima avevo messo 1,50 come le vendute): quota Frame = stampe vendute × 1,50 € + omaggi × 1,00 €, più IVA 22 %. Il prezzo dell'omaggio è una voce nuova nelle Impostazioni.
- Provato: 26 vendute e 3 omaggi → Frame 39,00 + 3,00 = 42,00 + IVA 9,24 = 51,24 €; PC, PDF e telefono.
- **Turno proposto:** in una giornata nuova la casella si riempie con l'ultimo turno della stessa sede, gialla, con "Come l'ultima giornata (data): se è cambiato correggi, se va bene conferma" e il tasto **Conferma turno**. Si salva solo confermando o correggendo (scrivere solo la cassa non lo salva). Finché non è confermato, PDF, WhatsApp e CSV scrivono "come l'ultima giornata, non confermato"; il report da telefono mostra solo i turni confermati. Provato: proposta, cassa senza turno, conferma, correzione.

### 29 nov 2026 (14) + report da telefono 29 nov
- **Turno e incasso nel Report giornata**, solo per le sedi che lo accendono: Impostazioni → "Report giornata: turno e incasso" (spento di partenza; prezzo stampa 6 €, quota Frame 1,50 € senza IVA, IVA 22 %, modificabili).
  - Si scrivono a mano: chi era in turno (nome e cognome) e, se si vuole, la cassa vera.
  - Si calcolano: **incasso** = stampe vendute (stampe − omaggi − scarti, i file no) × 6 €, con la differenza dalla cassa vera; **quota Frame** = (stampe vendute + omaggi) × 1,50 € + IVA 22 %.
  - Compaiono nel Report giornata del PC, nel PDF, nel messaggio WhatsApp, nel CSV e nel report da telefono (sola lettura).
  - Turno e cassa si salvano come riga "~giornata" dell'attività della giornata (l'ultima vince): funzionano anche senza linea e sul PC centrale.
- Provato con una sede finta: 2 rulli (20 stampe, 2 omaggi, 1 scarto; 10 stampe, 1 omaggio) → 26 vendute, incasso 156,00 €, cassa 150 → differenza −6,00 €; Frame 29 × 1,50 = 43,50 + IVA 9,57 = 53,07 €. Con l'interruttore spento non compare niente.

### 29 nov 2026 (13) – da provare
- **Due icone diverse nella barra:** Fay Live aperto ha l'otturatore **con un pallino verde** ("acceso"); il collegamento per aprirlo resta l'otturatore normale. Cambia solo l'icona della pagina. Provato con una finestra di prova: si vede.

### 29 nov 2026 (12) + programma 29 nov 2026 n.5 – ✅ provato su questo PC (Fay Live come app, icona sua)
- **Fay Live come app di Chrome:** si apre in una finestra senza schede né barra degli indirizzi, a tutto schermo, con **la sua icona** (l'otturatore di faylive.ico) nella barra di Windows. Prima c'erano due icone di Chrome uguali, Fay Live e il Chrome normale del PC. Il monitor cliente finisce sotto la stessa icona di Fay Live.
- La pagina (12) aggiunge solo l'icona; il cambio vero è nel programma n.5 (come si apre Chrome). Provato su questo PC con una finestra di prova: icona a otturatore, separata da Chrome.

### 29 nov 2026 (11) – da provare
- **La casella di ricerca non lampeggia più** quando si selezionano le foto: il clic su una foto le toglieva il cursore per un attimo (bordo giallo spento) e subito glielo ridava. Ora il clic nella griglia non sposta il cursore. Provato con un clic vero: selezione, doppio clic per aprire la foto in grande e cursore sempre nella casella.

### Programma 29 nov 2026 n.4 – da provare
- **Niente più "Ripristinare le pagine?"** riaprendo Fay Live: la chiusura con la finestra del PC centrale chiude Chrome per forza, e Chrome alla riapertura lo segnalava. Ora, prima di aprire Chrome, Fay Live segna nelle sue impostazioni che si è chiuso bene (insieme a "dimentica l'ultima stampante", che c'era già). Provato su una copia delle impostazioni.

### 29 nov 2026 (10) – da provare
- **Foto stampate escono dalla selezione** anche quando la stampa parte dalla foto aperta in grande o dall'anteprima stampa (dalla barra di selezione e dalla vista insieme succedeva già). Le altre foto selezionate restano. Solo se la stampa parte davvero: annullando non cambia niente.

### Programma 29 nov 2026 n.3 – ✅ provato su questo PC (29 nov, 18:04)
- Chiusa la finestra nera: prima si chiude il monitor cliente, la pagina mostra per qualche secondo la fascia rossa "FERMO", poi si chiude anche lei (chiusura forzata dopo 8 s, in tutto circa 10 s).
- **Chiudere Fay Live con una finestra sola:** chiudendo la finestra nera si dovevano chiudere da soli anche Chrome e il monitor cliente (dal 16 nov), ma non succedeva mai. Il controllore che deve chiudere Chrome sbagliava a contare: con un solo Chrome di Fay Live acceso (cioè sempre) il conteggio era vuoto, concludeva "niente da chiudere" e finiva in 1 secondo. Corretto e provato: il Chrome rimasto aperto si è chiuso in 1 secondo. Se Chrome non risponde, dopo 8 secondi (prima 15) viene chiuso per forza.
- La n.2 dava la colpa al Terminale di Windows 11 e faceva lanciare il controllore da Windows (WMI): ipotesi sbagliata, tolta nella n.3.

### 29 nov 2026 (9) – da provare
- **Monitor cliente dopo un F5:** prima, se si ricaricava la pagina, la finestra del monitor restava aperta con le ultime foto ma la pagina diceva "Monitor cliente chiuso" e la TV restava ferma per sempre (visto anche all'evento). Ora la finestra del monitor si fa ritrovare: appena la giornata è caricata la pagina la riprende e fa ripartire lo slideshow ("Monitor cliente ritrovato"). Vale per i monitor aperti dalla (9) in poi; uno aperto con una versione vecchia va chiuso a mano una volta.
- Il monitor mostra le foto affiancate **del momento in cui le mandi**: se poi cambi la selezione, va ripremuto "Mostra sul monitor" (scelta rimasta com'era).

### 29 nov 2026 (8)
- **Tasto "-" nella griglia:** non scrive più il trattino nella casella della ricerca (con il trattino dentro i tasti dopo non comandavano più). Se nessuna foto è evidenziata con le frecce ma ci sono foto selezionate, manda sul monitor quelle selezionate (prima non faceva niente). Con una foto evidenziata manda quella, come prima. Scrivere un codice come "A-012" nella casella funziona come prima.

### 29 nov 2026 (7) – da provare all'evento
- **Finestra di stampa:** non resta più bianca. Scrive "Preparo la stampa… foto 1 di 3 (AF-091)". Se un originale non arriva entro 30 s si ferma e lo dice in rosso: non stampa niente a metà e non conta la stampa. Consiglio scritto nella finestra: chiudi e riprova, prima F5 se c'è la fascia arancione o rossa.
- La scritta sparisce prima della stampa, quindi non finisce sulla carta. Provato: con l'originale che non arriva compare l'avviso dopo 30 s; con 2 foto (una da 2 copie) escono 3 fogli puliti.

### 29 nov 2026 (6) + programma 29 nov 2026 n.1
- **Spia del PC centrale:** se il programma è acceso ma la pagina ha la fila di Chrome piena, la fascia è **arancione** e dice "PC centrale acceso — pagina in attesa" (consiglio: F5 se dura più di un minuto). La fascia rossa "FERMO" compare solo se il programma è davvero spento. Il trucco: la domanda si rifà con l'altro nome dello stesso PC (127.0.0.1), che per Chrome è un'altra fila.
- **Finestra nera (programma):** scrive ogni richiesta che dura più di 15 s (⏳), e quando finisce (✓) o viene abbandonata (✗). Se il blocco ricapita, lì c'è scritto cosa l'ha causato.
- Provato su una copia di prova: con 8 richieste appese ne arrivano al programma solo 6 (limite di Chrome confermato). La pagina vecchia avrebbe detto "FERMO", questa dice "in attesa", torna normale appena la fila si libera e diventa rossa se il programma si spegne.
- Il programma si aggiorna da solo sui portatili al primo avvio con internet.

### 29 nov 2026 (5)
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
- **29 nov, evento, circa 16:30 – PC centrale "FERMO" ma acceso.** Sulla pagina del centrale c'erano la fascia rossa "Il programma del PC centrale si è fermato" e "PC centrale FERMO". L'import era fermo a "salvataggio 2/26" e la finestra di stampa restava bianca (about:blank). La finestra nera però era aperta e continuava a scrivere (16:34). Riaprendo Fay Live risultava "già acceso".
  Ipotesi: il programma era vivo ma le richieste della pagina restavano appese e intasavano il collegamento. Chrome tiene al massimo 6 richieste insieme verso lo stesso indirizzo, e lo stato, la stampa e l'import aspettavano tutti in coda. La causa precisa non è ancora trovata.
- **Il centrale all'evento girava con la versione (2).** Senza internet all'avvio usa la copia salvata di pc.html ("sito non raggiungibile, uso la copia salvata"). Le correzioni (3), (4) e (5) arrivano solo riavviandolo con internet.
