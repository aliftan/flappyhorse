// Central experiment configuration so the game, evaluation, and report
// all describe the exact same setup.
const GAME_CONFIG = {
  width: 1120,
  height: 630,
  birdX: 64,
  birdR: 12,
  gravity: 0.9,
  lift: -12,
  pipeGap: 95,
  pipeWidth: 80,
  pipeSpeed: 6.5,
  pipeInterval: 70,
  populationSize: 100,
  inputNodes: 6,
  hiddenNodes: 12,
  outputNodes: 2,
  elitism: 0.1,
  mutationRate: { min: 0.05, max: 0.35, initial: 0.1 },
  mutationStrength: { min: 0.25, max: 0.9, initial: 0.5 },
  difficulty: 'hard',
  difficultyPresets: {
    normal: { label: 'Normal', pipeGap: 120, pipeSpeed: 5.5, pipeInterval: 80 },
    hard: { label: 'Sulit', pipeGap: 95, pipeSpeed: 6.5, pipeInterval: 70 },
    extreme: { label: 'Ekstrem', pipeGap: 82, pipeSpeed: 8, pipeInterval: 58 },
    extremePlus: { label: 'Ekstrem+', pipeGap: 78, pipeSpeed: 8.5, pipeInterval: 55 }
  },
  evaluationSeeds: [9001, 9002, 9003, 9004, 9005],
  evaluationMaxFrames: 8000,
  stressTestSeeds: [
    10001, 10002, 10003, 10004, 10005,
    10006, 10007, 10008, 10009, 10010,
    10011, 10012, 10013, 10014, 10015,
    10016, 10017, 10018, 10019, 10020
  ],
  stressTestMaxFrames: 20000,
  brainStorageKey: 'flappyhorse_best_brain_v1'
};
