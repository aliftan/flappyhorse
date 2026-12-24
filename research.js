// Experiment controls, generalization evaluation, brain persistence,
// and the auto-generated research report.

let activeSeed = 12345;
let generalizationResult = null;

function initResearchUI() {
  let applyButton = document.getElementById('applySeed');
  if (applyButton) {
    applyButton.addEventListener('click', handleApplySeed);
  }
  let saveButton = document.getElementById('saveBrain');
  if (saveButton) {
    saveButton.addEventListener('click', handleSaveBrain);
  }
  let loadButton = document.getElementById('loadBrain');
  if (loadButton) {
    loadButton.addEventListener('click', handleLoadBrain);
  }
  let evalButton = document.getElementById('evaluateBest');
  if (evalButton) {
    evalButton.addEventListener('click', handleEvaluateBest);
  }
  let reportButton = document.getElementById('exportReport');
  if (reportButton) {
    reportButton.addEventListener('click', exportResearchReportMarkdown);
  }
  updateSavedBrainInfo();
  updateMutationDisplay();
  updateResearchReport();
}

function readSeedInput() {
  let input = document.getElementById('seedInput');
  let value = input ? parseInt(input.value, 10) : 12345;
  if (!isFinite(value)) {
    value = 12345;
  }
  value = Math.abs(Math.floor(value));
  return value > 0 ? value : 12345;
}

function applySeedToRNG(seed) {
  activeSeed = seed;
  randomSeed(seed);
  noiseSeed(seed);
  let input = document.getElementById('seedInput');
  if (input) {
    input.value = seed;
  }
  let seedBadge = document.getElementById('activeSeed');
  if (seedBadge) {
    seedBadge.textContent = seed;
  }
}

function handleApplySeed() {
  let seed = readSeedInput();
  restartExperiment(seed, null, 0);
}

// Reset everything and start a fresh run (optionally from a loaded brain)
function restartExperiment(seed, brain, initialHighScore) {
  if (runStop) {
    runStop = false;
    loop();
    if (runStopButton) {
      runStopButton.html('Stop Game');
    }
  }
  runBest = false;
  if (runBestButton) {
    runBestButton.html('Run Best');
  }
  if (modeTitleSpan) {
    modeTitleSpan.html('Training!');
  }

  applySeedToRNG(seed);
  generation = 1;
  generationFrames = 0;
  highScore = initialHighScore || 0;
  numberMutation = 0;
  bestBird = null;
  pipes = [];
  counter = 0;
  liveChartTick = 0;
  stagnationCount = 0;
  mutationRate = GAME_CONFIG.mutationRate.initial;
  mutationStrength = GAME_CONFIG.mutationStrength.initial;
  generalizationResult = null;
  resetGAHistory();
  initClouds();

  activeBirds = [];
  allBirds = [];
  let hasBrain = typeof NeuralNetwork !== 'undefined' && brain instanceof NeuralNetwork;
  for (let i = 0; i < GAME_CONFIG.populationSize; i++) {
    let bird = hasBrain ? new Bird(brain, i !== 0) : new Bird();
    activeBirds[i] = bird;
  }
  allBirds = activeBirds.slice();
  if (hasBrain) {
    bestBird = activeBirds[0];
  }
  resetGame();
  updateMutationDisplay();
  updateGAStatus('Training - Generation ' + generation, 'training');
  updateSavedBrainInfo();
  updateResearchReport();
}

function updateMutationDisplay() {
  let rateEl = document.getElementById('mutRate');
  let strengthEl = document.getElementById('mutStrength');
  let stagEl = document.getElementById('mutStagnation');
  if (rateEl) {
    rateEl.textContent = (mutationRate * 100).toFixed(1) + '%';
  }
  if (strengthEl) {
    strengthEl.textContent = 'σ ' + mutationStrength.toFixed(2);
  }
  if (stagEl) {
    stagEl.textContent = 'stagnan ' + stagnationCount;
  }
}

// ---------- Brain persistence ----------

function readSavedBrain() {
  try {
    let raw = localStorage.getItem(GAME_CONFIG.brainStorageKey);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function writeBrainToStorage(bird, score, gen) {
  if (!bird || !bird.brain) {
    return false;
  }
  try {
    let payload = {
      version: 1,
      seed: activeSeed,
      generation: gen,
      score: score,
      mutationRate: mutationRate,
      mutationStrength: mutationStrength,
      savedAt: new Date().toISOString(),
      brain: JSON.parse(bird.brain.serialize())
    };
    localStorage.setItem(GAME_CONFIG.brainStorageKey, JSON.stringify(payload));
    updateSavedBrainInfo();
    return true;
  } catch (error) {
    return false;
  }
}

function updateSavedBrainInfo() {
  let info = document.getElementById('brainSavedInfo');
  if (!info) {
    return;
  }
  let saved = readSavedBrain();
  if (!saved) {
    info.textContent = 'Belum ada brain tersimpan';
    return;
  }
  info.textContent = 'Tersimpan: Gen ' + saved.generation +
    ' · skor ' + formatGAScore(saved.score) + ' · seed ' + saved.seed;
}

function handleSaveBrain() {
  let bird = bestBird || (activeBirds.length ? activeBirds[0] : null);
  if (!bird) {
    return;
  }
  let score = highScore || bird.score || 0;
  let ok = writeBrainToStorage(bird, score, generation);
  let info = document.getElementById('brainSavedInfo');
  if (info && !ok) {
    info.textContent = 'Gagal menyimpan brain (storage tidak tersedia)';
  }
}

function autoSaveBestBrain(bird, score, gen) {
  writeBrainToStorage(bird, score, gen);
}

function handleLoadBrain() {
  let saved = readSavedBrain();
  let info = document.getElementById('brainSavedInfo');
  if (!saved || !saved.brain) {
    if (info) {
      info.textContent = 'Belum ada brain tersimpan untuk dimuat';
    }
    return;
  }
  try {
    let brain = NeuralNetwork.deserialize(saved.brain);
    let seed = typeof saved.seed === 'number' ? saved.seed : readSeedInput();
    restartExperiment(seed, brain, saved.score || 0);
    if (info) {
      info.textContent = 'Dimuat: Gen ' + saved.generation +
        ' · skor ' + formatGAScore(saved.score) + ' · seed ' + seed;
    }
  } catch (error) {
    if (info) {
      info.textContent = 'Gagal memuat brain: data rusak';
    }
  }
}

// ---------- Generalization evaluation on unseen pipe seeds ----------

function createSeededRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simPipeHits(pipe, bird) {
  let hitsTopOrBottom = (bird.y - bird.r) < pipe.top ||
    (bird.y + bird.r) > (GAME_CONFIG.height - pipe.bottom);
  if (hitsTopOrBottom) {
    return bird.x > pipe.x && bird.x < pipe.x + pipe.w;
  }
  return false;
}

// Fast headless simulation with local RNG; does not touch training state or RNG
function simulateBrainScore(brain, seed, maxFrames) {
  let rng = createSeededRng(seed);
  let bird = new Bird(brain, false);
  let simPipes = [];
  let simCounter = 0;
  let spacing = GAME_CONFIG.pipeGap;
  for (let frame = 0; frame < maxFrames; frame++) {
    for (let i = simPipes.length - 1; i >= 0; i--) {
      simPipes[i].x -= simPipes[i].speed;
      if (simPipes[i].x < -simPipes[i].w) {
        simPipes.splice(i, 1);
      }
    }
    bird.think(simPipes);
    bird.update();
    let hit = false;
    for (let j = 0; j < simPipes.length; j++) {
      if (simPipeHits(simPipes[j], bird)) {
        hit = true;
        break;
      }
    }
    if (hit || bird.bottomTop()) {
      return bird.score;
    }
    if (simCounter % GAME_CONFIG.pipeInterval === 0) {
      let centery = spacing + rng() * (GAME_CONFIG.height - 2 * spacing);
      simPipes.push({
        x: GAME_CONFIG.width,
        top: centery - spacing / 2,
        bottom: GAME_CONFIG.height - (centery + spacing / 2),
        w: GAME_CONFIG.pipeWidth,
        speed: GAME_CONFIG.pipeSpeed
      });
    }
    simCounter += 1;
  }
  return bird.score;
}

function runGeneralizationTest(brain, stats, isAuto) {
  if (!brain) {
    return null;
  }
  let gen = stats && typeof stats.generation === 'number' ? stats.generation : generation;
  let trainingScore = stats && typeof stats.best === 'number' ? stats.best : highScore;
  let maxFrames = GAME_CONFIG.evaluationMaxFrames;
  let results = [];
  let total = 0;
  let minScore = Infinity;
  let maxScore = 0;
  let passCount = 0;
  for (let i = 0; i < GAME_CONFIG.evaluationSeeds.length; i++) {
    let seed = GAME_CONFIG.evaluationSeeds[i];
    let score = simulateBrainScore(brain, seed, maxFrames);
    let passed = score >= maxFrames;
    results.push({ seed: seed, score: score, passed: passed });
    total += score;
    if (score < minScore) {
      minScore = score;
    }
    if (score > maxScore) {
      maxScore = score;
    }
    if (passed) {
      passCount += 1;
    }
  }
  generalizationResult = {
    generation: gen,
    trainingScore: trainingScore,
    maxFrames: maxFrames,
    results: results,
    passCount: passCount,
    averageScore: results.length ? total / results.length : 0,
    minScore: results.length ? minScore : 0,
    maxScore: maxScore,
    automatic: !!isAuto
  };
  updateResearchReport();
  return generalizationResult;
}

function handleEvaluateBest() {
  let bird = bestBird || (activeBirds.length ? activeBirds[0] : null);
  if (!bird) {
    return;
  }
  let stats = {
    generation: generation,
    best: highScore || bird.score || 0
  };
  runGeneralizationTest(bird.brain, stats, false);
}

// ---------- Research report ----------

function reportKV(label, value) {
  return '<div class="report-kv"><span>' + label + '</span><strong>' +
    value + '</strong></div>';
}

function updateResearchReport() {
  let abstractEl = document.getElementById('reportAbstract');
  let findingsEl = document.getElementById('reportFindings');
  let setupEl = document.getElementById('reportSetup');
  let evalEl = document.getElementById('reportEval');
  let badgeEl = document.getElementById('reportBadge');
  if (!abstractEl || !findingsEl || !setupEl || !evalEl) {
    return;
  }

  let completed = gaHistory.filter((d) => d.completed);
  let lastEntry = gaHistory.length ? gaHistory[gaHistory.length - 1] : null;
  let live = lastEntry && !lastEntry.completed ? lastEntry : null;
  let bestEntry = null;
  let recordedBest = 0;
  for (let i = 0; i < completed.length; i++) {
    if (completed[i].best > recordedBest) {
      recordedBest = completed[i].best;
      bestEntry = completed[i];
    }
  }
  let lastCompleted = completed.length ? completed[completed.length - 1] : null;
  let current = live || lastCompleted;

  if (badgeEl) {
    badgeEl.textContent = 'Seed ' + activeSeed + ' · ' + completed.length + ' gen selesai';
  }

  // Setup
  let saved = readSavedBrain();
  let savedText = saved ?
    ('Gen ' + saved.generation + ' · skor ' + formatGAScore(saved.score)) :
    'belum ada';
  setupEl.innerHTML =
    reportKV('Seed aktif', activeSeed) +
    reportKV('Populasi', GAME_CONFIG.populationSize + ' burung') +
    reportKV('Arsitektur NN', GAME_CONFIG.inputNodes + '-' +
      GAME_CONFIG.hiddenNodes + '-' + GAME_CONFIG.outputNodes) +
    reportKV('Elitism', Math.round(GAME_CONFIG.elitism * 100) + '%') +
    reportKV('Mutation rate', (mutationRate * 100).toFixed(1) + '%') +
    reportKV('Mutation strength', 'σ ' + mutationStrength.toFixed(2)) +
    reportKV('Stagnasi', stagnationCount + ' gen') +
    reportKV('Difficulty', 'gap ' + GAME_CONFIG.pipeGap + 'px · speed ' +
      GAME_CONFIG.pipeSpeed + ' · spawn/' + GAME_CONFIG.pipeInterval +
      'f · grav ' + GAME_CONFIG.gravity) +
    reportKV('Generasi aktif', generation + (live ? ' (live)' : '')) +
    reportKV('Brain tersimpan', savedText);

  // Evaluation panel
  if (!generalizationResult) {
    evalEl.innerHTML = '<p class="text-muted mb-0">Belum dievaluasi. ' +
      'Klik <strong>Evaluate Best</strong> atau selesaikan generasi dengan ' +
      'rekor skor baru.</p>';
  } else {
    let g = generalizationResult;
    let badgeClass = g.passCount === g.results.length ?
      'badge-success' : (g.passCount > 0 ? 'badge-warning' : 'badge-danger');
    let rows = '';
    for (let i = 0; i < g.results.length; i++) {
      let r = g.results[i];
      rows += '<div class="report-eval-row">' +
        '<span>Seed ' + r.seed + '</span>' +
        '<strong>' + formatGAScore(r.score) + ' frame</strong>' +
        '<span class="badge ' + (r.passed ? 'badge-success' : 'badge-secondary') + '">' +
        (r.passed ? 'LULUS' : 'BELUM') + '</span></div>';
    }
    evalEl.innerHTML =
      '<div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">' +
      '<span class="badge ' + badgeClass + '">' + g.passCount + ' / ' +
      g.results.length + ' lulus</span>' +
      '<small class="text-muted">Gen ' + g.generation + ' · skor training ' +
      formatGAScore(g.trainingScore) + ' · target ' +
      formatGAScore(g.maxFrames) + ' frame</small></div>' +
      rows +
      '<div class="report-eval-summary">Rata-rata ' +
      formatGAScore(g.averageScore) + ' · min ' + formatGAScore(g.minScore) +
      ' · max ' + formatGAScore(g.maxScore) + '</div>';
  }

  // Findings
  let findings = [];
  findings.push('Generasi selesai: <strong>' + completed.length +
    '</strong>; generasi aktif: <strong>' + generation + '</strong>' +
    (live ? ' (live)' : '') + '.');
  if (bestEntry) {
    let approxPipes = Math.floor(bestEntry.best / GAME_CONFIG.pipeInterval);
    findings.push('Rekor skor: <strong>' + formatGAScore(bestEntry.best) +
      '</strong> frame pada generasi <strong>' + bestEntry.generation +
      '</strong> (±' + approxPipes + ' pipa).');
  } else {
    findings.push('Belum ada generasi selesai; rekor akan tercatat setelah ' +
      'generasi pertama berakhir.');
  }
  if (lastCompleted) {
    findings.push('Generasi terakhir: best <strong>' +
      formatGAScore(lastCompleted.best) + '</strong>, mean ' +
      formatGAScore(lastCompleted.mean) + ', median ' +
      formatGAScore(lastCompleted.median) + ', std ' +
      formatGAScore(lastCompleted.std) + '.');
  }
  if (completed.length >= 5) {
    let recent = completed.slice(-5);
    let recentAvg = recent.reduce((sum, d) => sum + d.best, 0) / recent.length;
    if (completed.length >= 10) {
      let prev = completed.slice(-10, -5);
      let prevAvg = prev.reduce((sum, d) => sum + d.best, 0) / prev.length;
      let change = prevAvg > 0 ? ((recentAvg - prevAvg) / prevAvg) * 100 : 0;
      findings.push('Rata-rata best 5 generasi terakhir: <strong>' +
        formatGAScore(recentAvg) + '</strong> (' +
        (change >= 0 ? '+' : '') + change.toFixed(1) +
        '% dibanding 5 generasi sebelumnya).');
    } else {
      findings.push('Rata-rata best 5 generasi terakhir: <strong>' +
        formatGAScore(recentAvg) + '</strong>.');
    }
  }
  if (current) {
    findings.push('Diversity populasi (jarak genom ke burung terbaik): <strong>' +
      (typeof current.diversity === 'number' ? current.diversity.toFixed(3) : '-') +
      '</strong> → mutasi adaptif ' + (mutationRate * 100).toFixed(1) +
      '% · σ ' + mutationStrength.toFixed(2) +
      (stagnationCount > 0 ? ' (stagnan ' + stagnationCount + ' gen)' : '') + '.');
  }
  if (generalizationResult) {
    let g = generalizationResult;
    findings.push('Uji generalisasi unseen seed: <strong>' + g.passCount + '/' +
      g.results.length + '</strong> lulus · rata-rata skor ' +
      formatGAScore(g.averageScore) + ' frame.');
  } else {
    findings.push('Uji generalisasi unseen seed: belum dijalankan.');
  }
  if (saved) {
    findings.push('Brain tersimpan: generasi ' + saved.generation +
      ' dengan skor ' + formatGAScore(saved.score) + ' (seed ' + saved.seed + ').');
  }
  findingsEl.innerHTML = findings.map((item) => '<li>' + item + '</li>').join('');

  // Abstract
  let abstractText = '';
  let liveBestText = live ? ' Skor terbaik sementara generasi aktif: ' +
    formatGAScore(live.best) + ' frame.' : '';
  if (completed.length === 0) {
    abstractText = 'Eksperimen baru dimulai dengan seed ' + activeSeed +
      '. Belum ada generasi yang selesai; generasi ' + generation +
      ' masih berjalan.' + liveBestText;
  } else {
    abstractText = 'Dengan seed ' + activeSeed +
      ', algoritma genetik telah menyelesaikan ' + completed.length +
      ' generasi. Skor terbaik tercatat ' + formatGAScore(recordedBest) +
      ' frame pada generasi ' + (bestEntry ? bestEntry.generation : '-') +
      '. Generasi terakhir memiliki rata-rata ' +
      formatGAScore(lastCompleted.mean) + ', median ' +
      formatGAScore(lastCompleted.median) + ', dan diversity ' +
      (typeof lastCompleted.diversity === 'number' ?
        lastCompleted.diversity.toFixed(3) : '-') + '. Mutasi adaptif saat ini ' +
      (mutationRate * 100).toFixed(1) + '% dengan kekuatan σ ' +
      mutationStrength.toFixed(2) + '.' + liveBestText;
    if (generalizationResult) {
      abstractText += ' Pada uji generalisasi terhadap ' +
        generalizationResult.results.length + ' unseen pipe seed, ' +
        generalizationResult.passCount + ' lulus dengan rata-rata skor ' +
        formatGAScore(generalizationResult.averageScore) + ' frame.';
    } else {
      abstractText += ' Uji generalisasi unseen seed belum dijalankan.';
    }
  }
  abstractEl.textContent = abstractText;
}

// ---------- Markdown report export ----------

function exportResearchReportMarkdown() {
  let completed = gaHistory.filter((d) => d.completed);
  let bestEntry = null;
  let recordedBest = 0;
  for (let i = 0; i < completed.length; i++) {
    if (completed[i].best > recordedBest) {
      recordedBest = completed[i].best;
      bestEntry = completed[i];
    }
  }
  let lines = [];
  lines.push('# Research Report — Flappy Horse Neuroevolution');
  lines.push('');
  lines.push('- Generated: ' + new Date().toISOString());
  lines.push('- Active seed: ' + activeSeed);
  lines.push('- Generations completed: ' + completed.length);
  lines.push('- Current generation: ' + generation);
  lines.push('- Recorded best score: ' + recordedBest +
    (bestEntry ? ' (generation ' + bestEntry.generation + ')' : ''));
  lines.push('');
  lines.push('## Abstract');
  lines.push('');
  let abstractEl = document.getElementById('reportAbstract');
  lines.push(abstractEl ? abstractEl.textContent : '');
  lines.push('');
  lines.push('## Setup');
  lines.push('');
  lines.push('| Parameter | Value |');
  lines.push('|---|---|');
  lines.push('| Population | ' + GAME_CONFIG.populationSize + ' |');
  lines.push('| Neural network | ' + GAME_CONFIG.inputNodes + '-' +
    GAME_CONFIG.hiddenNodes + '-' + GAME_CONFIG.outputNodes + ' |');
  lines.push('| Elitism | ' + Math.round(GAME_CONFIG.elitism * 100) + '% |');
  lines.push('| Mutation rate (current) | ' +
    (mutationRate * 100).toFixed(1) + '% (adaptive) |');
  lines.push('| Mutation strength (current) | σ ' +
    mutationStrength.toFixed(2) + ' (adaptive) |');
  lines.push('| Pipe gap | ' + GAME_CONFIG.pipeGap + ' |');
  lines.push('| Pipe speed | ' + GAME_CONFIG.pipeSpeed + ' |');
  lines.push('| Pipe interval | ' + GAME_CONFIG.pipeInterval + ' frames |');
  lines.push('| Gravity | ' + GAME_CONFIG.gravity + ' |');
  lines.push('');
  lines.push('## Generalization test (unseen pipe seeds)');
  lines.push('');
  if (generalizationResult) {
    let g = generalizationResult;
    lines.push('Evaluated generation ' + g.generation + ' (training score ' +
      formatGAScore(g.trainingScore) + '), target ' + g.maxFrames + ' frames.');
    lines.push('');
    lines.push('| Seed | Score | Passed |');
    lines.push('|---|---|---|');
    for (let i = 0; i < g.results.length; i++) {
      let r = g.results[i];
      lines.push('| ' + r.seed + ' | ' + r.score + ' | ' +
        (r.passed ? 'YES' : 'NO') + ' |');
    }
    lines.push('');
    lines.push('Passed: ' + g.passCount + '/' + g.results.length +
      ' · average ' + formatGAScore(g.averageScore) +
      ' · min ' + formatGAScore(g.minScore) +
      ' · max ' + formatGAScore(g.maxScore));
  } else {
    lines.push('Not evaluated yet.');
  }
  lines.push('');
  lines.push('## Generation history');
  lines.push('');
  lines.push('| Gen | Best | Mean | Median | Std | Diversity | Alive | Frames | Completed |');
  lines.push('|---|---|---|---|---|---|---|---|---|');
  for (let i = 0; i < gaHistory.length; i++) {
    let d = gaHistory[i];
    lines.push('| ' + d.generation + ' | ' + formatGAScore(d.best) + ' | ' +
      d.mean.toFixed(2) + ' | ' + d.median.toFixed(2) + ' | ' +
      d.std.toFixed(2) + ' | ' +
      (typeof d.diversity === 'number' ? d.diversity.toFixed(4) : '') + ' | ' +
      d.alive + '/' + d.population + ' | ' + d.frames + ' | ' +
      (d.completed ? 'yes' : 'no (live)') + ' |');
  }
  lines.push('');

  let blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8;' });
  let url = URL.createObjectURL(blob);
  let link = document.createElement('a');
  link.href = url;
  link.download = 'research_report.md';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
