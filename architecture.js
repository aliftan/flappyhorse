// Mermaid.js diagram of the neural network architecture, generated from
// GAME_CONFIG so it always matches the live experiment configuration.

function getNNArchitectureSource() {
  let c = GAME_CONFIG;
  let weightIh = c.inputNodes * c.hiddenNodes;
  let weightHo = c.hiddenNodes * c.outputNodes;
  let biasH = c.hiddenNodes;
  let biasO = c.outputNodes;
  let lines = [
    'flowchart TB',
    '  I0["x1 · jarak pipa"]',
    '  I1["x2 · tepi atas"]',
    '  I2["x3 · tepi bawah"]',
    '  I3["x4 · posisi y"]',
    '  I4["x5 · kecepatan"]',
    '  I5["x6 · offset tengah"]',
    '  H["HIDDEN · ' + c.hiddenNodes + ' neuron · sigmoid<br/>' +
      weightIh + ' bobot + ' + biasH + ' bias"]',
    '  O0["OUTPUT 0 · diam"]',
    '  O1["OUTPUT 1 · flap"]',
    '  DEC(["action[1] &gt; action[0]?"])',
    '  FLAP["FLAP · lift (' + c.lift + ')"]',
    '  FALL["MELUNCUR · gravity (' + c.gravity + ')"]',
    '  I0 --> H',
    '  I1 --> H',
    '  I2 --> H',
    '  I3 --> H',
    '  I4 --> H',
    '  I5 --> H',
    '  H --> O0',
    '  H --> O1',
    '  O0 --> DEC',
    '  O1 --> DEC',
    '  DEC -- "ya" --> FLAP',
    '  DEC -- "tidak" --> FALL',
    '  classDef input fill:#eef5ff,stroke:#2f7df6,stroke-width:1.5px,color:#1d3557;',
    '  classDef hidden fill:#f3efff,stroke:#8b5cf6,stroke-width:1.6px,color:#3b2a6b;',
    '  classDef output fill:#eafaf2,stroke:#22a06b,stroke-width:1.5px,color:#14532d;',
    '  classDef decision fill:#fff7e6,stroke:#f08a24,stroke-width:1.5px,color:#7a4a00;',
    '  class I0,I1,I2,I3,I4,I5 input;',
    '  class H hidden;',
    '  class O0,O1 output;',
    '  class DEC decision;',
    '  class FLAP,FALL output;'
  ];
  let totalParams = weightIh + weightHo + biasH + biasO;
  return {
    source: lines.join('\n'),
    totalParams: totalParams,
    weightIh: weightIh,
    weightHo: weightHo,
    biasH: biasH,
    biasO: biasO
  };
}

function initNNArchitecture() {
  let container = document.getElementById('nnArchitecture');
  if (!container) {
    return;
  }
  let info = getNNArchitectureSource();
  let badge = document.getElementById('nnParams');
  if (badge) {
    badge.textContent = GAME_CONFIG.inputNodes + ' → ' +
      GAME_CONFIG.hiddenNodes + ' → ' + GAME_CONFIG.outputNodes + ' · ' +
      info.totalParams + ' param';
  }
  let breakdown = document.getElementById('nnBreakdown');
  if (breakdown) {
    breakdown.innerHTML =
      '<div class="nn-note"><strong>Input (' + GAME_CONFIG.inputNodes + ')</strong><br>' +
      'Jarak pipa, tepi celah, posisi y, kecepatan, offset tengah.</div>' +
      '<div class="nn-note"><strong>Hidden (' + GAME_CONFIG.hiddenNodes + ')</strong><br>' +
      'Sigmoid · ' + info.weightIh + ' bobot + ' + info.biasH + ' bias.</div>' +
      '<div class="nn-note"><strong>Output (' + GAME_CONFIG.outputNodes + ')</strong><br>' +
      'Sigmoid · ' + info.weightHo + ' bobot + ' + info.biasO +
      ' bias · flap jika <code>action[1] &gt; action[0]</code>.</div>';
  }
  if (typeof mermaid === 'undefined') {
    container.textContent = 'Mermaid gagal dimuat.';
    return;
  }
  try {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      securityLevel: 'loose',
      flowchart: {
        curve: 'basis',
        useMaxWidth: true,
        htmlLabels: true,
        padding: 12,
        nodeSpacing: 14,
        rankSpacing: 20
      },
      themeVariables: {
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontSize: '13px',
        primaryColor: '#eef5ff',
        primaryTextColor: '#243247',
        primaryBorderColor: '#93b8f5',
        lineColor: '#8a9bb0'
      }
    });
    mermaid.render('nnArchSvg', info.source).then((result) => {
      container.innerHTML = result.svg;
    }).catch((error) => {
      console.error('Mermaid render error', error);
      container.textContent = 'Gagal merender diagram NN.';
    });
  } catch (error) {
    console.error('Mermaid init error', error);
    container.textContent = 'Gagal memuat diagram NN.';
  }
}
