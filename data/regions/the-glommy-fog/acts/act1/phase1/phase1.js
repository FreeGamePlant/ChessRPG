export const phase1Config = {
  id: "phase1",
  name: "Primeiro Confronto",
  board: { width: 5, height: 5 },
  rounds: [
    { id: 1, enemies: [{ id: "enemy-pawn-r1", type: "pawn", x: 2, y: 0, lives: 1 }] }, // c5
    { id: 2, enemies: [{ id: "enemy-pawn-r2", type: "pawn", x: 4, y: 1, lives: 1 }] }, // e4
    { id: 3, enemies: [{ id: "enemy-pawn-r3", type: "pawn", x: 0, y: 0, lives: 1 }] }, // a5
    { id: 4, enemies: [{ id: "enemy-pawn-r4", type: "pawn", x: 2, y: 1, lives: 1 }] }  // c4
  ],
  startingInventory: [{ id: "player-pawn-1", type: "pawn", level: 1, xp: 0, masteryPoints: 0, lives: 3, speedSeconds: 10, reciprocity: 1 }],
  rewards: { gcc: 10, xp: 10 },
  recruit: { pawnCost: 10 },
  rules: {
    minimumDeployment: 1,
    deploymentSide: "player-half",
    forbiddenDeploymentRows: [2],
    movement: "traditional-pawn",
    firstMoveTwoSquares: true,
    capture: "diagonal-forward",
    jumpSecondsPerTile: 10,
    roundTimeSeconds: 120,
    nextRoundDelaySeconds: 5,
    roundsToWin: 4,
    drowning: "any-side-with-no-legal-moves"
  }
};
