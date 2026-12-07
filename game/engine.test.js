import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, roll, movePawn, getValidPawns, skipTurn, getTrackIndex, getPawnPosition, FINISH_PROGRESS, chooseAIPawn } from './engine.js';

test('un pion ne sort de sa base que sur un six', () => {
  const game = createGame();
  assert.deepEqual(getValidPawns(game, 0, 5), []);
  assert.deepEqual(getValidPawns(game, 0, 6), [0, 1, 2, 3]);
});

test('un six permet de sortir un pion et de rejouer', () => {
  const game = roll(createGame(), () => 0.99);
  const next = movePawn(game, 0);
  assert.equal(next.pawns[0][0], 0);
  assert.equal(next.currentPlayer, 0);
  assert.equal(next.dice, null);
});

test('un lancer sans déplacement possible passe au joueur suivant', () => {
  const game = { ...createGame(), dice: 3, validPawns: [] };
  const next = skipTurn(game);
  assert.equal(next.currentPlayer, 1);
  assert.equal(next.dice, null);
  assert.equal(next.turns, 1);
});

test('un déplacement capture un pion adverse et donne un tour supplémentaire', () => {
  const game = createGame();
  game.pawns[0][0] = 0;
  game.pawns[1][0] = 40;
  game.dice = 1;
  game.validPawns = [0];
  const next = movePawn(game, 0);
  assert.equal(next.pawns[0][0], 1);
  assert.equal(next.pawns[1][0], -1);
  assert.equal(next.currentPlayer, 0);
  assert.match(next.message, /renvoyé à la base/);
});

test('une case protégée ne permet pas de capturer', () => {
  const game = createGame();
  game.pawns[0][0] = 7;
  game.pawns[1][0] = 47;
  game.dice = 1;
  game.validPawns = [0];
  const next = movePawn(game, 0);
  assert.equal(next.pawns[1][0], 47);
  assert.equal(next.currentPlayer, 1);
});

test('un pion ne peut pas dépasser la case finale', () => {
  const game = createGame();
  game.pawns[0][0] = 55;
  assert.deepEqual(getValidPawns(game, 0, 2), []);
  assert.deepEqual(getValidPawns(game, 0, 1), [0]);
});

test('un pion arrivé ne peut plus être déplacé', () => {
  const game = createGame();
  game.pawns[0][0] = FINISH_PROGRESS;
  assert.deepEqual(getValidPawns(game, 0, 6), [1, 2, 3]);
});

test('l’arrivée exacte donne un tour supplémentaire', () => {
  const game = createGame();
  game.pawns[0][0] = 55;
  game.dice = 1;
  game.validPawns = [0];
  const next = movePawn(game, 0);
  assert.equal(next.pawns[0][0], FINISH_PROGRESS);
  assert.equal(next.currentPlayer, 0);
  assert.match(next.message, /Vous rejouez/);
});

test('les quatre pions à l’arrivée terminent la partie', () => {
  const game = createGame();
  game.pawns[0] = [56, 56, 56, 55];
  game.dice = 1;
  game.validPawns = [3];
  const next = movePawn(game, 3);
  assert.equal(next.status, 'finished');
  assert.equal(next.winner, 0);
  assert.equal(next.dice, null);
  assert.match(next.message, /remporte la partie/);
});

test('les indices de piste restent dans les limites du plateau', () => {
  assert.equal(getTrackIndex(0, 0), 0);
  assert.equal(getTrackIndex(3, 50), 37);
  assert.equal(getTrackIndex(4, 0), null);
  assert.equal(getTrackIndex(0, 51), null);
});

test('les positions des pions distinguent base, piste, couloir et arrivée', () => {
  assert.equal(getPawnPosition(0, -1).zone, 'base');
  assert.equal(getPawnPosition(0, 0).zone, 'track');
  assert.equal(getPawnPosition(0, 53).index, 2);
  assert.equal(getPawnPosition(0, 56).zone, 'finished');
});

test('un dé aléatoire égal à 1 reste un six valide', () => {
  const game = roll(createGame(), () => 1);
  assert.equal(game.dice, 6);
  assert.deepEqual(game.validPawns, [0, 1, 2, 3]);
});

test('un dé ne peut pas être lancé deux fois avant le déplacement', () => {
  const game = roll(createGame(), () => 0.5);
  assert.equal(roll(game, () => 0), game);
});

test('un indice de pion invalide ne modifie pas la partie', () => {
  const game = { ...createGame(), dice: 6, validPawns: [0] };
  assert.equal(movePawn(game, 9), game);
});


test('l’intelligence artificielle choisit de sortir un pion avec un six', () => {
  const game = roll(createGame(), () => 0.99);
  assert.equal(chooseAIPawn(game), 0);
});

test('l’intelligence artificielle privilégie une capture possible', () => {
  const game = createGame();
  game.pawns[1][0] = 0;
  game.pawns[2][0] = 40;
  game.dice = 1;
  game.validPawns = [0];
  assert.equal(chooseAIPawn(game), 0);
});

test('l’intelligence artificielle ne choisit aucun pion sans mouvement', () => {
  const game = createGame();
  game.dice = 3;
  game.validPawns = [];
  assert.equal(chooseAIPawn(game), null);
});


test('le niveau facile sélectionne un pion parmi les déplacements possibles', () => {
  const game = roll(createGame(), () => 0.99);
  assert.equal(chooseAIPawn(game, 'easy', () => 0.75), 3);
});

test('le niveau moyen privilégie une capture', () => {
  const game = createGame();
  game.pawns[1][0] = 0;
  game.pawns[2][0] = 40;
  game.dice = 1;
  game.validPawns = [0];
  assert.equal(chooseAIPawn(game, 'medium'), 0);
});

test('le niveau difficile privilégie une arrivée exacte', () => {
  const game = createGame();
  game.pawns[1][0] = 55;
  game.pawns[1][1] = 10;
  game.dice = 1;
  game.validPawns = [0, 1];
  assert.equal(chooseAIPawn(game, 'hard'), 0);
});
