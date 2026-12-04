// Звуки пока генерируем сами. Когда будут файлы - прописать их сюда,
// тогда вместо писка будет играть файл
const SOUND_FILES = {
  // music: 'sound/music.mp3',
  // collect: 'sound/collect.wav',
};

let actx = null;
let muted = localStorage.getItem('muted') === '1';
let noiseBuf = null;
let musicTimer = null;
let musicAudio = null;

function audio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  return actx;
}

function beep(freq, dur, type, vol, to) {
  const ac = audio();
  const o = ac.createOscillator();
  const g = ac.createGain();
  const now = ac.currentTime;
  o.type = type || 'square';
  o.frequency.setValueAtTime(freq, now);
  if (to) o.frequency.exponentialRampToValueAtTime(to, now + dur);
  g.gain.setValueAtTime(vol || 0.08, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  o.connect(g).connect(ac.destination);
  o.start(now);
  o.stop(now + dur + 0.02);
}

function noise(dur, vol, freq) {
  const ac = audio();
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  const now = ac.currentTime;
  src.buffer = noiseBuf;
  f.type = 'lowpass';
  f.frequency.value = freq || 1500;
  g.gain.setValueAtTime(vol || 0.1, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(now);
  src.stop(now + dur);
}

const later = (fn, ms) => setTimeout(fn, ms);
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

function arp(notes, type, vol, gap) {
  notes.forEach((n, i) => later(() => beep(midi(n), 0.2, type, vol), i * gap));
}

const SFX = {
  collect()   { noise(0.15, 0.15, 2500); beep(700, 0.08, 'triangle', 0.08); },
  nut()       { beep(1200, 0.06, 'square', 0.04); later(() => beep(1600, 0.08, 'square', 0.04), 50); },
  egg()       { arp([79, 83, 86, 91], 'triangle', 0.08, 80); },
  jump()      { beep(300, 0.15, 'square', 0.04, 600); },
  build()     { noise(0.12, 0.15); beep(300, 0.12, 'sine', 0.1, 500); },
  throw()     { noise(0.1, 0.1, 3000); },
  squeak()    { beep(1800, 0.08, 'square', 0.04, 2600); },
  hurt()      { beep(300, 0.3, 'sawtooth', 0.08, 90); },
  melt()      { beep(600, 0.3, 'sine', 0.06, 200); },
  nope()      { beep(160, 0.12, 'square', 0.05); },
  checkpoint(){ arp([67, 72], 'triangle', 0.08, 100); },
  wave()      { arp([55, 54, 55, 51], 'sawtooth', 0.06, 150); },
  bossHit()   { noise(0.15, 0.2, 800); beep(200, 0.15, 'square', 0.06, 120); },
  win()       { arp([72, 76, 79, 84], 'triangle', 0.1, 120); },
  lose()      { arp([67, 64, 60, 55], 'sawtooth', 0.06, 180); },
  kingDown()  { noise(0.5, 0.2, 600); arp([60, 64, 67, 72, 76], 'triangle', 0.1, 100); },
};

function sfx(name) {
  if (muted) return;
  if (SOUND_FILES[name]) {
    const a = new Audio(SOUND_FILES[name]);
    a.volume = 0.6;
    a.play().catch(() => {});
    return;
  }
  if (SFX[name]) SFX[name]();
}

// простенькая мелодия в ми миноре, потом заменим на нормальную музыку
const TUNE = [76, 0, 79, 76, 74, 0, 71, 0, 72, 0, 76, 72, 71, 0, 67, 0,
              69, 0, 72, 69, 67, 0, 64, 0, 66, 0, 71, 0, 67, 0, 0, 0];
const BASS = [40, 36, 45, 47];

function startMusic() {
  audio().resume();
  if (SOUND_FILES.music) {
    if (!musicAudio) {
      musicAudio = new Audio(SOUND_FILES.music);
      musicAudio.loop = true;
      musicAudio.volume = 0.4;
    }
    musicAudio.muted = muted;
    musicAudio.play().catch(() => {});
    return;
  }
  if (musicTimer) return;
  let step = 0;
  musicTimer = setInterval(() => {
    if (!muted) {
      const n = TUNE[step % TUNE.length];
      if (n) beep(midi(n), 0.35, 'sine', 0.04);
      if (step % 8 === 0) beep(midi(BASS[(step / 8 | 0) % BASS.length]), 1.5, 'triangle', 0.05);
    }
    step++;
  }, 200);
}

function toggleMute() {
  muted = !muted;
  localStorage.setItem('muted', muted ? '1' : '0');
  if (musicAudio) musicAudio.muted = muted;
}
