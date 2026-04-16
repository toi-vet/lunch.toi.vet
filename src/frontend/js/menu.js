// @ts-check
'use strict';

/** @type {string[]} */
const DUTCH_MONTHS = [
  'Januari', 'Februari', 'Maart', 'April', 'Mei', 'Juni',
  'Juli', 'Augustus', 'September', 'Oktober', 'November', 'December',
];

/** @type {string[]} */
const DAY_LABELS = {
  maandag: 'Maandag',
  dinsdag: 'Dinsdag',
  woensdag: 'Woensdag',
  donderdag: 'Donderdag',
  vrijdag: 'Vrijdag',
};

/** Maps JS getDay() (0=Sun) to Dutch day keys, null for weekend. */
const TODAY_KEY = [null, 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', null][new Date().getDay()];

/**
 * Shows exactly one of: loading | error | empty | content.
 * @param {'loading'|'error'|'empty'|'content'} state
 */
function showState(state) {
  const ids = ['loading-state', 'error-state', 'empty-state', 'menu-content'];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }
  const target = state === 'content' ? 'menu-content' : `${state}-state`;
  const el = document.getElementById(target);
  if (el) el.hidden = false;
}

/**
 * Formats a price number as "€1.70" (BR-07).
 * @param {number} price
 * @returns {string}
 */
function formatPrice(price) {
  return `\u20ac${price.toFixed(2)}`;
}

/**
 * Formats a week date range as "30 Maart – 03 April" (BR-09).
 * Includes year suffix on both sides only when they differ.
 * @param {string} startIso  YYYY-MM-DD
 * @param {string} endIso    YYYY-MM-DD
 * @returns {string}
 */
function formatDateRange(startIso, endIso) {
  const start = new Date(`${startIso}T00:00:00Z`);
  const end = new Date(`${endIso}T00:00:00Z`);

  const startDay = start.getUTCDate();
  const startMonth = DUTCH_MONTHS[start.getUTCMonth()];
  const startYear = start.getUTCFullYear();

  const endDay = end.getUTCDate();
  const endMonth = DUTCH_MONTHS[end.getUTCMonth()];
  const endYear = end.getUTCFullYear();

  if (startYear !== endYear) {
    return `${startDay} ${startMonth} ${startYear} \u2013 ${endDay} ${endMonth} ${endYear}`;
  }
  return `${startDay} ${startMonth} \u2013 ${endDay} ${endMonth}`;
}

/**
 * Creates and returns a day article element.
 * @param {{ day: string, items: Array<{name:string,price:number,isVegetarian:boolean}>, notes: string[] }} dayMenu
 * @returns {HTMLElement}
 */
function renderDayArticle(dayMenu) {
  const article = document.createElement('article');
  article.className = dayMenu.day === TODAY_KEY ? 'day-menu is-today' : 'day-menu';
  article.setAttribute('data-testid', `day-${dayMenu.day}`);
  article.setAttribute('aria-labelledby', `day-heading-${dayMenu.day}`);

  const heading = document.createElement('h3');
  heading.id = `day-heading-${dayMenu.day}`;
  heading.textContent = DAY_LABELS[dayMenu.day] ?? dayMenu.day;
  article.appendChild(heading);

  if (dayMenu.items.length > 0) {
    const ul = document.createElement('ul');
    ul.className = 'menu-items';
    ul.setAttribute('role', 'list');
    ul.setAttribute('data-testid', `items-${dayMenu.day}`);

    for (const item of dayMenu.items) {
      const li = document.createElement('li');
      li.className = 'menu-item';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'item-name';

      if (item.isVegetarian) {
        const emoji = document.createElement('span');
        emoji.setAttribute('role', 'img');
        emoji.setAttribute('aria-label', 'vegetarisch');
        emoji.textContent = '\uD83C\uDF3F'; // 🌿
        nameSpan.appendChild(emoji);
        nameSpan.appendChild(document.createTextNode(` ${item.name}`));
      } else {
        nameSpan.textContent = item.name;
      }

      const priceSpan = document.createElement('span');
      priceSpan.className = 'item-price';
      priceSpan.setAttribute('aria-label', `prijs ${formatPrice(item.price)}`);
      priceSpan.textContent = formatPrice(item.price);

      li.appendChild(nameSpan);
      li.appendChild(priceSpan);
      ul.appendChild(li);
    }

    article.appendChild(ul);
  }

  if (dayMenu.notes.length > 0) {
    const notesList = document.createElement('ul');
    notesList.className = 'day-notes';
    notesList.setAttribute('aria-label', 'Bijzonderheden');
    notesList.setAttribute('data-testid', `notes-${dayMenu.day}`);

    for (const note of dayMenu.notes) {
      const li = document.createElement('li');
      li.textContent = note;
      notesList.appendChild(li);
    }

    article.appendChild(notesList);
  }

  return article;
}

/**
 * Renders one week's days into the target section.
 * @param {string} sectionId
 * @param {{ weekId:string, weekStartDate:string, weekEndDate:string, days:Array<any> }} weekMenu
 * @param {boolean} isCurrent
 */
function renderWeekSection(sectionId, weekMenu, isCurrent) {
  const section = document.getElementById(sectionId);
  if (!section) return;

  const dateRange = formatDateRange(weekMenu.weekStartDate, weekMenu.weekEndDate);

  if (isCurrent) {
    const heading = document.getElementById('current-week-heading');
    if (heading) heading.textContent = dateRange;
  } else {
    const datesEl = document.getElementById('upcoming-week-dates');
    if (datesEl) datesEl.textContent = dateRange;
  }

  const leftCol = document.createElement('div');
  leftCol.className = 'week-col';
  const rightCol = document.createElement('div');
  rightCol.className = 'week-col';

  const LEFT_DAYS = new Set(['maandag', 'dinsdag', 'woensdag']);
  for (const dayMenu of weekMenu.days) {
    (LEFT_DAYS.has(dayMenu.day) ? leftCol : rightCol).appendChild(renderDayArticle(dayMenu));
  }

  // Pad right column to 3 items so donderdag/vrijdag are the same height as the left column days.
  while (rightCol.children.length < leftCol.children.length) {
    const ghost = document.createElement('article');
    ghost.className = 'day-menu day-menu--ghost';
    ghost.setAttribute('aria-hidden', 'true');
    rightCol.appendChild(ghost);
  }

  const columns = document.createElement('div');
  columns.className = 'week-columns';
  columns.appendChild(leftCol);
  columns.appendChild(rightCol);
  section.appendChild(columns);
}

/**
 * Renders the full menu response into the page.
 * @param {{ currentWeek: object|null, upcomingWeek: object|null }} data
 */
function renderMenu(data) {
  if (!data.currentWeek) {
    showState('empty');
    return;
  }

  renderWeekSection('current-week', data.currentWeek, true);

  if (data.upcomingWeek) {
    renderWeekSection('upcoming-week', data.upcomingWeek, false);
    const upcomingSection = document.getElementById('upcoming-week');
    if (upcomingSection) upcomingSection.hidden = false;
  }

  showState('content');
}

/** Entry point — runs on DOMContentLoaded. */
async function init() {
  showState('loading');
  try {
    const response = await fetch('/api/menu');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    renderMenu(data);
  } catch {
    showState('error');
  }
}

document.addEventListener('DOMContentLoaded', init);
