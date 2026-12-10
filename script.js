
const STREAM_URL =
"https://stream-node1.rri.co.id/streaming/13/9113/rrimatarampro1.mp3";

const audio = document.getElementById("radio");
const statusText = document.getElementById("status");

let ctx;
let source;
let filters = [];
let bassFilter, midFilter, trebleFilter;
let masterGain, analyser;
let initialized = false;
let muted = false;
let previousVolume = 60;
let animationStarted = false;

const frequencies = [
  60, 120, 250, 500, 1000,
  2000, 4000, 8000, 12000, 16000
];

const labels = [
  "60", "120", "250", "500", "1k",
  "2k", "4k", "8k", "12k", "16k"
];

const presets = {
  flat: [0,0,0,0,0,0,0,0,0,0],
  speech: [-3,-2,-1,1,2,3,3,2,1,0],
  warm: [2,2,1,0,0,0,-1,-1,-2,-2],
  clear: [-2,-1,0,1,2,2,3,3,2,1]
};

const eqArea = document.getElementById("equalizer");

// Membuat 10 band equalizer
function createEqualizer() {
  frequencies.forEach((freq, i) => {
    const div = document.createElement("div");
    div.className = "band";

    div.innerHTML = `
      <input type="range"
        min="-12" max="12" value="0"
        step="1" id="eq${i}">
      <div>${labels[i]}</div>
      <strong id="eqValue${i}">0 dB</strong>
    `;

    eqArea.appendChild(div);

    document.getElementById("eq" + i)
      .addEventListener("input", e => {
        const value = Number(e.target.value);
        setBand(i, value);
        document.getElementById("preset").value = "custom";
      });
  });
}

function setBand(i, value) {
  if (filters[i]) {
    filters[i].gain.value = value;
  }

  document.getElementById("eq" + i).value = value;
  document.getElementById("eqValue" + i).textContent =
    value + " dB";
}

// Membuat jalur audio satu kali
function initializeAudio() {
  if (initialized) return;

  const AudioContextClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) {
    throw new Error("Browser tidak mendukung Web Audio API");
  }

  // Pastikan CORS diatur sebelum sumber audio dibuat
  audio.crossOrigin = "anonymous";
  audio.src = STREAM_URL;

  ctx = new AudioContextClass();

  source = ctx.createMediaElementSource(audio);

  // Tone control
  bassFilter = ctx.createBiquadFilter();
  bassFilter.type = "lowshelf";
  bassFilter.frequency.value = 120;

  midFilter = ctx.createBiquadFilter();
  midFilter.type = "peaking";
  midFilter.frequency.value = 1000;
  midFilter.Q.value = 0.7;

  trebleFilter = ctx.createBiquadFilter();
  trebleFilter.type = "highshelf";
  trebleFilter.frequency.value = 8000;

  source.connect(bassFilter);
  bassFilter.connect(midFilter);
  midFilter.connect(trebleFilter);

  let previous = trebleFilter;

  // Equalizer 10 band
  frequencies.forEach((freq, i) => {
    const filter = ctx.createBiquadFilter();

    filter.frequency.value = freq;
    filter.type =
      i === 0 ? "lowshelf" :
      i === 9 ? "highshelf" : "peaking";

    filter.Q.value = 1;
    filter.gain.value = 0;

    previous.connect(filter);
    previous = filter;

    filters.push(filter);
  });

  masterGain = ctx.createGain();
  masterGain.gain.value = 0.6;

  analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.8;

  previous.connect(masterGain);
  masterGain.connect(analyser);
  analyser.connect(ctx.destination);

  initialized = true;
}

// Putar radio
async function playRadio() {
  statusText.textContent = "Menghubungkan ke RRI...";

  try {
    initializeAudio();

    await ctx.resume();

    await audio.play();

    statusText.textContent =
      "Radio aktif • Equalizer siap digunakan";

    document.getElementById("playBtn").textContent =
      "⏸ JEDA RADIO";

    drawSpectrum();

  } catch (error) {
    console.error("Radio error:", error);

    statusText.textContent =
      "Gagal memutar. Periksa koneksi, stream, dan izin CORS.";

    document.getElementById("playBtn").textContent =
      "▶ COBA PUTAR LAGI";
  }
}

// Jeda radio
function pauseRadio() {
  audio.pause();

  document.getElementById("playBtn").textContent =
    "▶ LANJUTKAN RADIO";

  statusText.textContent = "Radio dijeda";
}

// Berhenti
function stopRadio() {
  audio.pause();
  audio.currentTime = 0;

  document.getElementById("playBtn").textContent =
    "▶ PUTAR RADIO";

  statusText.textContent = "Radio dihentikan";
}

document.getElementById("playBtn").onclick = () => {
  if (!audio.paused) {
    pauseRadio();
  } else {
    playRadio();
  }
};

document.getElementById("stopBtn").onclick = stopRadio;

// Volume
document.getElementById("volume").oninput = e => {
  const value = Number(e.target.value);

  document.getElementById("volumeValue").textContent =
    value + "%";

  if (value > 0) previousVolume = value;

  if (masterGain && !muted) {
    masterGain.gain.setTargetAtTime(
      value / 100, ctx.currentTime, 0.02
    );
  }
};

// Mute
document.getElementById("muteBtn").onclick = () => {
  muted = !muted;

  if (!masterGain) {
    statusText.textContent =
      "Putar radio terlebih dahulu untuk mengaktifkan mute.";
    muted = false;
    return;
  }

  masterGain.gain.setTargetAtTime(
    muted ? 0 : Number(
      document.getElementById("volume").value
    ) / 100,
    ctx.currentTime,
    0.02
  );

  document.getElementById("muteBtn").textContent =
    muted ? "UNMUTE" : "MUTE";
};

// Preset
function applyPreset(name) {
  if (!presets[name]) return;

  presets[name].forEach((value, i) => {
    setBand(i, value);
  });
}

document.getElementById("preset").onchange = e => {
  applyPreset(e.target.value);
};

// Reset equalizer
document.getElementById("resetBtn").onclick = () => {
  applyPreset("flat");

  ["bass", "mid", "treble"].forEach(id => {
    document.getElementById(id).value = 0;
    document.getElementById(id + "Value").textContent =
      "0 dB";
  });

  if (bassFilter) bassFilter.gain.value = 0;
  if (midFilter) midFilter.gain.value = 0;
  if (trebleFilter) trebleFilter.gain.value = 0;

  document.getElementById("preset").value = "flat";
};

// Tone control
function updateTone(id, filter, output) {
  const value = Number(
    document.getElementById(id).value
  );

  document.getElementById(output).textContent =
    value + " dB";

  if (filter) filter.gain.value = value;
}

document.getElementById("bass").oninput = () => {
  updateTone("bass", bassFilter, "bassValue");
};

document.getElementById("mid").oninput = () => {
  updateTone("mid", midFilter, "midValue");
};

document.getElementById("treble").oninput = () => {
  updateTone("treble", trebleFilter, "trebleValue");
};

// Spectrum analyzer
function drawSpectrum() {
  if (!analyser || animationStarted) return;

  animationStarted = true;

  const canvas = document.getElementById("spectrum");
  const canvasCtx = canvas.getContext("2d");
  const data = new Uint8Array(analyser.frequencyBinCount);

  function render() {
    requestAnimationFrame(render);

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;

    if (
      canvas.width !== Math.round(width * dpr) ||
      canvas.height !== Math.round(height * dpr)
    ) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    canvasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    analyser.getByteFrequencyData(data);

    canvasCtx.clearRect(0, 0, width, height);

    const bars = 32;
    const gap = 3;
    const barWidth = (width - gap * (bars - 1)) / bars;

    for (let i = 0; i < bars; i++) {
      const index = Math.floor(
        i * data.length / bars
      );

      const value = data[index] / 255;
      const barHeight = value * (height - 5);

      canvasCtx.fillStyle = "#51e4a0";

      canvasCtx.fillRect(
        i * (barWidth + gap),
        height - barHeight,
        barWidth,
        barHeight
      );
    }
  }

  render();
}

// Pesan error
audio.addEventListener("error", () => {
  statusText.textContent =
    "Stream RRI gagal diakses. Periksa alamat siaran atau koneksi.";
});

createEqualizer();
                      
