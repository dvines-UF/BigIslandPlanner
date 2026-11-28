import {
  BASECAMPS,
  CATEGORIES,
  CATEGORY_COLORS,
  DAYS,
} from '../state/filters.js';

export function initSidebar({
  filterState,
  totalCount,
  onFilterChange,
  onReset,
}) {
  const basecampSelect = document.getElementById('basecamp-select');
  const daySelect = document.getElementById('day-select');
  const keepBasecampsToggle = document.getElementById('keep-basecamps-toggle');
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  const chipsContainer = document.getElementById('category-chips');
  const resetBtn = document.getElementById('reset-filters-btn');
  const counterEl = document.getElementById('spot-counter');

  // Populate Basecamp dropdown
  for (const camp of BASECAMPS) {
    const opt = document.createElement('option');
    opt.value = camp;
    opt.textContent = camp === 'All' ? 'All Basecamps' : camp;
    basecampSelect.appendChild(opt);
  }

  // Populate Day dropdown
  for (const day of DAYS) {
    const opt = document.createElement('option');
    opt.value = day;
    opt.textContent = day;
    daySelect.appendChild(opt);
  }

  // Build color-coded Category chips
  const chipButtons = new Map();
  for (const category of CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-chip';
    btn.setAttribute('data-category', category);
    btn.setAttribute('aria-pressed', 'false');
    const color = CATEGORY_COLORS[category] || '#475569';
    btn.style.setProperty('--chip-color', color);

    const swatch = document.createElement('span');
    swatch.className = 'cat-swatch';
    swatch.style.backgroundColor = color;

    const label = document.createElement('span');
    label.textContent = category;

    btn.append(swatch, label);
    btn.addEventListener('click', () => {
      if (filterState.categories.has(category)) {
        filterState.categories.delete(category);
      } else {
        filterState.categories.add(category);
      }
      syncControls();
      onFilterChange();
    });

    chipsContainer.appendChild(btn);
    chipButtons.set(category, btn);
  }

  basecampSelect.addEventListener('change', () => {
    filterState.basecamp = basecampSelect.value;
    onFilterChange();
  });

  daySelect.addEventListener('change', () => {
    filterState.day = daySelect.value;
    onFilterChange();
  });

  keepBasecampsToggle.addEventListener('change', () => {
    filterState.keepBasecampsVisible = keepBasecampsToggle.checked;
    onFilterChange();
  });

  searchInput.addEventListener('input', () => {
    filterState.search = searchInput.value;
    searchClear.hidden = filterState.search.length === 0;
    onFilterChange();
  });

  searchClear.addEventListener('click', () => {
    filterState.search = '';
    searchInput.value = '';
    searchClear.hidden = true;
    searchInput.focus();
    onFilterChange();
  });

  resetBtn.addEventListener('click', () => {
    onReset();
  });

  function syncControls() {
    basecampSelect.value = filterState.basecamp;
    daySelect.value = filterState.day;
    keepBasecampsToggle.checked = filterState.keepBasecampsVisible;
    searchInput.value = filterState.search;
    searchClear.hidden = filterState.search.length === 0;

    for (const [cat, btn] of chipButtons.entries()) {
      const active = filterState.categories.has(cat);
      btn.classList.toggle('cat-chip--active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function updateCount(filteredCount) {
    counterEl.textContent = `Showing ${filteredCount} of ${totalCount} spots`;
  }

  syncControls();
  updateCount(totalCount);

  return {
    syncControls,
    updateCount,
  };
}
