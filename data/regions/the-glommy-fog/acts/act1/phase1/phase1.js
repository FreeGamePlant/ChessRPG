export const phase1Config = {
  id: "phase1",
  name: "Primeiro Confronto",
  board: { width: 5, height: 5 },
  rounds: [{ id: 1, enemies: [{ id: "enemy-pawn-1", type: "pawn", x: 2, y: 1, lives: 1 }] }],
  startingInventory: [{ id: "player-pawn-1", type: "pawn", level: 1, xp: 0, masteryPoints: 0, lives: 3, speedSeconds: 10, reciprocity: 1 }],
  rewards: { gcc: 10, xp: 10 },
  recruit: { pawnCost: 10 },
  rules: {
    minimumDeployment: 1,
    deploymentSide: "player-half",
    movement: "traditional-pawn",
    capture: "diagonal-forward",
    jumpSecondsPerTile: 10
  }
};
