export const BASECAMPS = [
  'All',
  'Leg 1: Waikoloa',
  'Transition: Dec 17',
  'Leg 2: Volcano',
  'Departure: Dec 22',
];

export const DAYS = [
  'All Days',
  'Day 1 (Dec 12)',
  'Day 2 (Dec 13)',
  'Day 3 (Dec 14)',
  'Day 4 (Dec 15)',
  'Day 5 (Dec 16)',
  'Day 6 (Dec 17)',
  'Day 7 (Dec 18)',
  'Day 8 (Dec 19)',
  'Day 9 (Dec 20)',
  'Day 10 (Dec 21)',
  'Day 11 (Dec 22)',
  'Flex / Optional',
];

export const CATEGORIES = [
  'Basecamp',
  'Provisioning & Transit',
  'Core Excursion',
  'Waterfalls',
  'Hike & Nature',
  'Beach & Snorkel',
  'Lava Tube & Volcano',
  'Food, Coffee & Farm',
  'Sushi & Raw Bar',
  'Sit-Down Dining',
  'Casual & Local Eats',
];

export const CATEGORY_COLORS = {
  Basecamp: '#1e3a8a',
  'Provisioning & Transit': '#475569',
  'Core Excursion': '#7c3aed',
  Waterfalls: '#06b6d4',
  'Hike & Nature': '#16a34a',
  'Beach & Snorkel': '#2563eb',
  'Lava Tube & Volcano': '#dc2626',
  'Food, Coffee & Farm': '#b45309',
  'Sushi & Raw Bar': '#0f766e',
  'Sit-Down Dining': '#db2777',
  'Casual & Local Eats': '#ea580c',
};

export const STATUS_STYLES = {
  CONFIRMED: { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' },
  OPEN: { bg: '#dcfce7', text: '#15803d', border: '#86efac' },
  CAUTION: { bg: '#fef3c7', text: '#b45309', border: '#fcd34d' },
  'ON HOLD': { bg: '#fee2e2', text: '#b91c1c', border: '#fca5a5' },
};

export function createInitialFilterState() {
  return {
    basecamp: 'All',
    day: 'All Days',
    keepBasecampsVisible: true,
    categories: new Set(),
    search: '',
  };
}

export function buildItineraryMap(itineraries) {
  const map = new Map();
  for (const item of itineraries || []) {
    if (item && item.day_key) {
      map.set(item.day_key, item);
    }
  }
  return map;
}

/**
 * Normalize text for case-insensitive and Hawaiian diacritic-tolerant search
 * (e.g., "Hāpuna" -> "hapuna", "Anaehoʻomalu" -> "anaehoomalu").
 */
export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u02bb\u2018\u2019'`]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Match a pin's assigned_day string against the selected day option.
 * Handles exact day tokens inside compound strings ("Day 1 (Dec 12) & Day 11 (Dec 22)")
 * and multi-day basecamp spans ("All Leg 1 (Dec 12-17)", "All Leg 2 (Dec 17-22)").
 */
export function matchesDay(assignedDay, selectedDay) {
  if (!selectedDay || selectedDay === 'All Days') return true;
  const raw = String(assignedDay ?? '');

  if (selectedDay === 'Flex / Optional') {
    return /\bflex\b/i.test(raw);
  }

  const dayMatch = /^Day\s+(\d+)\b/i.exec(selectedDay);
  if (!dayMatch) {
    return normalizeText(raw).includes(normalizeText(selectedDay));
  }

  const dayNum = Number.parseInt(dayMatch[1], 10);
  const exactDayRegex = new RegExp(`\\bDay\\s+${dayNum}\\b`, 'i');
  if (exactDayRegex.test(raw)) return true;

  if (/\bAll\s+Leg\s+1\b/i.test(raw) && dayNum >= 1 && dayNum <= 6) return true;
  if (/\bAll\s+Leg\s+2\b/i.test(raw) && dayNum >= 6 && dayNum <= 11) return true;

  return false;
}

export function filterPins(pins, state, itineraryMap = null) {
  const query = normalizeText(state.search);
  const hasCategories = state.categories && state.categories.size > 0;
  const dayItinerary = itineraryMap && state.day ? itineraryMap.get(state.day) : null;
  const featuredSet = dayItinerary ? new Set(dayItinerary.featured_pin_ids || []) : null;

  return pins.filter((pin) => {
    if (state.basecamp !== 'All' && pin.basecamp !== state.basecamp) {
      return false;
    }

    const isBasecampPin = pin.category === 'Basecamp' || pin.pin_type === 'Basecamp';
    if (!(state.keepBasecampsVisible && isBasecampPin)) {
      const inFeatured = featuredSet ? featuredSet.has(pin.id) : false;
      if (!inFeatured && !matchesDay(pin.assigned_day, state.day)) {
        return false;
      }
    }

    if (hasCategories && !state.categories.has(pin.category)) {
      return false;
    }

    if (query) {
      const haystack = normalizeText(`${pin.name} ${pin.card_summary} ${pin.gear_or_hours}`);
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });
}
