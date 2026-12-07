import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, roll, movePawn, getValidPawns, skipTurn } from './engine.js';

test('un pion ne sort de sa base que sur un six', () => {
  const game = createGame();
  assert.deepEqual(getValidPawns(game, 0, 5), []);
  assert.deepEqual(getValidPawns(game, 0, 6), [0, 1, 2, 3]);
});

test('un six permet de sortir un pion et de rejouer', () => {
  const game = roll(createGame(), () => 0.99); // 6
  const next = movePawn(game, 0);
  assert.equal(next.pawns[0][0], 0);
  assert.equal(next.currentPlayer, 0);
  assert.equal(next.dice, null);
});

test('un lancer sans déplacement possible passe au joueur suivant', () => {
  const game = {
    ...createGame(),
    dice: 3,
    validPawns: [],
    message: 'Aucun déplacement'
  };
  const next = skipTurn(game);
  assert.equal(next.currentPlayer, 1);
  assert.equal(next.dice, null);
});

test('un déplacement exact peut capturer un pion adverse', () => {
  const game = createGame();
  game.pawns[0][0] = 0;
  game.pawns[1][0] = 40; // même case globale après un pas du joueur rouge
  game.dice = 1;
  game.validPawns = [0];
  const next = movePawn(game, 0);
  assert.equal(next.pawns[0][0], 1);
  assert.equal(next.pawns[1][0], -1);
  assert.match(next.message, /renvoyé à la base/);
});
