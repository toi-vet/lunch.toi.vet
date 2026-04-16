import { collectEditedMenu, renderDaySection } from './editor.js';

/** @type {string[]} */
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

// ─── App state ────────────────────────────────────────────────────────────────

const appState = {
  /** @type {'list'|'loading-week'|'editing'|'saving'} */
  status: 'list',
  /** @type {Array<{weekId:string,weekStart:string,weekEnd:string,itemCount:number}>} */
  weeks: [],
  page: 1,
  hasMore: false,
  total: 0,
  /** @type {{weekId:string,weekStartDate:string,weekEndDate:string,days:any[]}|null} */
  editingWeek: null,
};

// ─── State display ────────────────────────────────────────────────────────────

/** @param {'list'|'loading-week'|'editing'|'saving'} state */
function showState(state) {
  for (const id of ['list-state', 'loading-week-state', 'editing-state', 'saving-state']) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }
  const el = document.getElementById(`${state}-state`);
  if (el) el.hidden = false;
  appState.status = state;
}

// ─── Week list ────────────────────────────────────────────────────────────────

async function loadPage(page = 1) {
  const listError = document.getElementById('list-error');
  if (listError) listError.hidden = true;

  try {
    const res = await fetch(`/api/admin/history?page=${page}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    /** @type {{weeks:any[],total:number,page:number,hasMore:boolean}} */
    const data = await res.json();

    if (page === 1) {
      appState.weeks = data.weeks;
    } else {
      appState.weeks = [...appState.weeks, ...data.weeks];
    }

    appState.page = data.page;
    appState.hasMore = data.hasMore;
    appState.total = data.total;

    renderWeekList();
  } catch {
    if (listError) {
      listError.textContent = 'Kon de lijst niet laden. Probeer het opnieuw.';
      listError.hidden = false;
    }
  }
}

function renderWeekList() {
  const list = document.getElementById('weeks-list');
  const emptyEl = document.getElementById('list-empty');
  const loadMoreBtn = document.getElementById('load-more-btn');

  if (!list) return;

  list.innerHTML = '';

  if (appState.weeks.length === 0) {
    if (emptyEl) emptyEl.hidden = false;
  } else {
    if (emptyEl) emptyEl.hidden = true;
    for (const week of appState.weeks) {
      list.appendChild(renderWeekRow(week));
    }
  }

  if (loadMoreBtn) {
    loadMoreBtn.hidden = !appState.hasMore;
    loadMoreBtn.textContent = 'Meer laden';
    loadMoreBtn.disabled = false;
  }
}

/**
 * @param {{weekId:string,weekStart:string,weekEnd:string,itemCount:number}} week
 * @returns {HTMLLIElement}
 */
function renderWeekRow(week) {
  const li = document.createElement('li');
  li.className = 'week-row';
  li.dataset.testid = `week-row-${week.weekId}`;
  li.dataset.weekId = week.weekId;

  const label = document.createElement('div');
  label.className = 'week-row__label';
  label.innerHTML = `
    <span class="week-row__id" data-testid="week-row-id">Week ${week.weekId.split('-W')[1]}</span>
    <span class="week-row__dates" data-testid="week-row-dates">${formatDateRange(week.weekStart, week.weekEnd)}</span>
    <span class="week-row__count" data-testid="week-row-count">${week.itemCount} items</span>`;

  const actions = document.createElement('div');
  actions.className = 'week-row__actions';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'btn btn--secondary';
  editBtn.dataset.testid = `edit-btn-${week.weekId}`;
  editBtn.textContent = 'Bewerken';
  editBtn.addEventListener('click', () => openWeekEditor(week.weekId));

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'btn btn--delete';
  deleteBtn.dataset.testid = `delete-btn-${week.weekId}`;
  deleteBtn.textContent = 'Verwijderen';
  deleteBtn.addEventListener('click', () => confirmDeleteWeek(week.weekId, li));

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);
  li.appendChild(label);
  li.appendChild(actions);
  return li;
}

// ─── Edit ─────────────────────────────────────────────────────────────────────

/** @param {string} weekId */
async function openWeekEditor(weekId) {
  const listError = document.getElementById('list-error');
  if (listError) listError.hidden = true;
  showState('loading-week');

  try {
    const res = await fetch(`/api/admin/history/${encodeURIComponent(weekId)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const { weekMenu } = await res.json();
    appState.editingWeek = weekMenu;
    renderEditor(weekMenu);
    showState('editing');
  } catch {
    showState('list');
    if (listError) {
      listError.textContent = 'Kon het menu niet laden. Probeer het opnieuw.';
      listError.hidden = false;
    }
  }
}

/** @param {{weekId:string,weekStartDate:string,weekEndDate:string,days:any[]}} weekMenu */
function renderEditor(weekMenu) {
  const weekInfo = document.getElementById('edit-week-info');
  if (weekInfo) {
    weekInfo.textContent = `Week ${weekMenu.weekId.split('-W')[1]} · ${formatDateRange(weekMenu.weekStartDate, weekMenu.weekEndDate)}`;
  }

  const errorBanner = document.getElementById('edit-errors-banner');
  if (errorBanner) errorBanner.hidden = true;

  const editor = document.getElementById('days-editor');
  if (!editor) return;
  editor.innerHTML = '';
  for (const day of weekMenu.days) {
    editor.appendChild(renderDaySection(day));
  }
}

async function saveEditedWeek() {
  if (!appState.editingWeek) return;

  const weekMenu = collectEditedMenu(appState.editingWeek);
  if (!weekMenu) return; // validation errors shown inline

  showState('saving');

  try {
    const res = await fetch(`/api/admin/history/${encodeURIComponent(weekMenu.weekId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weekMenu }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      showState('editing');
      const errorBanner = document.getElementById('edit-errors-banner');
      const errorMsg = document.getElementById('edit-error-message');
      if (errorBanner && errorMsg) {
        errorMsg.textContent = `Opslaan mislukt: ${/** @type {any} */ (body).error ?? res.statusText}`;
        errorBanner.hidden = false;
      }
      return;
    }

    // Update the in-memory week row so the list reflects the new dates
    const saved = await res.json();
    const idx = appState.weeks.findIndex((w) => w.weekId === saved.weekId);
    if (idx !== -1) {
      appState.weeks[idx].itemCount = saved.itemCount;
    }

    showState('list');
    renderWeekList();
    showSuccessFlash(`Menu voor week ${saved.weekId} is bijgewerkt.`);
  } catch {
    showState('editing');
    const errorBanner = document.getElementById('edit-errors-banner');
    const errorMsg = document.getElementById('edit-error-message');
    if (errorBanner && errorMsg) {
      errorMsg.textContent = 'Kon de server niet bereiken. Controleer je verbinding.';
      errorBanner.hidden = false;
    }
  }
}

// ─── Delete ───────────────────────────────────────────────────────────────────

/**
 * @param {string} weekId
 * @param {HTMLLIElement} rowEl
 */
async function confirmDeleteWeek(weekId, rowEl) {
  const weekLabel = `week ${weekId.split('-W')[1]}`;
  if (
    !confirm(
      `Weet je zeker dat je het menu voor ${weekLabel} wilt verwijderen? Dit kan niet ongedaan worden gemaakt.`,
    )
  ) {
    return;
  }

  try {
    const res = await fetch(`/api/admin/history/${encodeURIComponent(weekId)}`, {
      method: 'DELETE',
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    // Remove from in-memory list and DOM
    appState.weeks = appState.weeks.filter((w) => w.weekId !== weekId);
    appState.total = Math.max(0, appState.total - 1);
    rowEl.remove();

    const emptyEl = document.getElementById('list-empty');
    if (appState.weeks.length === 0 && emptyEl) emptyEl.hidden = false;

    showSuccessFlash(`Menu voor ${weekLabel} is verwijderd.`);
  } catch {
    const listError = document.getElementById('list-error');
    if (listError) {
      listError.textContent = 'Verwijderen mislukt. Probeer het opnieuw.';
      listError.hidden = false;
    }
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** @param {string} msg */
function showSuccessFlash(msg) {
  const el = document.getElementById('list-success-flash');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  setTimeout(() => {
    el.hidden = true;
  }, 3000);
}

/**
 * @param {string} startIso
 * @param {string} endIso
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

// ─── Event wiring ─────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  const loadMoreBtn = document.getElementById('load-more-btn');
  const backBtn = document.getElementById('back-btn');
  const saveBtn = document.getElementById('save-btn');

  loadMoreBtn?.addEventListener('click', async () => {
    loadMoreBtn.textContent = 'Laden\u2026';
    loadMoreBtn.disabled = true;
    await loadPage(appState.page + 1);
  });

  backBtn?.addEventListener('click', () => {
    showState('list');
    renderWeekList();
  });

  saveBtn?.addEventListener('click', saveEditedWeek);

  // Initial load
  await loadPage(1);
});
