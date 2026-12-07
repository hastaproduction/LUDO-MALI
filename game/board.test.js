import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK_CELLS, HOME_LANES, BASE_SLOTS } from './board.js';

test('le parcours extérieur contient 52 cases uniques sur le plateau 15x15', () => {
  assert.equal(TRACK_CELLS.length, 52);
  assert.equal(new Set(TRACK_CELLS.map(([r, c]) => `${r},${c}`)).size, 52);
  for (const [row, col] of TRACK_CELLS) {
    assert.ok(row >= 0 && row < 15 && col >= 0 && col < 15);
  }
});

test('les quatre couloirs ont cinq cases et ne se chevauchent pas', () => {
  assert.equal(HOME_LANES.length, 4);
  const all = HOME_LANES.flat();
  assert.equal(all.length, 20);
  assert.equal(new Set(all.map(([r, c]) => `${r},${c}`)).size, 20);
});

test('les quatre bases disposent chacune de quatre emplacements distincts', () => {
  assert.equal(BASE_SLOTS.length, 4);
  for (const slots of BASE_SLOTS) {
    assert.equal(slots.length, 4);
    assert.equal(new Set(slots.map(([r, c]) => `${r},${c}`)).size, 4);
  }
});

test('chaque couloir rejoint le parcours extérieur du bon côté', () => {
  const lastTrackCells = [TRACK_CELLS[50], TRACK_CELLS[11], TRACK_CELLS[24], TRACK_CELLS[37]];
  const firstLaneCells = HOME_LANES.map(lane => lane[0]);
  assert.deepEqual(firstLaneCells, [[7,1],[1,7],[7,13],[13,7]]);
  assert.deepEqual(lastTrackCells, [[7,0],[0,7],[7,14],[14,7]]);
});
