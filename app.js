const MAX_NUMBER = 90;
const CARD_COLS = 3;
const CARD_ROWS = 5;
const DEFAULT_INTERVAL_SECONDS = 3;
const PAIR_CODE_STORAGE_KEY = "bingoPairCode";
const DEFAULT_SEED = "";

const state = {
  drawPool: [],
  calledNumbers: [],
  currentNumber: null,
  cards: [],
  cardSeed: DEFAULT_SEED,
  audioByNumber: new Map(),
  loadedSounds: 0,
  failedSounds: 0,
  autoRunTimer: null,
  pairCode: ""
};

let liveStorageKey = "bingoLiveState";
let stateChannel = null;

const ui = {
  soundStatus: document.getElementById("soundStatus"),
  gameStatus: document.getElementById("gameStatus"),
  openTvLink: document.getElementById("openTvLink"),
  pairCodeInput: document.getElementById("pairCodeInput"),
  copyPlayerLinkBtn: document.getElementById("copyPlayerLinkBtn"),
  newSessionBtn: document.getElementById("newSessionBtn"),
  drawBtn: document.getElementById("drawBtn"),
  newGameBtn: document.getElementById("newGameBtn"),
  autoRunSeconds: document.getElementById("autoRunSeconds"),
  manualIntervalSeconds: document.getElementById("manualIntervalSeconds"),
  autoRunBtn: document.getElementById("autoRunBtn"),
  pauseBtn: document.getElementById("pauseBtn"),
  currentNumber: document.getElementById("currentNumber"),
  calledCount: document.getElementById("calledCount"),
  remainingCount: document.getElementById("remainingCount"),
  calledHistory: document.getElementById("calledHistory"),
  numberBoard: document.getElementById("numberBoard"),
  cardCount: document.getElementById("cardCount"),
  cardSeed: document.getElementById("cardSeed"),
  cardsPerPage: document.getElementById("cardsPerPage"),
  generateCardsBtn: document.getElementById("generateCardsBtn"),
  exportPdfBtn: document.getElementById("exportPdfBtn"),
  generateExportBtn: document.getElementById("generateExportBtn"),
  validationSeed: document.getElementById("validationSeed"),
  validationCardNumber: document.getElementById("validationCardNumber"),
  validationClaimType: document.getElementById("validationClaimType"),
  validateClaimBtn: document.getElementById("validateClaimBtn"),
  claimStatus: document.getElementById("claimStatus"),
  cardsStatus: document.getElementById("cardsStatus"),
  cardsGrid: document.getElementById("cardsGrid")
};

init();

function init() {
  setupPairing();
  buildNumberBoard();
  wireEvents();
  startNewGame();
  preloadSounds();
}

function wireEvents() {
  ui.copyPlayerLinkBtn.addEventListener("click", copyPlayerLink);
  ui.newSessionBtn.addEventListener("click", createNewSession);
  ui.drawBtn.addEventListener("click", drawNextNumber);
  ui.newGameBtn.addEventListener("click", startNewGame);
  ui.autoRunBtn.addEventListener("click", startAutoRun);
  ui.pauseBtn.addEventListener("click", () => pauseAutoRun(true));

  ui.generateCardsBtn.addEventListener("click", () => {
    generateAndRenderCards();
  });

  ui.exportPdfBtn.addEventListener("click", () => {
    exportCardsToPdf();
  });

  ui.generateExportBtn.addEventListener("click", () => {
    generateAndRenderCards();
    exportCardsToPdf();
  });

  ui.validateClaimBtn.addEventListener("click", validateClaim);
}

function startNewGame() {
  pauseAutoRun();

  state.drawPool = shuffleArray(Array.from({ length: MAX_NUMBER }, (_, index) => index + 1));
  state.calledNumbers = [];
  state.currentNumber = null;

  ui.currentNumber.textContent = "--";
  ui.calledCount.textContent = "0";
  ui.remainingCount.textContent = String(MAX_NUMBER);
  ui.calledHistory.textContent = "None yet";
  ui.drawBtn.disabled = false;
  ui.autoRunBtn.disabled = false;
  ui.pauseBtn.disabled = true;
  ui.gameStatus.textContent = "Game ready";

  updateNumberBoard();
  publishLiveState("reset");
}

function drawNextNumber() {
  if (!ensureActiveSeed()) {
    return;
  }

  if (state.drawPool.length === 0) {
    pauseAutoRun();
    ui.gameStatus.textContent = "All numbers already called";
    ui.drawBtn.disabled = true;
    ui.autoRunBtn.disabled = true;
    return;
  }

  const nextNumber = state.drawPool.pop();
  state.calledNumbers.push(nextNumber);
  state.currentNumber = nextNumber;

  ui.currentNumber.textContent = String(nextNumber);
  ui.calledCount.textContent = String(state.calledNumbers.length);
  ui.remainingCount.textContent = String(state.drawPool.length);
  ui.calledHistory.textContent = state.calledNumbers.join(", ");
  ui.gameStatus.textContent = `Called ${nextNumber}`;

  if (state.drawPool.length === 0) {
    pauseAutoRun();
    ui.drawBtn.disabled = true;
    ui.autoRunBtn.disabled = true;
    ui.gameStatus.textContent = "Game complete: all 90 numbers called";
  }

  updateNumberBoard();
  playNumberSound(nextNumber);
  publishLiveState("draw");
}

function startAutoRun() {
  if (!ensureActiveSeed()) {
    return;
  }

  if (state.drawPool.length === 0) {
    ui.gameStatus.textContent = "Start a new game before Auto Run.";
    return;
  }

  pauseAutoRun(false);

  const seconds = getAutoRunIntervalSeconds();
  if (seconds === null) {
    ui.gameStatus.textContent = "Manual interval must be between 1 and 120 seconds.";
    return;
  }

  const intervalMs = seconds * 1000;

  ui.autoRunBtn.disabled = true;
  ui.pauseBtn.disabled = false;
  ui.gameStatus.textContent = `Auto Run active (${intervalMs / 1000}s)`;

  state.autoRunTimer = setInterval(() => {
    drawNextNumber();
    if (state.drawPool.length === 0) {
      pauseAutoRun(false);
    }
  }, intervalMs);
}

function getAutoRunIntervalSeconds() {
  const manualValue = ui.manualIntervalSeconds.value.trim();

  if (manualValue !== "") {
    const manualSeconds = Number.parseInt(manualValue, 10);
    if (!Number.isInteger(manualSeconds) || manualSeconds < 1 || manualSeconds > 120) {
      return null;
    }
    return manualSeconds;
  }

  const selectedSeconds = Number.parseInt(ui.autoRunSeconds.value, 10);
  if (!Number.isInteger(selectedSeconds) || selectedSeconds < 1) {
    return DEFAULT_INTERVAL_SECONDS;
  }

  return selectedSeconds;
}

function pauseAutoRun(updateStatus = false) {
  const wasRunning = state.autoRunTimer !== null;

  if (state.autoRunTimer !== null) {
    clearInterval(state.autoRunTimer);
    state.autoRunTimer = null;
  }

  ui.autoRunBtn.disabled = state.drawPool.length === 0;
  ui.pauseBtn.disabled = true;

  if (updateStatus && wasRunning && state.drawPool.length > 0) {
    ui.gameStatus.textContent = "Auto Run paused";
  }
}

function buildNumberBoard() {
  const fragment = document.createDocumentFragment();

  for (let number = 1; number <= MAX_NUMBER; number += 1) {
    const cell = document.createElement("div");
    cell.className = "number-cell";
    cell.id = `number-${number}`;
    cell.textContent = String(number);
    fragment.appendChild(cell);
  }

  ui.numberBoard.appendChild(fragment);
}

function updateNumberBoard() {
  for (let number = 1; number <= MAX_NUMBER; number += 1) {
    const cell = document.getElementById(`number-${number}`);
    if (!cell) {
      continue;
    }

    cell.classList.remove("called", "current");

    if (state.calledNumbers.includes(number)) {
      cell.classList.add("called");
    }

    if (state.currentNumber === number) {
      cell.classList.add("current");
    }
  }
}

function preloadSounds() {
  let completed = 0;

  for (let number = 1; number <= MAX_NUMBER; number += 1) {
    preloadSingleSound(number)
      .then((audio) => {
        state.loadedSounds += 1;
        state.audioByNumber.set(number, audio);
      })
      .catch(() => {
        state.failedSounds += 1;
      })
      .finally(() => {
        completed += 1;
        ui.soundStatus.textContent = `Loading sounds: ${completed}/${MAX_NUMBER}`;

        if (completed === MAX_NUMBER) {
          if (state.failedSounds === 0) {
            ui.soundStatus.textContent = `Sounds ready: ${state.loadedSounds}/${MAX_NUMBER}`;
          } else {
            ui.soundStatus.textContent = `Sounds ready with issues: ${state.loadedSounds}/${MAX_NUMBER}`;
          }
        }
      });
  }
}

function preloadSingleSound(number) {
  return new Promise((resolve, reject) => {
    const audio = new Audio(`sounds/${number}.wav`);
    let done = false;

    const finish = (isSuccess) => {
      if (done) {
        return;
      }
      done = true;
      clearTimeout(timeoutId);
      audio.removeEventListener("canplaythrough", onSuccess);
      audio.removeEventListener("error", onFailure);
      if (isSuccess) {
        resolve(audio);
      } else {
        reject(new Error(`Failed sound ${number}`));
      }
    };

    const onSuccess = () => finish(true);
    const onFailure = () => finish(false);

    const timeoutId = setTimeout(() => {
      finish(false);
    }, 4000);

    audio.preload = "auto";
    audio.addEventListener("canplaythrough", onSuccess, { once: true });
    audio.addEventListener("error", onFailure, { once: true });
    audio.load();
  });
}

function playNumberSound(number) {
  const audio = state.audioByNumber.get(number);

  if (!audio) {
    ui.gameStatus.textContent = `Called ${number} (sound missing)`;
    return;
  }

  audio.currentTime = 0;
  audio.play().catch(() => {
    ui.gameStatus.textContent = `Called ${number} (audio blocked by browser)`;
  });
}

function generateAndRenderCards() {
  const requested = Number.parseInt(ui.cardCount.value, 10);
  const seed = normalizeSeed(ui.cardSeed.value);

  if (!Number.isInteger(requested) || requested < 1 || requested > 300) {
    ui.cardsStatus.textContent = "Enter a valid card count between 1 and 300.";
    return;
  }

  if (!seed) {
    ui.cardsStatus.textContent = "Enter a game seed before generating cards.";
    ui.cardSeed.focus();
    return;
  }

  state.cardSeed = seed;
  ui.cardSeed.value = seed;
  ui.validationSeed.value = seed;

  state.cards = generateCardsForSeed(seed, requested);

  renderCards();
  ui.cardsStatus.textContent = `Generated ${state.cards.length} cards with seed ${seed}.`;
}

function generateCardsForSeed(seed, totalCards) {
  const cards = [];

  for (let cardNumber = 1; cardNumber <= totalCards; cardNumber += 1) {
    cards.push(generateCardFromSeedAndNumber(seed, cardNumber));
  }

  return cards;
}

function generateCardFromSeedAndNumber(seed, cardNumber) {
  const rng = buildSeededRandom(`${seed}|${cardNumber}`);
  const uniqueNumbers = new Set();

  while (uniqueNumbers.size < CARD_COLS * CARD_ROWS) {
    uniqueNumbers.add(randomIntFromRng(rng, 1, MAX_NUMBER));
  }

  const values = shuffleArrayWithRng(Array.from(uniqueNumbers), rng);
  const rows = [];

  for (let row = 0; row < CARD_ROWS; row += 1) {
    const start = row * CARD_COLS;
    rows.push(values.slice(start, start + CARD_COLS));
  }

  return {
    id: cardNumber,
    rows
  };
}

function validateClaim() {
  const seed = normalizeSeed(ui.validationSeed.value || ui.cardSeed.value);
  const cardNumber = Number.parseInt(ui.validationCardNumber.value, 10);
  const claimType = ui.validationClaimType.value;

  if (!seed) {
    ui.claimStatus.textContent = "Enter a seed to validate a claim.";
    return;
  }

  if (!Number.isInteger(cardNumber) || cardNumber < 1) {
    ui.claimStatus.textContent = "Enter a valid card number (1 or higher).";
    return;
  }

  if (state.calledNumbers.length === 0) {
    ui.claimStatus.textContent = "No numbers called yet. Validate after calls start.";
    return;
  }

  const card = generateCardFromSeedAndNumber(seed, cardNumber);
  const calledSet = new Set(state.calledNumbers);
  const matchedLines = findCompletedLines(card, calledSet);
  const isBingo = card.rows.every((row) => row.every((value) => calledSet.has(value)));

  if (claimType === "line") {
    if (matchedLines.length === 0) {
      ui.claimStatus.textContent = `Card ${cardNumber} line claim is not valid yet.`;
      return;
    }

    const lineLabel = matchedLines.join(", ");
    announceClaim(`Valid line on card ${cardNumber}. Completed row ${lineLabel}.`);
    ui.claimStatus.textContent = `Valid line: card ${cardNumber}, row ${lineLabel}.`;
    return;
  }

  if (!isBingo) {
    ui.claimStatus.textContent = `Card ${cardNumber} bingo claim is not valid yet.`;
    return;
  }

  announceClaim(`Bingo confirmed on card ${cardNumber}.`);
  ui.claimStatus.textContent = `Valid bingo: card ${cardNumber}.`;
}

function findCompletedLines(card, calledSet) {
  const lines = [];

  for (let rowIndex = 0; rowIndex < card.rows.length; rowIndex += 1) {
    const row = card.rows[rowIndex];
    const complete = row.every((value) => calledSet.has(value));
    if (complete) {
      lines.push(String(rowIndex + 1));
    }
  }

  return lines;
}

function announceClaim(message) {
  ui.gameStatus.textContent = message;

  if (typeof window.speechSynthesis !== "undefined") {
    const utterance = new SpeechSynthesisUtterance(message);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }
}

function renderCards() {
  ui.cardsGrid.innerHTML = "";

  const fragment = document.createDocumentFragment();

  for (const card of state.cards) {
    const cardEl = document.createElement("article");
    cardEl.className = "card";

    const title = document.createElement("h4");
    title.textContent = `Card ${card.id}`;
    cardEl.appendChild(title);

    const table = document.createElement("table");
    const tbody = document.createElement("tbody");
    const previewRows = buildHorizontalPreviewRows(card);

    for (const row of previewRows) {
      const rowEl = document.createElement("tr");
      for (const number of row) {
        const cell = document.createElement("td");
        cell.textContent = String(number);
        rowEl.appendChild(cell);
      }
      tbody.appendChild(rowEl);
    }

    table.appendChild(tbody);
    cardEl.appendChild(table);
    fragment.appendChild(cardEl);
  }

  ui.cardsGrid.appendChild(fragment);
}

function buildHorizontalPreviewRows(card) {
  const rows = [];

  for (let row = 0; row < CARD_COLS; row += 1) {
    const values = [];
    for (let col = 0; col < CARD_ROWS; col += 1) {
      values.push(card.rows[col][row]);
    }
    rows.push(values);
  }

  return rows;
}

function exportCardsToPdf() {
  if (state.cards.length === 0) {
    ui.cardsStatus.textContent = "Generate cards first before exporting PDF.";
    return;
  }

  if (!window.jspdf || !window.jspdf.jsPDF) {
    ui.cardsStatus.textContent = "PDF library not loaded yet. Please try again.";
    return;
  }

  const cardsPerPage = Number.parseInt(ui.cardsPerPage.value, 10) === 6 ? 6 : 4;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a4"
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 28;
  const marginY = 42;
  const gapX = 16;
  const gapY = 16;

  const cols = cardsPerPage === 6 ? 3 : 2;
  const rows = cardsPerPage === 6 ? 2 : 2;

  const cardWidth = (pageWidth - marginX * 2 - gapX * (cols - 1)) / cols;
  const cardHeight = (pageHeight - marginY * 2 - gapY * (rows - 1)) / rows;

  let pageNumber = 1;

  for (let index = 0; index < state.cards.length; index += 1) {
    if (index > 0 && index % cardsPerPage === 0) {
      doc.addPage();
      pageNumber += 1;
    }

    const indexWithinPage = index % cardsPerPage;
    const col = indexWithinPage % cols;
    const row = Math.floor(indexWithinPage / cols);

    const x = marginX + col * (cardWidth + gapX);
    const y = marginY + row * (cardHeight + gapY);

    drawCardInPdf(doc, state.cards[index], x, y, cardWidth, cardHeight);

    if (indexWithinPage === 0) {
      const pageLabel = `Bingo Cards 3x5 (Horizontal) - Page ${pageNumber}`;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text(pageLabel, marginX, 24);
      doc.setFont("helvetica", "normal");
    }
  }

  doc.save(`bingo-cards-${formatTimestampForFile()}.pdf`);
  ui.cardsStatus.textContent = `Exported ${state.cards.length} cards to PDF.`;
}

function drawCardInPdf(doc, card, x, y, width, height) {
  const printCols = 5;
  const printRows = 3;
  const titleHeight = 22;
  const innerPadding = 10;
  const gridY = y + titleHeight;
  const gridHeight = height - titleHeight - innerPadding;
  const rowHeight = gridHeight / printRows;
  const colWidth = (width - innerPadding * 2) / printCols;

  doc.setDrawColor(60, 60, 60);
  doc.setLineWidth(1);
  doc.roundedRect(x, y, width, height, 6, 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`Card ${card.id}`, x + 10, y + 14);
  doc.text(`Seed ${state.cardSeed}`, x + width - 10, y + 14, { align: "right" });

  const gridX = x + innerPadding;

  doc.setDrawColor(120, 120, 120);
  doc.setLineWidth(0.7);

  for (let r = 0; r <= printRows; r += 1) {
    const yLine = gridY + r * rowHeight;
    doc.line(gridX, yLine, gridX + printCols * colWidth, yLine);
  }

  for (let c = 0; c <= printCols; c += 1) {
    const xLine = gridX + c * colWidth;
    doc.line(xLine, gridY, xLine, gridY + printRows * rowHeight);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);

  for (let r = 0; r < printRows; r += 1) {
    for (let c = 0; c < printCols; c += 1) {
      const value = String(card.rows[c][r]);
      const textX = gridX + c * colWidth + colWidth / 2;
      const textY = gridY + r * rowHeight + rowHeight / 2 + 5;
      doc.text(value, textX, textY, { align: "center" });
    }
  }
}

function randomIntFromRng(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function shuffleArray(input) {
  const array = [...input];

  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }

  return array;
}

function shuffleArrayWithRng(input, rng) {
  const array = [...input];

  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }

  return array;
}

function buildSeededRandom(seedText) {
  let seed = hashSeedText(seedText);

  return () => {
    seed += 0x6d2b79f5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeedText(seedText) {
  let hash = 2166136261;

  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function normalizeSeed(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().replace(/\s+/g, "-").slice(0, 64);
}

function ensureActiveSeed() {
  const seed = normalizeSeed(ui.cardSeed.value);

  if (!seed) {
    ui.gameStatus.textContent = "Enter game seed before starting calls.";
    ui.cardSeed.focus();
    return false;
  }

  state.cardSeed = seed;
  ui.cardSeed.value = seed;
  ui.validationSeed.value = seed;
  return true;
}

function formatTimestampForFile() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hour = String(now.getHours()).padStart(2, "0");
  const minute = String(now.getMinutes()).padStart(2, "0");
  return `${year}${month}${day}-${hour}${minute}`;
}

function publishLiveState(eventType) {
  const payload = {
    eventType,
    currentNumber: state.currentNumber,
    calledNumbers: state.calledNumbers,
    remainingCount: state.drawPool.length,
    calledCount: state.calledNumbers.length,
    updatedAt: Date.now()
  };

  try {
    localStorage.setItem(liveStorageKey, JSON.stringify(payload));
  } catch (_error) {
    // Ignore storage errors and keep app running.
  }

  if (stateChannel) {
    stateChannel.postMessage(payload);
  }
}

function setupPairing() {
  const storedCode = safeGetStoredPairCode();
  const pairCode = sanitizePairCode(storedCode) || generatePairCode();
  setPairCode(pairCode);
}

function setPairCode(newCode) {
  state.pairCode = newCode;
  liveStorageKey = `bingoLiveState:${newCode}`;

  if (stateChannel) {
    stateChannel.close();
    stateChannel = null;
  }

  if (typeof BroadcastChannel !== "undefined") {
    stateChannel = new BroadcastChannel(`bingo-live:${newCode}`);
  }

  ui.pairCodeInput.value = newCode;
  ui.openTvLink.href = `tv.html?session=${encodeURIComponent(newCode)}`;

  try {
    localStorage.setItem(PAIR_CODE_STORAGE_KEY, newCode);
  } catch (_error) {
    // Ignore storage failures.
  }
}

function createNewSession() {
  const nextCode = generatePairCode();
  setPairCode(nextCode);
  startNewGame();
  ui.gameStatus.textContent = "New session created. Share the updated player link.";
}

async function copyPlayerLink() {
  const playerUrl = new URL(ui.openTvLink.getAttribute("href"), window.location.href).toString();

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(playerUrl);
      ui.gameStatus.textContent = "Player link copied";
      return;
    }
  } catch (_error) {
    // Fall back below.
  }

  const fallbackInput = document.createElement("input");
  fallbackInput.value = playerUrl;
  document.body.appendChild(fallbackInput);
  fallbackInput.select();
  document.execCommand("copy");
  fallbackInput.remove();
  ui.gameStatus.textContent = "Player link copied";
}

function safeGetStoredPairCode() {
  try {
    return localStorage.getItem(PAIR_CODE_STORAGE_KEY);
  } catch (_error) {
    return null;
  }
}

function sanitizePairCode(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

function generatePairCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";

  for (let i = 0; i < 6; i += 1) {
    const index = Math.floor(Math.random() * alphabet.length);
    code += alphabet[index];
  }

  return code;
}
