# Flappy Horse

A browser-based Flappy Bird clone that learns to play itself with a neuroevolution
(genetic algorithm) loop, plus a built-in experiment dashboard for tracking and
reporting training runs.

Inspired by [Daniel Shiffman's](https://github.com/shiffman) Coding Train
tutorials, this version extends the original demo with a harder game setup,
adaptive mutation, reproducible seeds, brain persistence, unseen-seed
generalization tests, and an auto-generated research report.

## Quick start

No build step is required. Either:

1. Open `index.html` directly in a modern browser, or
2. Serve the folder locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

All dependencies are vendored in `libraries/` (`p5.min.js`, `bootstrap.min.css`,
`mermaid.min.js`) and the sprites are embedded in `assets.js`, so the app also
works offline and from `file://`.

## Features

- **Full-width responsive UI**: full-bleed game canvas with a dashboard below
  (no centered container): a compact control toolbar, full-width GA chart, and
  side-by-side architecture and research report cards on desktop.
- **Neuroevolution loop**: a population of 100 birds, each controlled by a
  6 → 12 → 2 sigmoid neural network (110 parameters).
- **Unbounded generations**: no score or generation cap. A generation ends only
  when every bird crashes; score = simulation frames survived.
- **Adaptive mutation**: mutation rate and strength shrink while fitness
  improves and grow after 3 stagnant generations.
- **Elitism**: the top 10% of brains are copied unchanged; the rest are selected
  by squared-fitness roulette and mutated.
- **Live GA dashboard**: best, mean, median, min–max band, all-time best, and
  in-progress generation (dashed) on a canvas chart, plus a population
  diversity chart. Hover for details.
- **Simulation controls**: 1×–20× speed slider, live FPS badge, Run Best
  (testing mode), and Stop/Restart.
- **Architecture diagram**: Mermaid.js diagram generated from the active
  `GAME_CONFIG`, including layer shapes and parameter counts.
- **Reproducible experiments**: deterministic seed (`randomSeed`/`noiseSeed`
  and seeded matrix initialization), configurable via the UI.
- **Generalization testing**: the best brain is simulated headlessly on unseen
  pipe seeds, with pass/fail against a frame target.
- **Stress test**: runs the best brain on 20 unseen seeds for 20,000 frames
  each, reporting best, median, p10, worst, pass count, and per-seed scores.
- **Difficulty presets**: Normal, Hard (default), Extreme, and Extreme+ presets
  control pipe gap, pipe speed, and spawn interval; applying a seed/difficulty
  restarts the experiment deterministically.
- **Accurate metrics**: score = frames survived, pipes passed are tracked per
  bird by pipe id, and the verified all-time record is only updated when a
  generation completes (testing runs are never recorded).
- **Brain persistence**: best brain is auto-saved to `localStorage` on a new
  record, with manual Save Brain / Load Brain buttons (difficulty is saved too).
- **Research report**: auto-generated abstract, findings, setup, evaluation
  table, Markdown export, and CSV export of full generation history.

## How it works

### Game and neural network

Each bird senses six inputs (`bird.js`):

1. Horizontal distance to the closest pipe (normalized).
2. Top edge of the closest gap.
3. Bottom edge of the closest gap.
4. Bird's vertical position.
5. Bird's vertical velocity.
6. Vertical offset from the center of the gap.

A `6 → 12 → 2` fully connected network with sigmoid activations outputs two
actions; the bird flaps when `action[1] > action[0]`. All weights and biases are
initialized with the seeded RNG so a fixed seed reproduces the same run.

### Genetic algorithm

Implemented in `ga.js`:

- **Fitness**: normalized squared score (falling back to uniform fitness if all
  scores are zero).
- **Selection**: elitism (`GAME_CONFIG.elitism`, 10%) plus fitness-proportional
  roulette selection.
- **Mutation**: each copied non-elite brain is mutated per weight with the
  current adaptive mutation rate and Gaussian strength.
- **Adaptation**: when the generation best beats the all-time best, rate is
  multiplied by `0.93` and strength by `0.95` (clamped to minimums). Otherwise a
  stagnation counter increments; at 3 it raises rate and strength (clamped to
  maximums) and resets the counter.

### Run Best (testing mode)

"Run Best" lets the current best bird play alone on a copy of its brain.
Testing is not recorded in the chart, record, or research stats. Training is
paused with its exact population, pipes, and frame counter preserved, then
resumed when you click "Continue Training" — no partial generation is bred or
skipped.

### Research report and generalization

`research.js` maintains the report card. When a completed generation sets a new
best score, the best brain is evaluated automatically; you can also run the
evaluation manually with **Evaluate Best**. The test simulates the brain
headlessly on five unseen pipe seeds (`9001`–`9005`) for up to 8000 frames
each, using a local seeded RNG so training state is untouched. A seed passes if
the bird survives all 8000 frames. The report can be downloaded as
`research_report.md`.

## Configuration

All experiment parameters live in `config.js` as `GAME_CONFIG`:

| Parameter | Default | Description |
|---|---|---|
| `width` × `height` | `1120` × `630` | Canvas size |
| `populationSize` | `100` | Birds per generation |
| `inputNodes` / `hiddenNodes` / `outputNodes` | `6` / `12` / `2` | Network shape |
| `elitism` | `0.1` | Fraction of top birds copied unchanged |
| `mutationRate` | `0.05`–`0.35` (start `0.1`) | Adaptive per-weight mutation probability |
| `mutationStrength` | `0.25`–`0.9` (start `0.5`) | Adaptive Gaussian mutation scale |
| `difficulty` | `hard` | Active preset name |
| `difficultyPresets` | Normal / Hard / Extreme / Extreme+ | Gap/speed/interval presets (`120/5.5/80`, `95/6.5/70`, `82/8/58`, `78/8.5/55`) |
| `pipeGap` | `95` | Vertical gap between pipes (px) |
| `pipeWidth` | `80` | Pipe width (px) |
| `pipeSpeed` | `6.5` | Pipe scroll speed (px/frame) |
| `pipeInterval` | `70` | Frames between new pipes |
| `gravity` / `lift` | `0.9` / `-12` | Bird physics |
| `evaluationSeeds` | `[9001, 9002, 9003, 9004, 9005]` | Unseen seeds for generalization test |
| `evaluationMaxFrames` | `8000` | Survival target per evaluation seed |
| `stressTestSeeds` | `10001`–`10020` | 20 unseen seeds for stress test |
| `stressTestMaxFrames` | `20000` | Long-horizon survival target per stress seed |
| `brainStorageKey` | `flappyhorse_best_brain_v1` | `localStorage` key for saved brains |

The Mermaid architecture diagram and research report read from this same config,
so changing `config.js` updates descriptions and parameter counts automatically.

## UI overview

- **Simulation toolbar**: mode title, speed slider, FPS badge, live high score,
  pipes passed, all-time high score (verified record or current live best),
  adaptive mutation chips, **Run Best / Continue Training**, **Stop Game /
  Restart**.
- **Genetic Algorithm Curve**: summary stats (generation, best, mean, median,
  all-time best), score chart with pipes info in tooltip, diversity chart,
  **Export CSV**, **Reset Chart**.
- **Neural Network Architecture**: Mermaid diagram generated from config.
- **Research Report**: seed input, difficulty preset, **Apply Seed & Restart**,
  **Save Brain**, **Load Brain**, **Evaluate Best**, **Run Stress Test** (with
  summary tiles and per-seed details), abstract, findings, setup, evaluation
  table, and **Download Report (.md)** including stress test results.

## Cara membaca angka di dashboard

Bayangkan ada **100 kuda** yang belajar terbang melewati celah pipa. Semua kuda
berlari dan mati, lalu yang paling jago "punya anak" (mewariskan otaknya dengan
sedikit perubahan acak), dan prosesnya diulang. Satu putaran latihan disebut
satu **generasi**.

**Skor adalah lamanya bertahan** dalam satuan frame. Karena pipa muncul setiap 70
frame, kira-kira **tiap 70 angka skor = melewati 1 pipa**.

Contoh cara membacanya:

- **11 generasi:** sudah 11 kali putaran latihan dijalankan.
- **9058:** rekor resmi (all-time best) sejauh ini, sekitar **129 pipa**.
- **5375:** kuda terbaik di putaran terakhir bertahan sekitar **76 pipa**.
- **164:** median skor populasi — setengah dari 100 kuda hanya sanggup bertahan
  sekitar **2 pipa**. Artinya yang jago baru segelintir.
- **56868:** skor kuda terbaik di generasi yang sedang berjalan (live), sekitar
  **800+ pipa**, jauh di atas rekor resmi — belum dihitung sebagai rekor sampai
  generasinya selesai.
- **2 dari 5 lulus:** juara lama (misalnya generasi 10) diuji di 5 jalur pipa
  baru (unseen seeds) dengan target bertahan 8000 frame atau sekitar **114 pipa**.
  Hanya 2 jalur yang tembus; sisanya mati di sekitar 30–45 pipa.
- **Mutasi 9.5%:** saat membuat "anak", sebagian kecil bobot otaknya diacak
  sedikit (dengan kekuatan σ tertentu). Tujuannya agar tetap ada variasi dan
  kemungkinan menemukan cara terbang yang lebih pintar.
- **Diversity:** seberapa berbeda otak kuda-kuda itu satu sama lain (jarak rata-rata
  genom ke kuda terbaik). Angka yang turun berarti populasi makin mirip semua.

**Kesimpulan singkat:** kuda-kuda makin pintar di jalur latihan, tetapi belum
tentu bisa diandalkan di jalur pipa yang belum pernah dicoba — itulah gunanya
uji generalisasi 5 unseen seed di panel Research Report.

## Project structure

```text
index.html          Page layout, styling, and script loading order
config.js           Central GAME_CONFIG for game, GA, and report
sketch.js           p5 setup/draw loop, controls, rendering, sky effects
bird.js             Bird physics, rendering, 6-input sensing, mutation wrapper
pipe.js             Pipe generation, collision, glossy marshmallow rendering
ga.js               Generation lifecycle, selection, fitness, diversity, mutation adaptation
chart.js            Canvas GA curve + diversity chart, tooltip, CSV/history
research.js         Seed control, brain persistence, generalization test, report export
architecture.js     Mermaid NN architecture diagram generator
assets.js           Base64-embedded sprites (enables file:// usage)
libraries/          Vendored p5.js, Bootstrap CSS, Mermaid.js
nn/matrix.js        Matrix math (uses p5 seeded random when available)
nn/nn.js            Minimal neural network with predict/train/copy/mutate/serialize
graphics/           Original sprite source images
```

## Notes and limitations

- Everything runs client-side in the browser; there is no backend and no test
  suite.
- Chart history and research stats live in memory and reset on page reload.
  Only the saved best brain (and its metadata) persists in `localStorage`.
- A new record triggers an automatic generalization test; with slow evaluations
  or very long runs, keep this in mind when configuring `evaluationMaxFrames`.
- Some UI labels are in Indonesian (e.g., "Temuan Utama", "stagnan") and others
  in English.
- `package.json` still carries its original upstream Coding Train metadata; it
  only provides the optional `npm run lint` script (ESLint 4).

## Tech stack

- [p5.js](https://p5js.org/) for the canvas and seeded randomness
- [Bootstrap](https://getbootstrap.com/) for layout and card styling
- [Mermaid.js](https://mermaid.js.org/) for the live NN diagram
- Vanilla JavaScript (ES6 classes) and HTML5 Canvas
