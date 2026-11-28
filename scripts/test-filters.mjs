import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createInitialFilterState,
  filterPins,
  matchesDay,
} from '../src/state/filters.js';

const pins = JSON.parse(fs.readFileSync(path.resolve('src/data/pins.json'), 'utf8'));

// 1. Default state returns all 74 pins
const initial = createInitialFilterState();
assert.equal(filterPins(pins, initial).length, 74, 'Default state must show all 74 pins');

// 2. Compound day matching: Day 1 (Dec 12) must match compound string without matching Day 10 or Day 11
assert.equal(matchesDay('Day 1 (Dec 12) & Day 11 (Dec 22)', 'Day 1 (Dec 12)'), true);
assert.equal(matchesDay('Day 10 (Dec 21)', 'Day 1 (Dec 12)'), false);
assert.equal(matchesDay('Day 11 (Dec 22)', 'Day 1 (Dec 12)'), false);
assert.equal(matchesDay('All Leg 1 (Dec 12-17)', 'Day 1 (Dec 12)'), true);
assert.equal(matchesDay('All Leg 2 (Dec 17-22)', 'Day 1 (Dec 12)'), false);
assert.equal(matchesDay('All Leg 2 (Dec 17-22)', 'Day 6 (Dec 17)'), true);

// 3. Day 1 filter with keepBasecampsVisible ON vs OFF
const day1KeepBase = { ...createInitialFilterState(), day: 'Day 1 (Dec 12)', keepBasecampsVisible: true };
const resDay1Keep = filterPins(pins, day1KeepBase);
const resDay1Ids = new Set(resDay1Keep.map((p) => p.id));
assert.equal(resDay1Ids.has('BASE-01'), true);
assert.equal(resDay1Ids.has('BASE-02'), true, 'BASE-02 stays visible when keepBasecampsVisible is ON');

const day1HideBase = { ...createInitialFilterState(), day: 'Day 1 (Dec 12)', keepBasecampsVisible: false };
const resDay1Hide = filterPins(pins, day1HideBase);
const resDay1HideIds = new Set(resDay1Hide.map((p) => p.id));
assert.equal(resDay1HideIds.has('BASE-01'), true, 'BASE-01 (All Leg 1) matches Day 1');
assert.equal(resDay1HideIds.has('BASE-02'), false, 'BASE-02 (All Leg 2) excluded when keepBasecampsVisible is OFF');

// 4. Day 11 matches all 3 compound "& Day 11" pins + Day 11 pins
const day11State = { ...createInitialFilterState(), day: 'Day 11 (Dec 22)', keepBasecampsVisible: false };
const resDay11 = filterPins(pins, day11State);
const compoundCount = resDay11.filter((p) => p.assigned_day.includes('& Day 11')).length;
assert.equal(compoundCount, 3, 'All 3 compound "& Day 11" pins should match Day 11');

// 5. Basecamp + multi-select Category chips (OR within categories, AND with Basecamp)
const multiCatState = {
  ...createInitialFilterState(),
  basecamp: 'Leg 1: Waikoloa',
  categories: new Set(['Beach & Snorkel', 'Sushi & Raw Bar']),
};
const resMulti = filterPins(pins, multiCatState);
assert.ok(resMulti.length > 0, 'Combined Basecamp + category filter should return matches');
assert.ok(
  resMulti.every(
    (p) =>
      p.basecamp === 'Leg 1: Waikoloa' &&
      (p.category === 'Beach & Snorkel' || p.category === 'Sushi & Raw Bar')
  ),
  'Every returned pin must satisfy AND across axes and OR across selected categories'
);

// 6. Diacritic-insensitive search
const hapunaState = { ...createInitialFilterState(), search: 'hapuna' };
const resHapuna = filterPins(pins, hapunaState);
assert.ok(
  resHapuna.some((p) => p.name.includes('Hāpuna')),
  'ASCII "hapuna" must match "Hāpuna"'
);

const anaState = { ...createInitialFilterState(), search: 'anaehoomalu' };
const resAna = filterPins(pins, anaState);
assert.ok(
  resAna.some((p) => p.name.includes('Anaehoʻomalu') || p.card_summary.includes('Anaehoʻomalu')),
  'ASCII "anaehoomalu" must match "Anaehoʻomalu"'
);

console.log('All filter unit tests passed!');
