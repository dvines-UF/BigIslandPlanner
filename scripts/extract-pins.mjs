import fs from 'node:fs';
import path from 'node:path';

const REQUIRED_HEADERS = [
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

let rawInput = '';
for await (const chunk of process.stdin) {
  rawInput += chunk;
}

const parsed = JSON.parse(rawInput);
const rows = Array.isArray(parsed) ? parsed : parsed.values || [];
if (rows.length < 2) {
  console.error('Error: Expected header + data rows from Map_App_Data');
  process.exit(1);
}

const headers = rows[0].map((h) => String(h).trim());
for (const req of REQUIRED_HEADERS) {
  if (!headers.includes(req)) {
    console.error(`Error: Missing required column header "${req}"`);
    process.exit(1);
  }
}

const colIndex = Object.fromEntries(headers.map((h, i) => [h, i]));
const pins = [];

for (let i = 1; i < rows.length; i++) {
  const row = rows[i];
  if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;

  const getStr = (key) => String(row[colIndex[key]] ?? '').trim();
  const lat = Number.parseFloat(getStr('lat'));
  const lng = Number.parseFloat(getStr('lng'));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    console.error(`Error: Row ${i + 1} (${getStr('id')}) has invalid coordinates: lat=${getStr('lat')}, lng=${getStr('lng')}`);
    process.exit(1);
  }

  let gmapsUrl = getStr('gmaps_url');
  let appleMapsUrl = getStr('apple_maps_url');

  if (!gmapsUrl.startsWith('https://')) {
    gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  if (!appleMapsUrl.startsWith('https://')) {
    appleMapsUrl = `https://maps.apple.com/?daddr=${lat},${lng}`;
  }

  pins.push({
    id: getStr('id'),
    name: getStr('name'),
    pin_type: getStr('pin_type'),
    category: getStr('category'),
    basecamp: getStr('basecamp'),
    assigned_day: getStr('assigned_day'),
    lat,
    lng,
    status_badge: getStr('status_badge'),
    mode: getStr('mode'),
    difficulty: getStr('difficulty'),
    hike_distance: getStr('hike_distance'),
    drive_time: getStr('drive_time'),
    cost_booking: getStr('cost_booking'),
    card_summary: getStr('card_summary'),
    gear_or_hours: getStr('gear_or_hours'),
    gmaps_url: gmapsUrl,
    apple_maps_url: appleMapsUrl,
  });
}

const outPath = path.resolve('src/data/pins.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(pins, null, 2) + '\n', 'utf8');
console.log(`Extracted ${pins.length} pins to ${outPath}`);
