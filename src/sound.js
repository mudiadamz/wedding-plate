'use strict';
// Sound, all made here with Web Audio: no sound files. A dangdut koplo beat (kendang, bass, organ, suling) that speeds up as the
// party goes on, and a sound for each thing that happens. It starts with the first tap on Main (browsers allow sound only after a
// tap), and can be turned off; that choice is kept.
const Sound = (() => {
  const KEY = 'piring-kondangan.sound';
  let audio = null, master = null, musicBus = null, musicFilter = null, sfxBus = null, noiseBuffer = null;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch { /* then it is on */ }

  function ensure() {
    if (audio || muted) return !!audio;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    try { audio = new Context(); } catch { return false; }
    master = audio.createGain(); master.gain.value = .7; master.connect(audio.destination);
    musicFilter = audio.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.frequency.value = 16000;
    musicBus = audio.createGain(); musicBus.gain.value = .34; musicBus.connect(musicFilter); musicFilter.connect(master);
    sfxBus = audio.createGain(); sfxBus.gain.value = .8; sfxBus.connect(master);
    noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return true;
  }
  // Called inside a tap: a phone lets sound start only there.
  function unlock() { if (ensure() && audio.state !== 'running') audio.resume().catch(() => {}); }

  // ----- building blocks -----
  function tone({ at = 0, freq = 440, to = null, type = 'sine', attack = .005, decay = .2, gain = .3, bus = sfxBus, filter = null, vibrato = 0 }) {
    const t = audio.currentTime + at, osc = audio.createOscillator(), amp = audio.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + decay);
    if (vibrato) {
      const lfo = audio.createOscillator(), depth = audio.createGain();
      lfo.frequency.value = 5.6; depth.gain.value = freq * vibrato; lfo.connect(depth); depth.connect(osc.frequency);
      lfo.start(t); lfo.stop(t + attack + decay + .05);
    }
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(gain, t + attack);
    amp.gain.exponentialRampToValueAtTime(.0005, t + attack + decay);
    let node = osc;
    if (filter) { const f = audio.createBiquadFilter(); f.type = filter.type || 'lowpass'; f.frequency.value = filter.freq; f.Q.value = filter.q || 1; osc.connect(f); node = f; }
    node.connect(amp); amp.connect(bus);
    osc.start(t); osc.stop(t + attack + decay + .05);
  }
  function noise({ at = 0, decay = .1, gain = .3, type = 'bandpass', freq = 2000, q = 1, to = null, bus = sfxBus }) {
    const t = audio.currentTime + at, src = audio.createBufferSource(), f = audio.createBiquadFilter(), amp = audio.createGain();
    src.buffer = noiseBuffer; src.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + decay);
    amp.gain.setValueAtTime(gain, t); amp.gain.exponentialRampToValueAtTime(.0005, t + decay);
    src.connect(f); f.connect(amp); amp.connect(bus);
    src.start(t, Math.random()); src.stop(t + decay + .05);
  }
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  // ----- the koplo loop -----
  // 16 steps a bar. Kendang: D = dhut (deep), T = tak (slap), k = ketipung (light), h = the tambourine on the offbeats.
  const KENDANG = 'D.kT.kD.kT.D.kTk';
  const CHORDS = [[57, 60, 64], [57, 60, 64], [62, 65, 69], [64, 68, 71]]; // Am Am Dm E, the dangdut minor
  const BASS = [[0, 0], [3, 0], [6, 7], [8, 0], [11, 7], [14, 12]];     // [step, semitones over the root]
  const SULING = [ // [step, midi note, steps long], one bar each, A harmonic minor
    [[0, 76, 2], [2, 77, 1], [3, 76, 1], [4, 74, 2], [6, 72, 2], [8, 71, 2], [10, 72, 2], [12, 69, 4]],
    [[0, 72, 2], [2, 74, 1], [3, 76, 1], [4, 77, 2], [6, 76, 2], [8, 74, 2], [10, 72, 1], [11, 71, 1], [12, 72, 4]],
    [[0, 77, 2], [2, 76, 1], [3, 74, 1], [4, 77, 2], [6, 81, 2], [8, 77, 2], [10, 76, 1], [11, 74, 1], [12, 72, 4]],
    [[0, 80, 2], [2, 81, 1], [3, 80, 1], [4, 77, 2], [6, 76, 2], [8, 74, 2], [10, 72, 1], [11, 71, 1], [12, 68, 4]],
  ];
  let playing = false, timer = null, nextAt = 0, step = 0, bar = 0, bpm = 116, melodyFrom = 2;
  function scheduleStep(t) {
    const at = t - audio.currentTime, s = step % 16, sixteenth = 60 / bpm / 4;
    const hit = KENDANG[s];
    if (hit === 'D') { tone({ at, freq: 150, to: 62, decay: .22, gain: .9, bus: musicBus }); noise({ at, decay: .03, gain: .25, freq: 400, bus: musicBus }); }
    if (hit === 'T') { noise({ at, decay: .07, gain: .55, freq: 1900, q: 1.4, bus: musicBus }); tone({ at, freq: 360, to: 300, decay: .06, gain: .25, bus: musicBus }); }
    if (hit === 'k') tone({ at, freq: 520, to: 430, decay: .08, gain: .22, bus: musicBus });
    if (s % 4 === 2) noise({ at, decay: .05, gain: .13, type: 'highpass', freq: 7000, bus: musicBus }); // tambourine
    const chord = CHORDS[bar % 4];
    for (const [when, up] of BASS) if (when === s) tone({ at, freq: midi(chord[0] - 24 + up), type: 'triangle', decay: sixteenth * 2.2, gain: .55, bus: musicBus, filter: { freq: 600 } });
    if (s === 2 || s === 6 || s === 10 || s === 14) for (const n of chord) tone({ at, freq: midi(n), type: 'square', decay: sixteenth * 1.4, gain: .045, bus: musicBus, filter: { freq: 1700 } });
    if (bar >= melodyFrom) for (const [when, n, length] of SULING[bar % 4]) {
      if (when === s) tone({ at, freq: midi(n), type: 'sine', attack: .03, decay: sixteenth * length * 1.1, gain: .16, bus: musicBus, vibrato: .012 });
    }
  }
  function pump() {
    while (nextAt < audio.currentTime + .14) {
      scheduleStep(nextAt);
      nextAt += 60 / bpm / 4;
      step++; if (step % 16 === 0) bar++;
    }
  }
  function startMusic() {
    if (!ensure() || playing) return;
    playing = true; step = 0; bar = 0; nextAt = audio.currentTime + .08;
    musicFilter.frequency.cancelScheduledValues(audio.currentTime); musicFilter.frequency.value = 16000;
    timer = setInterval(pump, 25);
  }
  function stopMusic() { playing = false; clearInterval(timer); timer = null; }
  // The party speeds up: 116 beats a minute at the start, 138 at the end. Under the camera's beam the music goes muffled.
  function setPace(seconds, muffled) {
    bpm = 116 + 22 * Math.min(1, seconds / 60);
    if (!audio) return;
    const want = muffled ? 700 : 16000;
    if (Math.abs(musicFilter.frequency.value - want) > 10) musicFilter.frequency.setTargetAtTime(want, audio.currentTime, .06);
  }

  // ----- what happens -----
  const PENTATONIC = [0, 3, 5, 7, 10]; // A minor pentatonic
  const SOUNDS = {
    land({ kind }) {
      if (kind === 'kerupuk') { for (let i = 0; i < 3; i++) noise({ at: i * .025, decay: .04, gain: .32, freq: 2600 + i * 500, q: 2 }); return; }
      tone({ freq: kind === 'nasi' ? 150 : 190, to: 80, decay: .12, gain: .5 });
      noise({ decay: .05, gain: .18, freq: 700 });
      if (kind === 'sate') tone({ freq: 1100, type: 'square', decay: .03, gain: .05, filter: { freq: 2500 } });
      if (kind === 'bakso' || kind === 'zuppa') { tone({ freq: 1760, decay: .28, gain: .07 }); tone({ freq: 2640, decay: .2, gain: .04 }); }
    },
    streak({ n }) { // each Pas! in a row a note higher
      const k = n - 1, note = 69 + PENTATONIC[k % 5] + 12 * Math.min(2, Math.floor(k / 5));
      tone({ freq: midi(note), type: 'triangle', decay: .35, gain: .22 }); tone({ freq: midi(note + 12), decay: .25, gain: .08 });
    },
    golden() { [81, 85, 88, 93].forEach((n, i) => tone({ at: i * .055, freq: midi(n), type: 'triangle', decay: .3, gain: .16 })); noise({ decay: .4, gain: .06, type: 'highpass', freq: 9000 }); },
    empty() { tone({ freq: 420, to: 180, type: 'triangle', decay: .16, gain: .16 }); },
    lost() { // it slides off; a cat is glad
      tone({ freq: 900, to: 220, type: 'sine', decay: .35, gain: .14 });
      const meow = { at: .32, freq: 520, type: 'sawtooth', attack: .04, decay: .36, gain: .07, filter: { type: 'bandpass', freq: 900, q: 3 } };
      tone(meow); tone({ ...meow, freq: 700, to: 430, decay: .3, gain: .05, at: .36 });
    },
    warning() { tone({ freq: 1320, type: 'square', decay: .05, gain: .06, filter: { freq: 3000 } }); tone({ at: .12, freq: 1320, type: 'square', decay: .05, gain: .06, filter: { freq: 3000 } }); },
    caught() { // the shutter: cekrek
      noise({ decay: .03, gain: .7, type: 'highpass', freq: 2500 }); noise({ at: .07, decay: .05, gain: .6, type: 'highpass', freq: 1800 });
      tone({ at: .02, freq: 220, to: 110, type: 'sawtooth', decay: .25, gain: .08, filter: { freq: 900 } });
    },
    safe() { tone({ freq: midi(76), type: 'triangle', decay: .18, gain: .12 }); tone({ at: .09, freq: midi(81), type: 'triangle', decay: .3, gain: .12 }); },
    height() { // suit suit! the guests whistle
      tone({ freq: 1500, to: 2300, decay: .14, gain: .1 }); tone({ at: .2, freq: 1500, to: 2600, decay: .26, gain: .11, vibrato: .01 });
    },
    spill() { // BRUKK, and plates and bowls on the floor
      tone({ freq: 120, to: 40, decay: .5, gain: .9 }); noise({ decay: .7, gain: .5, type: 'lowpass', freq: 3000, to: 200 });
      for (let i = 0; i < 9; i++) tone({ at: .08 + Math.random() * .6, freq: 1800 + Math.random() * 2600, decay: .15 + Math.random() * .2, gain: .05 + Math.random() * .05 });
    },
    end() { [[57, 60, 64], [62, 65, 69], [64, 68, 71], [57, 60, 64, 69]].forEach((chord, i) => chord.forEach(n => tone({ at: i * .16, freq: midi(n), type: 'square', decay: i === 3 ? .7 : .14, gain: .04, filter: { freq: 1800 } }))); },
    best() { [69, 73, 76, 81, 85].forEach((n, i) => tone({ at: i * .08, freq: midi(n), type: 'triangle', decay: .4, gain: .15 })); },
  };
  function play(name, data = {}) {
    if (muted || !audio || audio.state !== 'running') return;
    try { SOUNDS[name](data); } catch (error) { console.info('No sound:', error); }
  }

  function setMuted(off) {
    muted = off;
    try { localStorage.setItem(KEY, off ? 'off' : 'on'); } catch { /* kept while the page is open */ }
    if (off) { stopMusic(); if (audio) audio.suspend().catch(() => {}); } else unlock();
  }
  function pause() { if (audio) audio.suspend().catch(() => {}); }
  function resume() { if (audio && !muted) audio.resume().catch(() => {}); }

  return { unlock, play, startMusic, stopMusic, setPace, setMuted, pause, resume, get muted() { return muted; } };
})();
