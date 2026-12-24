// Daniel Shiffman
// Nature of Code: Intelligence and Learning
// https://github.com/shiffman/NOC-S17-2-Intelligence-Learning

// This flappy bird implementation is adapted from:
// https://youtu.be/cXgA1d_E-jY&

// Adaptive mutation function passed into bird.brain.
// mutationRate and mutationStrength live in ga.js and are tuned each generation.
function mutate(x) {
  if (random(1) < mutationRate) {
    return x + randomGaussian() * mutationStrength;
  } else {
    return x;
  }
}

class Bird {
  constructor(brain, mutateBrain = true) {
    // position and size of bird
    this.x = GAME_CONFIG.birdX;
    this.y = height / 2;
    this.r = GAME_CONFIG.birdR;

    // Gravity, lift and velocity
    this.gravity = GAME_CONFIG.gravity;
    this.lift = GAME_CONFIG.lift;
    this.velocity = 0;
    this.flapTimer = 0;

    // pegasus sprite (sized a bit larger so the 3D detail stays visible)
    this.icon = birdSprite;
    this.width = 72;
    this.height = 72;
    
    // Is this a copy of another Bird or a new one?
    // The Neural Network is the bird's "brain"
    if (brain instanceof NeuralNetwork) {
      this.brain = brain.copy();
      if (mutateBrain) {
        this.brain.mutate(mutate);
      }
    } else {
      this.brain = new NeuralNetwork(
        GAME_CONFIG.inputNodes, GAME_CONFIG.hiddenNodes, GAME_CONFIG.outputNodes);
    }

    // Score is how many frames it's been alive
    this.score = 0;
    // Pipes actually cleared by this bird (tracked by pipe id)
    this.pipesPassed = 0;
    this.lastPassedPipeId = 0;
    // Fitness is normalized version of score
    this.fitness = 0;
  }

  // Reset run-specific state without touching the brain
  resetRun() {
    this.y = height / 2;
    this.velocity = 0;
    this.flapTimer = 0;
    this.score = 0;
    this.pipesPassed = 0;
    this.lastPassedPipeId = 0;
  }

  // Count pipes whose right edge has moved past the bird
  trackPassedPipes(pipes) {
    for (let i = 0; i < pipes.length; i++) {
      let pipe = pipes[i];
      if (pipe.id > this.lastPassedPipeId && pipe.x + pipe.w < this.x) {
        this.lastPassedPipeId = pipe.id;
        this.pipesPassed += 1;
      }
    }
  }

  // Create a copy of this bird (optionally without mutating its brain)
  copy(mutateBrain = true) {
    return new Bird(this.brain, mutateBrain);
  }

  // Fast canvas-2D bird rendering: tilt by velocity, glow only for best bird
  show(highlighted = false) {
    let ctx = drawingContext;
    let iconCanvas = this.icon && (this.icon.canvas || this.icon.elt);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(constrain(this.velocity * 0.035, -0.35, 0.55));
    if (highlighted) {
      ctx.shadowColor = 'rgba(255, 236, 150, 0.95)';
      ctx.shadowBlur = 24;
    }
    if (iconCanvas && iconCanvas.width) {
      ctx.drawImage(iconCanvas, -this.width / 2, -this.height / 2,
        this.width, this.height);
    } else {
      imageMode(CENTER);
      image(this.icon, 0, 0, this.width, this.height);
      imageMode(CORNER);
    }
    ctx.restore();

    // Tiny puff particles while the highlighted best bird is flapping
    if (highlighted && this.flapTimer > 0) {
      let life = 1 - this.flapTimer / 8;
      noStroke();
      fill(255, 255, 255, 190 * (1 - life));
      let drift = life * 15;
      ellipse(this.x - 27 - drift, this.y + 16 + life * 8, 11 - life * 5, 8 - life * 4);
      fill(255, 255, 255, 130 * (1 - life));
      ellipse(this.x - 35 - drift * 1.3, this.y + 23 + life * 11, 8 - life * 4, 6 - life * 3);
    }
  }

  // This is the key function now that decides
  // if it should jump or not jump!
  think(pipes) {
    // First find the closest pipe that the bird has not fully passed yet
    let closest = null;
    let record = Infinity;
    for (let i = 0; i < pipes.length; i++) {
      let diff = pipes[i].x + pipes[i].w - this.x;
      if (diff > 0 && diff < record) {
        record = diff;
        closest = pipes[i];
      }
    }

    if (closest != null) {
      // Gap opening (top and bottom edges) and its center
      let gapTop = closest.top;
      let gapBottom = height - closest.bottom;
      let gapCenter = (gapTop + gapBottom) / 2;

      // Now create the inputs to the neural network
      let inputs = [];
      // horizontal distance from bird to the closest pipe
      inputs[0] = constrain((closest.x - this.x) / width, -1, 1);
      // top and bottom of closest pipe opening
      inputs[1] = map(gapTop, 0, height, 0, 1);
      inputs[2] = map(gapBottom, 0, height, 0, 1);
      // bird's y position
      inputs[3] = map(this.y, 0, height, 0, 1);
      // bird's y velocity
      inputs[4] = constrain(this.velocity / 12, -1, 1);
      // bird's vertical offset from the center of the gap
      inputs[5] = constrain((this.y - gapCenter) / (height / 2), -1, 1);

      // Get the outputs from the network
      let action = this.brain.predict(inputs);
      // Decide to jump or not!
      if (action[1] > action[0]) {
        this.up();
      }
    }
  }

  // Jump up
  up() {
    this.velocity += this.lift;
    this.flapTimer = 8;
  }

  bottomTop() {
    // Bird dies when hits bottom?
    return (this.y > height || this.y < 0);
  }

  // Update bird's position based on velocity, gravity, etc.
  update() {
    this.velocity += this.gravity;
    // this.velocity *= 0.9;
    this.y += this.velocity;
    if (this.flapTimer > 0) {
      this.flapTimer -= 1;
    }

    // Every frame it is alive increases the score
    this.score++;
  }
}