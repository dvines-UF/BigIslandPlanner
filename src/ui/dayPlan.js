import { CATEGORY_COLORS } from '../state/filters.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatShortPinName(name) {
  const clean = String(name ?? '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s*\/\s*.*$/, '')
    .trim();
  if (clean.length <= 26) return clean;
  return `${clean.slice(0, 24).trimEnd()}…`;
}

export function renderDayPlanCard(
  itinerary,
  { pinById, expanded, onToggleExpand, onJumpToPin, variant = 'desktop' }
) {
  const card = document.createElement('section');
  card.className = `day-plan-card day-plan-card--${variant}${expanded ? ' day-plan-card--expanded' : ''}`;
  card.setAttribute('aria-label', `Day Plan for ${itinerary.date_label}`);

  const chipsHtml = (itinerary.featured_pin_ids || [])
    .map((pinId) => {
      const pin = pinById.get(pinId);
      if (!pin) return '';
      const color = CATEGORY_COLORS[pin.category] || '#334155';
      const shortName = formatShortPinName(pin.name);
      return `
        <button type="button" class="jump-chip" data-pin-id="${escapeHtml(pin.id)}" title="${escapeHtml(pin.name)}">
          <span class="cat-swatch" style="background:${color};"></span>
          <span>${escapeHtml(shortName)}</span>
        </button>
      `;
    })
    .join('');

  const hasPivots = Boolean(itinerary.weather_or_flex_pivots && itinerary.weather_or_flex_pivots.trim());
  const hasAlerts = Boolean(itinerary.logistics_alerts && itinerary.logistics_alerts.trim());

  card.innerHTML = `
    <button
      type="button"
      class="day-plan-toggle"
      aria-expanded="${expanded ? 'true' : 'false'}"
    >
      <div class="day-plan-toggle-text">
        <div class="day-plan-kicker-row">
          <span class="day-plan-badge">Day Plan</span>
          <span class="day-plan-date">${escapeHtml(itinerary.date_label)}</span>
          <span class="drive-load-pill">${escapeHtml(itinerary.est_drive_load)}</span>
        </div>
        <div class="day-plan-theme">${escapeHtml(itinerary.theme_title)}</div>
      </div>
      <span class="day-plan-chevron" aria-hidden="true">${expanded ? '▲' : '▼'}</span>
    </button>

    <div class="day-plan-body" ${expanded ? '' : 'hidden'}>
      <div class="day-plan-blocks">
        <div class="day-block">
          <div class="day-block-label">Morning</div>
          <p>${escapeHtml(itinerary.morning_plan)}</p>
        </div>
        <div class="day-block">
          <div class="day-block-label">Afternoon</div>
          <p>${escapeHtml(itinerary.afternoon_plan)}</p>
        </div>
        <div class="day-block">
          <div class="day-block-label">Evening</div>
          <p>${escapeHtml(itinerary.evening_plan)}</p>
        </div>
      </div>

      ${
        hasPivots
          ? `<div class="day-plan-callout day-plan-callout--pivots">
              <div class="day-callout-title">Weather / Flex Pivots</div>
              <div class="day-callout-body">${escapeHtml(itinerary.weather_or_flex_pivots)}</div>
            </div>`
          : ''
      }

      ${
        hasAlerts
          ? `<div class="day-plan-callout day-plan-callout--alerts">
              <div class="day-callout-title">Logistics &amp; Closure Alerts</div>
              <div class="day-callout-body">${escapeHtml(itinerary.logistics_alerts)}</div>
            </div>`
          : ''
      }

      ${
        chipsHtml
          ? `<div class="day-plan-jump">
              <div class="day-jump-label">Quick-Jump Pins (${itinerary.featured_pin_ids.length})</div>
              <div class="jump-chips-wrap">${chipsHtml}</div>
            </div>`
          : ''
      }
    </div>
  `;

  const toggleBtn = card.querySelector('.day-plan-toggle');
  toggleBtn?.addEventListener('click', () => onToggleExpand(!expanded));

  card.querySelectorAll('.jump-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const pinId = chip.getAttribute('data-pin-id');
      if (pinId) onJumpToPin(pinId);
    });
  });

  return card;
}
