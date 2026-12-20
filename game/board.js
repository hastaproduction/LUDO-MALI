// Plateau Ludo Mali 15 x 15 — orientation du plateau de référence.
// Ordre moteur : rouge (bas-gauche), bleu (bas-droite), jaune (haut-droite), vert (haut-gauche).
export const TRACK_CELLS = [
  [6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],
  [8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],
  [14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]
];

// Couloirs d'arrivée : rouge depuis le bas, bleu depuis la droite,
// jaune depuis le haut, vert depuis la gauche.
export const HOME_LANES = [
  [[13,7],[12,7],[11,7],[10,7],[9,7]],
  [[7,13],[7,12],[7,11],[7,10],[7,9]],
  [[1,7],[2,7],[3,7],[4,7],[5,7]],
  [[7,1],[7,2],[7,3],[7,4],[7,5]]
];

// Quatre emplacements de départ par maison, dans le même ordre moteur.
export const BASE_SLOTS = [
  [[10,2],[10,4],[12,2],[12,4]],
  [[10,10],[10,12],[12,10],[12,12]],
  [[2,10],[2,12],[4,10],[4,12]],
  [[2,2],[2,4],[4,2],[4,4]]
];
