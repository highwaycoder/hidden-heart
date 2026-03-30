// — Soundscape Engine (Web Audio API) —
// Breathing ambient pads with sparse melodic notes.
// The pad swells and recedes in long tidal cycles with genuine silence between.

let ctx = null;
let masterGain = null;
let padGain = null;     // separate gain for pad (tidal breathing)
let melodyGain = null;  // separate gain for melody (plays through silence)
let activeVoices = [];
let melodyInterval = null;
let tidalTimeout = null;

const CROSSFADE_TIME = 3;
const MASTER_VOLUME = 0.12;

// Tidal breathing: pad swells up, holds, recedes to a whisper, lingers, repeats
const TIDAL = {
  swellIn:  10,   // seconds to fade pad in
  hold:     8,    // seconds at full
  swellOut: 10,   // seconds to fade pad down
  restMin:  2,    // minimum time at low ebb
  restMax:  5,    // maximum time at low ebb
  floor:    0.08  // never fully silent — a ghost of the pad lingers
};

const moods = {
  living: {
    padFreqs: [130.81, 164.81, 196.00, 293.66, 392.00],
    melodyPool: [523.25, 587.33, 659.25, 783.99, 1046.50],
    melodyRate: 5,
    gain: 0.9,
    detuneSpread: 6
  },
  kitchen: {
    padFreqs: [146.83, 185.00, 220.00, 293.66, 369.99],
    melodyPool: [587.33, 659.25, 739.99, 880.00],
    melodyRate: 6,
    gain: 0.85,
    detuneSpread: 7
  },
  stairs: {
    padFreqs: [130.81, 196.00, 261.63, 392.00],
    melodyPool: [523.25, 783.99, 1046.50],
    melodyRate: 7,
    gain: 0.7,
    detuneSpread: 5
  },
  bathroom: {
    padFreqs: [110.00, 164.81, 196.00, 261.63, 329.63],
    melodyPool: [440.00, 523.25, 659.25, 783.99],
    melodyRate: 5,
    gain: 0.75,
    detuneSpread: 8
  },
  bedroom: {
    padFreqs: [130.81, 164.81, 196.00, 247.00, 329.63, 392.00],
    melodyPool: [523.25, 659.25, 783.99, 987.77, 1046.50],
    melodyRate: 4,
    gain: 1.0,
    detuneSpread: 6
  }
};

function initAudio() {
  if (ctx) return;

  ctx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = ctx.createGain();
  masterGain.gain.value = MASTER_VOLUME;
  masterGain.connect(ctx.destination);

  // Pad and melody on separate gain buses
  padGain = ctx.createGain();
  padGain.gain.value = 0;
  padGain.connect(masterGain);

  melodyGain = ctx.createGain();
  melodyGain.gain.value = 1;
  melodyGain.connect(masterGain);
}

function createVoices(moodName) {
  const mood = moods[moodName];
  if (!mood || !ctx) return null;

  const voiceGain = ctx.createGain();
  voiceGain.gain.value = mood.gain;
  voiceGain.connect(padGain);

  const oscillators = [];
  const lfoNodes = [];

  mood.padFreqs.forEach(freq => {
    for (let d = -1; d <= 1; d += 2) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = d * mood.detuneSpread * (0.5 + Math.random() * 0.5);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 800 + Math.random() * 200;
      filter.Q.value = 0.3;

      // Per-voice LFO for micro-breathing (shimmer)
      const breathGain = ctx.createGain();
      breathGain.gain.value = 0.6;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.05 + Math.random() * 0.12;

      const lfoAmp = ctx.createGain();
      lfoAmp.gain.value = 0.4;

      lfo.connect(lfoAmp);
      lfoAmp.connect(breathGain.gain);
      lfo.start();

      osc.connect(filter);
      filter.connect(breathGain);
      breathGain.connect(voiceGain);
      osc.start();

      oscillators.push(osc);
      lfoNodes.push(lfo);
    }
  });

  return { name: moodName, voiceGain, oscillators, lfoNodes };
}

// Tidal cycle: swell in → hold → swell out → rest → repeat
function startTidalCycle() {
  stopTidalCycle();

  function cycle() {
    if (!ctx || !padGain) return;
    const now = ctx.currentTime;

    // Swell in
    padGain.gain.cancelScheduledValues(now);
    padGain.gain.setValueAtTime(padGain.gain.value, now);
    padGain.gain.linearRampToValueAtTime(1.0, now + TIDAL.swellIn);

    // Hold, then recede to floor (never fully silent)
    const outStart = TIDAL.swellIn + TIDAL.hold;
    padGain.gain.linearRampToValueAtTime(TIDAL.floor, now + outStart + TIDAL.swellOut);

    // Schedule next cycle after rest
    const totalDuration = outStart + TIDAL.swellOut;
    const rest = TIDAL.restMin + Math.random() * (TIDAL.restMax - TIDAL.restMin);

    tidalTimeout = setTimeout(cycle, (totalDuration + rest) * 1000);
  }

  cycle();
}

function stopTidalCycle() {
  if (tidalTimeout) {
    clearTimeout(tidalTimeout);
    tidalTimeout = null;
  }
}

// Play a single soft melody note (routes through melodyGain, not padGain)
function playMelodyNote(pool) {
  if (!ctx || !melodyGain) return;

  const freq = pool[Math.floor(Math.random() * pool.length)];

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  osc.detune.value = (Math.random() - 0.5) * 10;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1200;
  filter.Q.value = 0.5;

  const noteGain = ctx.createGain();
  const now = ctx.currentTime;
  noteGain.gain.setValueAtTime(0, now);
  noteGain.gain.linearRampToValueAtTime(0.3, now + 0.8);
  noteGain.gain.exponentialRampToValueAtTime(0.001, now + 4.5);

  osc.connect(filter);
  filter.connect(noteGain);
  noteGain.connect(melodyGain);

  osc.start(now);
  osc.stop(now + 5);
}

function startMelody(moodName) {
  stopMelody();

  const mood = moods[moodName];
  if (!mood) return;

  function scheduleNext() {
    const jitter = mood.melodyRate * (0.6 + Math.random() * 0.8);
    melodyInterval = setTimeout(() => {
      playMelodyNote(mood.melodyPool);
      scheduleNext();
    }, jitter * 1000);
  }

  melodyInterval = setTimeout(() => {
    playMelodyNote(mood.melodyPool);
    scheduleNext();
  }, 2000);
}

function stopMelody() {
  if (melodyInterval) {
    clearTimeout(melodyInterval);
    melodyInterval = null;
  }
}

function setMood(moodName) {
  if (!ctx || !moods[moodName]) return;

  if (activeVoices.length === 1 && activeVoices[0].name === moodName) return;

  const now = ctx.currentTime;

  // Fade out old voices
  activeVoices.forEach(voice => {
    voice.voiceGain.gain.cancelScheduledValues(now);
    voice.voiceGain.gain.setValueAtTime(voice.voiceGain.gain.value, now);
    voice.voiceGain.gain.linearRampToValueAtTime(0, now + CROSSFADE_TIME);

    const ref = voice;
    setTimeout(() => {
      ref.oscillators.forEach(o => o.stop());
      ref.lfoNodes.forEach(o => o.stop());
    }, CROSSFADE_TIME * 1000 + 200);
  });

  // Create new voices (they connect to padGain which handles the tidal envelope)
  const newVoice = createVoices(moodName);
  if (!newVoice) return;

  activeVoices = [newVoice];

  // Restart tidal cycle for the new mood
  startTidalCycle();
  startMelody(moodName);
}

function fadeOutAudio(duration) {
  if (!ctx || !masterGain) return;
  stopMelody();
  stopTidalCycle();
  const now = ctx.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(masterGain.gain.value, now);
  masterGain.gain.linearRampToValueAtTime(0, now + duration);
}
