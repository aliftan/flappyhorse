# Flappy Horse

A browser-based Flappy Bird clone that learns to play itself through
neuroevolution, with a built-in experiment dashboard for tracking, evaluating,
and reporting training runs.

## Quick start

No build step is needed. Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

All dependencies are vendored in `libraries/` and the sprites (including the
custom SVG pegasus) are embedded in `assets.js`, so it also works offline and
from `file://`.

## Features

- **Minimal UI**: full-bleed canvas, quick-start guide, one-click **Test**
  button (runs all evaluations), Jeda/Lanjut, and a collapsible
  "Pengaturan & Ekspor" panel for advanced controls/exports.
- **Custom SVG pegasus**: hand-made 3D-shaded vector sprite (`graphics/pegasus.svg`).
- **Neuroevolution**: 100 birds, each driven by a `6 → 12 → 2` sigmoid network
  (110 parameters). Generations are unbounded and end when every bird crashes.
- **Genetic algorithm**: squared-fitness roulette selection, 10% elitism, and
  adaptive mutation that shrinks on progress and grows after stagnation.
- **Live dashboard**: best/mean/median/min–max/all-time curves, in-progress
  generation (dashed), population diversity chart, and hover tooltips.
- **Controls**: 1×–100× speed, FPS badge, Jeda / Lanjut pause, and one **Test**
  button.
- **Difficulty presets**: Normal, Sulit (default), Ekstrem, Ekstrem+.
- **Reproducible experiments**: deterministic seeds, auto-save of the best brain
  on a new record via `localStorage`, load/restart in the advanced panel.
- **One-click evaluation**: **Test** runs the unseen-seed generalization test
  (5 seeds × 8,000 frames) then a non-blocking stress test
  (20 seeds × 20,000 frames), with progress and best/median/p10/worst/pass stats.
- **Research report**: auto-generated abstract, findings, setup, evaluation
  tables, plus Markdown and CSV export from the advanced panel.
- **Architecture diagram**: Mermaid.js diagram generated from the active config.

## Usage

1. Training starts automatically; adjust **Kecepatan** or click **Jeda**.
2. Click **Test** to open a result modal and run all evaluations automatically:
   5-seed generalization, then 20-seed stress test, with live progress and
   results shown directly inside the modal.
3. Summary stays in **Laporan Riset**. Open **Pengaturan & Ekspor** for seed,
   difficulty, restart, loading the saved brain, CSV export, and Markdown report.

## How it works

Each bird senses six inputs: distance to the closest pipe, top/bottom gap edges,
its vertical position, vertical velocity, and offset from the gap center. The
two outputs choose glide or flap (`action[1] > action[0]`).

Scores are simulation frames survived (about 70 frames ≈ 1 pipe). Pipes passed
are tracked per bird by ID. The verified all-time record only updates when a
completed generation sets a new best, and the best brain is auto-saved at that
point.

The **Test** button evaluates the current best brain headlessly using a local
seeded RNG (training state is untouched). A seed passes when the bird survives
the full frame target.

## Quick metric guide

- **Generation**: one training round of the 100-bird population.
- **Best / Median**: top and middle frame scores of the population.
- **All-time best**: verified record from completed generations; a live score
  above it is shown in the UI but only becomes official when the generation
  ends.
- **Diversity**: mean genome distance to the best bird; falling values mean the
  population is becoming more similar.
- **Mutation**: adaptive per-weight mutation probability and Gaussian strength.
- **Pass count**: seeds where the bird survives the full evaluation target;
  low unseen-seed scores indicate overfitting to the training seed.

## Configuration (`config.js`)

| Parameter | Default |
|---|---|
| Canvas | `1120 × 630` |
| Population / network | `100` birds, `6 → 12 → 2` |
| Elitism | `0.1` |
| Mutation rate / strength | `0.05–0.35` (start `0.1`) / `0.25–0.9` (start `0.5`) |
| Difficulty presets (gap / speed / interval) | Normal `120/5.5/80`, Sulit `95/6.5/70`, Ekstrem `82/8/58`, Ekstrem+ `78/8.5/55` |
| Pipe width | `80` |
| Gravity / lift | `0.9` / `-12` |
| Generalization eval | seeds `9001–9005`, `8000` frames |
| Stress test | seeds `10001–10020`, `20000` frames |
| Brain storage key | `flappyhorse_best_brain_v1` |

The architecture diagram and report read from this same `GAME_CONFIG`.

## Project structure

```text
index.html        Layout, styles, script loading
config.js         Central GAME_CONFIG (game, GA, evaluation, presets)
sketch.js         p5 loop, controls, background/sky, rendering
bird.js           Bird physics, sensing, pegasus rendering, pipe tracking
pipe.js           Pipe spawning, collision, glossy rendering
ga.js             Selection, fitness, mutation adaptation, generation stats
chart.js          GA + diversity canvas charts, tooltip, CSV export
research.js       Seeds, difficulty, brain storage, evaluation/stress test, report
architecture.js   Mermaid NN diagram generator
assets.js         Embedded sprites (file:// friendly)
nn/               Matrix math + minimal neural network
libraries/        Vendored p5.js, Bootstrap CSS, Mermaid.js
graphics/         Sprite source images incl. custom pegasus.svg
```

## Notes

- Fully client-side; no backend or automated test suite.
- Chart history and report stats live in memory and reset on reload; only the
  saved brain persists in `localStorage`.
- UI copy is in Indonesian (technical terms like Seed, Brain, CSV, NN kept).
- `package.json` still has original upstream metadata and an optional ESLint
  script.
