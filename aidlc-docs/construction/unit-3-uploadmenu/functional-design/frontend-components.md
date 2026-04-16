# Frontend Components — Unit 3: UploadMenu (Admin)

## Page: `src/frontend/admin.html`

### Component Hierarchy

```
<html lang="nl">
  <head>
    <title>Menu Beheer</title>
    <link rel="stylesheet" href="/css/admin.css">
    <!-- Tesseract.js from CDN with SRI (BR-U15) -->
    <script src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"
            integrity="sha384-{SRI_HASH}"
            crossorigin="anonymous"></script>
  </head>
  <body>
    <header>
      <h1>Menu Beheer</h1>
      <a href="/" class="back-link">← Terug naar menu</a>
    </header>

    <main id="app">
      <!-- Exactly one state visible at a time -->

      <div id="idle-state"   data-testid="idle-state">
      <div id="processing-state" data-testid="processing-state" hidden>
      <div id="preview-state"    data-testid="preview-state"    hidden>
      <div id="saving-state"     data-testid="saving-state"     hidden>
      <div id="success-state"    data-testid="success-state"    hidden>
      <div id="error-state"      data-testid="error-state"      hidden>
    </main>

    <script type="module" src="/js/admin.js"></script>
  </body>
```

---

## State: Idle (`#idle-state`)

```html
<div id="idle-state" data-testid="idle-state">
  <div id="drop-zone" data-testid="drop-zone"
       role="button" tabindex="0"
       aria-label="Sleep een menuafbeelding hierheen of klik om te kiezen">
    <p>Sleep een menuafbeelding hierheen</p>
    <p>of</p>
    <button id="choose-file-btn" data-testid="choose-file-btn" type="button">
      Afbeelding kiezen
    </button>
    <p class="hint">PNG, JPG of WEBP · max 10 MB</p>
  </div>
  <input id="file-input" data-testid="file-input"
         type="file" accept="image/png,image/jpeg,image/webp"
         aria-hidden="true" hidden />
</div>
```

**Interactions**:
- Click `#choose-file-btn` → trigger `#file-input` click
- Drag file onto `#drop-zone` → validate + start OCR
- Select file via `#file-input` → validate + start OCR
- File validation: type + size (BR-U12); show inline error on rejection

---

## State: Processing (`#processing-state`)

```html
<div id="processing-state" data-testid="processing-state" hidden>
  <p>OCR wordt uitgevoerd&hellip;</p>
  <progress id="ocr-progress" data-testid="ocr-progress"
            value="0" max="100" aria-label="OCR voortgang"></progress>
  <p id="ocr-progress-label" data-testid="ocr-progress-label" aria-live="polite">0%</p>
  <button id="cancel-ocr-btn" data-testid="cancel-ocr-btn" type="button">
    Annuleren
  </button>
</div>
```

**Interactions**:
- `#ocr-progress` updated from Tesseract.js `progress` callback
- `#cancel-ocr-btn` → cancel Tesseract worker + return to idle

---

## State: Preview / Edit (`#preview-state`)

```html
<div id="preview-state" data-testid="preview-state" hidden>

  <div id="parse-errors" data-testid="parse-errors" hidden role="alert">
    <!-- Shown if parseErrors.length > 0 -->
    <p>Sommige regels konden niet worden gelezen:</p>
    <ul id="parse-error-list" data-testid="parse-error-list"></ul>
  </div>

  <div id="week-info" data-testid="week-info">
    <span id="week-dates" data-testid="week-dates"></span>
    <!-- e.g. "Week 14 · 30 Maart – 03 April 2026" -->
  </div>

  <div id="days-editor" data-testid="days-editor">
    <!-- One section per day, injected by admin.js -->
    <!-- Each day section: -->
    <section class="day-section" data-day="{day}" data-testid="day-section-{day}">
      <h2>{Dag naam}</h2>

      <table class="items-table" data-testid="items-table-{day}">
        <thead>
          <tr>
            <th>Naam</th>
            <th>Prijs (€)</th>
            <th aria-label="Vegetarisch">🌿</th>
            <th><span class="sr-only">Verwijderen</span></th>
          </tr>
        </thead>
        <tbody data-testid="items-body-{day}">
          <!-- One row per item: -->
          <tr data-testid="item-row">
            <td>
              <input type="text" class="item-name-input" data-testid="item-name"
                     aria-label="Naam" value="{item.name}" />
            </td>
            <td>
              <input type="number" class="item-price-input" data-testid="item-price"
                     aria-label="Prijs" step="0.01" min="0" max="99.99"
                     value="{item.price}" />
            </td>
            <td>
              <input type="checkbox" class="item-veg-input" data-testid="item-veg"
                     aria-label="Vegetarisch" {checked if isVegetarian} />
            </td>
            <td>
              <button type="button" class="delete-item-btn" data-testid="delete-item-btn"
                      aria-label="Verwijder item">✕</button>
            </td>
          </tr>
        </tbody>
      </table>

      <button type="button" class="add-item-btn" data-testid="add-item-btn-{day}"
              data-day="{day}">
        + Item toevoegen
      </button>

      <div class="day-notes" data-testid="day-notes-{day}">
        <label>Opmerkingen:</label>
        <textarea class="notes-input" data-testid="notes-input-{day}"
                  aria-label="Opmerkingen voor {dag}">{notes joined by \n}</textarea>
      </div>
    </section>
  </div>

  <div class="preview-actions">
    <button id="restart-btn" data-testid="restart-btn" type="button">
      Opnieuw
    </button>
    <button id="confirm-btn" data-testid="confirm-btn" type="button">
      Bevestigen &amp; Opslaan
    </button>
  </div>
</div>
```

**Interactions**:

| Trigger | Action |
|---|---|
| Edit `item-name-input` | Updates in-memory state for that item |
| Edit `item-price-input` | Updates price; validates ≥ 0 and ≤ 99.99 |
| Toggle `item-veg-input` | Toggles `isVegetarian` in state |
| Click `delete-item-btn` | Removes item row from DOM and state |
| Click `add-item-btn` | Appends a new empty item row for that day |
| Edit `notes-input` | Splits by newline → updates day notes array in state |
| Click `restart-btn` | Returns to idle state; clears state |
| Click `confirm-btn` | Validates all fields → transitions to saving state |

---

## State: Saving (`#saving-state`)

```html
<div id="saving-state" data-testid="saving-state" hidden>
  <div class="spinner" aria-hidden="true"></div>
  <p aria-live="polite">Menu wordt opgeslagen&hellip;</p>
</div>
```

---

## State: Success (`#success-state`)

```html
<div id="success-state" data-testid="success-state" hidden>
  <p id="success-message" data-testid="success-message">
    <!-- e.g. "Menu voor week 14 (30 Maart – 03 April) is opgeslagen." -->
  </p>
  <button id="new-menu-btn" data-testid="new-menu-btn" type="button">
    Nieuw menu uploaden
  </button>
</div>
```

---

## State: Error (`#error-state`)

```html
<div id="error-state" data-testid="error-state" hidden role="alert">
  <p id="error-message" data-testid="error-message"></p>
  <button id="retry-btn" data-testid="retry-btn" type="button">
    Opnieuw proberen
  </button>
</div>
```

- OCR error → shows error message + retry returns to idle
- Preview API error (parse failed) → shows error message + retry returns to idle
- Save API error → shows error message + retry returns to preview state (preserves edits)

---

## JavaScript: `src/frontend/js/admin.js`

### Module Structure

```javascript
// State management
function showState(state: 'idle'|'processing'|'preview'|'saving'|'success'|'error') {}

// File handling
async function handleFileSelected(file: File) {}  // validates, then startOcr()
function validateFile(file: File): string | null {}  // returns error msg or null

// OCR
async function startOcr(file: File) {}  // Tesseract.createWorker → progress → onOcrComplete()
function onOcrComplete(text: string) {}  // calls POST /api/admin/menu/preview

// Preview rendering
function renderPreview(weekMenu, parseErrors) {}  // builds days-editor DOM
function renderDaySection(day, items, notes) {}   // creates section + table
function renderItemRow(item) {}                    // creates <tr> for one item
function collectEditedMenu(): WeekMenu {}          // reads current DOM state → WeekMenu

// Save
async function saveMenu() {}  // collectEditedMenu → POST /api/admin/menu

// Helpers
function formatWeekInfo(weekId, weekStartDate, weekEndDate): string {}
```

### Key Interaction: Confirm Button

```
click #confirm-btn
  → collectEditedMenu()
      → validate all item-name-input / item-price-input values
      → if invalid: highlight invalid fields, return (do not save)
  → showState('saving')
  → fetch POST /api/admin/menu { weekMenu }
      → ok: showState('success'), fill #success-message
      → error: showState('error'), fill #error-message, retry → showState('preview')
```
