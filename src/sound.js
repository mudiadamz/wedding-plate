'use strict';
// Sound, all made here with Web Audio: no sound files. A dangdut song (kendang, bass, electone, guitar, suling) that turns koplo and speeds up as the
// party goes on, and a sound for each thing that happens. It starts with the first tap on Main (browsers allow sound only after a
// tap), and can be turned off; that choice is kept.
const Sound = (() => {
  const KEY = 'piring-kondangan.sound';
  let audio = null, master = null, musicBus = null, musicFilter = null, sfxBus = null, noiseBuffer = null;
  let muted = false;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch { /* then it is on */ }

  let reverb = null;
  // The buses on a context: the music through a filter (muffled under the beam) and a room, the sounds dry.
  function build(context) {
    audio = context;
    master = audio.createGain(); master.gain.value = .7; master.connect(audio.destination);
    musicFilter = audio.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.frequency.value = 16000;
    musicBus = audio.createGain(); musicBus.gain.value = .34; musicBus.connect(musicFilter); musicFilter.connect(master);
    // a small hall: a second of noise that fades, so the kendang and the suling sound like a stage, not a phone
    reverb = audio.createConvolver();
    const length = Math.floor(audio.sampleRate * 1.3), room = audio.createBuffer(2, length, audio.sampleRate);
    for (let side = 0; side < 2; side++) {
      const d = room.getChannelData(side);
      for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
    }
    reverb.buffer = room;
    const wet = audio.createGain(); wet.gain.value = .22; musicFilter.connect(reverb); reverb.connect(wet); wet.connect(master);
    sfxBus = audio.createGain(); sfxBus.gain.value = .8; sfxBus.connect(master);
    noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  function ensure() {
    if (audio || muted) return !!audio;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    try { build(new Context()); } catch { audio = null; return false; }
    return true;
  }
  // Called inside a tap: a phone lets sound start only there.
  function unlock() { if (!muted && ensure() && audio.state !== 'running') audio.resume().catch(() => {}); }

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

  // ----- the song: a dangdut, then koplo -----
  // 16 steps a bar. Kendang: D = dhut (deep, its pitch bends), T = tak (slap), k = ketipung (light), d = a low dhut, . = rest.
  const GROOVE = { dangdut: 'T..dD.k.T..dD.kk', koplo: 'D.kT.kD.kT.D.kTk', fill: 'TkTkDdDdTkTkDDDD', intro: 'D.......D...T.kk' };
  const Am = [57, 60, 64], Dm = [62, 65, 69], E = [64, 68, 71], G = [55, 59, 62], F = [53, 57, 60];
  // The song, bar by bar: [chord, groove, who plays the tune]. After the last bar it goes round from REPEAT_FROM.
  const SONG = [
    [Am, 'intro', 'suling'], [E, 'intro', 'suling'],
    [Am, 'dangdut', 'gitar'], [Am, 'dangdut', 'gitar'], [Dm, 'dangdut', 'gitar'], [E, 'dangdut', 'gitar'],
    [F, 'dangdut', 'suling'], [G, 'dangdut', 'suling'], [E, 'dangdut', 'suling'], [E, 'fill', null],
    [Am, 'koplo', 'reff'], [Dm, 'koplo', 'reff'], [G, 'koplo', 'reff'], [E, 'koplo', 'reff'],
    [Am, 'koplo', 'reff2'], [Dm, 'koplo', 'reff2'], [E, 'koplo', 'reff2'], [Am, 'fill', null],
  ];
  const REPEAT_FROM = 2;
  // Tunes: [step, midi note, steps long] for each bar a part plays, one after another. A harmonic minor, with its G sharp.
  const TUNES = {
    suling: [
      [[0, 81, 3], [3, 80, 1], [4, 81, 2], [6, 83, 2], [8, 84, 4], [12, 83, 2], [14, 81, 2]],
      [[0, 80, 4], [4, 77, 2], [6, 76, 2], [8, 74, 2], [10, 76, 6]],
      [[0, 77, 2], [2, 76, 1], [3, 77, 1], [4, 79, 4], [8, 77, 2], [10, 76, 2], [12, 74, 4]],
      [[0, 79, 2], [2, 77, 1], [3, 79, 1], [4, 81, 4], [8, 79, 2], [10, 77, 2], [12, 76, 4]],
      [[0, 80, 2], [2, 81, 1], [3, 80, 1], [4, 77, 2], [6, 76, 2], [8, 74, 2], [10, 72, 2], [12, 71, 4]],
    ],
    gitar: [
      [[0, 69, 1], [1, 71, 1], [2, 72, 2], [4, 71, 1], [5, 72, 1], [6, 74, 2], [8, 76, 3], [11, 74, 1], [12, 72, 2], [14, 71, 2]],
      [[0, 69, 2], [2, 72, 1], [3, 71, 1], [4, 69, 2], [6, 68, 2], [8, 69, 6], [14, 64, 2]],
      [[0, 74, 1], [1, 76, 1], [2, 77, 2], [4, 76, 1], [5, 77, 1], [6, 74, 2], [8, 72, 2], [10, 74, 2], [12, 77, 4]],
      [[0, 76, 2], [2, 74, 1], [3, 72, 1], [4, 71, 2], [6, 72, 2], [8, 68, 2], [10, 71, 2], [12, 64, 4]],
    ],
    reff: [
      [[0, 76, 2], [2, 76, 1], [3, 77, 1], [4, 76, 2], [6, 74, 2], [8, 72, 2], [10, 74, 1], [11, 72, 1], [12, 69, 4]],
      [[0, 74, 2], [2, 74, 1], [3, 76, 1], [4, 77, 2], [6, 76, 2], [8, 74, 2], [10, 72, 2], [12, 74, 4]],
      [[0, 71, 2], [2, 72, 1], [3, 74, 1], [4, 79, 4], [8, 77, 2], [10, 76, 2], [12, 74, 4]],
      [[0, 76, 2], [2, 77, 1], [3, 76, 1], [4, 74, 2], [6, 72, 2], [8, 71, 4], [12, 68, 4]],
    ],
    reff2: [
      [[0, 81, 2], [2, 81, 1], [3, 83, 1], [4, 84, 2], [6, 83, 2], [8, 81, 2], [10, 80, 1], [11, 81, 1], [12, 76, 4]],
      [[0, 77, 2], [2, 77, 1], [3, 79, 1], [4, 81, 2], [6, 79, 2], [8, 77, 2], [10, 76, 2], [12, 74, 4]],
      [[0, 76, 2], [2, 77, 1], [3, 80, 1], [4, 83, 4], [8, 81, 2], [10, 80, 2], [12, 76, 4]],
      [[0, 81, 4], [4, 80, 2], [6, 77, 2], [8, 76, 2], [10, 74, 2], [12, 69, 4]],
    ],
  };
  const BASS = [[0, 0], [3, 0], [6, 7], [8, 0], [11, 7], [14, 12]];     // [step, semitones over the root]

  // The kendang: a skin whose pitch drops after the hit, and for dhut, bends up again as the hand presses it.
  function kendang(at, hit) {
    if (hit === 'D' || hit === 'd') {
      const low = hit === 'd', t = audio.currentTime + at, osc = audio.createOscillator(), amp = audio.createGain();
      osc.frequency.setValueAtTime(low ? 120 : 160, t); osc.frequency.exponentialRampToValueAtTime(low ? 70 : 82, t + .06);
      osc.frequency.exponentialRampToValueAtTime(low ? 84 : 104, t + .2); // the bend: "dhuuut"
      amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(low ? .7 : .95, t + .004); amp.gain.exponentialRampToValueAtTime(.001, t + .32);
      osc.connect(amp); amp.connect(musicBus); osc.start(t); osc.stop(t + .36);
      noise({ at, decay: .025, gain: .22, freq: 500, bus: musicBus });
    } else if (hit === 'T') {
      noise({ at, decay: .09, gain: .6, freq: 2300, q: 1.2, bus: musicBus });
      tone({ at, freq: 410, to: 330, decay: .07, gain: .28, bus: musicBus });
    } else if (hit === 'k') tone({ at, freq: 560, to: 470, decay: .1, gain: .24, bus: musicBus });
  }
  // The dangdut guitar: a bright string picked hard, its tone closing fast as it rings; picked twice on long notes.
  function pluck(at, freq, seconds, gain = .32) {
    const t = audio.currentTime + at, out = audio.createGain(), tone_ = audio.createBiquadFilter();
    tone_.type = 'lowpass'; tone_.Q.value = 4;
    tone_.frequency.setValueAtTime(Math.min(9000, freq * 9), t); tone_.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.6), t + .18);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(gain, t + .003);
    out.gain.exponentialRampToValueAtTime(gain * .35, t + .12); out.gain.exponentialRampToValueAtTime(.0005, t + Math.max(.15, seconds) + .12);
    for (const [type, k, level] of [['sawtooth', 1, 1], ['square', 2.003, .25]]) {
      const osc = audio.createOscillator(), mix = audio.createGain();
      osc.type = type; osc.frequency.value = freq * k; mix.gain.value = level;
      osc.connect(mix); mix.connect(tone_); osc.start(t); osc.stop(t + Math.max(.15, seconds) + .15);
    }
    tone_.connect(out); out.connect(musicBus);
  }
  // The suling: a soft flute that slides up into its note, with breath and a slow vibrato.
  function suling(at, n, seconds, gain = .17) {
    const f = midi(n), t = audio.currentTime + at, osc = audio.createOscillator(), amp = audio.createGain();
    const lfo = audio.createOscillator(), depth = audio.createGain();
    osc.frequency.setValueAtTime(f * .94, t); osc.frequency.exponentialRampToValueAtTime(f, t + .07); // the slide into the note
    lfo.frequency.value = 5.2; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(f * .014, t + Math.min(.3, seconds));
    lfo.connect(depth); depth.connect(osc.frequency);
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(gain, t + .05); amp.gain.setValueAtTime(gain, t + Math.max(.05, seconds - .08));
    amp.gain.exponentialRampToValueAtTime(.0005, t + seconds + .06);
    osc.connect(amp); amp.connect(musicBus); osc.start(t); lfo.start(t); osc.stop(t + seconds + .1); lfo.stop(t + seconds + .1);
    tone({ at, freq: f * 2, type: 'sine', attack: .06, decay: seconds * .8, gain: gain * .12, bus: musicBus });
    noise({ at, decay: Math.min(.25, seconds), gain: gain * .35, freq: f * 2, q: 6, bus: musicBus });
  }
  // The electone: two saws a little apart, through a soft filter.
  function organ(at, chord, seconds) {
    for (const n of chord) for (const detune of [-.004, .004]) {
      tone({ at, freq: midi(n) * (1 + detune), type: 'sawtooth', attack: .01, decay: seconds, gain: .022, bus: musicBus, filter: { freq: 1500 } });
    }
  }

  let playing = false, timer = null, nextAt = 0, step = 0, bar = 0, bpm = 116;
  const tuneBars = {}; // which bar of its tune each part has reached
  function scheduleStep(t) {
    const at = t - audio.currentTime, s = step % 16, sixteenth = 60 / bpm / 4;
    const [chord, groove, part] = SONG[bar], hit = GROOVE[groove][s];
    if (hit !== '.') kendang(at, hit);
    if (groove !== 'intro' && s % 4 === 2) noise({ at, decay: .05, gain: .12, type: 'highpass', freq: 7000, bus: musicBus }); // tamborin
    if (groove !== 'intro' && groove !== 'fill') {
      for (const [when, up] of BASS) if (when === s) tone({ at, freq: midi(chord[0] - 24 + up), type: 'triangle', decay: sixteenth * 2.4, gain: .6, bus: musicBus, filter: { freq: 520 } });
      if (s % 4 === 2) organ(at, chord, sixteenth * 1.5);
    } else if (s === 0) organ(at, chord, sixteenth * 14);
    if (part && TUNES[part]) {
      if (s === 0) tuneBars[part] = (tuneBars[part] === undefined ? -1 : tuneBars[part]) + 1;
      const bars = TUNES[part], notes = bars[tuneBars[part] % bars.length];
      for (const [when, n, length] of notes) {
        if (when !== s) continue;
        const seconds = sixteenth * length;
        if (part === 'suling') suling(at, n, seconds * 1.1);
        else {
          pluck(at, midi(n), seconds, part === 'gitar' ? .3 : .26);
          if (length >= 2) pluck(at + sixteenth, midi(n), seconds - sixteenth, .16); // the dangdut double pick
          if (part !== 'gitar') suling(at, n + 12, seconds, .07);                    // in the reff the suling plays along, high
        }
      }
    }
  }
  function pump() {
    while (nextAt < audio.currentTime + .14) {
      scheduleStep(nextAt);
      nextAt += 60 / bpm / 4;
      step++; if (step % 16 === 0) bar = bar + 1 < SONG.length ? bar + 1 : REPEAT_FROM;
    }
  }
  function startMusic() {
    if (!ensure() || playing) return;
    playing = true; step = 0; bar = 0; for (const part in tuneBars) delete tuneBars[part]; nextAt = audio.currentTime + .08;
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
      if (['kerupuk', 'mendoan', 'lumpia'].includes(kind)) { // crisp
        for (let i = 0; i < 3; i++) noise({ at: i * .025, decay: .04, gain: .32, freq: 2600 + i * 500, q: 2 }); return; }
      tone({ freq: kind === 'nasi' ? 150 : 190, to: 80, decay: .12, gain: .5 });
      noise({ decay: .05, gain: .18, freq: 700 });
      if (kind === 'sate') tone({ freq: 1100, type: 'square', decay: .03, gain: .05, filter: { freq: 2500 } });
      if (['bakso', 'escampur', 'dawet'].includes(kind)) { tone({ freq: 1760, decay: .28, gain: .07 }); tone({ freq: 2640, decay: .2, gain: .04 }); }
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
    challenge() { // somebody wants to play: a gong, then a call that goes up twice
      tone({ freq: 196, to: 185, decay: .9, gain: .3 }); tone({ freq: 392, decay: .5, gain: .1 });
      [0, .34].forEach(at => [76, 81, 88].forEach((n, i) => tone({ at: at + i * .09, freq: midi(n), type: 'triangle', decay: .28, gain: .24 })));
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

  // The song alone, made without a speaker: for listening to it as a file, and for the tests. Gives an AudioBuffer.
  async function render(seconds = 40, rate = 44100) {
    const before = { audio, master, musicBus, musicFilter, sfxBus, noiseBuffer, reverb, step, bar, bpm };
    const offline = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
    build(offline);
    step = 0; bar = 0; for (const part in tuneBars) delete tuneBars[part];
    for (let t = .05; t < seconds - .5; t += 60 / bpm / 4) {
      bpm = 116 + 22 * Math.min(1, t / 60);
      scheduleStep(t); step++; if (step % 16 === 0) bar = bar + 1 < SONG.length ? bar + 1 : REPEAT_FROM;
    }
    try { return await offline.startRendering(); } finally { ({ audio, master, musicBus, musicFilter, sfxBus, noiseBuffer, reverb, step, bar, bpm } = before); }
  }

  return { unlock, play, render, SONG, startMusic, stopMusic, setPace, setMuted, pause, resume, get muted() { return muted; } };
})();
