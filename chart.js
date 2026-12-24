// Lightweight canvas chart for tracking the genetic algorithm research data.

const GA_COLORS = {
  best: '#2f7df6',
  bestSoft: 'rgba(47, 125, 246, 0.16)',
  mean: '#f08a24',
  median: '#22a06b',
  diversity: '#8b5cf6',
  allTime: '#7b8794',
  live: '#2f7df6',
  grid: '#e8edf4',
  axis: '#c7d0dc',
  text: '#6b7785'
};

let gaHistory = [];
let gaCanvas = null;
let gaCtx = null;
let gaDivCanvas = null;
let gaDivCtx = null;
let gaTooltip = null;
let gaHoverIndex = -1;
let gaLayout = null;
let gaStatusText = '';

function initGAChart() {
  gaCanvas = document.getElementById('gaChart');
  if (!gaCanvas) {
    return;
  }
  gaCtx = gaCanvas.getContext('2d');
  gaDivCanvas = document.getElementById('gaDiversityChart');
  if (gaDivCanvas) {
    gaDivCtx = gaDivCanvas.getContext('2d');
  }
  gaTooltip = document.getElementById('gaTooltip');
  gaCanvas.addEventListener('mousemove', handleGAChartMove);
  gaCanvas.addEventListener('mouseleave', handleGAChartLeave);

  let exportButton = document.getElementById('exportCsv');
  if (exportButton) {
    exportButton.addEventListener('click', exportGAHistoryCsv);
  }
  let resetButton = document.getElementById('resetChart');
  if (resetButton) {
    resetButton.addEventListener('click', resetGAHistory);
  }
  window.addEventListener('resize', () => {
    renderGAChart();
    renderGADiversityChart();
  });

  updateGASummary();
  renderGAChart();
}

// Update the status badge in the chart card header
function updateGAStatus(text, mode) {
  let badge = document.getElementById('gaStatus');
  if (!badge) {
    return;
  }
  let nextText = text || '';
  if (badge.textContent === nextText && gaStatusText === mode) {
    return;
  }
  gaStatusText = mode;
  badge.textContent = nextText;
  badge.className = 'badge ga-status ' +
    (mode === 'testing' ? 'ga-status-testing' : 'ga-status-training');
}

// Replace/append the live (in-progress) point at the end of the curve
function updateGALiveGeneration(stats) {
  let last = gaHistory[gaHistory.length - 1];
  if (last && !last.completed) {
    gaHistory[gaHistory.length - 1] = stats;
  } else if (!last || last.generation !== stats.generation) {
    gaHistory.push(stats);
  }
  updateGASummary();
  renderGAChart();
}

// Finalize a completed generation and store it in the history
function recordGAGeneration(stats) {
  let last = gaHistory[gaHistory.length - 1];
  if (last && !last.completed && last.generation === stats.generation) {
    gaHistory[gaHistory.length - 1] = stats;
  } else if (!last || last.generation !== stats.generation) {
    gaHistory.push(stats);
  }
  updateGASummary();
  renderGAChart();
}

function resetGAHistory() {
  gaHistory = [];
  gaHoverIndex = -1;
  if (gaTooltip) {
    gaTooltip.style.display = 'none';
  }
  updateGASummary();
  renderGAChart();
}

// Drop the unfinished live point (e.g. when training is paused for testing)
function discardGALivePoint() {
  let last = gaHistory[gaHistory.length - 1];
  if (last && !last.completed) {
    gaHistory.pop();
    gaHoverIndex = -1;
    if (gaTooltip) {
      gaTooltip.style.display = 'none';
    }
    updateGASummary();
    renderGAChart();
  }
}

function formatGAScore(value) {
  if (!isFinite(value)) {
    return '-';
  }
  return Math.abs(value - Math.round(value)) < 0.05 ?
    String(Math.round(value)) : value.toFixed(1);
}

function updateGASummary() {
  let statGen = document.getElementById('statGen');
  let statBest = document.getElementById('statBest');
  let statMean = document.getElementById('statMean');
  let statMedian = document.getElementById('statMedian');
  let statAllTime = document.getElementById('statAllTime');
  let statDiversity = document.getElementById('statDiversity');
  if (!statGen || !statBest || !statMean || !statMedian || !statAllTime) {
    return;
  }

  if (gaHistory.length === 0) {
    statGen.textContent = '-';
    statBest.textContent = '-';
    statMean.textContent = '-';
    statMedian.textContent = '-';
    statAllTime.textContent = '-';
    if (statDiversity) {
      statDiversity.textContent = '-';
    }
    return;
  }

  let last = gaHistory[gaHistory.length - 1];
  let allTime = 0;
  for (let i = 0; i < gaHistory.length; i++) {
    if (gaHistory[i].best > allTime) {
      allTime = gaHistory[i].best;
    }
  }
  statGen.textContent = last.generation;
  statBest.textContent = formatGAScore(last.best);
  statMean.textContent = formatGAScore(last.mean);
  statMedian.textContent = formatGAScore(last.median);
  statAllTime.textContent = formatGAScore(allTime);
  if (statDiversity) {
    statDiversity.textContent = typeof last.diversity === 'number' ?
      last.diversity.toFixed(3) : '-';
  }
}

function niceGAStep(range, targetTicks) {
  let raw = range / Math.max(1, targetTicks);
  let magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  let normalized = raw / magnitude;
  let nice = 1;
  if (normalized > 5) {
    nice = 10;
  } else if (normalized > 2) {
    nice = 5;
  } else if (normalized > 1) {
    nice = 2;
  }
  return nice * magnitude;
}

function renderGAChart() {
  if (!gaCanvas || !gaCtx) {
    return;
  }
  let wrap = gaCanvas.parentElement;
  let rect = wrap.getBoundingClientRect();
  let cssW = Math.max(300, Math.round(rect.width || 600));
  let cssH = Math.max(240, Math.round(rect.height || 340));
  let dpr = window.devicePixelRatio || 1;
  let targetW = Math.round(cssW * dpr);
  let targetH = Math.round(cssH * dpr);
  if (gaCanvas.width !== targetW || gaCanvas.height !== targetH) {
    gaCanvas.width = targetW;
    gaCanvas.height = targetH;
  }

  gaCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  gaCtx.clearRect(0, 0, cssW, cssH);
  gaCtx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  let pad = { left: 64, right: 26, top: 26, bottom: 40 };
  let plotW = Math.max(10, cssW - pad.left - pad.right);
  let plotH = Math.max(10, cssH - pad.top - pad.bottom);
  let n = gaHistory.length;

  if (n === 0) {
    gaLayout = null;
    gaCtx.fillStyle = GA_COLORS.text;
    gaCtx.textAlign = 'center';
    gaCtx.textBaseline = 'middle';
    gaCtx.fillText('Waiting for the first generation...', cssW / 2, cssH / 2);
    renderGADiversityChart();
    return;
  }

  let hasLive = !gaHistory[n - 1].completed;
  let completedCount = hasLive ? n - 1 : n;
  let maxScore = 0;
  let allTimeBest = 0;
  for (let i = 0; i < n; i++) {
    if (gaHistory[i].max > maxScore) {
      maxScore = gaHistory[i].max;
    }
    if (gaHistory[i].best > allTimeBest) {
      allTimeBest = gaHistory[i].best;
    }
  }
  let step = niceGAStep(maxScore || 1, 5);
  let yMax = Math.max(step, Math.ceil((maxScore * 1.08) / step) * step);
  let yFor = (value) => pad.top + plotH - (value / yMax) * plotH;

  // Plot background
  let bgGrad = gaCtx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
  bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  bgGrad.addColorStop(1, 'rgba(247, 250, 255, 0.72)');
  gaCtx.fillStyle = bgGrad;
  roundedChartRect(gaCtx, pad.left, pad.top, plotW, plotH, 10);
  gaCtx.fill();

  // Horizontal grid and Y axis labels
  let tickCount = Math.round(yMax / step);
  gaCtx.lineWidth = 1;
  gaCtx.textBaseline = 'middle';
  gaCtx.textAlign = 'right';
  for (let t = 0; t <= tickCount; t++) {
    let value = t * step;
    let y = yFor(value);
    gaCtx.strokeStyle = GA_COLORS.grid;
    gaCtx.beginPath();
    gaCtx.moveTo(pad.left, y);
    gaCtx.lineTo(pad.left + plotW, y);
    gaCtx.stroke();
    gaCtx.fillStyle = GA_COLORS.text;
    gaCtx.fillText(formatGAScore(value), pad.left - 9, y);
  }

  // Y axis title
  gaCtx.save();
  gaCtx.translate(15, pad.top + plotH / 2);
  gaCtx.rotate(-Math.PI / 2);
  gaCtx.textAlign = 'center';
  gaCtx.textBaseline = 'middle';
  gaCtx.fillStyle = GA_COLORS.text;
  gaCtx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  gaCtx.fillText('SCORE (FRAMES SURVIVED)', 0, 0);
  gaCtx.restore();
  gaCtx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  // X positions for every point (completed + live)
  let xPositions = [];
  for (let i = 0; i < n; i++) {
    if (n === 1) {
      xPositions.push(pad.left + plotW / 2);
    } else {
      xPositions.push(pad.left + (i / (n - 1)) * plotW);
    }
  }

  // X axis labels (generation numbers)
  let maxTicks = Math.max(2, Math.floor(plotW / 82));
  let tickIndices = [];
  if (n <= maxTicks) {
    for (let i = 0; i < n; i++) {
      tickIndices.push(i);
    }
  } else {
    let stride = Math.ceil((n - 1) / (maxTicks - 1));
    for (let i = 0; i < n; i += stride) {
      tickIndices.push(i);
    }
    if (tickIndices[tickIndices.length - 1] !== n - 1) {
      if (xPositions[n - 1] - xPositions[tickIndices[tickIndices.length - 1]] < 46) {
        tickIndices.pop();
      }
      tickIndices.push(n - 1);
    }
  }
  gaCtx.textBaseline = 'top';
  gaCtx.fillStyle = GA_COLORS.text;
  gaCtx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  for (let i = 0; i < tickIndices.length; i++) {
    let index = tickIndices[i];
    let label = 'Gen ' + gaHistory[index].generation;
    if (index === n - 1 && hasLive) {
      label += ' (live)';
    }
    gaCtx.textAlign = 'center';
    let labelX = xPositions[index];
    if (index === 0 && n > 1) {
      gaCtx.textAlign = 'left';
      labelX = pad.left;
    } else if (index === n - 1 && n > 1) {
      gaCtx.textAlign = 'right';
      labelX = pad.left + plotW;
    }
    gaCtx.fillText(label, labelX, pad.top + plotH + 11);
  }
  gaCtx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  // Min-max range band
  gaCtx.beginPath();
  for (let i = 0; i < n; i++) {
    let x = xPositions[i];
    let y = yFor(gaHistory[i].max);
    if (i === 0) {
      gaCtx.moveTo(x, y);
    } else {
      gaCtx.lineTo(x, y);
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    gaCtx.lineTo(xPositions[i], yFor(gaHistory[i].min));
  }
  gaCtx.closePath();
  gaCtx.fillStyle = 'rgba(47, 125, 246, 0.08)';
  gaCtx.fill();

  // Soft gradient area under the best-score curve
  let areaGrad = gaCtx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
  areaGrad.addColorStop(0, 'rgba(47, 125, 246, 0.20)');
  areaGrad.addColorStop(1, 'rgba(47, 125, 246, 0.01)');
  gaCtx.beginPath();
  for (let i = 0; i < n; i++) {
    let x = xPositions[i];
    let y = yFor(gaHistory[i].best);
    if (i === 0) {
      gaCtx.moveTo(x, y);
    } else {
      gaCtx.lineTo(x, y);
    }
  }
  gaCtx.lineTo(xPositions[n - 1], pad.top + plotH);
  gaCtx.lineTo(xPositions[0], pad.top + plotH);
  gaCtx.closePath();
  gaCtx.fillStyle = areaGrad;
  gaCtx.fill();

  // All-time best horizontal reference line
  let allTimeY = yFor(allTimeBest);
  gaCtx.save();
  gaCtx.setLineDash([6, 4]);
  gaCtx.strokeStyle = GA_COLORS.allTime;
  gaCtx.lineWidth = 1.2;
  gaCtx.beginPath();
  gaCtx.moveTo(pad.left, allTimeY);
  gaCtx.lineTo(pad.left + plotW, allTimeY);
  gaCtx.stroke();
  gaCtx.restore();
  gaCtx.save();
  gaCtx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  gaCtx.textAlign = 'right';
  gaCtx.textBaseline = 'bottom';
  gaCtx.fillStyle = GA_COLORS.allTime;
  let labelY = allTimeY - 6;
  if (labelY < pad.top + 12) {
    labelY = allTimeY + 15;
    gaCtx.textBaseline = 'top';
  }
  gaCtx.fillText('All-time best: ' + formatGAScore(allTimeBest),
    pad.left + plotW - 6, labelY);
  gaCtx.restore();
  gaCtx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  let strokeSeries = (key, color, width, from, to, dash, glow) => {
    if (to <= from) {
      return;
    }
    gaCtx.save();
    gaCtx.strokeStyle = color;
    gaCtx.lineWidth = width;
    gaCtx.lineJoin = 'round';
    gaCtx.lineCap = 'round';
    gaCtx.setLineDash(dash || []);
    if (glow) {
      gaCtx.shadowColor = glow;
      gaCtx.shadowBlur = 7;
    }
    gaCtx.beginPath();
    for (let i = from; i <= to; i++) {
      let x = xPositions[i];
      let y = yFor(gaHistory[i][key]);
      if (i === from) {
        gaCtx.moveTo(x, y);
      } else {
        gaCtx.lineTo(x, y);
      }
    }
    gaCtx.stroke();
    gaCtx.restore();
  };

  // Completed part (solid lines)
  strokeSeries('mean', GA_COLORS.mean, 1.7, 0, completedCount - 1);
  strokeSeries('median', GA_COLORS.median, 1.9, 0, completedCount - 1);
  strokeSeries('best', GA_COLORS.best, 2.8, 0, completedCount - 1, null,
    'rgba(47, 125, 246, 0.35)');

  // Live (provisional) part: dashed continuation to the in-progress point
  if (hasLive && completedCount >= 1) {
    strokeSeries('mean', GA_COLORS.mean, 1.4, completedCount - 1, n - 1, [4, 4]);
    strokeSeries('median', GA_COLORS.median, 1.5, completedCount - 1, n - 1, [4, 4]);
    strokeSeries('best', GA_COLORS.best, 2.2, completedCount - 1, n - 1, [5, 4]);
  }

  // Points for completed generations
  let pointRadius = n > 60 ? 2.2 : 3.2;
  for (let i = 0; i < completedCount; i++) {
    let x = xPositions[i];
    let y = yFor(gaHistory[i].best);
    gaCtx.beginPath();
    gaCtx.arc(x, y, pointRadius + 1.4, 0, Math.PI * 2);
    gaCtx.fillStyle = '#ffffff';
    gaCtx.fill();
    gaCtx.beginPath();
    gaCtx.arc(x, y, pointRadius, 0, Math.PI * 2);
    gaCtx.fillStyle = GA_COLORS.best;
    gaCtx.fill();
  }

  // Pulsing marker for the live generation
  if (hasLive) {
    let liveX = xPositions[n - 1];
    let liveY = yFor(gaHistory[n - 1].best);
    let pulse = (Math.sin(Date.now() / 280) + 1) / 2;
    gaCtx.beginPath();
    gaCtx.arc(liveX, liveY, 8 + pulse * 5, 0, Math.PI * 2);
    gaCtx.fillStyle = 'rgba(47, 125, 246, ' + (0.16 * (1 - pulse)).toFixed(3) + ')';
    gaCtx.fill();
    gaCtx.beginPath();
    gaCtx.arc(liveX, liveY, 5, 0, Math.PI * 2);
    gaCtx.fillStyle = '#ffffff';
    gaCtx.fill();
    gaCtx.strokeStyle = GA_COLORS.live;
    gaCtx.lineWidth = 2.4;
    gaCtx.stroke();
    gaCtx.beginPath();
    gaCtx.arc(liveX, liveY, 2.2, 0, Math.PI * 2);
    gaCtx.fillStyle = GA_COLORS.live;
    gaCtx.fill();
  }

  // Hover guide
  if (gaHoverIndex >= 0 && gaHoverIndex < n) {
    let hoverX = xPositions[gaHoverIndex];
    gaCtx.save();
    gaCtx.setLineDash([3, 3]);
    gaCtx.strokeStyle = 'rgba(33, 37, 41, 0.28)';
    gaCtx.lineWidth = 1;
    gaCtx.beginPath();
    gaCtx.moveTo(hoverX, pad.top);
    gaCtx.lineTo(hoverX, pad.top + plotH);
    gaCtx.stroke();
    gaCtx.restore();
  }

  gaLayout = {
    pad: pad,
    plotW: plotW,
    plotH: plotH,
    cssW: cssW,
    points: xPositions.map((x, i) => ({ x: x, y: yFor(gaHistory[i].best) }))
  };
  renderGADiversityChart();
}

// Compact secondary chart: population genome diversity per generation
function renderGADiversityChart() {
  if (!gaDivCanvas || !gaDivCtx) {
    return;
  }
  let wrap = gaDivCanvas.parentElement;
  let rect = wrap.getBoundingClientRect();
  let cssW = Math.max(300, Math.round(rect.width || 600));
  let cssH = Math.max(96, Math.round(rect.height || 130));
  let dpr = window.devicePixelRatio || 1;
  let targetW = Math.round(cssW * dpr);
  let targetH = Math.round(cssH * dpr);
  if (gaDivCanvas.width !== targetW || gaDivCanvas.height !== targetH) {
    gaDivCanvas.width = targetW;
    gaDivCanvas.height = targetH;
  }
  let ctx = gaDivCtx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  let n = gaHistory.length;
  let pad = { left: 64, right: 26, top: 12, bottom: 20 };
  let plotW = Math.max(10, cssW - pad.left - pad.right);
  let plotH = Math.max(10, cssH - pad.top - pad.bottom);
  if (n === 0) {
    ctx.fillStyle = GA_COLORS.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Diversity will appear here...', cssW / 2, cssH / 2);
    return;
  }

  let maxValue = 0;
  for (let i = 0; i < n; i++) {
    let v = gaHistory[i].diversity || 0;
    if (v > maxValue) {
      maxValue = v;
    }
  }
  let step = niceGAStep(maxValue || 0.1, 3);
  let yMax = Math.max(step, Math.ceil((maxValue * 1.12) / step) * step);
  let yFor = (value) => pad.top + plotH - (value / yMax) * plotH;
  let xFor = (i) => n === 1 ? pad.left + plotW / 2 :
    pad.left + (i / (n - 1)) * plotW;
  let hasLive = !gaHistory[n - 1].completed;
  let completedCount = hasLive ? n - 1 : n;

  // Grid + y labels
  let tickCount = Math.round(yMax / step);
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let t = 0; t <= tickCount; t++) {
    let value = t * step;
    let y = yFor(value);
    ctx.strokeStyle = GA_COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + plotW, y);
    ctx.stroke();
    ctx.fillStyle = GA_COLORS.text;
    ctx.fillText(value.toFixed(2), pad.left - 9, y);
  }

  // Area + line for completed diversity
  if (completedCount >= 1) {
    let area = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
    area.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
    area.addColorStop(1, 'rgba(139, 92, 246, 0.02)');
    ctx.beginPath();
    for (let i = 0; i < completedCount; i++) {
      let x = xFor(i);
      let y = yFor(gaHistory[i].diversity || 0);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.lineTo(xFor(completedCount - 1), pad.top + plotH);
    ctx.lineTo(xFor(0), pad.top + plotH);
    ctx.closePath();
    ctx.fillStyle = area;
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = GA_COLORS.diversity;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < completedCount; i++) {
      let x = xFor(i);
      let y = yFor(gaHistory[i].diversity || 0);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < completedCount; i++) {
      let x = xFor(i);
      let y = yFor(gaHistory[i].diversity || 0);
      ctx.beginPath();
      ctx.arc(x, y, n > 60 ? 2 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = GA_COLORS.diversity;
      ctx.fill();
    }
  }

  // Live connector + pulsing point
  if (hasLive) {
    let liveX = xFor(n - 1);
    let liveY = yFor(gaHistory[n - 1].diversity || 0);
    if (completedCount >= 1) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = GA_COLORS.diversity;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(xFor(completedCount - 1),
        yFor(gaHistory[completedCount - 1].diversity || 0));
      ctx.lineTo(liveX, liveY);
      ctx.stroke();
      ctx.restore();
    }
    let pulse = (Math.sin(Date.now() / 280) + 1) / 2;
    ctx.beginPath();
    ctx.arc(liveX, liveY, 6 + pulse * 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(139, 92, 246, ' + (0.18 * (1 - pulse)).toFixed(3) + ')';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(liveX, liveY, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = GA_COLORS.diversity;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function roundedChartRect(ctx, x, y, w, h, r) {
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

function gaTooltipRow(color, label, value) {
  return '<div style="display:flex;align-items:center;gap:6px">' +
    '<span style="width:8px;height:8px;border-radius:50%;background:' + color +
    ';display:inline-block"></span>' +
    '<span style="opacity:.78">' + label + '</span>' +
    '<strong style="margin-left:auto">' + value + '</strong></div>';
}

function showGATooltip(index) {
  if (!gaTooltip || !gaLayout || !gaHistory[index]) {
    return;
  }
  let d = gaHistory[index];
  let point = gaLayout.points[index];
  let status = d.completed ?
    'Completed' : '<span style="color:#ffd479">In progress</span>';
  gaTooltip.innerHTML =
    '<div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:4px">' +
    '<strong>Generation ' + d.generation + '</strong><span>' + status + '</span></div>' +
    gaTooltipRow(GA_COLORS.best, 'Best', formatGAScore(d.best)) +
    gaTooltipRow(GA_COLORS.mean, 'Mean', formatGAScore(d.mean)) +
    gaTooltipRow(GA_COLORS.median, 'Median', formatGAScore(d.median)) +
    gaTooltipRow(GA_COLORS.diversity, 'Diversity',
      typeof d.diversity === 'number' ? d.diversity.toFixed(3) : '-') +
    gaTooltipRow('#aab4c0', 'Pipes (best)', formatGAScore(d.bestPipes || 0)) +
    gaTooltipRow('#aab4c0', 'Range', formatGAScore(d.min) + ' - ' + formatGAScore(d.max)) +
    gaTooltipRow('#aab4c0', 'Std dev', formatGAScore(d.std)) +
    gaTooltipRow('#aab4c0', 'Alive', d.alive + ' / ' + d.population) +
    gaTooltipRow('#aab4c0', 'Frames', formatGAScore(d.frames));
  gaTooltip.style.display = 'block';
  let half = (gaTooltip.offsetWidth || 180) / 2;
  let left = Math.min(Math.max(point.x, half + 4), gaLayout.cssW - half - 4);
  gaTooltip.style.left = left + 'px';
  gaTooltip.style.top = '8px';
}

function handleGAChartMove(event) {
  if (!gaLayout || gaHistory.length === 0) {
    return;
  }
  let rect = gaCanvas.getBoundingClientRect();
  let mx = event.clientX - rect.left;
  let my = event.clientY - rect.top;
  let insideX = mx >= gaLayout.pad.left - 12 && mx <= gaLayout.pad.left + gaLayout.plotW + 12;
  let insideY = my >= gaLayout.pad.top - 12 && my <= gaLayout.pad.top + gaLayout.plotH + 12;
  if (!insideX || !insideY) {
    handleGAChartLeave();
    return;
  }
  let nearest = 0;
  let bestDist = Infinity;
  for (let i = 0; i < gaLayout.points.length; i++) {
    let dist = Math.abs(gaLayout.points[i].x - mx);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = i;
    }
  }
  if (nearest !== gaHoverIndex) {
    gaHoverIndex = nearest;
    renderGAChart();
  }
  showGATooltip(nearest);
}

function handleGAChartLeave() {
  if (gaTooltip) {
    gaTooltip.style.display = 'none';
  }
  if (gaHoverIndex !== -1) {
    gaHoverIndex = -1;
    renderGAChart();
  }
}

function exportGAHistoryCsv() {
  if (gaHistory.length === 0) {
    return;
  }
  let header = [
    'generation', 'best', 'mean', 'median', 'min', 'max', 'std',
    'diversity', 'alive', 'population', 'frames', 'bestPipes', 'completed'
  ];
  let lines = [header.join(',')];
  for (let i = 0; i < gaHistory.length; i++) {
    let d = gaHistory[i];
    lines.push([
      d.generation,
      d.best,
      d.mean.toFixed(2),
      d.median.toFixed(2),
      d.min,
      d.max,
      d.std.toFixed(2),
      typeof d.diversity === 'number' ? d.diversity.toFixed(4) : '',
      d.alive,
      d.population,
      d.frames,
      typeof d.bestPipes === 'number' ? d.bestPipes : '',
      d.completed ? 'true' : 'false'
    ].join(','));
  }
  let blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  let url = URL.createObjectURL(blob);
  let link = document.createElement('a');
  link.href = url;
  link.download = 'ga_history.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
