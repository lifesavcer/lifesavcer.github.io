import assert from 'node:assert/strict';
import { GestureState, clampPage } from '../gesture-reader/gestures.js';
import { explain, wordsMeaning } from '../ishara/interpretation.js';
import { checkCues } from '../ishara/observations.js';

const hand = (x, y = 0.5) => Array.from({ length: 21 }, () => ({ x, y }));
const reader = new GestureState();
const right = hand(0.1);
const left = hand(0.9);
assert.equal(reader.read([right], 0, 'pages').turn, 1);
assert.equal(reader.read([right], 3000, 'pages').turn, 0);
assert.equal(reader.read([], 3010, 'pages').ready, false);
assert.equal(reader.read([], 3310, 'pages').ready, false);
assert.equal(reader.read([left], 3400, 'pages').turn, -1);
assert.equal(reader.read([left, right], 3500, 'pages').multiple, true);
assert.equal(reader.read([left], 3800, 'pages').turn, 0);
assert.equal(reader.read([hand(.5)], 3900, 'scroll').speed, 0);
assert.ok(reader.read([hand(.5, .15)], 4000, 'scroll').speed < 0);
assert.ok(reader.read([hand(.5, .90)], 4100, 'scroll').speed > 0);
assert.equal(clampPage(-1, 25), 1);
assert.equal(clampPage(26, 25), 25);

assert.match(wordsMeaning('No more milk').title, /pause/i);
assert.match(wordsMeaning('milkshake').title, /clue/i);
assert.match(explain(null, {kind:'cry'}, 'baby', 'play').title, /check/i);
assert.match(checkCues('baby', ['toFeed','hand','stop']).title, /pause/i);
assert.doesNotMatch(checkCues('baby', ['cry']).title, /hunger/i);
console.log('Reader and caregiver prompt checks passed.');

