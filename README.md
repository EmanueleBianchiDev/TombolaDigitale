# Tombola Digitale

Tabellone digitale moderno per gestire una tombola durante eventi e attività di gruppo, pensato in particolare per l'oratorio e ottimizzato per la proiezione su schermo.

## Modalità

- **Tutto in uno** — estrazione e tabellone nella stessa schermata, ideale con un solo computer.
- **Estrazione** — pannello di controllo essenziale per chi estrae i numeri.
- **Proiettore** — tabellone a tutto schermo, con il numero estratto mostrato in grande.

Il pulsante **Apri proiettore** apre una seconda finestra già in modalità proiettore: trascinala sullo schermo da proiettare. Le finestre dello stesso browser si sincronizzano automaticamente tramite `BroadcastChannel`.

## Funzionalità

- Layout a schermata intera su computer e proiettore: tutto visibile senza scorrere, con numeri grandi e leggibili da lontano
- Estrazione casuale dei numeri da 1 a 90, senza ripetizioni, con animazione della pallina
- Tabellone completo con numeri estratti evidenziati e ultimo numero in risalto
- Annuncio dei premi: ambo, terna, quaterna, cinquina e tombola, con coriandoli
- Annullamento dell'ultima estrazione in caso di errore
- Estrazione automatica a intervalli regolabili
- Storico degli ultimi numeri, statistiche e barra di avanzamento della partita
- Verifica rapida di un numero per il controllo delle cartelle
- Partita salvata nel browser: ricaricando la pagina non si perde nulla
- Playlist di Natale Spotify integrata (Festa, Classici o Jazz), con possibilità di collegare una propria playlist incollando il suo link Spotify
- Annuncio vocale dei numeri in italiano (attivabile)
- Tre temi: Natale, Notte e Classica
- Neve animata, design responsive e scorciatoie da tastiera:
  - `Spazio` — estrai un numero
  - `U` — annulla l'ultima estrazione
  - `F` — schermo intero

## Tecnologie utilizzate

- HTML5
- CSS3
- JavaScript (nessuna libreria esterna)

## Utilizzo

Apri `index.html` nel browser, oppure pubblica la cartella con GitHub Pages. Per usare due schermi, apri il sito, premi **Apri proiettore** e sposta la nuova finestra sul secondo schermo; poi estrai i numeri dalla finestra principale.

> Nota: estrazione e proiettore devono essere finestre dello stesso browser sullo stesso computer, perché la sincronizzazione avviene localmente senza un server.

> Nota sulla musica: la playlist Spotify richiede una connessione a internet e va avviata premendo play nel lettore integrato (i browser bloccano la riproduzione automatica). La musica va gestita dalla finestra di estrazione, così sul proiettore resta solo il tabellone. La riproduzione completa dipende dal proprio account Spotify.

## Autore

Emanuele Bianchi
