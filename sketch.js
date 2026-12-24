// Daniel Shiffman
// Nature of Code: Intelligence and Learning
// https://github.com/shiffman/NOC-S18

// This flappy bird implementation is adapted from:
// https://youtu.be/cXgA1d_E-jY&

// How big is the population
let totalPopulation = GAME_CONFIG.populationSize;
// All active birds (not yet collided with pipe)
let activeBirds = [];
// All birds for any given population
let allBirds = [];
// Pipes
let pipes = [];
// A frame counter to determine when to add a pipe
let counter = 0;

// Graphic elements
var birdSprite;
var bgImg;
var pipeBodySprite;
var pipePeakSprite;
var bgX;

// Interface elements
let speedSlider;
let speedSpan;
let fpsSpan;
let fpsTick = 0;
let highScoreSpan;
let allTimeHighScoreSpan;
let pipesPassedSpan;
let modeTitleSpan

// Verified all-time high score (only updated when a generation completes)
let highScore = 0;

// Training or just showing the current best
let bestBird = null;
let runBest = false;
let runBestBird = null;
let trainingSnapshot = null;
let runBestButton;
let runStop = false;
let runStopButton;

// Decorative animated clouds and live chart cadence
let clouds = [];
let liveChartTick = 0;

function preload() {
  birdSprite = loadImage(GAME_ASSETS.bird);
  bgImg = loadImage(GAME_ASSETS.background);
  pipeBodySprite = loadImage(GAME_ASSETS.pipe);
  pipePeakSprite = loadImage(GAME_ASSETS.pipe);
}

function setup() {
  let canvas = createCanvas(GAME_CONFIG.width, GAME_CONFIG.height);
  canvas.parent('canvascontainer');
  frameRate(60);

  // Access the interface elements
  speedSlider = select('#speedSlider');
  speedSpan = select('#speed');
  fpsSpan = select('#fps');
  highScoreSpan = select('#hs');
  allTimeHighScoreSpan = select('#ahs');
  pipesPassedSpan = select('#nm');
  modeTitleSpan = select('#mode');
  runBestButton = select('#best');  
  runBestButton.mousePressed(toggleState1);
  runStopButton = select('#stop');  
  runStopButton.mousePressed(toggleState2);
  initGAChart();
  initResearchUI();
  initNNArchitecture();

  // Seed the deterministic RNG before creating clouds and population
  applySeedToRNG(readSeedInput());

  // Decorative parallax clouds (deterministic, do not consume simulation RNG)
  initClouds();

  // Create a population
  for (let i = 0; i < totalPopulation; i++) {
    let bird = new Bird();
    activeBirds[i] = bird;
    allBirds[i] = bird;
  }
  updateGAStatus('Training - Generation ' + generation, 'training');
  updateMutationDisplay();
  updateResearchReport();
}

// Deterministic decorative clouds so visuals never alter simulation RNG
function initClouds() {
  clouds = [];
  for (let i = 0; i < 7; i++) {
    clouds.push({
      x: -100 + i * 175,
      y: 40 + ((i * 53) % 210),
      scale: 0.65 + ((i * 37) % 70) / 100,
      speed: 0.16 + ((i * 29) % 28) / 100,
      alpha: 70 + ((i * 23) % 55)
    });
  }
}

// Toggle the state of the simulation.
// Testing pauses training and resumes the exact same generation afterwards,
// so an unfinished generation is never bred or counted as complete.
function toggleState1() {
  if (!runBest) {
    let sourceBird = bestBird || (activeBirds.length > 0 ? activeBirds[0] : null);
    if (!sourceBird) {
      return;
    }
    trainingSnapshot = {
      activeBirds: activeBirds,
      allBirds: allBirds,
      pipes: pipes,
      counter: counter,
      generationFrames: generationFrames
    };
    runBest = true;
    runBestBird = new Bird(sourceBird.brain, false);
    resetGame();
    runBestButton.html('Continue Training');
    modeTitleSpan.html('Testing!');
    updateGAStatus('Testing best bird (not recorded)', 'testing');
  } else {
    runBest = false;
    runBestBird = null;
    if (trainingSnapshot) {
      activeBirds = trainingSnapshot.activeBirds;
      allBirds = trainingSnapshot.allBirds;
      pipes = trainingSnapshot.pipes;
      counter = trainingSnapshot.counter;
      generationFrames = trainingSnapshot.generationFrames;
      trainingSnapshot = null;
    } else {
      resetGame();
    }
    runBestButton.html('Run Best');
    modeTitleSpan.html('Training!');
    updateGAStatus('Training - Generation ' + generation, 'training');
  }
  updateResearchReport();
}

function toggleState2() { 
  runStop = !runStop;

  // Freeze/resume the simulation exactly where it left off
  if (runStop) {
    noLoop();
    runStopButton.html('Restart');
  } else {
    loop();
    runStopButton.html('Stop Game');
  }
}

function draw() {
  background(bgImg);
  drawSkyEffects();

  // Real FPS readout (target 60 FPS, up to 20x simulation speed)
  fpsTick += 1;
  if (fpsTick >= 15) {
    fpsTick = 0;
    if (fpsSpan) {
      fpsSpan.html(Math.round(frameRate()) + ' fps');
    }
  }

  // Should we speed up cycles per frame
  let cycles = Number(speedSlider.value());
  speedSpan.html(cycles + 'x');


  // How many times to advance the game
  for (let n = 0; n < cycles; n++) {

    // Show all the pipes
    for (let i = pipes.length - 1; i >= 0; i--) {
      pipes[i].update();
      if (pipes[i].offscreen()) {
        pipes.splice(i, 1);
      }
    }

    // Are we just running the best bird
    if (runBest) {
      if (runBestBird) {
        runBestBird.think(pipes);
        runBestBird.update();
        runBestBird.trackPassedPipes(pipes);
        let bestHit = false;
        for (let j = 0; j < pipes.length; j++) {
          // Start over, bird hit pipe
          if (pipes[j].hits(runBestBird)) {
            bestHit = true;
            break;
          }
        }

        if (bestHit || runBestBird.bottomTop()) {
          resetGame();
          runBestBird.resetRun();
        }
      }
      // Or are we running all the active birds
    } else {
      for (let i = activeBirds.length - 1; i >= 0; i--) {
        let bird = activeBirds[i];
        // Bird uses its brain!
        bird.think(pipes);
        bird.update();
        bird.trackPassedPipes(pipes);

        // Check all the pipes
        let hitPipe = false;
        for (let j = 0; j < pipes.length; j++) {
          if (pipes[j].hits(bird)) {
            hitPipe = true;
            break;
          }
        }

        if (hitPipe || bird.bottomTop()) {
          // Remove this bird
          activeBirds.splice(i, 1);
        }

      }
    }

    // Add a new pipe every so often (harder: faster pipes, tighter spacing)
    if (counter % GAME_CONFIG.pipeInterval == 0) {
      pipes.push(new Pipe());
    }
    counter++;

    // Advance training generation; it ends naturally when all birds crash
    if (!runBest) {
      generationFrames += 1;
      if (activeBirds.length === 0) {
        finishGeneration();
      }
    }
  }

  // Current run's best score and pipes passed (live, not yet a verified record)
  let tempHighScore = 0;
  let tempPipesPassed = 0;

  if (!runBest) {
    for (let i = 0; i < activeBirds.length; i++) {
      let s = activeBirds[i].score;
      if (s > tempHighScore) {
        tempHighScore = s;
        tempPipesPassed = activeBirds[i].pipesPassed;
      }
    }
  } else if (runBestBird) {
    tempHighScore = runBestBird.score;
    tempPipesPassed = runBestBird.pipesPassed;
  }

  // Update DOM Elements
  highScoreSpan.html(tempHighScore);
  allTimeHighScoreSpan.html(Math.max(highScore, tempHighScore));
  if (pipesPassedSpan) {
    pipesPassedSpan.html(tempPipesPassed);
  }

  // Live research point for the generation currently in progress
  if (!runBest) {
    liveChartTick += 1;
    if (liveChartTick === 1 || liveChartTick % 5 === 0) {
      updateGALiveGeneration(computeGenerationStats(false));
      updateGAStatus('Training - Generation ' + generation + ' (live)', 'training');
    }
    if (liveChartTick === 1 || liveChartTick % 30 === 0) {
      updateResearchReport();
    }
  } else {
    updateGAStatus('Testing best bird (not recorded)', 'testing');
  }

  // Draw everything!
  for (let i = 0; i < pipes.length; i++) {
    pipes[i].show();
  }

  if (runBest) {
    if (runBestBird) {
      runBestBird.show(true);
    }
  } 
  else {
    for (let i = 0; i < activeBirds.length; i++) {
      activeBirds[i].show();
    }
  }

}

// Animated sky decoration: soft sun glow and drifting parallax clouds
function drawSkyEffects() {
  noStroke();

  // Soft sun in the upper right
  fill(255, 249, 214, 18);
  ellipse(width - 165, 112, 250, 250);
  fill(255, 249, 214, 32);
  ellipse(width - 165, 112, 170, 170);
  fill(255, 247, 210, 235);
  ellipse(width - 165, 112, 92, 92);

  // Drifting clouds
  for (let i = 0; i < clouds.length; i++) {
    let c = clouds[i];
    c.x -= c.speed;
    if (c.x < -160) {
      c.x = width + 160;
      c.y = 40 + ((i * 71 + Math.floor(c.x)) % 210);
    }
    fill(255, 255, 255, c.alpha);
    ellipse(c.x, c.y, 92 * c.scale, 38 * c.scale);
    ellipse(c.x - 34 * c.scale, c.y + 8 * c.scale, 62 * c.scale, 28 * c.scale);
    ellipse(c.x + 36 * c.scale, c.y + 6 * c.scale, 70 * c.scale, 30 * c.scale);
    ellipse(c.x + 4 * c.scale, c.y - 16 * c.scale, 58 * c.scale, 34 * c.scale);
  }

  // Soft warm light near the top edge
  let ctx = drawingContext;
  let glow = ctx.createLinearGradient(0, 0, 0, 160);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, 160);
}