// Experiment controls, generalization evaluation, brain persistence,
// and the auto-generated research report.

let activeSeed = 12345;
let generalizationResult = null;
let stressTestResult = null;
let testRunning = false;
let testRunToken = 0;

function initResearchUI() {
  let applyButton = document.getElementById('applySeed');
  if (applyButton) {
    applyButton.addEventListener('click', handleApplySeed);
  }
  let loadButton = document.getElementById('loadBrain');
  if (loadButton) {
    loadButton.addEventListener('click', handleLoadBrain);
  }
  let reportButton = document.getElementById('exportReport');
  if (reportButton) {
    reportButton.addEventListener('click', exportResearchReportMarkdown);
  }
  let testButton = document.getElementById('runTest');
  if (testButton) {
    testButton.addEventListener('click', handleRunAllTests);
  }
  let closeModalButton = document.getElementById('closeTestModal');
  if (closeModalButton) {
    closeModalButton.addEventListener('click', closeTestModal);
  }
  let modal = document.getElementById('testModal');
  if (modal) {
    modal.addEventListener('click', (event) => {
      if (event.target === modal) {
        closeTestModal();
      }
    });
  }
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeTestModal();
    }
  });
  syncDifficultySelect(GAME_CONFIG.difficulty);
  updateSavedBrainInfo();
  updateMutationDisplay();
  updateTestInfo();
  renderTestModal();
  resetTestStatus();
  updateResearchReport();
}

function updateTestInfo() {
  let info = document.getElementById('testModalInfo');
  if (!info) {
    return;
  }
  let targetPipes = Math.floor(GAME_CONFIG.stressTestMaxFrames /
    GAME_CONFIG.pipeInterval);
  info.textContent = 'Generalisasi ' + GAME_CONFIG.evaluationSeeds.length +
    ' seed × ' + formatGAScore(GAME_CONFIG.evaluationMaxFrames) +
    ' frame · stress ' + GAME_CONFIG.stressTestSeeds.length + ' seed × ' +
    formatGAScore(GAME_CONFIG.stressTestMaxFrames) + ' frame (~' +
    targetPipes + ' pipa) · ' + getDifficultyLabel(GAME_CONFIG.difficulty);
}

function openTestModal() {
  let modal = document.getElementById('testModal');
  if (!modal) {
    return;
  }
  updateTestInfo();
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeTestModal() {
  let modal = document.getElementById('testModal');
  if (!modal || modal.hidden) {
    return;
  }
  modal.hidden = true;
  document.body.style.overflow = '';
}

function resetTestStatus() {
  let statusEl = document.getElementById('testStatus');
  if (statusEl) {
    statusEl.textContent = 'Siap. Klik Test untuk uji generalisasi + stress.';
  }
}

// ---------- Difficulty presets ----------

function getDifficultyLabel(name) {
  let preset = GAME_CONFIG.difficultyPresets[name];
  return preset ? preset.label : String(name || '-');
}

function syncDifficultySelect(name) {
  let select = document.getElementById('difficultySelect');
  if (select && GAME_CONFIG.difficultyPresets[name]) {
    select.value = name;
  }
}

function readDifficultyInput() {
  let select = document.getElementById('difficultySelect');
  let value = select ? select.value : GAME_CONFIG.difficulty;
  return GAME_CONFIG.difficultyPresets[value] ? value : 'hard';
}

function applyDifficultyPreset(name) {
  let key = GAME_CONFIG.difficultyPresets[name] ? name : 'hard';
  let preset = GAME_CONFIG.difficultyPresets[key];
  GAME_CONFIG.difficulty = key;
  GAME_CONFIG.pipeGap = preset.pipeGap;
  GAME_CONFIG.pipeSpeed = preset.pipeSpeed;
  GAME_CONFIG.pipeInterval = preset.pipeInterval;
  syncDifficultySelect(key);
  return key;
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
  let difficulty = readDifficultyInput();
  restartExperiment(seed, null, 0, difficulty);
}

// Reset everything and start a fresh run (optionally from a loaded brain)
function restartExperiment(seed, brain, initialHighScore, difficultyName) {
  applyDifficultyPreset(difficultyName || GAME_CONFIG.difficulty);
  if (runStop) {
    runStop = false;
    loop();
    if (runStopButton) {
      runStopButton.html('Jeda');
      runStopButton.attribute('title', 'Hentikan sementara simulasi');
    }
  }
  runBest = false;
  runBestBird = null;
  trainingSnapshot = null;
  if (runBestButton) {
    runBestButton.html('Uji Terbaik');
    runBestButton.attribute('title', 'Lihat juara saat ini tanpa dicatat');
  }
  if (modeTitleSpan) {
    modeTitleSpan.html('Mode Latih');
  }

  applySeedToRNG(seed);
  generation = 1;
  generationFrames = 0;
  highScore = initialHighScore || 0;
  bestBird = null;
  pipes = [];
  counter = 0;
  nextPipeId = 1;
  liveChartTick = 0;
  stagnationCount = 0;
  mutationRate = GAME_CONFIG.mutationRate.initial;
  mutationStrength = GAME_CONFIG.mutationStrength.initial;
  generalizationResult = null;
  stressTestResult = null;
  testRunToken += 1;
  testRunning = false;
  setTestButtonRunning(false);
  resetTestStatus();
  closeTestModal();
  clearTestModalContent();
  resetGAHistory();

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
  updateTestInfo();
  renderTestModal();
  updateGAStatus('Latih · Gen ' + generation, 'training');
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
      difficulty: GAME_CONFIG.difficulty,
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
  let loadButton = document.getElementById('loadBrain');
  if (loadButton) {
    loadButton.disabled = !saved;
    loadButton.title = saved ?
      'Muat brain juara yang tersimpan' :
      'Belum ada brain tersimpan';
  }
  if (!saved) {
    info.textContent = 'Belum ada brain tersimpan';
    return;
  }
  info.textContent = 'Tersimpan: Gen ' + saved.generation +
    ' · skor ' + formatGAScore(saved.score) + ' · seed ' + saved.seed +
    ' · ' + getDifficultyLabel(saved.difficulty || 'hard');
}

function autoSaveBestBrain(bird, score, gen) {
  writeBrainToStorage(bird, score, gen);
}

function handleLoadBrain() {
  let saved = readSavedBrain();
  let info = document.getElementById('brainSavedInfo');
  if (!saved || !saved.brain) {
    if (info) {
      info.textContent = 'Belum ada brain tersimpan.';
    }
    return;
  }
  try {
    let brain = NeuralNetwork.deserialize(saved.brain);
    let seed = typeof saved.seed === 'number' ? saved.seed : readSeedInput();
    let difficulty = GAME_CONFIG.difficultyPresets[saved.difficulty] ?
      saved.difficulty : GAME_CONFIG.difficulty;
    restartExperiment(seed, brain, saved.score || 0, difficulty);
    if (info) {
      info.textContent = 'Dimuat: Gen ' + saved.generation +
        ' · skor ' + formatGAScore(saved.score) + ' · seed ' + seed +
        ' · ' + getDifficultyLabel(difficulty);
    }
  } catch (error) {
    if (info) {
      info.textContent = 'Gagal memuat brain: data rusak.';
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
function simulateBrainEpisode(brain, seed, maxFrames) {
  let rng = createSeededRng(seed);
  let bird = new Bird(brain, false);
  let simPipes = [];
  let simCounter = 0;
  let simPipeId = 1;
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
    bird.trackPassedPipes(simPipes);
    let hit = false;
    for (let j = 0; j < simPipes.length; j++) {
      if (simPipeHits(simPipes[j], bird)) {
        hit = true;
        break;
      }
    }
    if (hit || bird.bottomTop()) {
      return { score: bird.score, pipes: bird.pipesPassed };
    }
    if (simCounter % GAME_CONFIG.pipeInterval === 0) {
      let centery = spacing + rng() * (GAME_CONFIG.height - 2 * spacing);
      simPipes.push({
        id: simPipeId++,
        x: GAME_CONFIG.width,
        top: centery - spacing / 2,
        bottom: GAME_CONFIG.height - (centery + spacing / 2),
        w: GAME_CONFIG.pipeWidth,
        speed: GAME_CONFIG.pipeSpeed
      });
    }
    simCounter += 1;
  }
  return { score: bird.score, pipes: bird.pipesPassed };
}

// ---------- Stress test (multi-seed, long-horizon headless evaluation) ----------

function percentileFromSorted(sorted, p) {
  if (!sorted || sorted.length === 0) {
    return 0;
  }
  let index = Math.floor((sorted.length - 1) * p);
  return sorted[Math.max(0, Math.min(sorted.length - 1, index))];
}

function buildGeneralizationHtml(g) {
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
  return '<h6 class="report-h">Uji Generalisasi</h6>' +
    '<div class="report-panel">' +
      '<div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">' +
      '<span class="badge ' + badgeClass + '">' + g.passCount + ' / ' +
      g.results.length + ' lulus</span>' +
      '<small class="text-muted">Gen ' + g.generation + ' · skor ' +
      formatGAScore(g.trainingScore) + ' · target ' +
      formatGAScore(g.maxFrames) + ' frame</small></div>' +
      rows +
      '<div class="report-eval-summary">Rata-rata ' +
      formatGAScore(g.averageScore) + ' · min ' + formatGAScore(g.minScore) +
      ' · maks ' + formatGAScore(g.maxScore) + '</div>' +
    '</div>';
}

function buildStressHtml(s) {
  let rows = '';
  for (let i = 0; i < s.results.length; i++) {
    let r = s.results[i];
    rows += '<div class="stress-row">' +
      '<span>Seed ' + r.seed + '</span>' +
      '<strong>' + formatGAScore(r.score) + ' frame</strong>' +
      '<span class="stress-pipes">' + r.pipes + ' pipa</span>' +
      '<span class="badge ' + (r.passed ? 'badge-success' : 'badge-secondary') + '">' +
      (r.passed ? 'LULUS' : 'BELUM') + '</span></div>';
  }
  return '<h6 class="report-h">Uji Stress</h6>' +
    '<div class="stress-summary">' +
      '<div class="stress-tile"><span>Terbaik</span><strong>' +
        formatGAScore(s.best) + '</strong></div>' +
      '<div class="stress-tile"><span>Median</span><strong>' +
        formatGAScore(s.median) + '</strong></div>' +
      '<div class="stress-tile"><span>P10</span><strong>' +
        formatGAScore(s.p10) + '</strong></div>' +
      '<div class="stress-tile"><span>Terburuk</span><strong>' +
        formatGAScore(s.worst) + '</strong></div>' +
      '<div class="stress-tile"><span>Lulus</span><strong>' +
        s.passCount + '/' + s.results.length + '</strong></div>' +
    '</div>' +
    '<details class="stress-details" open>' +
      '<summary>Detail seed (' + s.results.length + ' · target ' +
        formatGAScore(s.maxFrames) + ' frame)</summary>' +
      '<div class="stress-seed-list">' + rows + '</div>' +
    '</details>';
}

function clearTestModalContent() {
  let genEl = document.getElementById('testModalGen');
  let stressEl = document.getElementById('testModalStress');
  let statusEl = document.getElementById('testModalStatus');
  if (genEl) {
    genEl.innerHTML = '';
  }
  if (stressEl) {
    stressEl.innerHTML = '';
  }
  if (statusEl) {
    statusEl.textContent = '';
  }
}

function renderTestModal() {
  let genEl = document.getElementById('testModalGen');
  let stressEl = document.getElementById('testModalStress');
  if (!genEl || !stressEl) {
    return;
  }
  genEl.innerHTML = generalizationResult ?
    buildGeneralizationHtml(generalizationResult) : '';
  stressEl.innerHTML = stressTestResult ?
    buildStressHtml(stressTestResult) : '';
}

function setTestProgress(text) {
  let controlStatus = document.getElementById('testStatus');
  let modalStatus = document.getElementById('testModalStatus');
  if (controlStatus) {
    controlStatus.textContent = text;
  }
  if (modalStatus) {
    modalStatus.textContent = text;
  }
}

function setTestButtonRunning(running) {
  let button = document.getElementById('runTest');
  if (!button) {
    return;
  }
  button.disabled = running;
  button.textContent = running ? 'Menguji...' : 'Test';
}

// One button runs all tests automatically: 5-seed generalization first,
// then 20-seed long-horizon stress test. Yields between seeds so UI stays live.
function handleRunAllTests() {
  if (testRunning) {
    return;
  }
  let bird = bestBird || (activeBirds.length ? activeBirds[0] : null);
  if (!bird) {
    openTestModal();
    clearTestModalContent();
    setTestProgress('Belum ada burung untuk diuji.');
    return;
  }
  testRunning = true;
  let token = ++testRunToken;
  let brain = bird.brain;
  let startGeneration = generation;
  let trainingSeed = activeSeed;
  let difficulty = GAME_CONFIG.difficulty;
  let trainingScore = highScore || bird.score || 0;
  let genSeeds = GAME_CONFIG.evaluationSeeds.slice();
  let genMaxFrames = GAME_CONFIG.evaluationMaxFrames;
  let stressSeeds = GAME_CONFIG.stressTestSeeds.slice();
  let stressMaxFrames = GAME_CONFIG.stressTestMaxFrames;
  let started = Date.now();

  let genResults = [];
  let genTotal = 0;
  let genMin = Infinity;
  let genMax = 0;
  let genPass = 0;

  let stressResults = [];
  let stressScores = [];
  let stressTotal = 0;
  let stressPipes = 0;
  let stressPass = 0;

  let phase = 'gen';
  let index = 0;

  generalizationResult = null;
  stressTestResult = null;
  openTestModal();
  clearTestModalContent();
  renderTestModal();
  updateResearchReport();
  setTestButtonRunning(true);
  setTestProgress('Menyiapkan test...');

  function finalizeGeneralization() {
    let ng = genResults.length;
    generalizationResult = {
      generation: startGeneration,
      trainingScore: trainingScore,
      maxFrames: genMaxFrames,
      results: genResults,
      passCount: genPass,
      averageScore: ng > 0 ? genTotal / ng : 0,
      minScore: ng > 0 ? genMin : 0,
      maxScore: genMax,
      automatic: false
    };
  }

  function finishAll() {
    let ng = genResults.length;
    let sorted = stressScores.slice().sort((a, b) => a - b);
    let ns = stressResults.length;
    stressTestResult = {
      generation: startGeneration,
      difficulty: difficulty,
      trainingSeed: trainingSeed,
      maxFrames: stressMaxFrames,
      targetPipes: Math.floor(stressMaxFrames / GAME_CONFIG.pipeInterval),
      results: stressResults,
      passCount: stressPass,
      passRate: ns > 0 ? stressPass / ns : 0,
      best: ns > 0 ? sorted[ns - 1] : 0,
      median: percentileFromSorted(sorted, 0.5),
      p10: percentileFromSorted(sorted, 0.1),
      worst: ns > 0 ? sorted[0] : 0,
      averageScore: ns > 0 ? stressTotal / ns : 0,
      averagePipes: ns > 0 ? stressPipes / ns : 0,
      elapsedMs: Date.now() - started,
      timestamp: new Date().toISOString()
    };
    testRunning = false;
    setTestButtonRunning(false);
    renderTestModal();
    updateResearchReport();
    setTestProgress('Selesai: generalisasi ' + genPass + '/' + ng +
      ' lulus · stress ' + stressPass + '/' + ns + ' lulus · ' +
      (Date.now() - started) + ' ms');
  }

  function step() {
    if (token !== testRunToken) {
      return;
    }
    if (phase === 'gen') {
      if (index >= genSeeds.length) {
        finalizeGeneralization();
        renderTestModal();
        updateResearchReport();
        phase = 'stress';
        index = 0;
        step();
        return;
      }
      setTestProgress('Menguji generalisasi ' +
        (index + 1) + '/' + genSeeds.length + '...');
      window.setTimeout(() => {
        if (token !== testRunToken) {
          return;
        }
        let seed = genSeeds[index];
        let episode = simulateBrainEpisode(brain, seed, genMaxFrames);
        let passed = episode.score >= genMaxFrames;
        genResults.push({ seed: seed, score: episode.score, passed: passed });
        genTotal += episode.score;
        if (episode.score < genMin) {
          genMin = episode.score;
        }
        if (episode.score > genMax) {
          genMax = episode.score;
        }
        if (passed) {
          genPass += 1;
        }
        index += 1;
        step();
      }, 0);
      return;
    }
    if (index >= stressSeeds.length) {
      finishAll();
      return;
    }
    setTestProgress('Menguji stress ' +
      (index + 1) + '/' + stressSeeds.length + '...');
    window.setTimeout(() => {
      if (token !== testRunToken) {
        return;
      }
      let seed = stressSeeds[index];
      let episode = simulateBrainEpisode(brain, seed, stressMaxFrames);
      let passed = episode.score >= stressMaxFrames;
      stressResults.push({
        seed: seed,
        score: episode.score,
        pipes: episode.pipes,
        passed: passed
      });
      stressScores.push(episode.score);
      stressTotal += episode.score;
      stressPipes += episode.pipes;
      if (passed) {
        stressPass += 1;
      }
      index += 1;
      step();
    }, 0);
  }

  step();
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
  let badgeEl = document.getElementById('reportBadge');
  if (!abstractEl || !findingsEl || !setupEl) {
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
    reportKV('Seed', activeSeed) +
    reportKV('Populasi', GAME_CONFIG.populationSize + ' burung') +
    reportKV('NN', GAME_CONFIG.inputNodes + '-' +
      GAME_CONFIG.hiddenNodes + '-' + GAME_CONFIG.outputNodes) +
    reportKV('Elitisme', Math.round(GAME_CONFIG.elitism * 100) + '%') +
    reportKV('Laju mutasi', (mutationRate * 100).toFixed(1) + '%') +
    reportKV('Kekuatan mutasi', 'σ ' + mutationStrength.toFixed(2)) +
    reportKV('Stagnan', stagnationCount + ' gen') +
    reportKV('Kesulitan', getDifficultyLabel(GAME_CONFIG.difficulty) +
      ' · gap ' + GAME_CONFIG.pipeGap + ' · speed ' +
      GAME_CONFIG.pipeSpeed + ' · spawn/' + GAME_CONFIG.pipeInterval) +
    reportKV('Generasi', generation + (live ? ' (berjalan)' : '')) +
    reportKV('Brain', savedText);

  // Findings
  let findings = [];
  findings.push('Generasi selesai: <strong>' + completed.length +
    '</strong> · aktif: <strong>' + generation + '</strong>' +
    (live ? ' (berjalan)' : '') + '.');
  if (bestEntry) {
    let approxPipes = typeof bestEntry.bestPipes === 'number' ?
      bestEntry.bestPipes : Math.floor(bestEntry.best / GAME_CONFIG.pipeInterval);
    findings.push('Rekor: <strong>' + formatGAScore(bestEntry.best) +
      '</strong> frame · Gen <strong>' + bestEntry.generation +
      '</strong> · ' + approxPipes + ' pipa.');
  } else {
    findings.push('Belum ada generasi selesai.');
  }
  if (lastCompleted) {
    findings.push('Terakhir: terbaik <strong>' +
      formatGAScore(lastCompleted.best) + '</strong> · rata-rata ' +
      formatGAScore(lastCompleted.mean) + ' · median ' +
      formatGAScore(lastCompleted.median) + ' · std ' +
      formatGAScore(lastCompleted.std) + '.');
  }
  if (completed.length >= 5) {
    let recent = completed.slice(-5);
    let recentAvg = recent.reduce((sum, d) => sum + d.best, 0) / recent.length;
    if (completed.length >= 10) {
      let prev = completed.slice(-10, -5);
      let prevAvg = prev.reduce((sum, d) => sum + d.best, 0) / prev.length;
      let change = prevAvg > 0 ? ((recentAvg - prevAvg) / prevAvg) * 100 : 0;
      findings.push('Rata-rata terbaik 5 gen: <strong>' +
        formatGAScore(recentAvg) + '</strong> (' +
        (change >= 0 ? '+' : '') + change.toFixed(1) + '%).');
    } else {
      findings.push('Rata-rata terbaik 5 gen: <strong>' +
        formatGAScore(recentAvg) + '</strong>.');
    }
  }
  if (current) {
    findings.push('Keragaman: <strong>' +
      (typeof current.diversity === 'number' ? current.diversity.toFixed(3) : '-') +
      '</strong> → mutasi ' + (mutationRate * 100).toFixed(1) +
      '% · σ ' + mutationStrength.toFixed(2) +
      (stagnationCount > 0 ? ' · stagnan ' + stagnationCount + ' gen' : '') + '.');
  }
  if (generalizationResult) {
    let g = generalizationResult;
    findings.push('Generalisasi seed baru: <strong>' + g.passCount + '/' +
      g.results.length + '</strong> lulus · rata-rata ' +
      formatGAScore(g.averageScore) + ' frame.');
  } else {
    findings.push('Generalisasi seed baru: belum diuji.');
  }
  if (stressTestResult) {
    let st = stressTestResult;
    findings.push('Uji stress seed baru: <strong>' + st.passCount + '/' +
      st.results.length + '</strong> lulus · terbaik ' + formatGAScore(st.best) +
      ' · median ' + formatGAScore(st.median) + ' · p10 ' +
      formatGAScore(st.p10) + ' · terburuk ' + formatGAScore(st.worst) + '.');
  } else {
    findings.push('Uji stress seed baru: belum dijalankan.');
  }
  if (saved) {
    findings.push('Brain tersimpan: Gen ' + saved.generation +
      ' · skor ' + formatGAScore(saved.score) + ' · seed ' + saved.seed + '.');
  }
  findingsEl.innerHTML = findings.map((item) => '<li>' + item + '</li>').join('');

  // Abstract
  let abstractText = '';
  let liveBestText = live ? ' Terbaik sementara: ' +
    formatGAScore(live.best) + ' frame.' : '';
  if (completed.length === 0) {
    abstractText = 'Seed ' + activeSeed + ' · belum ada generasi selesai · gen ' +
      generation + ' berjalan.' + liveBestText;
  } else {
    abstractText = 'Seed ' + activeSeed + ' · ' + completed.length +
      ' generasi selesai · rekor ' + formatGAScore(recordedBest) +
      ' frame (Gen ' + (bestEntry ? bestEntry.generation : '-') + '). Terakhir: rata-rata ' +
      formatGAScore(lastCompleted.mean) + ' · median ' +
      formatGAScore(lastCompleted.median) + ' · keragaman ' +
      (typeof lastCompleted.diversity === 'number' ?
        lastCompleted.diversity.toFixed(3) : '-') + '. Mutasi ' +
      (mutationRate * 100).toFixed(1) + '% · σ ' +
      mutationStrength.toFixed(2) + '.' + liveBestText;
    if (generalizationResult) {
      abstractText += ' Generalisasi ' + generalizationResult.results.length +
        ' seed: ' + generalizationResult.passCount + ' lulus · rata-rata ' +
        formatGAScore(generalizationResult.averageScore) + ' frame.';
    } else {
      abstractText += ' Generalisasi belum diuji.';
    }
    if (stressTestResult) {
      abstractText += ' Stress ' + stressTestResult.results.length +
        ' seed: ' + stressTestResult.passCount + ' lulus · median ' +
        formatGAScore(stressTestResult.median) + ' · terburuk ' +
        formatGAScore(stressTestResult.worst) + ' frame.';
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
  lines.push('# Laporan Riset — Flappy Horse');
  lines.push('');
  lines.push('- Dibuat: ' + new Date().toISOString());
  lines.push('- Seed: ' + activeSeed);
  lines.push('- Generasi selesai: ' + completed.length);
  lines.push('- Generasi aktif: ' + generation);
  lines.push('- Rekor: ' + recordedBest +
    (bestEntry ? ' (Gen ' + bestEntry.generation + ')' : ''));
  lines.push('');
  lines.push('## Abstrak');
  lines.push('');
  let abstractEl = document.getElementById('reportAbstract');
  lines.push(abstractEl ? abstractEl.textContent : '');
  lines.push('');
  lines.push('## Setup');
  lines.push('');
  lines.push('| Parameter | Nilai |');
  lines.push('|---|---|');
  lines.push('| Populasi | ' + GAME_CONFIG.populationSize + ' |');
  lines.push('| NN | ' + GAME_CONFIG.inputNodes + '-' +
    GAME_CONFIG.hiddenNodes + '-' + GAME_CONFIG.outputNodes + ' |');
  lines.push('| Kesulitan | ' + getDifficultyLabel(GAME_CONFIG.difficulty) + ' |');
  lines.push('| Elitisme | ' + Math.round(GAME_CONFIG.elitism * 100) + '% |');
  lines.push('| Laju mutasi | ' +
    (mutationRate * 100).toFixed(1) + '% (adaptif) |');
  lines.push('| Kekuatan mutasi | σ ' +
    mutationStrength.toFixed(2) + ' (adaptif) |');
  lines.push('| Gap pipa | ' + GAME_CONFIG.pipeGap + ' |');
  lines.push('| Kecepatan pipa | ' + GAME_CONFIG.pipeSpeed + ' |');
  lines.push('| Interval pipa | ' + GAME_CONFIG.pipeInterval + ' frame |');
  lines.push('| Gravitasi | ' + GAME_CONFIG.gravity + ' |');
  lines.push('');
  lines.push('## Uji Generalisasi (seed baru)');
  lines.push('');
  if (generalizationResult) {
    let g = generalizationResult;
    lines.push('Gen ' + g.generation + ' · skor ' +
      formatGAScore(g.trainingScore) + ' · target ' + g.maxFrames + ' frame.');
    lines.push('');
    lines.push('| Seed | Skor | Lulus |');
    lines.push('|---|---|---|');
    for (let i = 0; i < g.results.length; i++) {
      let r = g.results[i];
      lines.push('| ' + r.seed + ' | ' + r.score + ' | ' +
        (r.passed ? 'YA' : 'TIDAK') + ' |');
    }
    lines.push('');
    lines.push('Lulus: ' + g.passCount + '/' + g.results.length +
      ' · rata-rata ' + formatGAScore(g.averageScore) +
      ' · min ' + formatGAScore(g.minScore) +
      ' · maks ' + formatGAScore(g.maxScore));
  } else {
    lines.push('Belum diuji.');
  }
  lines.push('');
  lines.push('## Uji Stress (seed baru)');
  lines.push('');
  if (stressTestResult) {
    let st = stressTestResult;
    lines.push('Gen ' + st.generation + ' · ' +
      getDifficultyLabel(st.difficulty) + ' · target ' + st.maxFrames +
      ' frame (~' + st.targetPipes + ' pipa).');
    lines.push('');
    lines.push('| Seed | Skor | Pipa | Lulus |');
    lines.push('|---|---|---|---|');
    for (let i = 0; i < st.results.length; i++) {
      let r = st.results[i];
      lines.push('| ' + r.seed + ' | ' + r.score + ' | ' + r.pipes + ' | ' +
        (r.passed ? 'YA' : 'TIDAK') + ' |');
    }
    lines.push('');
    lines.push('Lulus: ' + st.passCount + '/' + st.results.length +
      ' · terbaik ' + formatGAScore(st.best) +
      ' · median ' + formatGAScore(st.median) +
      ' · p10 ' + formatGAScore(st.p10) +
      ' · terburuk ' + formatGAScore(st.worst) +
      ' · rata-rata ' + formatGAScore(st.averageScore));
  } else {
    lines.push('Belum dijalankan.');
  }
  lines.push('');
  lines.push('## Riwayat Generasi');
  lines.push('');
  lines.push('| Gen | Terbaik | Rata-rata | Median | Std | Keragaman | Hidup | Frame | Selesai |');
  lines.push('|---|---|---|---|---|---|---|---|---|');
  for (let i = 0; i < gaHistory.length; i++) {
    let d = gaHistory[i];
    lines.push('| ' + d.generation + ' | ' + formatGAScore(d.best) + ' | ' +
      d.mean.toFixed(2) + ' | ' + d.median.toFixed(2) + ' | ' +
      d.std.toFixed(2) + ' | ' +
      (typeof d.diversity === 'number' ? d.diversity.toFixed(4) : '') + ' | ' +
      d.alive + '/' + d.population + ' | ' + d.frames + ' | ' +
      (d.completed ? 'ya' : 'tidak (berjalan)') + ' |');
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
