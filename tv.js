const STORAGE_KEY_PREFIX = "bingoLiveState:";
const MAX_NUMBER = 90;
const CHROME_HIDE_DELAY_MS = 5000;

const ui = {
  status: document.getElementById("tvStatus"),
  sessionCodeInput: document.getElementById("sessionCodeInput"),
  connectSessionBtn: document.getElementById("connectSessionBtn"),
  enableAudioBtn: document.getElementById("enableAudioBtn"),
  fullscreenBtn: document.getElementById("fullscreenBtn"),
  currentNumber: document.getElementById("tvCurrentNumber"),
  calledCount: document.getElementById("tvCalledCount"),
  remainingCount: document.getElementById("tvRemainingCount"),
  calledNumbers: document.getElementById("tvCalledNumbers")
};

const state = {
  lastUpdate: 0,
  lastPlayedNumber: null,
  audioEnabled: false,
  audioByNumber: new Map(),
  pairCode: "",
  storageKey: "",
  channel: null,
  chromeHideTimer: null
};

init();

function init() {
  const initialCode = readSessionCodeFromQuery() || "MAIN";
  ui.sessionCodeInput.value = initialCode;

  ui.connectSessionBtn.addEventListener("click", connectFromInput);
  ui.sessionCodeInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      connectFromInput();
    }
  });
  ui.enableAudioBtn.addEventListener("click", enableAudio);
  ui.fullscreenBtn.addEventListener("click", toggleFullscreenMode);

  document.addEventListener("fullscreenchange", onFullscreenChange);
  document.addEventListener("mousemove", scheduleChromeHideInFullscreen);
  document.addEventListener("keydown", scheduleChromeHideInFullscreen);

  connectToSession(initialCode);

  window.addEventListener("storage", (event) => {
    if (event.key !== state.storageKey || !event.newValue) {
      return;
    }

    try {
      const incoming = JSON.parse(event.newValue);
      applyIncomingState(incoming);
    } catch (_error) {
      // Ignore malformed state updates.
    }
  });

  preloadSounds();
}

function connectFromInput() {
  const nextCode = sanitizeCode(ui.sessionCodeInput.value) || "MAIN";
  connectToSession(nextCode);
  ui.sessionCodeInput.value = nextCode;
}

function connectToSession(pairCode) {
  if (state.channel) {
    state.channel.close();
    state.channel = null;
  }

  state.pairCode = pairCode;
  state.storageKey = `${STORAGE_KEY_PREFIX}${pairCode}`;
  state.lastUpdate = 0;
  state.lastPlayedNumber = null;

  if (typeof BroadcastChannel !== "undefined") {
    state.channel = new BroadcastChannel(`bingo-live:${pairCode}`);
    state.channel.addEventListener("message", (event) => {
      applyIncomingState(event.data);
    });
  }

  const url = new URL(window.location.href);
  url.searchParams.set("session", pairCode);
  window.history.replaceState({}, "", url.toString());

  ui.status.textContent = `Connected to session ${pairCode}. Waiting for caller...`;

  const initial = readStoredState();
  if (initial) {
    applyIncomingState(initial, true);
  }
}

function enableAudio() {
  state.audioEnabled = true;
  ui.enableAudioBtn.disabled = true;
  ui.enableAudioBtn.textContent = "Audio Enabled";
  ui.status.textContent = "TV audio ready";

  const silent = new Audio();
  silent.play().catch(() => {
    // Some browsers still block empty playback; live sounds will retry on call.
  });
}

function readStoredState() {
  try {
    const raw = localStorage.getItem(state.storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch (_error) {
    return null;
  }
}

function applyIncomingState(payload, isInitial = false) {
  if (!payload || typeof payload !== "object") {
    return;
  }

  if (typeof payload.updatedAt !== "number") {
    return;
  }

  if (payload.updatedAt < state.lastUpdate) {
    return;
  }

  state.lastUpdate = payload.updatedAt;

  const calledNumbers = Array.isArray(payload.calledNumbers) ? payload.calledNumbers : [];
  const currentNumber = Number.isInteger(payload.currentNumber) ? payload.currentNumber : null;
  const calledCount = Number.isInteger(payload.calledCount) ? payload.calledCount : calledNumbers.length;
  const remainingCount = Number.isInteger(payload.remainingCount)
    ? payload.remainingCount
    : Math.max(0, MAX_NUMBER - calledCount);

  ui.currentNumber.textContent = currentNumber === null ? "--" : String(currentNumber);
  ui.calledCount.textContent = `Called: ${calledCount}`;
  ui.remainingCount.textContent = `Left: ${remainingCount}`;
  renderCalledNumbers(calledNumbers);

  if (payload.eventType === "reset") {
    state.lastPlayedNumber = null;
    ui.status.textContent = `Session ${state.pairCode}: new game started`;
    return;
  }

  if (payload.eventType === "announcement") {
    return;
  }

  if (payload.eventType === "draw") {
    ui.status.textContent = currentNumber
      ? `Session ${state.pairCode}: now calling ${currentNumber}`
      : `Session ${state.pairCode}: waiting for caller...`;

    if (!isInitial && currentNumber !== null && currentNumber !== state.lastPlayedNumber) {
      playNumberSound(currentNumber);
      state.lastPlayedNumber = currentNumber;
    }
  }
}

function preloadSounds() {
  let loaded = 0;

  for (let number = 1; number <= MAX_NUMBER; number += 1) {
    const audio = new Audio(`sounds/${number}.wav`);
    audio.preload = "auto";
    audio.load();
    state.audioByNumber.set(number, audio);
    loaded += 1;
  }

  if (loaded === MAX_NUMBER) {
    ui.status.textContent = state.audioEnabled
      ? "TV audio ready"
      : "Sounds loaded, click Enable TV Audio";
  }
}

function playNumberSound(number) {
  const audio = state.audioByNumber.get(number);
  if (!audio) {
    return;
  }

  audio.currentTime = 0;

  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(() => {
      ui.status.textContent = "Audio blocked, click Enable TV Audio";
      ui.enableAudioBtn.disabled = false;
      ui.enableAudioBtn.textContent = "Enable TV Audio";
    });
  }
}

function renderCalledNumbers(numbers) {
  ui.calledNumbers.innerHTML = "";

  const fragment = document.createDocumentFragment();
  const reversed = [...numbers].reverse();

  for (const value of reversed) {
    const chip = document.createElement("span");
    chip.className = "called-chip";
    chip.textContent = String(value);
    fragment.appendChild(chip);
  }

  ui.calledNumbers.appendChild(fragment);
}

function readSessionCodeFromQuery() {
  const params = new URLSearchParams(window.location.search);
  return sanitizeCode(params.get("session") || "");
}

function sanitizeCode(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

function toggleFullscreenMode() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {
      ui.status.textContent = "Fullscreen blocked by browser";
    });
    return;
  }

  document.exitFullscreen().catch(() => {
    ui.status.textContent = "Could not exit fullscreen";
  });
}

function onFullscreenChange() {
  if (document.fullscreenElement) {
    ui.fullscreenBtn.textContent = "Exit Fullscreen";
    scheduleChromeHideInFullscreen();
    return;
  }

  ui.fullscreenBtn.textContent = "Fullscreen Mode";
  document.body.classList.remove("chrome-hidden");
  if (state.chromeHideTimer !== null) {
    clearTimeout(state.chromeHideTimer);
    state.chromeHideTimer = null;
  }
}

function scheduleChromeHideInFullscreen() {
  if (!document.fullscreenElement) {
    return;
  }

  document.body.classList.remove("chrome-hidden");

  if (state.chromeHideTimer !== null) {
    clearTimeout(state.chromeHideTimer);
  }

  state.chromeHideTimer = setTimeout(() => {
    document.body.classList.add("chrome-hidden");
  }, CHROME_HIDE_DELAY_MS);
}
