import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildItineraryMap,
  CATEGORIES,
  createInitialFilterState,
  filterPins,
  matchesDay,
} from '../src/state/filters.js';
import { shouldDisplayMetaValue } from '../src/ui/detailCard.js';

const pins = JSON.parse(fs.readFileSync(path.resolve('src/data/pins.json'), 'utf8'));
const itineraries = JSON.parse(fs.readFileSync(path.resolve('src/data/itineraries.json'), 'utf8'));
const itineraryMap = buildItineraryMap(itineraries);

// 1. Default state returns all pins dynamically and all 11 categories exist
const initial = createInitialFilterState();
assert.ok(pins.length >= 105, `Expected at least 105 pins, got ${pins.length}`);
assert.equal(filterPins(pins, initial, itineraryMap).length, pins.length, 'Default state must show all pins dynamically');
assert.equal(CATEGORIES.length, 11, 'Must define all 11 categories');
assert.ok(CATEGORIES.includes('Waterfalls'), 'Must include Waterfalls category');

// 2. Waterfalls filter returns 6 waterfall pins
const waterfallState = { ...createInitialFilterState(), categories: new Set(['Waterfalls']) };
assert.equal(filterPins(pins, waterfallState, itineraryMap).length, 6, 'Should find 6 Waterfalls pins');

// 3. Compound day matching
assert.equal(matchesDay('Day 1 (Dec 12) & Day 11 (Dec 22)', 'Day 1 (Dec 12)'), true);
assert.equal(matchesDay('Day 10 (Dec 21)', 'Day 1 (Dec 12)'), false);
assert.equal(matchesDay('Day 11 (Dec 22)', 'Day 1 (Dec 12)'), false);
assert.equal(matchesDay('All Leg 1 (Dec 12-17)', 'Day 1 (Dec 12)'), true);
assert.equal(matchesDay('All Leg 2 (Dec 17-22)', 'Day 1 (Dec 12)'), false);
assert.equal(matchesDay('All Leg 2 (Dec 17-22)', 'Day 6 (Dec 17)'), true);

// 4. Day 6 (Dec 17) includes all featured_pin_ids + assigned_day Day 6 pins
const day6State = { ...createInitialFilterState(), day: 'Day 6 (Dec 17)', keepBasecampsVisible: false };
const resDay6 = filterPins(pins, day6State, itineraryMap);
const resDay6Ids = new Set(resDay6.map((p) => p.id));
const day6Featured = itineraryMap.get('Day 6 (Dec 17)').featured_pin_ids;
for (const fid of day6Featured) {
  assert.equal(resDay6Ids.has(fid), true, `Day 6 filter must include featured pin ${fid}`);
}

// 5. Basecamp toggle ON vs OFF on Day 1
const day1KeepBase = { ...createInitialFilterState(), day: 'Day 1 (Dec 12)', keepBasecampsVisible: true };
const resDay1KeepIds = new Set(filterPins(pins, day1KeepBase, itineraryMap).map((p) => p.id));
assert.equal(resDay1KeepIds.has('BASE-01'), true);
assert.equal(resDay1KeepIds.has('BASE-02'), true);

const day1HideBase = { ...createInitialFilterState(), day: 'Day 1 (Dec 12)', keepBasecampsVisible: false };
const resDay1HideIds = new Set(filterPins(pins, day1HideBase, itineraryMap).map((p) => p.id));
assert.equal(resDay1HideIds.has('BASE-01'), true);
assert.equal(resDay1HideIds.has('BASE-02'), false);

// 6. Basecamp + multi-select Category chips (OR within categories, AND with Basecamp)
const multiCatState = {
  ...createInitialFilterState(),
  basecamp: 'Leg 1: Waikoloa',
  categories: new Set(['Beach & Snorkel', 'Sushi & Raw Bar']),
};
const resMulti = filterPins(pins, multiCatState, itineraryMap);
assert.ok(resMulti.length > 0);
assert.ok(
  resMulti.every(
    (p) =>
      p.basecamp === 'Leg 1: Waikoloa' &&
      (p.category === 'Beach & Snorkel' || p.category === 'Sushi & Raw Bar')
  )
);

// 7. Diacritic-insensitive search
const hapunaState = { ...createInitialFilterState(), search: 'hapuna' };
assert.ok(filterPins(pins, hapunaState, itineraryMap).some((p) => p.name.includes('Hāpuna')));

// 8. Metadata visibility helper
assert.equal(shouldDisplayMetaValue('N/A'), false);
assert.equal(shouldDisplayMetaValue('No'), false);
assert.equal(shouldDisplayMetaValue('  '), false);
assert.equal(shouldDisplayMetaValue('Easy'), true);
assert.equal(shouldDisplayMetaValue('0.4 mi loop'), true);

// 9. Verify live sheet sync additions & itinerary updates (ACT-51..53, DIN-42..45, Day 6/8/9/10, gear/booking/dates)
const pinById = new Map(pins.map((p) => [p.id, p]));
const act51 = pinById.get('ACT-51');
assert.ok(act51, 'ACT-51 (Kalōpā State Park) must exist');
assert.equal(act51.lat, 20.0369);
assert.equal(act51.lng, -155.4364);
assert.equal(act51.assigned_day, 'Day 8 (Dec 19)');
assert.ok(act51.gmaps_url.startsWith('https://') && act51.apple_maps_url.startsWith('https://'));
assert.ok(act51.gear_or_hours.includes('7:00 AM - 8:00 PM') && act51.cost_booking.includes('Free'));

const act52 = pinById.get('ACT-52');
assert.ok(act52, 'ACT-52 (The Puna Trail) must exist');
assert.equal(act52.lat, 19.6044);
assert.equal(act52.lng, -154.9767);
assert.equal(act52.assigned_day, 'Day 10 (Dec 21)');
assert.ok(act52.gmaps_url.startsWith('https://') && act52.apple_maps_url.startsWith('https://'));
assert.ok(act52.gear_or_hours.includes('8:00 AM - 5:00 PM') && /zero valuables/i.test(act52.gear_or_hours));

const act53 = pinById.get('ACT-53');
assert.ok(act53 && act53.name.includes('Wailea Horseback Adventure'), 'ACT-53 must exist');
assert.equal(act53.assigned_day, 'Day 6 (Dec 17)');

const din42 = pinById.get('DIN-42');
assert.ok(din42 && din42.name.includes('Cafe Pesto'), 'DIN-42 (Cafe Pesto) must exist');
assert.equal(din42.assigned_day, 'Day 6 (Dec 17)');

for (const [id, expectedName] of [
  ['DIN-43', 'Puka Puka Kitchen'],
  ['DIN-44', 'New Chiang Mai Thai Cuisine'],
  ['DIN-45', 'Tetsumen Ramen'],
]) {
  const pin = pinById.get(id);
  assert.ok(pin && pin.name.includes(expectedName), `${id} (${expectedName}) must exist`);
}

assert.equal(day6Featured.includes('ACT-21'), false, 'Day 6 featured_pin_ids must exclude ACT-21');
assert.equal(day6Featured.includes('ACT-40'), false, 'Day 6 featured_pin_ids must exclude ACT-40');
assert.equal(resDay6Ids.has('ACT-21'), false, 'Day 6 filtered pins must exclude ACT-21');
for (const requiredId of ['ACT-18', 'ACT-20', 'ACT-53', 'DIN-42', 'LOG-03']) {
  assert.equal(day6Featured.includes(requiredId), true, `Day 6 featured_pin_ids must include ${requiredId}`);
}

const day8State = { ...createInitialFilterState(), day: 'Day 8 (Dec 19)', keepBasecampsVisible: false };
const day8Ids = new Set(filterPins(pins, day8State, itineraryMap).map((p) => p.id));
const day8Featured = itineraryMap.get('Day 8 (Dec 19)').featured_pin_ids;
for (const requiredId of ['ACT-51', 'ACT-21', 'ACT-31', 'ACT-33']) {
  assert.equal(day8Featured.includes(requiredId) && day8Ids.has(requiredId), true, `Day 8 must include ${requiredId}`);
}

const day9State = { ...createInitialFilterState(), day: 'Day 9 (Dec 20)', keepBasecampsVisible: false };
const day9Ids = new Set(filterPins(pins, day9State, itineraryMap).map((p) => p.id));
const day9Featured = itineraryMap.get('Day 9 (Dec 20)').featured_pin_ids;
for (const requiredId of ['ACT-47', 'ACT-28', 'ACT-27', 'ACT-29', 'DIN-29']) {
  assert.equal(day9Featured.includes(requiredId) && day9Ids.has(requiredId), true, `Day 9 must include ${requiredId}`);
}

const day10State = { ...createInitialFilterState(), day: 'Day 10 (Dec 21)', keepBasecampsVisible: false };
const day10Ids = new Set(filterPins(pins, day10State, itineraryMap).map((p) => p.id));
const day10Featured = itineraryMap.get('Day 10 (Dec 21)').featured_pin_ids;
assert.equal(day10Featured.includes('ACT-52') && day10Ids.has('ACT-52'), true, 'Day 10 must include ACT-52');

// Booked tour updates
const act02 = pinById.get('ACT-02');
assert.ok(act02.name.includes('Body Glove') && act02.cost_booking.includes('BOOKED'), 'ACT-02 must reflect booked Body Glove tour');
const act08 = pinById.get('ACT-08');
assert.ok(act08.name.includes('Hawaii Oceanic') && act08.cost_booking.includes('BOOKED'), 'ACT-08 must reflect booked Hawaii Oceanic tour');

// Regression checks for repaired gear_or_hours rows
const act21 = pinById.get('ACT-21');
assert.ok(act21.gear_or_hours.includes('8:30 AM') && act21.gear_or_hours.includes('ParkMobile'), 'ACT-21 must have Akaka Falls hours & ParkMobile note');
const act22 = pinById.get('ACT-22');
assert.ok(act22.gear_or_hours.includes('Wailuku River'), 'ACT-22 must have Wailuku River / Boiling Pots note');
const act25 = pinById.get('ACT-25');
assert.ok(act25.gear_or_hours.includes('KVC reopened Dec 1, 2026'), 'ACT-25 must reflect KVC Dec 1 reopening');
const act26 = pinById.get('ACT-26');
assert.ok(
  act26.gear_or_hours.includes('KVC reopened Dec 1, 2026') && act26.gear_or_hours.includes('Sulphur Banks'),
  'ACT-26 must reflect KVC reopening and Sulphur Banks bridge closure'
);
const act30 = pinById.get('ACT-30');
assert.ok(
  act30.gear_or_hours.includes('CONFIRMED CLOSED') && act30.gear_or_hours.includes('Kīlauea Visitor Center'),
  'ACT-30 must reflect storm closure & KVC verification note'
);

// Regression check for formatted itinerary date_label strings
for (const day of itineraries) {
  assert.match(day.date_label, /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), Dec \d+$/, `Invalid date_label for ${day.day_key}: ${day.date_label}`);
}

const kalopaRes = filterPins(pins, { ...createInitialFilterState(), search: 'kalopa' }, itineraryMap);
assert.ok(kalopaRes.some((p) => p.id === 'ACT-51'), 'Diacritic-insensitive search "kalopa" must match ACT-51');
const haenaRes = filterPins(pins, { ...createInitialFilterState(), search: 'haena' }, itineraryMap);
assert.ok(haenaRes.some((p) => p.id === 'ACT-52'), 'Diacritic-insensitive search "haena" must match ACT-52');
const kaumanaRes = filterPins(pins, { ...createInitialFilterState(), search: 'kaumana' }, itineraryMap);
assert.ok(kaumanaRes.some((p) => p.id === 'ACT-31'), 'Diacritic-insensitive search "kaumana" must match ACT-31');

console.log(`All filter & metadata unit tests passed (${pins.length} pins, ${itineraries.length} itineraries, ${CATEGORIES.length} categories)!`);
