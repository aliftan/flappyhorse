// Daniel Shiffman
// Nature of Code: Intelligence and Learning
// https://github.com/shiffman/NOC-S17-2-Intelligence-Learning

// This flappy bird implementation is adapted from:
// https://youtu.be/cXgA1d_E-jY&

// Draw a rounded rectangle path on a 2D canvas context
function roundedPipePath(ctx, x, y, w, h, r) {
  let radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

let nextPipeId = 1;

class Pipe {
  constructor() {

    // Stable id so each bird can count pipes it has actually passed
    this.id = nextPipeId++;

    // How big is the empty space (harder: tighter gap)
    let spacing = GAME_CONFIG.pipeGap;
    // Where is the center of the empty space
    let centery = random(spacing, height - spacing);

    // Top and bottom of pipe
    this.top = centery - spacing / 2;
    this.bottom = height - (centery + spacing / 2);
    // Starts at the edge
    this.x = width;
    // Width of pipe
    this.w = GAME_CONFIG.pipeWidth;
    // How fast (harder: faster pipes)
    this.speed = GAME_CONFIG.pipeSpeed;
  }

  // Did this pipe hit a bird?
  hits(bird) {
    if ((bird.y - bird.r) < this.top || (bird.y + bird.r) > (height - this.bottom)) {
      if (bird.x > this.x && bird.x < this.x + this.w) {
        return true;
      }
    }
    return false;
  }

  // Draw a glossy marshmallow pipe segment with shaded edges and a rim
  drawSegment(ctx, x, y, w, h, isTop) {
    if (h <= 0) {
      return;
    }
    let bodyGrad = ctx.createLinearGradient(x, 0, x + w, 0);
    bodyGrad.addColorStop(0, '#b83363');
    bodyGrad.addColorStop(0.18, '#ef6f9c');
    bodyGrad.addColorStop(0.42, '#ff9cbd');
    bodyGrad.addColorStop(0.68, '#f06595');
    bodyGrad.addColorStop(0.9, '#d84479');
    bodyGrad.addColorStop(1, '#a82e58');

    ctx.save();
    ctx.shadowColor = 'rgba(110, 25, 55, 0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 2;
    roundedPipePath(ctx, x, y, w, h, 6);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.restore();

    // Glossy vertical highlight
    ctx.save();
    roundedPipePath(ctx, x + 10, y + (isTop ? 0 : 4), 7, Math.max(0, h - 8), 3.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.fill();
    roundedPipePath(ctx, x + w - 14, y + (isTop ? 0 : 4), 4, Math.max(0, h - 8), 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fill();
    ctx.restore();

    // Rounded rim at the opening of the gap
    let rimH = 22;
    let rimY = isTop ? y + h - rimH : y;
    let rimGrad = ctx.createLinearGradient(x, 0, x + w, 0);
    rimGrad.addColorStop(0, '#a82e58');
    rimGrad.addColorStop(0.25, '#ff9cbd');
    rimGrad.addColorStop(0.55, '#ffd0e0');
    rimGrad.addColorStop(0.8, '#ef6f9c');
    rimGrad.addColorStop(1, '#b83363');

    ctx.save();
    ctx.shadowColor = 'rgba(90, 20, 45, 0.35)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    roundedPipePath(ctx, x - 2, rimY, w + 4, rimH, 9);
    ctx.fillStyle = rimGrad;
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundedPipePath(ctx, x - 2, rimY, w + 4, rimH, 9);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Small candy dots along the rim for texture
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(x + 12 + i * 18.5, rimY + rimH / 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Draw the pipe
  show() {
    let ctx = drawingContext;
    this.drawSegment(ctx, this.x, 0, this.w, this.top, true);
    this.drawSegment(ctx, this.x, height - this.bottom, this.w, this.bottom, false);
  }

  // Update the pipe
  update() {
    this.x -= this.speed;
  }

  // Has it moved offscreen?
  offscreen() {
    if (this.x < -this.w) {
      return true;
    } else {
      return false;
    }
  }
}