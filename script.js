"use strict";

/* Tombola Digitale
   Modalità: tutto in uno, estrazione e proiettore.
   Con il codice partita, estrazione, controllo e proiettore si
   sincronizzano tra dispositivi diversi (WebRTC tramite PeerJS);
   tra finestre dello stesso browser resta BroadcastChannel. */

const STORAGE_KEY = "tombola-digitale-v2";
const CHANNEL_NAME = "tombola_channel";
const THEMES = ["natale", "notte", "classica"];
const THEME_LABELS = { natale: "Natale", notte: "Notte", classica: "Classica" };
const PLAYLISTS = {
  festa: {
    id: "37i9dQZF1DWSWLO5zZahGQ",
    description: "Canzoni di Natale di Spotify: Mariah Carey, Wham!, Michael Bublé, Il Volo e le hit delle feste. Premi play e lascia suonare durante la partita.",
  },
  classici: {
    id: "37i9dQZF1DX0Yxoavh5qJV",
    description: "Christmas Hits di Spotify: le più grandi canzoni di Natale di sempre, dai classici intramontabili alle hit moderne.",
  },
  jazz: {
    id: "37i9dQZF1DX5D4gDh3HAsM",
    description: "Christmas Jazz di Spotify: versioni jazz eleganti, perfette come sottofondo mentre si annunciano i numeri.",
  },
};
const sourceId = Math.random().toString(36).slice(2);

const $ = (id) => document.getElementById(id);
const els = {
  ball: $("ball"),
  currentNumber: $("currentNumber"),
  ballCaption: $("ballCaption"),
  drawBtn: $("drawBtn"),
  undoBtn: $("undoBtn"),
  autoBtn: $("autoBtn"),
  autoInterval: $("autoInterval"),
  statDrawn: $("statDrawn"),
  statLeft: $("statLeft"),
  statPercent: $("statPercent"),
  progressFill: $("progressFill"),
  historyChips: $("historyChips"),
  prizeGrid: $("prizeGrid"),
  verifyInput: $("verifyInput"),
  verifyBtn: $("verifyBtn"),
  verifyResult: $("verifyResult"),
  resetBtn: $("resetBtn"),
  board: $("board"),
  boardStatus: $("boardStatus"),
  numberOverlay: $("numberOverlay"),
  overlayNumber: $("overlayNumber"),
  announcementOverlay: $("announcementOverlay"),
  announcementText: $("announcementText"),
  closeAnnouncementBtn: $("closeAnnouncementBtn"),
  confirmModal: $("confirmModal"),
  cancelResetBtn: $("cancelResetBtn"),
  confirmResetBtn: $("confirmResetBtn"),
  toast: $("toast"),
  liveRegion: $("liveRegion"),
  musicBtn: $("musicBtn"),
  musicBlock: $("musicBlock"),
  spotifyFrame: $("spotifyFrame"),
  spotifyOpenLink: $("spotifyOpenLink"),
  playlistDescription: $("playlistDescription"),
  customPlaylistInput: $("customPlaylistInput"),
  connectPlaylistBtn: $("connectPlaylistBtn"),
  voiceBtn: $("voiceBtn"),
  themeBtn: $("themeBtn"),
  fullscreenBtn: $("fullscreenBtn"),
  openProjectorBtn: $("openProjectorBtn"),
  verifyCardInput: $("verifyCardInput"),
  verifyCardBtn: $("verifyCardBtn"),
  connectBtn: $("connectBtn"),
  connectBtnLabel: $("connectBtnLabel"),
  connectModal: $("connectModal"),
  connectSetup: $("connectSetup"),
  connectStatus: $("connectStatus"),
  createRoomBtn: $("createRoomBtn"),
  joinCodeInput: $("joinCodeInput"),
  joinRoleSelect: $("joinRoleSelect"),
  joinRoomBtn: $("joinRoomBtn"),
  roomCode: $("roomCode"),
  roomRole: $("roomRole"),
  presenceList: $("presenceList"),
  shareLinks: $("shareLinks"),
  copyProjectorLinkBtn: $("copyProjectorLinkBtn"),
  copyCheckerLinkBtn: $("copyCheckerLinkBtn"),
  disconnectBtn: $("disconnectBtn"),
  closeConnectBtn: $("closeConnectBtn"),
  spotifyStatus: $("spotifyStatus"),
  spotifyLoginBtn: $("spotifyLoginBtn"),
  spotifyLogoutBtn: $("spotifyLogoutBtn"),
  spotifyPlayer: $("spotifyPlayer"),
  spotifyTrack: $("spotifyTrack"),
  spotifyPrevBtn: $("spotifyPrevBtn"),
  spotifyPlayBtn: $("spotifyPlayBtn"),
  spotifyNextBtn: $("spotifyNextBtn"),
  spotifySetup: $("spotifySetup"),
  spotifyClientIdInput: $("spotifyClientIdInput"),
  spotifySaveClientBtn: $("spotifySaveClientBtn"),
};

const defaults = { drawn: [], won: {}, theme: "natale", voice: false, playlistId: PLAYLISTS.festa.id, playlistKey: "festa" };
let state = loadState();
let mode = "solo";
let netRole = null; // aggiornato dal blocco codice partita
let rolling = false;
let autoTimer = null;
let toastTimer = null;
let announcementTimer = null;
let numberOverlayTimer = null;
let checkedCellTimer = null;
const cells = [];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function sanitize(raw) {
  const clean = { ...defaults, ...(raw && typeof raw === "object" ? raw : {}) };
  clean.drawn = Array.isArray(clean.drawn)
    ? [...new Set(clean.drawn.filter((n) => Number.isInteger(n) && n >= 1 && n <= 90))]
    : [];
  clean.won = clean.won && typeof clean.won === "object" ? clean.won : {};
  if (!THEMES.includes(clean.theme)) clean.theme = "natale";
  clean.voice = clean.voice === true;
  if (!/^[A-Za-z0-9]{10,}$/.test(clean.playlistId || "")) clean.playlistId = PLAYLISTS.festa.id;
  if (!PLAYLISTS[clean.playlistKey] && clean.playlistKey !== "custom") clean.playlistKey = "festa";
  return clean;
}

function loadState() {
  try {
    if (window.hatchWidget && typeof window.hatchWidget.getState === "function") {
      return sanitize(window.hatchWidget.getState({ ...defaults }));
    }
  } catch (_) { /* anteprima senza bridge: si continua in memoria */ }
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
  } catch (_) {
    return sanitize(null);
  }
}

function saveState() {
  try {
    if (window.hatchWidget && typeof window.hatchWidget.setState === "function") {
      window.hatchWidget.setState({ ...state, drawn: [...state.drawn], won: { ...state.won } });
      return;
    }
  } catch (_) { /* si prova comunque con localStorage */ }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* storage non disponibile */ }
}

/* ---------- Sincronizzazione tra finestre ---------- */
let channel = null;
try { channel = new BroadcastChannel(CHANNEL_NAME); } catch (_) { channel = null; }

function broadcast(type, extra = {}) {
  if (typeof netBroadcast === "function") netBroadcast(type, extra);
  if (!channel) return;
  try {
    channel.postMessage({
      type,
      sourceId,
      drawn: [...state.drawn],
      won: { ...state.won },
      ...extra,
    });
  } catch (_) { /* canale non disponibile */ }
}

function applyRemote(drawn, won, type, extra = {}) {
  state.drawn = sanitize({ drawn }).drawn;
  state.won = won && typeof won === "object" ? won : {};
  saveState();
  render();

  if (type === "draw" && extra.number) {
    if (mode === "projector") showNumberOverlay(extra.number);
    speak(`Numero ${extra.number}`);
  }
  if (type === "announce" && extra.prize) {
    showAnnouncement(extra.prize);
    speak(extra.prize === "TOMBOLA" ? "Tombola!" : `È uscito ${extra.prize.toLowerCase()}`);
  }
  if (type === "reset") {
    stopAuto();
    hideAnnouncement();
    showToast("Nuova partita iniziata");
  }
}

if (channel) {
  channel.onmessage = (event) => {
    const msg = event.data || {};
    if (msg.sourceId === sourceId) return;
    applyRemote(msg.drawn, msg.won, msg.type, msg);
  };
}

window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY || !event.newValue) return;
  try {
    const remote = sanitize(JSON.parse(event.newValue));
    if (JSON.stringify(remote.drawn) === JSON.stringify(state.drawn) &&
        JSON.stringify(remote.won) === JSON.stringify(state.won)) return;
    applyRemote(remote.drawn, remote.won, "sync");
  } catch (_) { /* valore non valido */ }
});

window.addEventListener("hatch-widget-state", (event) => {
  const remote = sanitize(event.detail && event.detail.state);
  if (JSON.stringify(remote.drawn) === JSON.stringify(state.drawn) &&
      JSON.stringify(remote.won) === JSON.stringify(state.won)) return;
  state = remote;
  applyPreferences();
  renderMusic();
  render();
});

/* ---------- Tabellone ---------- */
function buildBoard() {
  const fragment = document.createDocumentFragment();
  for (let n = 1; n <= 90; n += 1) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.textContent = n;
    cell.setAttribute("aria-label", `Numero ${n}`);
    cells[n] = cell;
    fragment.appendChild(cell);
  }
  els.board.appendChild(fragment);
}

function remainingNumbers() {
  const drawnSet = new Set(state.drawn);
  return Array.from({ length: 90 }, (_, i) => i + 1).filter((n) => !drawnSet.has(n));
}

function render() {
  const drawn = state.drawn;
  const last = drawn[drawn.length - 1];
  const drawnSet = new Set(drawn);

  for (let n = 1; n <= 90; n += 1) {
    cells[n].classList.toggle("is-drawn", drawnSet.has(n));
    cells[n].classList.toggle("is-latest", n === last);
    cells[n].setAttribute("aria-label", `Numero ${n}${drawnSet.has(n) ? ", estratto" : ""}`);
  }

  if (!rolling) {
    els.currentNumber.textContent = last || "—";
    els.ballCaption.textContent = last
      ? `Estrazione ${drawn.length} di 90 · ne restano ${90 - drawn.length}`
      : "Nessun numero estratto";
  }

  els.statDrawn.textContent = drawn.length;
  els.statLeft.textContent = 90 - drawn.length;
  els.statPercent.textContent = `${Math.round((drawn.length / 90) * 100)}%`;
  els.progressFill.style.width = `${(drawn.length / 90) * 100}%`;

  els.historyChips.innerHTML = "";
  if (!drawn.length) {
    const empty = document.createElement("span");
    empty.className = "empty-history";
    empty.textContent = "Qui compariranno le estrazioni";
    els.historyChips.appendChild(empty);
  } else {
    [...drawn].reverse().slice(0, 12).forEach((n) => {
      const chip = document.createElement("span");
      chip.className = "history-chip";
      chip.textContent = n;
      els.historyChips.appendChild(chip);
    });
  }

  els.prizeGrid.querySelectorAll("[data-prize]").forEach((btn) => {
    const won = Boolean(state.won[btn.dataset.prize]);
    btn.classList.toggle("is-won", won);
    btn.setAttribute("aria-pressed", String(won));
    btn.title = won ? "Premio assegnato: tocca per annullare" : "Annuncia questo premio";
  });

  const finished = drawn.length === 90;
  els.drawBtn.disabled = rolling || finished || (netRole && netRole !== "host");
  els.drawBtn.querySelector("span").textContent = finished ? "Numeri terminati" : "Estrai numero";
  els.undoBtn.disabled = rolling || !drawn.length || (netRole && netRole !== "host");
  els.autoBtn.disabled = Boolean(netRole && netRole !== "host");

  const wonPrizes = Object.keys(state.won).filter((p) => state.won[p]);
  els.boardStatus.textContent = !drawn.length
    ? "La partita non è ancora iniziata."
    : finished
      ? "Tutti i 90 numeri sono stati estratti. Buona tombola!"
      : `Ultimo numero: ${last}. Estratti ${drawn.length} su 90${wonPrizes.length ? ` · premi assegnati: ${wonPrizes.join(", ").toLowerCase()}` : ""}.`;
}

/* ---------- Estrazione ---------- */
function drawNumber() {
  if (netRole && netRole !== "host") {
    showToast("Estrae solo il dispositivo che ha creato la partita");
    return;
  }
  if (rolling) return;
  const remaining = remainingNumbers();
  if (!remaining.length) {
    showToast("I numeri sono terminati: inizia una nuova partita");
    stopAuto();
    return;
  }

  rolling = true;
  render();
  els.ball.classList.add("is-rolling");
  els.ballCaption.textContent = "Estrazione in corso…";

  const picked = remaining[Math.floor(Math.random() * remaining.length)];
  const spin = window.setInterval(() => {
    els.currentNumber.textContent = remaining[Math.floor(Math.random() * remaining.length)];
  }, reducedMotion ? 90 : 55);

  window.setTimeout(() => {
    window.clearInterval(spin);
    rolling = false;
    els.ball.classList.remove("is-rolling");
    state.drawn.push(picked);
    saveState();
    broadcast("draw", { number: picked });
    render();

    els.ball.classList.remove("is-pop");
    void els.ball.offsetWidth;
    els.ball.classList.add("is-pop");
    els.liveRegion.textContent = `Numero estratto: ${picked}`;
    speak(`Numero ${picked}`);

    if (state.drawn.length === 90) {
      stopAuto();
      burstConfetti(160);
      showToast("Ultimo numero estratto: partita completata");
    }
  }, reducedMotion ? 250 : 720);
}

function undoLast() {
  if (netRole && netRole !== "host") {
    showToast("Può annullare solo il dispositivo che estrae");
    return;
  }
  if (rolling || !state.drawn.length) return;
  const removed = state.drawn.pop();
  saveState();
  broadcast("undo", { number: removed });
  render();
  showToast(`Numero ${removed} annullato: è di nuovo in gioco`);
  els.liveRegion.textContent = `Estrazione del numero ${removed} annullata`;
}

function startAuto() {
  stopAuto();
  const seconds = Number(els.autoInterval.value) || 8;
  els.autoBtn.textContent = "Ferma";
  els.autoBtn.setAttribute("aria-pressed", "true");
  autoTimer = window.setInterval(drawNumber, seconds * 1000);
  showToast(`Estrazione automatica ogni ${seconds} secondi`);
}

function stopAuto() {
  if (autoTimer) window.clearInterval(autoTimer);
  autoTimer = null;
  els.autoBtn.textContent = "Avvia";
  els.autoBtn.setAttribute("aria-pressed", "false");
}

/* ---------- Premi e annunci ---------- */
function announcePrize(prize) {
  if (netRole === "checker") {
    if (net.hostConn && net.hostConn.open) {
      net.hostConn.send({ kind: "intent", action: "announce", prize });
      showToast("Annuncio inviato al dispositivo che estrae");
    } else {
      showToast("Non sei collegato: ricontrolla la connessione");
    }
    return;
  }
  if (netRole === "projector") return;
  if (state.won[prize]) {
    delete state.won[prize];
    saveState();
    broadcast("prize-off", { prize });
    render();
    showToast(`${prize.charAt(0) + prize.slice(1).toLowerCase()} annullato: premio di nuovo disponibile`);
    return;
  }
  state.won[prize] = true;
  saveState();
  broadcast("announce", { prize });
  render();
  showAnnouncement(prize);
  speak(prize === "TOMBOLA" ? "Tombola!" : `È uscito ${prize.toLowerCase()}`);
}

function showAnnouncement(prize) {
  els.announcementText.textContent = prize;
  els.announcementOverlay.hidden = false;
  burstConfetti(prize === "TOMBOLA" ? 240 : 130);
  window.clearTimeout(announcementTimer);
  announcementTimer = window.setTimeout(hideAnnouncement, 6000);
  els.closeAnnouncementBtn.focus({ preventScroll: true });
}

function hideAnnouncement() {
  els.announcementOverlay.hidden = true;
  window.clearTimeout(announcementTimer);
}

function showNumberOverlay(number) {
  els.overlayNumber.textContent = number;
  els.numberOverlay.hidden = false;
  window.clearTimeout(numberOverlayTimer);
  numberOverlayTimer = window.setTimeout(() => { els.numberOverlay.hidden = true; }, 2200);
}

/* ---------- Verifica numero ---------- */
function verifyNumber() {
  const n = Number(els.verifyInput.value);
  window.clearTimeout(checkedCellTimer);
  cells.forEach((cell) => cell && cell.classList.remove("is-checked"));

  if (!Number.isInteger(n) || n < 1 || n > 90) {
    els.verifyResult.textContent = "Inserisci un numero da 1 a 90.";
    els.verifyResult.className = "verify-result is-no";
    return;
  }

  const position = state.drawn.indexOf(n);
  if (position >= 0) {
    els.verifyResult.textContent = `Sì: il ${n} è uscito come ${position + 1}ª estrazione.`;
    els.verifyResult.className = "verify-result is-yes";
  } else {
    els.verifyResult.textContent = `No: il ${n} non è ancora uscito.`;
    els.verifyResult.className = "verify-result is-no";
  }

  if (mode !== "controller") {
    cells[n].classList.add("is-checked");
    cells[n].scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    checkedCellTimer = window.setTimeout(() => cells[n].classList.remove("is-checked"), 2800);
  }
}


function verifyCard() {
  const numbers = [...new Set((els.verifyCardInput.value.match(/\d+/g) || []).map(Number))];
  window.clearTimeout(checkedCellTimer);
  cells.forEach((cell) => cell && cell.classList.remove("is-checked"));
  if (!numbers.length || numbers.some((n) => n < 1 || n > 90)) {
    els.verifyResult.textContent = "Scrivi i numeri della cartella, da 1 a 90, separati da spazio o virgola.";
    els.verifyResult.className = "verify-result is-no";
    return;
  }
  const drawnSet = new Set(state.drawn);
  const missing = numbers.filter((n) => !drawnSet.has(n));
  numbers.forEach((n) => cells[n] && cells[n].classList.add("is-checked"));
  checkedCellTimer = window.setTimeout(
    () => cells.forEach((cell) => cell && cell.classList.remove("is-checked")), 4000);
  if (!missing.length) {
    els.verifyResult.textContent = `Cartella completa: tutti i ${numbers.length} numeri sono usciti.`;
    els.verifyResult.className = "verify-result is-yes";
  } else {
    els.verifyResult.textContent =
      `Usciti ${numbers.length - missing.length} su ${numbers.length}. Mancano: ${missing.join(", ")}.`;
    els.verifyResult.className = "verify-result is-no";
  }
}

/* ---------- Reset ---------- */
function resetGame() {
  if (netRole && netRole !== "host") {
    showToast("La nuova partita la avvia il dispositivo che estrae");
    return;
  }
  state.drawn = [];
  state.won = {};
  stopAuto();
  hideAnnouncement();
  els.numberOverlay.hidden = true;
  els.verifyResult.textContent = "";
  els.verifyInput.value = "";
  saveState();
  broadcast("reset");
  render();
  showToast("Nuova partita pronta: in bocca al lupo!");
  els.liveRegion.textContent = "Nuova partita iniziata";
}

/* ---------- Modalità, tema e preferenze ---------- */
function setMode(nextMode) {
  if (netRole === "projector") nextMode = "projector";
  if (netRole === "checker") nextMode = "solo";
  mode = ["solo", "controller", "projector"].includes(nextMode) ? nextMode : "solo";
  document.body.dataset.mode = mode;
  document.querySelectorAll("[data-mode-btn]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.modeBtn === mode);
  });
  render();
}

function applyPreferences() {
  document.body.dataset.theme = state.theme;
  els.themeBtn.title = `Tema attuale: ${THEME_LABELS[state.theme]}. Tocca per cambiarlo`;
  els.voiceBtn.setAttribute("aria-pressed", String(state.voice));
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { els.toast.hidden = true; }, 3400);
}

/* ---------- Playlist di Natale e voce ---------- */
function renderMusic() {
  const embedUrl = `https://open.spotify.com/embed/playlist/${state.playlistId}?utm_source=generator&theme=0`;
  if (els.spotifyFrame.src !== embedUrl) els.spotifyFrame.src = embedUrl;
  els.spotifyOpenLink.href = `https://open.spotify.com/playlist/${state.playlistId}`;
  document.querySelectorAll("[data-playlist]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.playlist === state.playlistKey);
  });
  els.playlistDescription.textContent = state.playlistKey === "custom"
    ? "La tua playlist Spotify è collegata. Premi play e lascia suonare durante la partita."
    : PLAYLISTS[state.playlistKey].description;
}

function selectPlaylist(key) {
  if (!PLAYLISTS[key]) return;
  state.playlistKey = key;
  state.playlistId = PLAYLISTS[key].id;
  saveState();
  renderMusic();
  if (spotify.started && spotify.ready) playSpotifyPlaylist();
  else showToast("Playlist cambiata: premi play per ascoltarla");
}

function connectCustomPlaylist() {
  const value = els.customPlaylistInput.value.trim();
  const match = value.match(/playlist[/:]([A-Za-z0-9]{10,})/) || value.match(/^([A-Za-z0-9]{22})$/);
  if (!match) {
    showToast("Link non riconosciuto: incolla il link di una playlist Spotify");
    return;
  }
  state.playlistId = match[1];
  state.playlistKey = "custom";
  els.customPlaylistInput.value = "";
  saveState();
  renderMusic();
  if (spotify.started && spotify.ready) playSpotifyPlaylist();
  else showToast("Playlist collegata: premi play per ascoltarla");
}

function speak(text) {
  if (!state.voice || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "it-IT";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch (_) { /* voce non disponibile */ }
}

/* ---------- Neve e coriandoli ---------- */
const snowCanvas = $("snow");
const snowCtx = snowCanvas.getContext("2d");
let flakes = [];

function resizeSnow() {
  snowCanvas.width = window.innerWidth;
  snowCanvas.height = window.innerHeight;
  const count = reducedMotion ? 0 : Math.min(110, Math.floor(window.innerWidth / 13));
  flakes = Array.from({ length: count }, () => ({
    x: Math.random() * snowCanvas.width,
    y: Math.random() * snowCanvas.height,
    r: 1 + Math.random() * 2.6,
    speed: 0.35 + Math.random() * 1.05,
    drift: Math.random() * Math.PI * 2,
  }));
}

function animateSnow() {
  snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
  snowCtx.fillStyle = state.theme === "classica" ? "rgba(122, 84, 30, .30)" : "rgba(255,255,255,.82)";
  flakes.forEach((flake) => {
    flake.y += flake.speed;
    flake.drift += 0.008;
    flake.x += Math.sin(flake.drift) * 0.45;
    if (flake.y > snowCanvas.height + 6) { flake.y = -6; flake.x = Math.random() * snowCanvas.width; }
    snowCtx.beginPath();
    snowCtx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
    snowCtx.fill();
  });
  if (!reducedMotion) window.requestAnimationFrame(animateSnow);
}

const confettiCanvas = $("confetti");
const confettiCtx = confettiCanvas.getContext("2d");
let confettiPieces = [];
let confettiRunning = false;

function burstConfetti(count) {
  if (reducedMotion) return;
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
  const colors = ["#f4c95d", "#e63946", "#2fbf71", "#fff8e7", "#67e8f9"];
  for (let i = 0; i < count; i += 1) {
    confettiPieces.push({
      x: window.innerWidth / 2 + (Math.random() - 0.5) * window.innerWidth * 0.55,
      y: window.innerHeight * 0.32,
      vx: (Math.random() - 0.5) * 13,
      vy: -5 - Math.random() * 9,
      size: 5 + Math.random() * 8,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.32,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 110 + Math.random() * 70,
    });
  }
  if (!confettiRunning) {
    confettiRunning = true;
    window.requestAnimationFrame(animateConfetti);
  }
}

function animateConfetti() {
  confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  confettiPieces = confettiPieces.filter((piece) => piece.life > 0 && piece.y < confettiCanvas.height + 30);
  confettiPieces.forEach((piece) => {
    piece.x += piece.vx;
    piece.y += piece.vy;
    piece.vy += 0.24;
    piece.vx *= 0.99;
    piece.rotation += piece.spin;
    piece.life -= 1;
    confettiCtx.save();
    confettiCtx.translate(piece.x, piece.y);
    confettiCtx.rotate(piece.rotation);
    confettiCtx.fillStyle = piece.color;
    confettiCtx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    confettiCtx.restore();
  });
  if (confettiPieces.length) {
    window.requestAnimationFrame(animateConfetti);
  } else {
    confettiRunning = false;
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  }
}


/* ---------- Codice partita: sincronizzazione tra dispositivi ----------
   Il dispositivo che estrae crea la partita e fa da centro: proiettore e
   controllo si collegano a lui con il codice (connessione diretta WebRTC
   tramite PeerJS). Ogni cambiamento viene inviato a tutti; il controllo
   può chiedere l'annuncio di un premio, che l'estrazione applica e
   ridistribuisce. Serve internet su tutti i dispositivi. */
const ROOM_KEY = "tombola-room-v1";
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const ROLE_LABELS = { host: "Estrazione", checker: "Controllo numeri", projector: "Proiettore" };
const net = {
  role: null, code: null, peer: null, conns: new Map(), hostConn: null,
  presence: [], manualClose: false, retryTimer: null, retries: 0,
};

function peerIdForCode(code) {
  return `tombola-digitale-emanuele-${code.toLowerCase()}`;
}

function makeRoomCode() {
  let code = "";
  const values = new Uint32Array(6);
  (window.crypto || {}).getRandomValues
    ? window.crypto.getRandomValues(values)
    : values.forEach((_, i) => { values[i] = Math.floor(Math.random() * 4294967296); });
  values.forEach((v) => { code += CODE_ALPHABET[v % CODE_ALPHABET.length]; });
  return code;
}

function saveRoomSession() {
  try {
    if (net.role && net.code) sessionStorage.setItem(ROOM_KEY, JSON.stringify({ code: net.code, role: net.role }));
    else sessionStorage.removeItem(ROOM_KEY);
  } catch (_) { /* sessionStorage non disponibile */ }
}

function roomLink(role) {
  const url = new URL(window.location.href);
  url.searchParams.delete("mode");
  url.searchParams.set("codice", net.code);
  url.searchParams.set("ruolo", role === "projector" ? "proiettore" : "controllo");
  return url.toString();
}

function presenceRoles() {
  if (net.role === "host") {
    return ["host", ...[...net.conns.values()].map((entry) => entry.role)];
  }
  return net.presence;
}

function updateConnectUI() {
  const connected = Boolean(net.role && net.code);
  document.body.dataset.role = net.role || "";
  netRole = net.role;
  els.connectSetup.hidden = connected;
  els.connectStatus.hidden = !connected;
  els.connectBtnLabel.textContent = connected ? `Codice ${net.code}` : "Collega dispositivi";
  els.connectBtn.classList.toggle("is-connected", connected);
  if (!connected) return;
  els.roomCode.textContent = net.code;
  els.roomRole.textContent = `Questo dispositivo: ${ROLE_LABELS[net.role]}`;
  els.shareLinks.hidden = net.role !== "host";
  const roles = presenceRoles();
  els.presenceList.innerHTML = "";
  ["host", "checker", "projector"].forEach((role) => {
    const count = roles.filter((r) => r === role).length;
    const pill = document.createElement("span");
    pill.className = `presence-pill${count ? " is-on" : ""}`;
    pill.textContent = `${count ? "●" : "○"} ${ROLE_LABELS[role]}${count > 1 ? ` ×${count}` : ""}${count ? "" : " in attesa"}`;
    els.presenceList.appendChild(pill);
  });
}

function sendPresence() {
  if (net.role !== "host") return;
  const presence = presenceRoles();
  net.conns.forEach(({ conn }) => {
    if (conn.open) conn.send({ kind: "presence", presence });
  });
  updateConnectUI();
}

function netBroadcast(type, extra = {}) {
  if (net.role !== "host") return;
  const message = {
    kind: "state", type, drawn: [...state.drawn], won: { ...state.won },
    presence: presenceRoles(), ...extra,
  };
  net.conns.forEach(({ conn }) => { if (conn.open) conn.send(message); });
}

function destroyPeer() {
  window.clearTimeout(net.retryTimer);
  if (net.peer) {
    try { net.peer.destroy(); } catch (_) { /* già chiuso */ }
  }
  net.peer = null;
  net.conns.clear();
  net.hostConn = null;
}

function disconnectRoom(showMessage = true) {
  net.manualClose = true;
  destroyPeer();
  net.role = null;
  net.code = null;
  net.presence = [];
  net.retries = 0;
  saveRoomSession();
  updateConnectUI();
  render();
  if (showMessage) showToast("Dispositivo scollegato dalla partita");
}

function peerUnavailable() {
  showToast("Collegamento non disponibile: controlla la connessione a internet e riprova");
}

function createRoom(code = makeRoomCode(), restoring = false) {
  if (typeof window.Peer !== "function") { peerUnavailable(); return; }
  destroyPeer();
  net.manualClose = false;
  net.code = code;
  const peer = new window.Peer(peerIdForCode(code), { debug: 0 });
  net.peer = peer;

  peer.on("open", () => {
    net.role = "host";
    net.retries = 0;
    saveRoomSession();
    setMode("controller");
    updateConnectUI();
    render();
    showToast(`Partita creata: codice ${code}. Collegali gli altri dispositivi`);
  });

  peer.on("connection", (conn) => {
    const role = ["projector", "checker"].includes(conn.metadata && conn.metadata.role)
      ? conn.metadata.role : "projector";
    net.conns.set(conn.peer, { conn, role });
    conn.on("open", () => {
      conn.send({
        kind: "state", type: "sync", drawn: [...state.drawn],
        won: { ...state.won }, presence: presenceRoles(),
      });
      sendPresence();
      showToast(`${ROLE_LABELS[role]} collegato`);
    });
    conn.on("data", (data) => {
      if (!data || data.kind !== "intent") return;
      if (data.action === "announce" &&
          ["AMBO", "TERNA", "QUATERNA", "CINQUINA", "TOMBOLA"].includes(data.prize)) {
        announcePrize(data.prize);
      }
    });
    const drop = () => {
      if (net.conns.delete(conn.peer)) {
        sendPresence();
        showToast(`${ROLE_LABELS[role]} scollegato`);
      }
    };
    conn.on("close", drop);
    conn.on("error", drop);
  });

  peer.on("disconnected", () => { if (!net.manualClose) peer.reconnect(); });
  peer.on("error", (error) => {
    if (net.manualClose) return;
    if (error.type === "unavailable-id") {
      if (restoring && net.retries < 5) {
        net.retries += 1;
        net.retryTimer = window.setTimeout(() => createRoom(code, true), 3000);
      } else if (!restoring) {
        createRoom(makeRoomCode());
      } else {
        showToast("Codice già in uso da un altro dispositivo: creane uno nuovo");
        disconnectRoom(false);
      }
      return;
    }
    if (error.type === "network" || error.type === "server-error" || error.type === "socket-error") {
      peerUnavailable();
    }
  });
}

function joinRoom(code, role) {
  if (typeof window.Peer !== "function") { peerUnavailable(); return; }
  destroyPeer();
  net.manualClose = false;
  net.code = code;
  const peer = new window.Peer({ debug: 0 });
  net.peer = peer;

  peer.on("open", () => {
    const conn = peer.connect(peerIdForCode(code), {
      reliable: true, metadata: { role },
    });
    net.hostConn = conn;

    conn.on("open", () => {
      net.role = role;
      net.retries = 0;
      saveRoomSession();
      setMode(role === "projector" ? "projector" : "solo");
      updateConnectUI();
      render();
      showToast(`Collegato alla partita ${code} come ${ROLE_LABELS[role].toLowerCase()}`);
      els.connectModal.hidden = true;
    });

    conn.on("data", (data) => {
      if (!data) return;
      if (data.kind === "presence") {
        net.presence = Array.isArray(data.presence) ? data.presence : [];
        updateConnectUI();
        return;
      }
      if (data.kind === "state") {
        net.presence = Array.isArray(data.presence) ? data.presence : net.presence;
        applyRemote(data.drawn, data.won, data.type, data);
        updateConnectUI();
      }
    });

    const retry = () => {
      if (net.manualClose || net.role !== role) return;
      showToast("Connessione persa: provo a ricollegarmi…");
      net.retryTimer = window.setTimeout(() => joinRoom(code, role), 2500);
    };
    conn.on("close", retry);
    conn.on("error", retry);
  });

  peer.on("disconnected", () => { if (!net.manualClose) peer.reconnect(); });
  peer.on("error", (error) => {
    if (net.manualClose) return;
    if (error.type === "peer-unavailable") {
      if (net.retries < 4) {
        net.retries += 1;
        net.retryTimer = window.setTimeout(() => joinRoom(code, role), 2500);
      } else {
        showToast("Partita non trovata: controlla il codice e che il dispositivo che estrae sia collegato");
        disconnectRoom(false);
        els.connectModal.hidden = false;
      }
      return;
    }
    if (error.type === "network" || error.type === "server-error" || error.type === "socket-error") {
      peerUnavailable();
    }
  });
}

async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch (_) {
    window.prompt("Copia questo link:", text);
  }
}

function initRoomFromUrlOrSession() {
  const params = new URLSearchParams(window.location.search);
  const urlCode = (params.get("codice") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const urlRole = { proiettore: "projector", controllo: "checker" }[params.get("ruolo")];
  if (urlCode.length === 6 && urlRole) {
    els.joinCodeInput.value = urlCode;
    els.joinRoleSelect.value = urlRole;
    joinRoom(urlCode, urlRole);
    return;
  }
  if (urlCode) els.joinCodeInput.value = urlCode;
  try {
    const saved = JSON.parse(sessionStorage.getItem(ROOM_KEY) || "null");
    if (saved && /^[A-Z0-9]{6}$/.test(saved.code || "")) {
      if (saved.role === "host") createRoom(saved.code, true);
      else if (["projector", "checker"].includes(saved.role)) joinRoom(saved.code, saved.role);
    }
  } catch (_) { /* nessuna sessione salvata */ }
}



/* ---------- Spotify Premium: canzoni intere nel sito ----------
   Login OAuth con PKCE (nessun segreto nel codice) + Web Playback SDK:
   la pagina diventa un dispositivo Spotify e riproduce la playlist per
   intero. Serve un'app gratuita su developer.spotify.com/dashboard con
   redirect URI uguale all'indirizzo di questa pagina; il Client ID si
   incolla una tantum nel pannello musica e resta salvato sul dispositivo. */
const SPOTIFY_CLIENT_KEY = "tombola-spotify-client-id";
const SPOTIFY_TOKEN_KEY = "tombola-spotify-token";
const SPOTIFY_VERIFIER_KEY = "tombola-spotify-verifier";
const SPOTIFY_SCOPES = "streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state";
const spotify = { player: null, deviceId: null, ready: false, playing: false, started: false };

function spotifyClientId() {
  try { return (localStorage.getItem(SPOTIFY_CLIENT_KEY) || "").trim(); } catch (_) { return ""; }
}

function spotifyRedirectUri() {
  return `${window.location.origin}${window.location.pathname}`;
}

function spotifyTokens() {
  try { return JSON.parse(localStorage.getItem(SPOTIFY_TOKEN_KEY) || "null"); } catch (_) { return null; }
}

function saveSpotifyTokens(data) {
  const previous = spotifyTokens() || {};
  const tokens = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || previous.refreshToken || null,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  };
  try { localStorage.setItem(SPOTIFY_TOKEN_KEY, JSON.stringify(tokens)); } catch (_) { /* storage pieno */ }
  return tokens;
}

function setSpotifyStatus(message) {
  els.spotifyStatus.textContent = message;
}

function updateSpotifyUI() {
  const loggedIn = Boolean(spotifyTokens());
  els.spotifyLoginBtn.hidden = loggedIn;
  els.spotifyLogoutBtn.hidden = !loggedIn;
  els.spotifyPlayer.hidden = !loggedIn;
  els.spotifyFrame.hidden = loggedIn;
  if (els.spotifyClientIdInput && spotifyClientId()) {
    els.spotifyClientIdInput.value = spotifyClientId();
  }
  if (!loggedIn) {
    setSpotifyStatus(spotifyClientId()
      ? "Per le canzoni intere accedi con Spotify Premium."
      : "Per le canzoni intere serve la configurazione Spotify qui sotto, poi accedi con Premium.");
  }
}

function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function spotifyLogin() {
  const clientId = spotifyClientId();
  if (!clientId) {
    els.spotifySetup.open = true;
    showToast("Prima incolla il Client ID Spotify nella configurazione qui sotto");
    els.spotifyClientIdInput.focus();
    return;
  }
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(48)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = base64Url(new Uint8Array(digest));
  try { sessionStorage.setItem(SPOTIFY_VERIFIER_KEY, verifier); } catch (_) { /* niente sessione */ }
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: spotifyRedirectUri(),
    code_challenge_method: "S256",
    code_challenge: challenge,
    scope: SPOTIFY_SCOPES,
  });
  window.location.href = `https://accounts.spotify.com/authorize?${params}`;
}

async function spotifyTokenRequest(body) {
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: spotifyClientId(), ...body }),
  });
  if (!response.ok) throw new Error(`Spotify token ${response.status}`);
  return saveSpotifyTokens(await response.json());
}

async function spotifyAccessToken() {
  const tokens = spotifyTokens();
  if (!tokens) return null;
  if (tokens.expiresAt - Date.now() > 60000) return tokens.accessToken;
  if (!tokens.refreshToken) return null;
  try {
    const refreshed = await spotifyTokenRequest({
      grant_type: "refresh_token", refresh_token: tokens.refreshToken,
    });
    return refreshed.accessToken;
  } catch (_) {
    return null;
  }
}

async function handleSpotifyCallback() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  if (!code) return false;
  let verifier = null;
  try { verifier = sessionStorage.getItem(SPOTIFY_VERIFIER_KEY); } catch (_) { /* niente sessione */ }
  params.delete("code");
  params.delete("state");
  const clean = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
  window.history.replaceState(null, "", clean);
  if (!verifier) {
    showToast("Accesso Spotify non completato: riprova");
    return false;
  }
  try {
    await spotifyTokenRequest({
      grant_type: "authorization_code",
      code,
      redirect_uri: spotifyRedirectUri(),
      code_verifier: verifier,
    });
    showToast("Spotify collegato: ora le canzoni suonano intere");
    return true;
  } catch (_) {
    showToast("Accesso Spotify non riuscito: controlla Client ID e redirect URI dell'app");
    return false;
  }
}

function initSpotifyPlayer() {
  if (!spotifyTokens() || spotify.player) { updateSpotifyUI(); return; }
  if (!window.Spotify || !window.Spotify.Player) {
    setSpotifyStatus("Lettore Spotify in caricamento…");
    return;
  }
  const player = new window.Spotify.Player({
    name: "Tombola Digitale",
    getOAuthToken: async (callback) => callback(await spotifyAccessToken()),
    volume: 0.8,
  });
  spotify.player = player;

  player.addListener("ready", ({ device_id: deviceId }) => {
    spotify.deviceId = deviceId;
    spotify.ready = true;
    setSpotifyStatus("Spotify Premium collegato: canzoni intere, premi play.");
    updateSpotifyUI();
  });
  player.addListener("not_ready", () => {
    spotify.ready = false;
    setSpotifyStatus("Lettore Spotify non disponibile: ricarica la pagina.");
  });
  player.addListener("player_state_changed", (playback) => {
    if (!playback) return;
    spotify.playing = !playback.paused;
    spotify.started = true;
    const track = playback.track_window && playback.track_window.current_track;
    if (track) {
      const artists = (track.artists || []).map((a) => a.name).join(", ");
      els.spotifyTrack.textContent = `${track.name}${artists ? ` — ${artists}` : ""}`;
    }
    els.spotifyPlayBtn.textContent = spotify.playing ? "⏸ Pausa" : "▶ Play";
  });
  player.addListener("initialization_error", () =>
    setSpotifyStatus("Il browser non supporta il lettore Spotify: prova Chrome o Edge aggiornati."));
  player.addListener("authentication_error", () =>
    setSpotifyStatus("Accesso Spotify scaduto: esci e accedi di nuovo."));
  player.addListener("account_error", () =>
    setSpotifyStatus("Per le canzoni intere nel sito serve Spotify Premium."));
  player.addListener("playback_error", () =>
    showToast("Spotify non riesce a riprodurre: riprova tra qualche secondo"));

  player.connect();
  updateSpotifyUI();
}

window.onSpotifyWebPlaybackSDKReady = () => initSpotifyPlayer();

async function spotifyApi(path, options = {}) {
  const token = await spotifyAccessToken();
  if (!token) throw new Error("no-token");
  return fetch(`https://api.spotify.com/v1${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
}

async function playSpotifyPlaylist() {
  if (!spotify.ready || !spotify.deviceId) {
    showToast("Lettore Spotify non ancora pronto: aspetta qualche secondo");
    return;
  }
  try {
    await spotify.player.activateElement();
  } catch (_) { /* alcuni browser non lo richiedono */ }
  const response = await spotifyApi(
    `/me/player/play?device_id=${encodeURIComponent(spotify.deviceId)}`,
    {
      method: "PUT",
      body: JSON.stringify({ context_uri: `spotify:playlist:${state.playlistId}` }),
    });
  if (response.ok || response.status === 204) {
    spotify.started = true;
    return;
  }
  if (response.status === 404) {
    await spotifyApi("/me/player", {
      method: "PUT",
      body: JSON.stringify({ device_ids: [spotify.deviceId], play: false }),
    });
    const retry = await spotifyApi(
      `/me/player/play?device_id=${encodeURIComponent(spotify.deviceId)}`,
      {
        method: "PUT",
        body: JSON.stringify({ context_uri: `spotify:playlist:${state.playlistId}` }),
      });
    if (retry.ok || retry.status === 204) { spotify.started = true; return; }
  }
  showToast("Spotify non ha avviato la playlist: controlla che l'account sia Premium");
}

async function toggleSpotifyPlayback() {
  if (!spotify.started) {
    await playSpotifyPlaylist();
    return;
  }
  if (spotify.player) await spotify.player.togglePlay();
}

function spotifyLogout() {
  if (spotify.player) spotify.player.disconnect();
  spotify.player = null;
  spotify.deviceId = null;
  spotify.ready = false;
  spotify.started = false;
  try { localStorage.removeItem(SPOTIFY_TOKEN_KEY); } catch (_) { /* niente da rimuovere */ }
  updateSpotifyUI();
  showToast("Spotify scollegato");
}


/* ---------- Eventi ---------- */
els.drawBtn.addEventListener("click", drawNumber);
els.undoBtn.addEventListener("click", undoLast);
els.autoBtn.addEventListener("click", () => (autoTimer ? stopAuto() : startAuto()));
els.autoInterval.addEventListener("change", () => { if (autoTimer) startAuto(); });
els.prizeGrid.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-prize]");
  if (btn) announcePrize(btn.dataset.prize);
});
els.verifyBtn.addEventListener("click", verifyNumber);
els.verifyCardBtn.addEventListener("click", verifyCard);
els.verifyCardInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") verifyCard();
});
els.spotifyLoginBtn.addEventListener("click", spotifyLogin);
els.spotifyLogoutBtn.addEventListener("click", spotifyLogout);
els.spotifyPlayBtn.addEventListener("click", toggleSpotifyPlayback);
els.spotifyNextBtn.addEventListener("click", () => spotify.player && spotify.player.nextTrack());
els.spotifyPrevBtn.addEventListener("click", () => spotify.player && spotify.player.previousTrack());
els.spotifySaveClientBtn.addEventListener("click", () => {
  const value = els.spotifyClientIdInput.value.trim();
  if (!/^[A-Za-z0-9]{20,}$/.test(value)) {
    showToast("Client ID non valido: copialo dalla dashboard Spotify");
    return;
  }
  try { localStorage.setItem(SPOTIFY_CLIENT_KEY, value); } catch (_) { /* storage non disponibile */ }
  updateSpotifyUI();
  showToast("Client ID salvato: ora accedi con Spotify");
});
els.connectBtn.addEventListener("click", () => {
  updateConnectUI();
  els.connectModal.hidden = false;
});
els.closeConnectBtn.addEventListener("click", () => { els.connectModal.hidden = true; });
els.connectModal.addEventListener("click", (event) => {
  if (event.target === els.connectModal) els.connectModal.hidden = true;
});
els.createRoomBtn.addEventListener("click", () => createRoom());
els.joinRoomBtn.addEventListener("click", () => {
  const code = els.joinCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) {
    showToast("Il codice partita ha 6 caratteri: ricontrollalo");
    els.joinCodeInput.focus();
    return;
  }
  joinRoom(code, els.joinRoleSelect.value);
});
els.joinCodeInput.addEventListener("input", () => {
  els.joinCodeInput.value = els.joinCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
});
els.joinCodeInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") els.joinRoomBtn.click();
});
els.copyProjectorLinkBtn.addEventListener("click", () =>
  copyText(roomLink("projector"), "Link proiettore copiato: aprilo sul dispositivo da proiettare"));
els.copyCheckerLinkBtn.addEventListener("click", () =>
  copyText(roomLink("checker"), "Link controllo copiato: aprilo sul dispositivo di chi controlla"));
els.disconnectBtn.addEventListener("click", () => disconnectRoom());
els.verifyInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") verifyNumber();
});
els.resetBtn.addEventListener("click", () => {
  els.confirmModal.hidden = false;
  els.confirmResetBtn.focus();
});
els.cancelResetBtn.addEventListener("click", () => { els.confirmModal.hidden = true; });
els.confirmResetBtn.addEventListener("click", () => {
  els.confirmModal.hidden = true;
  resetGame();
});
els.confirmModal.addEventListener("click", (event) => {
  if (event.target === els.confirmModal) els.confirmModal.hidden = true;
});
els.closeAnnouncementBtn.addEventListener("click", hideAnnouncement);
els.announcementOverlay.addEventListener("click", (event) => {
  if (event.target === els.announcementOverlay) hideAnnouncement();
});

document.querySelectorAll("[data-mode-btn]").forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.modeBtn));
});
document.querySelector(".brand").addEventListener("click", (event) => {
  event.preventDefault();
  setMode("solo");
});

els.openProjectorBtn.addEventListener("click", () => {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("mode", "projector");
    const opened = window.open(url.toString(), "tombola-projector");
    if (!opened) showToast("Il browser ha bloccato la nuova finestra: consenti i popup e riprova");
    else showToast("Finestra proiettore aperta: trascinala sullo schermo da proiettare");
  } catch (_) {
    showToast("Nella versione pubblicata questo pulsante apre la finestra del proiettore");
  }
});

els.musicBtn.addEventListener("click", () => {
  if (mode === "projector") {
    showToast("La musica si gestisce dalla finestra di estrazione, così sul proiettore resta solo il tabellone");
    return;
  }
  els.musicBlock.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  els.musicBlock.classList.add("is-highlighted");
  window.setTimeout(() => els.musicBlock.classList.remove("is-highlighted"), 1800);
  showToast("Scegli la playlist e premi play su Spotify");
});
document.querySelectorAll("[data-playlist]").forEach((btn) => {
  btn.addEventListener("click", () => selectPlaylist(btn.dataset.playlist));
});
els.connectPlaylistBtn.addEventListener("click", connectCustomPlaylist);
els.customPlaylistInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") connectCustomPlaylist();
});
els.voiceBtn.addEventListener("click", () => {
  state.voice = !state.voice;
  saveState();
  applyPreferences();
  showToast(state.voice ? "Annuncio vocale attivo" : "Annuncio vocale disattivato");
  if (state.voice) speak("Annuncio vocale attivo");
});
els.themeBtn.addEventListener("click", () => {
  const next = THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length];
  state.theme = next;
  saveState();
  applyPreferences();
  showToast(`Tema ${THEME_LABELS[next]}`);
});
els.fullscreenBtn.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (_) {
    showToast("Schermo intero non disponibile in questa finestra");
  }
});

document.addEventListener("keydown", (event) => {
  const target = event.target;
  if (target.closest("input, select, textarea")) return;
  if (event.key === "Escape") {
    hideAnnouncement();
    els.confirmModal.hidden = true;
    els.connectModal.hidden = true;
    return;
  }
  if (event.code === "Space" && (target === document.body || target === els.drawBtn)) {
    event.preventDefault();
    if (!els.announcementOverlay.hidden) hideAnnouncement();
    else if (mode !== "projector") drawNumber();
  }
  if ((event.key === "u" || event.key === "U") && mode !== "projector") undoLast();
  if (event.key === "f" || event.key === "F") els.fullscreenBtn.click();
});

window.addEventListener("resize", resizeSnow);

/* ---------- Avvio ---------- */
buildBoard();
applyPreferences();
renderMusic();
const requestedMode = new URLSearchParams(window.location.search).get("mode");
setMode(requestedMode || "solo");
resizeSnow();
animateSnow();
render();
updateConnectUI();
initRoomFromUrlOrSession();
updateSpotifyUI();
handleSpotifyCallback().then(() => initSpotifyPlayer());
