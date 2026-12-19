import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../extension/logic.js';

const playing = { title: 'Song', artist: 'A', playing: true };
const paused = { ...playing, playing: false };

test('opens when idle and music is playing', () =>
  assert.equal(decide({ idle: 'idle', track: playing, windowOpen: false }), 'open'));
test('stays closed when idle but paused or nothing reported', () => {
  assert.equal(decide({ idle: 'idle', track: paused, windowOpen: false }), 'none');
  assert.equal(decide({ idle: 'idle', track: undefined, windowOpen: false }), 'none');
});
test('stays closed while the user is active', () =>
  assert.equal(decide({ idle: 'active', track: playing, windowOpen: false }), 'none'));
test('stays open when the user comes back', () =>
  assert.equal(decide({ idle: 'active', track: playing, windowOpen: true }), 'none'));
test('stays open when paused, so the play button can resume', () =>
  assert.equal(decide({ idle: 'idle', track: paused, windowOpen: true }), 'none'));
test('closes when the Spotify tab is gone', () =>
  assert.equal(decide({ idle: 'idle', track: undefined, windowOpen: true }), 'close'));
test('leaves things alone when the PC is locked', () => {
  assert.equal(decide({ idle: 'locked', track: playing, windowOpen: true }), 'none');
  assert.equal(decide({ idle: 'locked', track: playing, windowOpen: false }), 'none');
});
test('song change while open keeps the window', () =>
  assert.equal(decide({ idle: 'idle', track: { ...playing, title: 'Next' }, windowOpen: true }), 'none'));
