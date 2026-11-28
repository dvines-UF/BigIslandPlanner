import { CATEGORY_COLORS, STATUS_STYLES } from '../state/filters.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderPinList(container, pins, { selectedPinId, onSelectPin, onReset }) {
  container.innerHTML = '';

  if (pins.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `
      <p>No spots match your active filters.</p>
      <button type="button" class="btn-pill btn-pill--primary" id="empty-reset-btn">Reset Filters</button>
    `;
    empty.querySelector('#empty-reset-btn')?.addEventListener('click', onReset);
    container.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  for (const pin of pins) {
    const color = CATEGORY_COLORS[pin.category] || '#334155';
    const status = STATUS_STYLES[pin.status_badge] || {
      bg: '#f1f5f9',
      text: '#334155',
      border: '#cbd5e1',
    };
    const isSelected = pin.id === selectedPinId;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `spot-row${isSelected ? ' spot-row--selected' : ''}`;
    btn.setAttribute('role', 'listitem');
    btn.setAttribute('data-pin-id', pin.id);

    btn.innerHTML = `
      <div class="spot-row-top">
        <span class="spot-cat">
          <span class="cat-swatch" style="background:${color};"></span>
          ${escapeHtml(pin.category)}
        </span>
        <span class="status-badge status-badge--sm" style="background:${status.bg};color:${status.text};border-color:${status.border};">
          ${escapeHtml(pin.status_badge)}
        </span>
      </div>
      <div class="spot-row-title">${escapeHtml(pin.name)}</div>
      <div class="spot-row-meta">${escapeHtml(pin.assigned_day)} · ${escapeHtml(pin.drive_time)}</div>
    `;

    btn.addEventListener('click', () => onSelectPin(pin.id, { pan: true }));
    frag.appendChild(btn);
  }

  container.appendChild(frag);
}
