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

// 1. Default state returns all 97 pins and all 11 categories exist
const initial = createInitialFilterState();
assert.equal(filterPins(pins, initial, itineraryMap).length, 97, 'Default state must show all 97 pins');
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

console.log('All filter & metadata unit tests passed (97 pins, 11 itineraries, 11 categories)!');
