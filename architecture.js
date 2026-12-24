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
    '  subgraph INPUT["INPUT LAYER · ' + c.inputNodes + ' SENSORS"]',
    '    direction LR',
    '    I0["x1 · jarak ke pipa<br/>(closest.x - bird.x) / width"]',
    '    I1["x2 · tepi atas celah<br/>gapTop / height"]',
    '    I2["x3 · tepi bawah celah<br/>gapBottom / height"]',
    '    I3["x4 · posisi burung<br/>bird.y / height"]',
    '    I4["x5 · kecepatan<br/>velocity / 12"]',
    '    I5["x6 · offset ke tengah celah<br/>(bird.y - gapCenter) / (height/2)"]',
    '  end',
    '  H["HIDDEN LAYER<br/>' + c.hiddenNodes + ' neuron · sigmoid<br/>' +
      weightIh + ' bobot input→hidden + ' + biasH + ' bias"]',
    '  subgraph OUTPUT["OUTPUT LAYER · ' + c.outputNodes + ' NEURONS"]',
    '    direction LR',
    '    O0["action[0]<br/>tidak flap"]',
    '    O1["action[1]<br/>flap / naik"]',
    '  end',
    '  DEC{"argmax?<br/>action[1] &gt; action[0]"}',
    '  FLAP["FLAP<br/>velocity += lift (' + c.lift + ')"]',
    '  FALL["GLIDE<br/>velocity += gravity (' + c.gravity + ')"]',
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
    '  class FLAP,FALL output;',
    '  style INPUT fill:#f8fbff,stroke:#dbe7f7,stroke-width:1px,color:#5b6675;',
    '  style OUTPUT fill:#f6fdf9,stroke:#d4efe1,stroke-width:1px,color:#5b6675;'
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
      info.totalParams + ' parameter';
  }
  let breakdown = document.getElementById('nnBreakdown');
  if (breakdown) {
    breakdown.innerHTML =
      '<div class="nn-note"><strong>Input (' + GAME_CONFIG.inputNodes + ')</strong><br>' +
      '6 fitur sensor: jarak pipa, tepi atas &amp; bawah celah, posisi y burung, ' +
      'kecepatan, dan offset dari titik tengah celah.</div>' +
      '<div class="nn-note"><strong>Hidden (' + GAME_CONFIG.hiddenNodes + ')</strong><br>' +
      'Aktivasi sigmoid · ' + info.weightIh + ' bobot + ' + info.biasH +
      ' bias · menghasilkan representasi internal dari kondisi permainan.</div>' +
      '<div class="nn-note"><strong>Output (' + GAME_CONFIG.outputNodes + ')</strong><br>' +
      'Aktivasi sigmoid · ' + info.weightHo + ' bobot + ' + info.biasO +
      ' bias · keputusan flap jika <code>action[1] &gt; action[0]</code>.</div>';
  }
  if (typeof mermaid === 'undefined') {
    container.textContent = 'Mermaid.js gagal dimuat dari libraries/mermaid.min.js';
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
        padding: 14,
        nodeSpacing: 26,
        rankSpacing: 34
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
      container.textContent = 'Gagal merender diagram arsitektur NN.';
    });
  } catch (error) {
    console.error('Mermaid init error', error);
    container.textContent = 'Gagal memuat diagram arsitektur NN.';
  }
}
