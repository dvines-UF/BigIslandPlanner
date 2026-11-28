import fs from 'node:fs';
import path from 'node:path';

const REQUIRED_PIN_KEYS = [
  'id',
  'name',
  'pin_type',
  'category',
  'basecamp',
  'assigned_day',
  'lat',
  'lng',
  'status_badge',
  'mode',
  'difficulty',
  'hike_distance',
  'drive_time',
  'cost_booking',
  'card_summary',
  'gear_or_hours',
  'gmaps_url',
  'apple_maps_url',
];

const REQUIRED_ITINERARY_KEYS = [
  'day_key',
  'date_label',
  'basecamp',
  'theme_title',
  'morning_plan',
  'afternoon_plan',
  'evening_plan',
  'weather_or_flex_pivots',
  'logistics_alerts',
  'est_drive_load',
  'featured_pin_ids',
];

const pinsPath = path.resolve('src/data/pins.json');
const itinerariesPath = path.resolve('src/data/itineraries.json');

if (!fs.existsSync(pinsPath)) {
  console.error(`Validation failed: ${pinsPath} does not exist.`);
  process.exit(1);
}
if (!fs.existsSync(itinerariesPath)) {
  console.error(`Validation failed: ${itinerariesPath} does not exist.`);
  process.exit(1);
}

const pins = JSON.parse(fs.readFileSync(pinsPath, 'utf8'));
if (!Array.isArray(pins) || pins.length === 0) {
  console.error('Validation failed: pins.json must be a non-empty array.');
  process.exit(1);
}

const seenIds = new Set();
const coordBuckets = new Map();
const categoryCounts = new Map();

for (let i = 0; i < pins.length; i++) {
  const pin = pins[i];
  for (const key of REQUIRED_PIN_KEYS) {
    if (!(key in pin)) {
      console.error(`Validation failed: Pin #${i} missing key "${key}".`);
      process.exit(1);
    }
  }
  if (!pin.id || seenIds.has(pin.id)) {
    console.error(`Validation failed: Duplicate or empty id "${pin.id}".`);
    process.exit(1);
  }
  seenIds.add(pin.id);

  if (typeof pin.lat !== 'number' || !Number.isFinite(pin.lat) || pin.lat < 18.5 || pin.lat > 20.5) {
    console.error(`Validation failed: Invalid lat for ${pin.id}: ${pin.lat}`);
    process.exit(1);
  }
  if (typeof pin.lng !== 'number' || !Number.isFinite(pin.lng) || pin.lng < -156.5 || pin.lng > -154.5) {
    console.error(`Validation failed: Invalid lng for ${pin.id}: ${pin.lng}`);
    process.exit(1);
  }
  if (typeof pin.gmaps_url !== 'string' || !pin.gmaps_url.startsWith('https://')) {
    console.error(`Validation failed: Invalid gmaps_url for ${pin.id}: ${pin.gmaps_url}`);
    process.exit(1);
  }
  if (typeof pin.apple_maps_url !== 'string' || !pin.apple_maps_url.startsWith('https://')) {
    console.error(`Validation failed: Invalid apple_maps_url for ${pin.id}: ${pin.apple_maps_url}`);
    process.exit(1);
  }

  const coordKey = `${pin.lat.toFixed(6)},${pin.lng.toFixed(6)}`;
  const list = coordBuckets.get(coordKey) || [];
  list.push(pin.id);
  coordBuckets.set(coordKey, list);

  categoryCounts.set(pin.category, (categoryCounts.get(pin.category) || 0) + 1);
}

if (!seenIds.has('BASE-01') || !seenIds.has('BASE-02')) {
  console.error('Validation failed: BASE-01 and BASE-02 must both exist.');
  process.exit(1);
}

const itineraries = JSON.parse(fs.readFileSync(itinerariesPath, 'utf8'));
if (!Array.isArray(itineraries) || itineraries.length !== 11) {
  console.error(`Validation failed: Expected 11 itineraries, found ${Array.isArray(itineraries) ? itineraries.length : 'non-array'}.`);
  process.exit(1);
}

const seenDays = new Set();
for (let i = 0; i < itineraries.length; i++) {
  const day = itineraries[i];
  for (const key of REQUIRED_ITINERARY_KEYS) {
    if (!(key in day)) {
      console.error(`Validation failed: Itinerary #${i} missing key "${key}".`);
      process.exit(1);
    }
  }
  if (!day.day_key || seenDays.has(day.day_key)) {
    console.error(`Validation failed: Duplicate or empty day_key "${day.day_key}".`);
    process.exit(1);
  }
  seenDays.add(day.day_key);

  if (!Array.isArray(day.featured_pin_ids) || day.featured_pin_ids.length === 0) {
    console.error(`Validation failed: ${day.day_key} must have a non-empty featured_pin_ids array.`);
    process.exit(1);
  }

  for (const pinId of day.featured_pin_ids) {
    if (!seenIds.has(pinId)) {
      console.error(`Validation failed: ${day.day_key} references unknown featured_pin_id "${pinId}".`);
      process.exit(1);
    }
  }
}

console.log(`Validated ${pins.length} pins (${categoryCounts.size} categories, BASE-01 & BASE-02 present) and ${itineraries.length} daily itineraries.`);
