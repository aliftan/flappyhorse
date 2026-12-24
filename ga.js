// Daniel Shiffman
// Nature of Code: Intelligence and Learning
// https://github.com/shiffman/NOC-S17-2-Intelligence-Learning

// This flappy bird implementation is adapted from:
// https://youtu.be/cXgA1d_E-jY&


// This file includes functions for creating a new generation
// of birds.

// Current generation number and frames elapsed in the current generation.
// Unbounded: a generation ends naturally only when every bird has crashed.
let generation = 1;
let generationFrames = 0;

// Adaptive mutation parameters (used by mutate() in bird.js)
let mutationRate = GAME_CONFIG.mutationRate.initial;
let mutationStrength = GAME_CONFIG.mutationStrength.initial;
let stagnationCount = 0;

// Mean absolute per-weight difference between two brains
function brainDistance(a, b) {
  if (!a || !b) {
    return 0;
  }
  let pairs = [
    [a.weights_ih, b.weights_ih],
    [a.weights_ho, b.weights_ho],
    [a.bias_h, b.bias_h],
    [a.bias_o, b.bias_o]
  ];
  let total = 0;
  let count = 0;
  for (let p = 0; p < pairs.length; p++) {
    let m1 = pairs[p][0];
    let m2 = pairs[p][1];
    for (let r = 0; r < m1.rows; r++) {
      for (let c = 0; c < m1.cols; c++) {
        total += Math.abs(m1.data[r][c] - m2.data[r][c]);
        count += 1;
      }
    }
  }
  return count > 0 ? total / count : 0;
}

// Average genome distance of the population to its current best bird
function computePopulationDiversity(birds) {
  if (!birds || birds.length === 0) {
    return 0;
  }
  let reference = birds[0];
  for (let i = 1; i < birds.length; i++) {
    if (birds[i].score > reference.score) {
      reference = birds[i];
    }
  }
  let total = 0;
  for (let i = 0; i < birds.length; i++) {
    total += brainDistance(birds[i].brain, reference.brain);
  }
  return total / birds.length;
}

// Increase exploration when progress stagnates, exploit more when improving
function adaptMutation(stats, previousHigh) {
  let improved = stats.best > previousHigh;
  if (improved) {
    stagnationCount = 0;
    mutationRate = Math.max(GAME_CONFIG.mutationRate.min, mutationRate * 0.93);
    mutationStrength = Math.max(GAME_CONFIG.mutationStrength.min,
      mutationStrength * 0.95);
  } else {
    stagnationCount += 1;
    if (stagnationCount >= 3) {
      mutationRate = Math.min(GAME_CONFIG.mutationRate.max,
        mutationRate * 1.25 + 0.01);
      mutationStrength = Math.min(GAME_CONFIG.mutationStrength.max,
        mutationStrength * 1.15);
      stagnationCount = 0;
    }
  }
  if (typeof updateMutationDisplay === 'function') {
    updateMutationDisplay();
  }
}

// Start a fresh pipe run without mutating bird scores (required before
// normalizeFitness so the previous generation's best keeps its fitness).
function resetGame() {
  counter = 0;
  pipes = [];
}

// Create the next generation
function nextGeneration() {
  resetGame();
  // Normalize the fitness values 0-1
  normalizeFitness(allBirds);
  // Sort by fitness so the best birds come first for elitism
  allBirds.sort((a, b) => b.fitness - a.fitness);
  // Generate a new set of birds
  activeBirds = generate(allBirds);
  // Copy those birds to another array
  allBirds = activeBirds.slice();
}

// Collect research statistics for the current generation.
// `completed` is false while the generation is still being simulated (live).
function computeGenerationStats(completed) {
  let scores = allBirds.map((bird) => bird.score);
  let n = scores.length;
  let sorted = scores.slice().sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += scores[i];
  }
  let mean = n > 0 ? sum / n : 0;
  let median = 0;
  if (n > 0) {
    median = n % 2 === 1 ?
      sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  }
  let variance = 0;
  if (n > 0) {
    for (let i = 0; i < n; i++) {
      variance += Math.pow(scores[i] - mean, 2);
    }
    variance /= n;
  }
  let bestPipes = 0;
  for (let i = 0; i < allBirds.length; i++) {
    if (typeof allBirds[i].pipesPassed === 'number' &&
      allBirds[i].pipesPassed > bestPipes) {
      bestPipes = allBirds[i].pipesPassed;
    }
  }
  return {
    generation: generation,
    best: n > 0 ? sorted[n - 1] : 0,
    mean: mean,
    median: median,
    min: n > 0 ? sorted[0] : 0,
    max: n > 0 ? sorted[n - 1] : 0,
    std: Math.sqrt(variance),
    alive: activeBirds.length,
    population: n,
    frames: generationFrames,
    bestPipes: bestPipes,
    diversity: computePopulationDiversity(allBirds),
    completed: completed
  };
}

// Record the finished generation, then evolve the next population
function finishGeneration() {
  let previousHigh = highScore;
  let stats = computeGenerationStats(true);
  let improved = stats.best > previousHigh;
  if (improved) {
    highScore = stats.best;
    let topBird = null;
    for (let i = 0; i < allBirds.length; i++) {
      if (!topBird || allBirds[i].score > topBird.score) {
        topBird = allBirds[i];
      }
    }
    bestBird = topBird;
  }
  recordGAGeneration(stats);
  adaptMutation(stats, previousHigh);
  if (improved && bestBird) {
    if (typeof autoSaveBestBrain === 'function') {
      autoSaveBestBrain(bestBird, stats.best, stats.generation);
    }
    if (typeof runGeneralizationTest === 'function') {
      runGeneralizationTest(bestBird.brain, stats, true);
    }
  }
  nextGeneration();
  generation += 1;
  generationFrames = 0;
  if (typeof updateResearchReport === 'function') {
    updateResearchReport();
  }
}

// Generate a new population of birds
function generate(oldBirds) {
  // Keep the best birds untouched (elitism) so good brains are never lost
  let eliteCount = max(1, floor(oldBirds.length * GAME_CONFIG.elitism));
  let newBirds = [];
  for (let i = 0; i < oldBirds.length; i++) {
    if (i < eliteCount) {
      newBirds[i] = oldBirds[i].copy(false);
    } else {
      // Select a bird based on fitness
      let bird = poolSelection(oldBirds);
      newBirds[i] = bird;
    }
  }
  return newBirds;
}

// Normalize the fitness of all birds
function normalizeFitness(birds) {
  // Make score exponentially better, without mutating the raw score
  // so research statistics stay accurate.
  let squaredScores = [];
  let sum = 0;
  for (let i = 0; i < birds.length; i++) {
    let squared = pow(birds[i].score, 2);
    squaredScores[i] = squared;
    sum += squared;
  }
  // Divide by the sum (fall back to uniform if all scores are zero)
  for (let i = 0; i < birds.length; i++) {
    birds[i].fitness = sum > 0 ? squaredScores[i] / sum : 1 / birds.length;
  }
}


// An algorithm for picking one bird from an array
// based on fitness
function poolSelection(birds) {
  // Start at 0
  let index = 0;

  // Pick a random number between 0 and 1
  let r = random(1);

  // Keep subtracting probabilities until you get less than zero
  // Higher probabilities will be more likely to be fixed since they will
  // subtract a larger number towards zero
  while (r > 0) {
    r -= birds[index].fitness;
    // And move on to the next
    index += 1;
  }

  // Go back one
  index -= 1;

  // Make sure it's a copy!
  // (this includes mutation)
  return birds[index].copy();
}