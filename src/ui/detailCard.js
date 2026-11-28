import { CATEGORY_COLORS, STATUS_STYLES } from '../state/filters.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function shouldDisplayMetaValue(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  return normalized !== '' && normalized !== 'n/a' && normalized !== 'no' && normalized !== 'none' && normalized !== '-';
}

export function renderDetailCard(pin, { showBackButton = false, onBack } = {}) {
  const catColor = CATEGORY_COLORS[pin.category] || '#334155';
  const statusStyle = STATUS_STYLES[pin.status_badge] || {
    bg: '#f1f5f9',
    text: '#334155',
    border: '#cbd5e1',
  };

  const showDifficulty = shouldDisplayMetaValue(pin.difficulty);
  const showHikeDistance = shouldDisplayMetaValue(pin.hike_distance);

  const wrapper = document.createElement('article');
  wrapper.className = 'detail-card';
  wrapper.setAttribute('data-pin-id', pin.id);

  wrapper.innerHTML = `
    ${
      showBackButton
        ? `<button type="button" class="detail-back-btn" id="detail-back-btn">← Back to filtered list</button>`
        : ''
    }
    <div class="detail-top-meta">
      <span class="detail-category-pill">
        <span class="cat-swatch" style="background:${catColor};"></span>
        ${escapeHtml(pin.category)}
      </span>
      <span class="status-badge" style="background:${statusStyle.bg};color:${statusStyle.text};border-color:${statusStyle.border};">
        ${escapeHtml(pin.status_badge)}
      </span>
    </div>

    <h2 class="detail-title">${escapeHtml(pin.name)}</h2>
    <div class="detail-id-sub">${escapeHtml(pin.id)} · ${escapeHtml(pin.pin_type)}</div>

    <dl class="meta-grid">
      <div class="meta-item">
        <dt>Basecamp</dt>
        <dd>${escapeHtml(pin.basecamp)}</dd>
      </div>
      <div class="meta-item">
        <dt>Assigned Day</dt>
        <dd>${escapeHtml(pin.assigned_day)}</dd>
      </div>
      <div class="meta-item">
        <dt>Drive Time</dt>
        <dd>${escapeHtml(pin.drive_time)}</dd>
      </div>
      <div class="meta-item">
        <dt>Mode</dt>
        <dd>${escapeHtml(pin.mode)}</dd>
      </div>
      ${
        showDifficulty
          ? `<div class="meta-item" data-meta-field="difficulty">
        <dt>Difficulty</dt>
        <dd>${escapeHtml(pin.difficulty)}</dd>
      </div>`
          : ''
      }
      ${
        showHikeDistance
          ? `<div class="meta-item" data-meta-field="hike_distance">
        <dt>Hike Distance</dt>
        <dd>${escapeHtml(pin.hike_distance)}</dd>
      </div>`
          : ''
      }
      <div class="meta-item meta-item--full">
        <dt>Cost / Booking</dt>
        <dd>${escapeHtml(pin.cost_booking)}</dd>
      </div>
    </dl>

    <p class="detail-summary">${escapeHtml(pin.card_summary)}</p>

    <div class="gear-callout">
      <div class="gear-callout-label">Gear, Hours &amp; Notes</div>
      <div class="gear-callout-text">${escapeHtml(pin.gear_or_hours)}</div>
    </div>

    <div class="nav-actions">
      <a class="btn-nav btn-nav--gmaps" href="${escapeHtml(pin.gmaps_url)}" target="_blank" rel="noopener">
        Google Maps
      </a>
      <a class="btn-nav btn-nav--apple" href="${escapeHtml(pin.apple_maps_url)}" target="_blank" rel="noopener">
        Apple Maps
      </a>
    </div>
  `;

  if (showBackButton && onBack) {
    const backBtn = wrapper.querySelector('#detail-back-btn');
    backBtn?.addEventListener('click', onBack);
  }

  return wrapper;
}
