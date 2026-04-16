/**
 * Shared inline menu editor — used by both admin.js and history.js.
 * Provides DOM rendering and data collection for the day-section editor.
 */

const DAY_LABELS = {
  maandag: 'Maandag',
  dinsdag: 'Dinsdag',
  woensdag: 'Woensdag',
  donderdag: 'Donderdag',
  vrijdag: 'Vrijdag',
};

/** @param {string} name */
export function nameImpliesVegetarian(name) {
  return /vega|vegetarisch|veganistisch/i.test(name);
}

/** @param {string} s */
export function escapeHtml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Renders a single editable item row.
 * @param {{ name: string, price: number, isVegetarian: boolean }} item
 * @returns {HTMLTableRowElement}
 */
export function renderItemRow(item) {
  const isVeg = item.isVegetarian || nameImpliesVegetarian(item.name);

  const tr = document.createElement('tr');
  tr.dataset.testid = 'item-row';

  tr.innerHTML = `
    <td>
      <input type="text" class="item-name-input" data-testid="item-name"
             aria-label="Naam" value="${escapeHtml(item.name)}" />
    </td>
    <td>
      <input type="number" class="item-price-input" data-testid="item-price"
             aria-label="Prijs" step="0.01" min="0" max="99.99"
             value="${item.price.toFixed(2)}" />
    </td>
    <td>
      <input type="checkbox" class="item-veg-input" data-testid="item-veg"
             aria-label="Vegetarisch" ${isVeg ? 'checked' : ''} />
    </td>
    <td>
      <button type="button" class="btn btn--delete-item" data-testid="delete-item-btn"
              aria-label="Verwijder item">&times;</button>
    </td>`;

  const nameInput = /** @type {HTMLInputElement} */ (tr.querySelector('.item-name-input'));
  const vegInput = /** @type {HTMLInputElement} */ (tr.querySelector('.item-veg-input'));

  nameInput.addEventListener('input', () => {
    if (nameImpliesVegetarian(nameInput.value)) vegInput.checked = true;
  });

  tr.querySelector('.btn--delete-item')?.addEventListener('click', () => tr.remove());
  return tr;
}

/**
 * Renders a full editable day section card.
 * @param {{ day: string, items: Array<{name:string,price:number,isVegetarian:boolean}>, notes: string[] }} dayMenu
 * @returns {HTMLElement}
 */
export function renderDaySection(dayMenu) {
  const section = document.createElement('section');
  section.className = 'day-section';
  section.dataset.day = dayMenu.day;
  section.dataset.testid = `day-section-${dayMenu.day}`;

  const heading = document.createElement('h2');
  heading.textContent = DAY_LABELS[dayMenu.day] ?? dayMenu.day;
  section.appendChild(heading);

  const table = document.createElement('table');
  table.className = 'items-table';
  table.dataset.testid = `items-table-${dayMenu.day}`;
  table.innerHTML = `
    <thead>
      <tr>
        <th>Naam</th>
        <th>Prijs (&euro;)</th>
        <th aria-label="Vegetarisch">&#127807;</th>
        <th><span class="sr-only">Verwijderen</span></th>
      </tr>
    </thead>`;

  const tbody = document.createElement('tbody');
  tbody.dataset.testid = `items-body-${dayMenu.day}`;
  for (const item of dayMenu.items) {
    tbody.appendChild(renderItemRow(item));
  }
  table.appendChild(tbody);
  section.appendChild(table);

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn btn--add-item';
  addBtn.dataset.testid = `add-item-btn-${dayMenu.day}`;
  addBtn.textContent = '+ Item toevoegen';
  addBtn.addEventListener('click', () => {
    tbody.appendChild(renderItemRow({ name: '', price: 0, isVegetarian: false }));
  });
  section.appendChild(addBtn);

  const notesDiv = document.createElement('div');
  notesDiv.className = 'day-notes';
  const notesLabel = document.createElement('label');
  notesLabel.textContent = 'Opmerkingen:';
  const notesInput = document.createElement('textarea');
  notesInput.className = 'notes-input';
  notesInput.dataset.testid = `notes-input-${dayMenu.day}`;
  notesInput.setAttribute(
    'aria-label',
    `Opmerkingen voor ${DAY_LABELS[dayMenu.day] ?? dayMenu.day}`,
  );
  notesInput.value = dayMenu.notes.join('\n');
  notesDiv.appendChild(notesLabel);
  notesDiv.appendChild(notesInput);
  section.appendChild(notesDiv);

  return section;
}

/**
 * Reads DOM state of all day-section cards, validates, and returns a WeekMenu or null.
 * Marks invalid inputs with .input--invalid.
 * @param {{ weekId: string, weekStartDate: string, weekEndDate: string }} weekMeta
 * @returns {{ weekId:string, weekStartDate:string, weekEndDate:string, days:Array<any> } | null}
 */
export function collectEditedMenu(weekMeta) {
  const days = [];
  let hasError = false;

  for (const section of document.querySelectorAll('.day-section')) {
    const day = /** @type {HTMLElement} */ (section).dataset.day;
    const items = [];
    let rowError = false;

    for (const row of section.querySelectorAll('tr[data-testid="item-row"]')) {
      const nameInput = /** @type {HTMLInputElement} */ (row.querySelector('.item-name-input'));
      const priceInput = /** @type {HTMLInputElement} */ (row.querySelector('.item-price-input'));
      const vegInput = /** @type {HTMLInputElement} */ (row.querySelector('.item-veg-input'));

      const name = nameInput.value.trim();
      const price = Number.parseFloat(priceInput.value);

      nameInput.classList.toggle('input--invalid', name.length === 0);
      priceInput.classList.toggle(
        'input--invalid',
        Number.isNaN(price) || price < 0 || price > 99.99,
      );

      if (name.length === 0 || Number.isNaN(price) || price < 0 || price > 99.99) {
        rowError = true;
      } else {
        items.push({ name, price, isVegetarian: vegInput.checked });
      }
    }

    if (rowError) hasError = true;

    const notesInput = /** @type {HTMLTextAreaElement} */ (section.querySelector('.notes-input'));
    const notes = notesInput.value
      .split('\n')
      .map((n) => n.trim())
      .filter((n) => n.length > 0);

    days.push({ day, items, notes });
  }

  if (hasError) return null;

  return {
    weekId: weekMeta.weekId,
    weekStartDate: weekMeta.weekStartDate,
    weekEndDate: weekMeta.weekEndDate,
    days,
  };
}
