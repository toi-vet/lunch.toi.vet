import { collectEditedMenu, renderDaySection } from './editor.js';
import { ocrMenuImage } from './ocr-menu.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const _DAY_LABELS = {
  maandag: 'Maandag',
  dinsdag: 'Dinsdag',
  woensdag: 'Woensdag',
  donderdag: 'Donderdag',
  vrijdag: 'Vrijdag',
};

const DUTCH_MONTHS = [
  'Januari',
  'Februari',
  'Maart',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Augustus',
  'September',
  'Oktober',
  'November',
  'December',
];

// In-memory application state
const appState = {
  /** @type {'idle'|'processing'|'preview'|'saving'|'success'|'error'} */
  status: 'idle',
  /** @type {object|null} Parsed/edited weekMenu */
  weekMenu: null,
  /** @type {Function|null} Tesseract worker terminate fn */
  cancelOcr: null,
  /** @type {'idle'|'preview'} State to return to on error retry */
  errorReturnState: 'idle',
};

// ─── State management ────────────────────────────────────────────────────────

/**
 * @param {'idle'|'processing'|'preview'|'saving'|'success'|'error'} state
 */
function showState(state) {
  for (const id of [
    'idle-state',
    'processing-state',
    'preview-state',
    'saving-state',
    'success-state',
    'error-state',
  ]) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }
  const target = `${state}-state`;
  const el = document.getElementById(target);
  if (el) el.hidden = false;
  appState.status = state;
}

// ─── File handling ────────────────────────────────────────────────────────────

/**
 * @param {File} file
 * @returns {string|null} error message or null if valid
 */
function validateFile(file) {
  if (!ALLOWED_TYPES.has(file.type)) {
    return 'Alleen PNG, JPG of WEBP bestanden zijn toegestaan.';
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'Bestand is te groot (max 10 MB).';
  }
  return null;
}

/** @param {File} file */
async function handleFileSelected(file) {
  const errorEl = document.getElementById('file-error');
  const error = validateFile(file);
  if (error) {
    if (errorEl) {
      errorEl.textContent = error;
      errorEl.hidden = false;
    }
    return;
  }
  if (errorEl) errorEl.hidden = true;
  await startOcr(file);
}

// ─── OCR ─────────────────────────────────────────────────────────────────────

/** @param {File} file */
async function startOcr(file) {
  showState('processing');

  const progressEl = /** @type {HTMLProgressElement|null} */ (
    document.getElementById('ocr-progress')
  );
  const labelEl = document.getElementById('ocr-progress-label');

  let terminated = false;

  // @ts-ignore — Tesseract loaded from CDN
  const worker = await Tesseract.createWorker('nld');
  await worker.setParameters({ user_defined_dpi: '300' });

  appState.cancelOcr = async () => {
    terminated = true;
    await worker.terminate();
    showState('idle');
  };

  try {
    const text = await ocrMenuImage(file, worker, (pct) => {
      if (progressEl) progressEl.value = pct;
      if (labelEl) labelEl.textContent = `${pct}%`;
    });
    await worker.terminate();
    if (terminated) return;
    await onOcrComplete(text);
  } catch (err) {
    if (terminated) return;
    await worker.terminate();
    showError(`OCR mislukt: ${err instanceof Error ? err.message : 'Onbekende fout'}`);
  }
}

/** @param {string} ocrText */
async function onOcrComplete(ocrText) {
  try {
    const res = await fetch('/api/admin/menu/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ocrText }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      showError(`Verwerking mislukt: ${/** @type {any} */ (body).error ?? res.statusText}`);
      return;
    }

    const { weekMenu, parseErrors } = await res.json();
    appState.weekMenu = weekMenu;
    renderPreview(weekMenu, parseErrors ?? []);
    showState('preview');
  } catch {
    showError('Kon de server niet bereiken. Controleer je verbinding.');
  }
}

// ─── Preview rendering ────────────────────────────────────────────────────────

/**
 * @param {object} weekMenu
 * @param {Array<{line:number,rawText:string,reason:string}>} parseErrors
 */
function renderPreview(weekMenu, parseErrors) {
  // Week info
  const weekDatesEl = document.getElementById('week-dates');
  if (weekDatesEl) weekDatesEl.textContent = formatWeekInfo(weekMenu);

  // Parse errors banner
  const banner = document.getElementById('parse-errors-banner');
  const list = document.getElementById('parse-error-list');
  if (banner && list) {
    if (parseErrors.length > 0) {
      list.innerHTML = '';
      for (const e of parseErrors) {
        const li = document.createElement('li');
        li.textContent = `Regel ${e.line}: "${e.rawText}" — ${e.reason}`;
        list.appendChild(li);
      }
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  // Days editor
  const editor = document.getElementById('days-editor');
  if (!editor) return;
  editor.innerHTML = '';
  for (const day of /** @type {any[]} */ (weekMenu.days)) {
    editor.appendChild(renderDaySection(day));
  }
}

// ─── Collect + validate edited menu ──────────────────────────────────────────

/** @returns {object|null} WeekMenu or null if validation fails */
function collectEditedMenuFromState() {
  const wm = appState.weekMenu;
  if (!wm) return null;
  return collectEditedMenu(wm);
}

// ─── Save ─────────────────────────────────────────────────────────────────────

async function saveMenu() {
  const weekMenu = collectEditedMenuFromState();
  if (!weekMenu) return; // validation errors shown inline

  showState('saving');

  try {
    const res = await fetch('/api/admin/menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weekMenu }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      appState.errorReturnState = 'preview';
      showError(`Opslaan mislukt: ${/** @type {any} */ (body).error ?? res.statusText}`);
      return;
    }

    const { weekId, weekStartDate, weekEndDate } = await res.json();
    const msgEl = document.getElementById('success-message');
    if (msgEl) {
      msgEl.textContent = `Menu voor week ${weekId} (${formatDateRange(weekStartDate, weekEndDate)}) is opgeslagen.`;
    }
    showState('success');
  } catch {
    appState.errorReturnState = 'preview';
    showError('Kon de server niet bereiken. Controleer je verbinding.');
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** @param {object} weekMenu */
function formatWeekInfo(weekMenu) {
  const wm = /** @type {any} */ (weekMenu);
  return `Week ${wm.weekId} \u00B7 ${formatDateRange(wm.weekStartDate, wm.weekEndDate)}`;
}

/**
 * @param {string} startIso  YYYY-MM-DD
 * @param {string} endIso    YYYY-MM-DD
 */
function formatDateRange(startIso, endIso) {
  const s = new Date(`${startIso}T00:00:00Z`);
  const e = new Date(`${endIso}T00:00:00Z`);
  const sy = s.getUTCFullYear();
  const ey = e.getUTCFullYear();
  const sm = `${s.getUTCDate()} ${DUTCH_MONTHS[s.getUTCMonth()]}`;
  const em = `${e.getUTCDate()} ${DUTCH_MONTHS[e.getUTCMonth()]}`;
  return sy !== ey ? `${sm} ${sy} \u2013 ${em} ${ey}` : `${sm} \u2013 ${em}`;
}

/** @param {string} msg */
function showError(msg) {
  const el = document.getElementById('error-message');
  if (el) el.textContent = msg;
  showState('error');
}

// ─── Event wiring ─────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const fileInput = /** @type {HTMLInputElement} */ (document.getElementById('file-input'));
  const chooseBtn = document.getElementById('choose-file-btn');
  const dropZone = document.getElementById('drop-zone');
  const cancelBtn = document.getElementById('cancel-ocr-btn');
  const restartBtn = document.getElementById('restart-btn');
  const confirmBtn = document.getElementById('confirm-btn');
  const newMenuBtn = document.getElementById('new-menu-btn');
  const retryBtn = document.getElementById('retry-btn');

  chooseBtn?.addEventListener('click', () => fileInput?.click());

  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) handleFileSelected(file);
  });

  // Drag and drop
  dropZone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drop-zone--over');
  });
  dropZone?.addEventListener('dragleave', () => dropZone.classList.remove('drop-zone--over'));
  dropZone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drop-zone--over');
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileSelected(file);
  });

  // Keyboard activation of drop zone
  dropZone?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput?.click();
    }
  });

  cancelBtn?.addEventListener('click', () => appState.cancelOcr?.());
  restartBtn?.addEventListener('click', () => {
    appState.weekMenu = null;
    showState('idle');
  });
  confirmBtn?.addEventListener('click', saveMenu);
  newMenuBtn?.addEventListener('click', () => {
    appState.weekMenu = null;
    showState('idle');
  });
  retryBtn?.addEventListener('click', () => {
    showState(appState.errorReturnState === 'preview' && appState.weekMenu ? 'preview' : 'idle');
    appState.errorReturnState = 'idle';
  });
});
