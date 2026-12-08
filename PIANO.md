# Piano: app per parlare inglese (versione 1)

## Decisioni prese

- **Tipo di app**: web app installabile su iPhone (PWA), funziona anche offline.
- **Livello**: lo scegli tu a mano (A2 / B1 / B2) e puoi cambiarlo quando vuoi. Niente test iniziale per ora.
- **Riconoscimento vocale**: quando Safari lo permette, l'app trascrive quello che dici e lo confronta con la frase. Dove non funziona (o sei offline), riascolti e ti dai un voto da solo: "detta bene" / "da rifare".
- **Voce delle frasi**: la voce inglese già presente nell'iPhone. È gratis e funziona offline.
- **AI**: niente AI nella versione 1, solo dialoghi preparati. Più avanti potremo aggiungere un'AI facoltativa (a pagamento, te lo dirò prima).
- **Progressi**: salvati solo sul telefono, nella memoria del browser, con un pulsante per esportare e importare un file di backup.
- **Contenuti**: li scrive Claude in un unico file del progetto, tu li rileggi. Testo in inglese, traduzione in italiano nascosta: la vedi toccando la frase.
- **Pubblicazione**: GitHub Pages, gratis, con un account GitHub creato da te.

## Cosa c'è nella versione 1

- **9 lezioni** da 5-10 minuti:
  - **Lavoro** (telecomunicazioni ferroviarie): riunione, email e telefonata con un fornitore, segnalazione di un guasto.
  - **Viaggi**: aeroporto, hotel e ristorante (con indicazioni ed emergenze).
  - **Imparare**: capire un video o un articolo di tecnologia e AI, parlare di sport e di domotica.
- **3 tipi di esercizio**:
  - ascolta e ripeti;
  - dialogo a turni (dici tu la tua battuta);
  - ascolta e scegli il significato.
- **Vocaboli nuovi**, una sezione separata dalle lezioni:
  - 90 parole (30 per contesto), ognuna con una frase d'esempio utile;
  - a schede: ascolti la parola, la ripeti, tocchi per vedere il significato e dici se la sapevi;
  - 10 parole nuove al giorno; quelle che non sai entrano nel ripasso insieme alle frasi.
- **Punti** per ogni esercizio fatto.
- **Serie di giorni**: continua se fai almeno una lezione o un ripasso al giorno.
- **Ripasso**: le frasi sbagliate tornano dopo 1, 3 e 7 giorni ed escono dopo 3 risposte giuste di fila.

## Aggiunte dopo lo studio delle altre app (dicembre 2026)

- Schede delle parole con emoji, da girare con un tocco (come Drops).
- "Traduci tu": vedi l'italiano e lo dici in inglese, poi senti quello giusto (come Pimsleur). Si usa alla fine di ogni lezione, nelle tue battute dei dialoghi e nel ripasso delle frasi.
- "Completa la frase" con le tessere (come Lingvist): 2 per lezione e nel ripasso delle parole.
- Pulsante 🐢 per riascoltare piano, parole sbagliate evidenziate in rosso (come ELSA).
- Senza microfono non si può saltare: prima devi ascoltare la frase fino in fondo.

## Nuova grafica e miglioramenti (dicembre 2026)

- Grafica nuova: pulsanti "da premere", animazioni tra le schermate, tema scuro automatico, dialoghi a fumetti.
- Schede delle parole che si girano in 3D, coriandoli a fine lezione, suoni giusto/sbagliato (si possono spegnere).
- Obiettivo giornaliero di 50 punti con anello che si riempie, statistiche in alto.
- A fine lezione: "Rifai subito gli errori".
- Dati salvati in più: `sound` (suoni sì/no) e `today` (punti di oggi). I backup vecchi restano validi.

## Obiettivo a tempo, medaglie, letture (dicembre 2026)

- Tema scuro predefinito; in Impostazioni: Scuro / Chiaro / Automatico.
- Obiettivo "livello X entro la data Y": ~200 ore per livello (stima Cambridge). Il tempo si conta da solo durante esercizi e letture; i minuti fatti fuori (video, riunioni…) si aggiungono a mano. Mostra "in linea / indietro" e i minuti al giorno necessari.
- Pausa della serie 🧊: un giorno saltato a settimana non azzera la serie.
- 16 medaglie, calcolate dai progressi.
- 3 letture tocca-e-traduci (AI, padel, domotica) con 2 domande ciascuna.
- Niente promemoria/notifiche (scelta dell'utente).
- Dati salvati in più: `theme`, `goal`, `minutes`, `freezeUsed`, `bestStreak`, `read`.

## Test di livello (dicembre 2026)

- 45 domande che si adattano (15 ascolto, 15 lettura, 15 lessico), livelli A1–C1, circa 40 minuti.
- Calcolo: modello statistico di Rasch con probabilità di indovinare; stima e precisione dopo ogni risposta.
  In simulazione indovina il livello nel 90-97% dei casi (errore medio 0,2 livelli), se le domande sono tarate bene.
- Parlato facoltativo: 5 frasi da leggere, voto indicativo che non cambia il livello. Niente scrittura.
- Banca: 150 domande + 10 di parlato in `testbank.js`. Da arrivare a ~400 a blocchi. Nei test successivi preferisce domande mai viste.
- Ogni 28 giorni. Il risultato regola voce e microfono e diventa il livello di partenza dell'obiettivo.
- Controllo: l'utente fa una volta EF SET e scrive il punteggio; l'app confronta. Se non coincide, ritarare le domande.
- Dati salvati in più: `tests`, `seenItems`, `efset`.

## Allenamento e contenuti nuovi (dicembre 2026)

- Contenuti: 16 lezioni (7 nuove: presentazioni, trattative, sicurezza in cantiere, treni e auto, reclami, corsi online, fitness) e 150 parole (50 per contesto).
- Scrittura: completi la frase scrivendo la parola che manca, o scrivi in inglese la parola italiana. Un errore di battitura è perdonato.
- ⭐ Le mie parole: aggiungi parole tue (inglese, italiano, frase ed emoji facoltative). Entrano prima delle altre nelle parole nuove, nel ripasso e nella scrittura. Dato salvato in più: `myWords`.
- 🏋️ Allenamento (file `practice.js`): scrittura, 🎧 dettato, 🧩 riordina la frase, 🗣️ rispondi a voce (18 domande aperte, controllo delle idee chiave, non cambiano il ripasso), 🚗 ascolto in auto (inglese → italiano → inglese, a mani libere, schermo acceso).

## Rimandato a dopo

Test iniziale, livelli e medaglie, conversazioni libere con AI, salvataggio in cloud, audio registrato, foto per le parole astratte al posto delle emoji, traduzione scritta.

## Come la costruiamo (Fase 2, con /ponytail)

1. Una lezione completa che funziona nel browser del computer.
2. Punti, serie di giorni e salvataggio.
3. Ripasso delle frasi sbagliate.
4. Le altre 8 lezioni.
5. Sezione vocaboli con le 90 parole.
6. Funzionamento offline e installazione (PWA).
7. Pubblicazione su GitHub Pages e installazione sull'iPhone.
