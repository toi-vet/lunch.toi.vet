# Frontend Components — Unit 2: GetMenu

## Page: `src/frontend/index.html`

### Component Hierarchy

```
<html lang="nl">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Lunch Menu</title>
    <link rel="stylesheet" href="/css/menu.css">
  </head>
  <body>
    <header role="banner">
      <h1>Lunch Menu</h1>
    </header>

    <main id="app" role="main">
      <!-- One of these three states is visible at a time -->

      <div id="loading-state" aria-live="polite" aria-label="Menu laden...">
        <!-- Spinner or "Laden..." text -->
      </div>

      <div id="error-state" role="alert" hidden>
        <!-- Error message (BR-10) -->
        <p>Kon het menu niet laden. Probeer het later opnieuw.</p>
      </div>

      <div id="empty-state" hidden>
        <!-- Empty message (BR-10) -->
        <p>Geen menu beschikbaar voor deze week.</p>
      </div>

      <div id="menu-content" hidden>
        <!-- Current week (always present when menu-content visible) -->
        <section id="current-week" aria-labelledby="current-week-heading">
          <h2 id="current-week-heading">
            <!-- e.g. "30 Maart – 03 April" — filled by JS -->
          </h2>
          <!-- Day articles injected by JS -->
        </section>

        <!-- Upcoming week (only rendered when upcomingWeek !== null) -->
        <section id="upcoming-week" aria-labelledby="upcoming-week-heading" hidden>
          <h2 id="upcoming-week-heading">Volgende week</h2>
          <h3 id="upcoming-week-dates">
            <!-- date range filled by JS -->
          </h3>
          <!-- Day articles injected by JS -->
        </section>
      </div>
    </main>

    <script type="module" src="/js/menu.js"></script>
  </body>
</html>
```

---

## Day Article Template (injected per day)

```html
<article class="day-menu" aria-labelledby="day-{day}">
  <h3 id="day-{day}">{Maandag | Dinsdag | ...}</h3>

  <ul class="menu-items" role="list">
    <!-- Per item: -->
    <li class="menu-item">
      <span class="item-name">
        <!-- If vegetarian: -->
        <span role="img" aria-label="vegetarisch">🌿</span>
        {item.name}
      </span>
      <span class="item-price" aria-label="prijs €{price}">€{price.toFixed(2)}</span>
    </li>
  </ul>

  <!-- Per day notes (if any): -->
  <ul class="day-notes" aria-label="Bijzonderheden">
    <li>{note}</li>
  </ul>
</article>
```

---

## JavaScript: `src/frontend/js/menu.js`

### Module Structure

```javascript
// Entry point — runs on DOMContentLoaded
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

// State management — shows exactly one of: loading / error / empty / menu-content
function showState(state: 'loading' | 'error' | 'empty' | 'content') { ... }

// Top-level render
function renderMenu({ currentWeek, upcomingWeek }) {
  if (!currentWeek) { showState('empty'); return; }
  renderWeekSection('current-week', currentWeek, true);
  if (upcomingWeek) {
    renderWeekSection('upcoming-week', upcomingWeek, false);
    document.getElementById('upcoming-week').removeAttribute('hidden');
  }
  showState('content');
}

// Renders one week's days into the target section
function renderWeekSection(sectionId, weekMenu, isCurrent) { ... }

// Renders a single day article
function renderDayArticle(day, items, notes) { ... }

// Formats a date range as "30 Maart – 03 April"
function formatDateRange(weekStartDate, weekEndDate) { ... }

// Formats price as "€1.70"
function formatPrice(price) { return `€${price.toFixed(2)}`; }

document.addEventListener('DOMContentLoaded', init);
```

### Interaction Flows

| Trigger | Action |
|---|---|
| Page load | `init()` fetches `/api/menu`, renders result |
| Fetch error | Shows `#error-state` |
| `currentWeek === null` | Shows `#empty-state` |
| `upcomingWeek !== null` | Removes `hidden` from `#upcoming-week` section |
| No interactions | Read-only page — no click handlers needed |

---

## CSS: `src/frontend/css/menu.css`

### Layout Structure

```
body
  header            — site title, centered
  main#app
    #loading-state  — centered spinner/text
    #error-state    — centered alert box
    #empty-state    — centered info text
    #menu-content
      section (week)
        h2          — week date range
        article.day-menu  (grid or flex row)
          h3        — day name
          ul.menu-items
            li.menu-item    — flex row: name (flex-grow) + price (fixed width)
          ul.day-notes
            li      — note text, smaller/italic
```

### Accessibility Requirements (WCAG 2.1 AA)

| Requirement | Implementation |
|---|---|
| Colour contrast ≥ 4.5:1 (text) | Use dark text (`#1a1a1a`) on white (`#ffffff`) background |
| Focus visible | `:focus-visible` outline on all interactive elements |
| Semantic headings | h1 → h2 (week) → h3 (day) — no skipped levels |
| List semantics | `<ul role="list">` for menu items and notes |
| Vegetarian emoji | `<span role="img" aria-label="vegetarisch">🌿</span>` |
| Price label | `aria-label="prijs €1.70"` on `.item-price` span |
| Live region | `#loading-state` has `aria-live="polite"` |
| Error role | `#error-state` has `role="alert"` |
| Language | `<html lang="nl">` |

### Responsive Design
- Single-column layout on mobile (< 600px)
- Two-column week layout on desktop (≥ 900px): current week and upcoming week side by side
- No JavaScript required for layout — CSS-only responsive behaviour
