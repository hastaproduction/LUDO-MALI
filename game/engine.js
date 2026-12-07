// Moteur de règles de LUDO MALI — jeu classique à 4 joueurs.
export const PLAYER_IDS = ['red', 'blue', 'yellow', 'green'];
export const PLAYER_NAMES = ['Joueur 1', 'Joueur 2', 'Joueur 3', 'Joueur 4'];
export const START_OFFSETS = [0, 13, 26, 39];
export const SAFE_SQUARES = [0, 8, 13, 21, 26, 34, 39, 47];
export const TRACK_LENGTH = 52;
export const FINISH_PROGRESS = 56; // 0 à 50 sur la piste, 51 à 55 dans la ligne d'arrivée.

export function createGame() {
  return {
    pawns: PLAYER_IDS.map(() => [-1, -1, -1, -1]),
    currentPlayer: 0,
    dice: null,
    validPawns: [],
    status: 'playing',
    winner: null,
    message: 'Joueur 1 : lancez le dé',
    turns: 0
  };
}

export function getTrackIndex(player, progress) {
  if (!Number.isInteger(player) || player < 0 || player > 3) return null;
  if (!Number.isInteger(progress) || progress < 0 || progress > 50) return null;
  return (START_OFFSETS[player] + progress) % TRACK_LENGTH;
}

export function getValidPawns(game, player, dice) {
  if (!game?.pawns?.[player] || !Number.isInteger(dice) || dice < 1 || dice > 6) return [];
  const pawns = game.pawns[player];
  const valid = [];
  pawns.forEach((progress, pawnIndex) => {
    if (progress === FINISH_PROGRESS) return;
    if (progress === -1) {
      if (dice === 6) valid.push(pawnIndex);
      return;
    }
    if (Number.isInteger(progress) && progress >= 0 && progress < FINISH_PROGRESS &&
        progress + dice <= FINISH_PROGRESS) valid.push(pawnIndex);
  });
  return valid;
}

export function roll(game, random = Math.random) {
  if (game.status !== 'playing' || game.dice !== null) return game;
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0) return game;
  const dice = Math.min(6, 1 + Math.floor(sample * 6));
  const validPawns = getValidPawns(game, game.currentPlayer, dice);
  return {
    ...game,
    dice,
    validPawns,
    message: validPawns.length
      ? `Joueur ${game.currentPlayer + 1} : choisissez un pion`
      : `Joueur ${game.currentPlayer + 1} : aucun déplacement possible`
  };
}

function nextPlayer(game, extraTurn = false) {
  const next = extraTurn ? game.currentPlayer : (game.currentPlayer + 1) % 4;
  return {
    ...game,
    currentPlayer: next,
    dice: null,
    validPawns: [],
    turns: game.turns + (extraTurn ? 0 : 1),
    message: extraTurn
      ? `Joueur ${game.currentPlayer + 1} : rejouez !`
      : `Joueur ${next + 1} : à vous`
  };
}

export function movePawn(game, pawnIndex) {
  if (game.status !== 'playing' || !Number.isInteger(game.dice) ||
      game.dice < 1 || game.dice > 6 || !game.validPawns.includes(pawnIndex)) return game;

  const player = game.currentPlayer;
  const dice = game.dice;
  const pawns = game.pawns.map(row => [...row]);
  const oldProgress = pawns[player][pawnIndex];
  const newProgress = oldProgress === -1 ? 0 : oldProgress + dice;
  if (oldProgress < -1 || oldProgress >= FINISH_PROGRESS || newProgress > FINISH_PROGRESS) return game;
  pawns[player][pawnIndex] = newProgress;

  let captured = false;
  const landing = getTrackIndex(player, newProgress);
  if (landing !== null && !SAFE_SQUARES.includes(landing)) {
    for (let opponent = 0; opponent < 4; opponent++) {
      if (opponent === player) continue;
      pawns[opponent] = pawns[opponent].map(progress => {
        if (progress >= 0 && progress <= 50 && getTrackIndex(opponent, progress) === landing) {
          captured = true;
          return -1;
        }
        return progress;
      });
    }
  }

  const won = pawns[player].every(progress => progress === FINISH_PROGRESS);
  const updated = {
    ...game,
    pawns,
    status: won ? 'finished' : 'playing',
    winner: won ? player : null,
    message: won ? `Joueur ${player + 1} remporte la partie !`
      : captured ? 'Pion adverse renvoyé à la base !'
      : newProgress === FINISH_PROGRESS ? 'Un pion est arrivé !'
      : 'Déplacement effectué'
  };

  if (won) return { ...updated, dice: null, validPawns: [] };
  // Un 6, une capture ou une arrivée donne un tour supplémentaire.
  const result = nextPlayer(updated, dice === 6 || captured || newProgress === FINISH_PROGRESS);
  return {
    ...result,
    message: captured ? 'Pion adverse renvoyé à la base ! Vous rejouez.'
      : newProgress === FINISH_PROGRESS ? 'Un pion est arrivé ! Vous rejouez.'
      : result.message
  };
}

export function getPawnPosition(player, progress) {
  if (progress === -1) return { zone: 'base', index: null };
  if (progress === FINISH_PROGRESS) return { zone: 'finished', index: null };
  if (progress >= 51 && progress <= 55) return { zone: 'home', index: progress - 51 };
  if (progress >= 0 && progress <= 50) return { zone: 'track', index: getTrackIndex(player, progress) };
  return { zone: 'invalid', index: null };
}

// Stratégie de l'adversaire selon le niveau choisi.
export function chooseAIPawn(game, difficulty = 'medium', random = Math.random) {
  const player = game.currentPlayer;
  const candidates = game.validPawns || [];
  if (!candidates.length || game.dice === null) return null;

  if (difficulty === 'easy') {
    const sample = random();
    const safeSample = Number.isFinite(sample) ? Math.min(0.999999, Math.max(0, sample)) : 0;
    return candidates[Math.floor(safeSample * candidates.length)];
  }

  let bestPawn = candidates[0];
  let bestScore = -Infinity;
  for (const pawnIndex of candidates) {
    const oldProgress = game.pawns[player][pawnIndex];
    const nextProgress = oldProgress === -1 ? 0 : oldProgress + game.dice;
    let score = oldProgress === -1 ? 25 : nextProgress - oldProgress;
    if (nextProgress === FINISH_PROGRESS) score += difficulty === 'hard' ? 180 : 100;
    if (nextProgress >= 51 && nextProgress < 56) score += 12;

    const landing = getTrackIndex(player, nextProgress);
    if (landing !== null) {
      if (!SAFE_SQUARES.includes(landing)) {
        for (let opponent = 0; opponent < 4; opponent++) {
          if (opponent === player) continue;
          if (game.pawns[opponent].some(progress =>
            progress >= 0 && progress <= 50 && getTrackIndex(opponent, progress) === landing
          )) score += difficulty === 'hard' ? 100 : 60;
        }
      } else {
        score += difficulty === 'hard' ? 14 : 4;
      }

      if (difficulty === 'hard') {
        // Évite les cases où un adversaire pourrait nous capturer à son prochain lancer.
        for (let opponent = 0; opponent < 4; opponent++) {
          if (opponent === player) continue;
          for (const opponentProgress of game.pawns[opponent]) {
            if (opponentProgress < 0 || opponentProgress > 50) continue;
            const opponentIndex = getTrackIndex(opponent, opponentProgress);
            const distance = (landing - opponentIndex + TRACK_LENGTH) % TRACK_LENGTH;
            if (distance >= 1 && distance <= 6) score -= 22;
          }
        }
        // Favorise l'avancement des pions déjà sortis plutôt que de les laisser exposés.
        if (oldProgress >= 0 && oldProgress <= 50) score += 8;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestPawn = pawnIndex;
    }
  }
  return bestPawn;
}

export function skipTurn(game) {
  if (game.status !== 'playing' || game.dice === null || game.validPawns.length > 0) return game;
  return nextPlayer(game, false);
}
