import fs from 'node:fs';
import path from 'node:path';

const REQUIRED_HEADERS = [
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

let rawInput = '';
for await (const chunk of process.stdin) {
  rawInput += chunk;
}

const parsed = JSON.parse(rawInput);
const rows = Array.isArray(parsed) ? parsed : parsed.values || [];
if (rows.length < 2) {
  console.error('Error: Expected header + data rows from Daily_Itineraries');
  process.exit(1);
}

const headers = rows[0].map((h) => String(h).trim());
for (const req of REQUIRED_HEADERS) {
  if (!headers.includes(req)) {
    console.error(`Error: Missing required column header "${req}" in Daily_Itineraries`);
    process.exit(1);
  }
}

const colIndex = Object.fromEntries(headers.map((h, i) => [h, i]));
const itineraries = [];

for (let i = 1; i < rows.length; i++) {
  const row = rows[i];
  if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;

  const getStr = (key) => String(row[colIndex[key]] ?? '').trim();
  const featuredIds = getStr('featured_pin_ids')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  itineraries.push({
    day_key: getStr('day_key'),
    date_label: getStr('date_label'),
    basecamp: getStr('basecamp'),
    theme_title: getStr('theme_title'),
    morning_plan: getStr('morning_plan'),
    afternoon_plan: getStr('afternoon_plan'),
    evening_plan: getStr('evening_plan'),
    weather_or_flex_pivots: getStr('weather_or_flex_pivots'),
    logistics_alerts: getStr('logistics_alerts'),
    est_drive_load: getStr('est_drive_load'),
    featured_pin_ids: featuredIds,
  });
}

const outPath = path.resolve('src/data/itineraries.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(itineraries, null, 2) + '\n', 'utf8');
console.log(`Extracted ${itineraries.length} itineraries to ${outPath}`);
