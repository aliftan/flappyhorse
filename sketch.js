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

// Live chart cadence
let liveChartTick = 0;

function preload() {
  // Custom SVG pegasus sprite (falls back to the old bird asset if missing)
  birdSprite = loadImage(GAME_ASSETS.pegasus || GAME_ASSETS.bird);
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
  if (runBestButton && runBestButton.elt) {
    runBestButton.elt.addEventListener('click', toggleState1);
  }
  runStopButton = select('#stop');
  if (runStopButton && runStopButton.elt) {
    runStopButton.elt.addEventListener('click', toggleState2);
  }
  initGAChart();
  initResearchUI();
  initNNArchitecture();

  // Seed the deterministic RNG before creating the population
  applySeedToRNG(readSeedInput());

  // Create a population
  for (let i = 0; i < totalPopulation; i++) {
    let bird = new Bird();
    activeBirds[i] = bird;
    allBirds[i] = bird;
  }
  updateGAStatus('Latih · Gen ' + generation, 'training');
  updateMutationDisplay();
  updateResearchReport();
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
    runBestButton.html('Lanjut Latih');
    runBestButton.attribute('title', 'Kembali ke latihan');
    modeTitleSpan.html('Mode Uji');
    updateGAStatus('Uji terbaik · tidak dicatat', 'testing');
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
    runBestButton.html('Uji Terbaik');
    runBestButton.attribute('title', 'Lihat juara saat ini tanpa dicatat');
    modeTitleSpan.html('Mode Latih');
    updateGAStatus('Latih · Gen ' + generation, 'training');
  }
  updateResearchReport();
}

function toggleState2() { 
  runStop = !runStop;

  // Freeze/resume the simulation exactly where it left off
  if (runStop) {
    noLoop();
    runStopButton.html('Lanjut');
    runStopButton.attribute('title', 'Lanjutkan simulasi');
  } else {
    loop();
    runStopButton.html('Jeda');
    runStopButton.attribute('title', 'Hentikan sementara simulasi');
  }
}

function draw() {
  drawBackgroundCover();
  drawSkyEffects();

  // Real FPS readout (target 60 FPS, up to 100x simulation speed)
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
  let tempBestBird = null;

  if (!runBest) {
    for (let i = 0; i < activeBirds.length; i++) {
      let s = activeBirds[i].score;
      if (tempBestBird === null || s > tempHighScore) {
        tempHighScore = s;
        tempPipesPassed = activeBirds[i].pipesPassed;
        tempBestBird = activeBirds[i];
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
      updateGAStatus('Latih · Gen ' + generation + ' (berjalan)', 'training');
    }
    if (liveChartTick === 1 || liveChartTick % 30 === 0) {
      updateResearchReport();
    }
  } else {
    updateGAStatus('Uji terbaik · tidak dicatat', 'testing');
  }

  // Draw everything!
  for (let i = 0; i < pipes.length; i++) {
    pipes[i].show();
  }

  // Draw one leading horse. The whole population is still simulated, but
  // drawing all 100 overlapping sprites looked like duplicated/ghost horses.
  if (runBest) {
    if (runBestBird) {
      runBestBird.show(true);
    }
  } else if (tempBestBird) {
    tempBestBird.show(true);
  }

}

// Draw the wide background with cover-cropping so the artwork keeps its
// aspect ratio instead of being stretched. The background already includes
// clouds, so only the sun glow is added on top (no second cloud layer).
function drawBackgroundCover() {
  if (!bgImg) {
    background('#bde7fa');
    return;
  }
  let iw = bgImg.width || width;
  let ih = bgImg.height || height;
  let scale = Math.max(width / iw, height / ih);
  let dw = iw * scale;
  let dh = ih * scale;
  imageMode(CORNER);
  image(bgImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
}

// Soft sun glow in the upper right
function drawSkyEffects() {
  noStroke();

  // Soft sun in the upper right
  fill(255, 249, 214, 18);
  ellipse(width - 165, 112, 250, 250);
  fill(255, 249, 214, 32);
  ellipse(width - 165, 112, 170, 170);
  fill(255, 247, 210, 235);
  ellipse(width - 165, 112, 92, 92);

  // Soft warm light near the top edge
  let ctx = drawingContext;
  let glow = ctx.createLinearGradient(0, 0, 0, 160);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.save();
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, 160);
  ctx.restore();
}