# Tombola Digitale

Tabellone digitale moderno per gestire una tombola durante eventi e attività di gruppo, pensato in particolare per l'oratorio e ottimizzato per la proiezione su schermo.

## Modalità

- **Tutto in uno** — estrazione e tabellone nella stessa schermata, ideale con un solo computer.
- **Estrazione** — pannello di controllo essenziale per chi estrae i numeri.
- **Proiettore** — tabellone a tutto schermo, con il numero estratto mostrato in grande.

Il pulsante **Apri proiettore** apre una seconda finestra già in modalità proiettore: trascinala sullo schermo da proiettare. Le finestre dello stesso browser si sincronizzano automaticamente tramite `BroadcastChannel`.

## Codice partita: tre dispositivi sincronizzati

Con il pulsante **Collega dispositivi** puoi usare tre dispositivi diversi, tutti sincronizzati:

1. Sul dispositivo di **chi estrae**, premi **Crea codice partita**: ottieni un codice di 6 caratteri.
2. Sul dispositivo del **proiettore** e su quello di **chi controlla i numeri**, apri il sito, premi **Collega dispositivi**, inserisci il codice e scegli il ruolo. In alternativa, dal dispositivo che estrae puoi copiare i link diretti per proiettore e controllo: aprendoli, il collegamento avviene da solo.

Chi estrae comanda la partita (numeri, annulla, estrazione automatica, premi, nuova partita) e ogni cambiamento arriva subito agli altri dispositivi. Chi controlla non può estrarre, ma può verificare un numero o un'intera cartella e annunciare i premi. Nel pannello di collegamento vedi in tempo reale quali dispositivi sono collegati. Se un dispositivo perde la connessione, si ricollega da solo appena torna la rete.

> Nota: per il codice partita serve una connessione a internet su tutti i dispositivi (va bene anche l'hotspot del telefono). Il collegamento è diretto tra i dispositivi tramite WebRTC (PeerJS), senza un server proprio.

## Funzionalità

- Layout a schermata intera su computer e proiettore: tutto visibile senza scorrere, con numeri grandi e leggibili da lontano
- Estrazione casuale dei numeri da 1 a 90, senza ripetizioni, con animazione della pallina
- Tabellone completo con numeri estratti evidenziati e ultimo numero in risalto
- Annuncio dei premi: ambo, terna, quaterna, cinquina e tombola, con coriandoli
- Annullamento dell'ultima estrazione in caso di errore
- Estrazione automatica a intervalli regolabili
- Storico degli ultimi numeri, statistiche e barra di avanzamento della partita
- Verifica rapida di un numero o di un'intera cartella per il controllo
- Codice partita per sincronizzare estrazione, controllo e proiettore su tre dispositivi diversi
- Partita salvata nel browser: ricaricando la pagina non si perde nulla
- Playlist di Natale Spotify integrata (Festa, Classici o Jazz), con possibilità di collegare una propria playlist incollando il suo link Spotify
- Canzoni intere con Spotify Premium: accesso con il proprio account (OAuth) e lettore integrato con play/pausa, brano precedente e successivo; serve il Client ID di una propria app Spotify gratuita (configurazione una tantum nel pannello musica)
- Annuncio vocale dei numeri in italiano (attivabile)
- Tre temi: Natale, Notte e Classica
- Neve animata, design responsive e scorciatoie da tastiera:
  - `Spazio` — estrai un numero
  - `U` — annulla l'ultima estrazione
  - `F` — schermo intero

## Tecnologie utilizzate

- HTML5
- CSS3
- JavaScript
- [PeerJS](https://peerjs.com/) per il collegamento diretto tra dispositivi (codice partita)

## Utilizzo

Apri `index.html` nel browser, oppure pubblica la cartella con GitHub Pages. Per usare due schermi, apri il sito, premi **Apri proiettore** e sposta la nuova finestra sul secondo schermo; poi estrai i numeri dalla finestra principale.

> Nota: senza codice partita, estrazione e proiettore devono essere finestre dello stesso browser sullo stesso computer, perché la sincronizzazione avviene localmente. Con il codice partita i dispositivi possono essere diversi, ma serve internet su tutti.

> Nota sulla musica: la playlist Spotify richiede una connessione a internet e va avviata premendo play nel lettore integrato (i browser bloccano la riproduzione automatica). La musica va gestita dalla finestra di estrazione, così sul proiettore resta solo il tabellone. La riproduzione completa dipende dal proprio account Spotify.

## Autore

Emanuele Bianchi
