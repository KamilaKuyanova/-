// Экраны, кнопки, управление, рекорды

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const $ = id => document.getElementById(id);

let lang = localStorage.getItem('lang') || 'ru';
let levelStartScore = 0;
let toastTimer = null;

function t(key) {
  return TEXT[lang][key] || TEXT.ru[key] || key;
}

function applyLang() {
  document.querySelectorAll('[data-t]').forEach(el => {
    el.textContent = t(el.dataset.t);
  });
  document.querySelectorAll('[data-lang]').forEach(b => {
    b.classList.toggle('active', b.dataset.lang === lang);
  });
  $('nameInput').placeholder = t('yourName');
  document.title = t('title');
  document.documentElement.lang = lang;
  resize();
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(el => {
    el.classList.toggle('hidden', el.id !== id);
  });
}

function showHint(text) {
  $('hint').textContent = text || '';
  $('hint').classList.toggle('hidden', !text);
}

function showToast(text, ms) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms || 1500);
}

function releaseKeys() {
  for (const k in keys) keys[k] = false;
  document.querySelectorAll('#pad button').forEach(b => b.classList.remove('down'));
}


function begin(n) {
  levelStartScore = score;
  releaseKeys();
  startLevel(n);
  showHint(null);
  showScreen(null);
  playMusic('level');
}

function newGame() {
  score = 0;
  begin(0);
}

function onLevelDone() {
  const bonus = state.hearts * 100;
  score += bonus;
  showHint(null);

  if (state.n === LEVELS.length - 1) {
    onGameOver(true);
    return;
  }
  $('ldText').textContent = `${t('bonus')}: +${bonus}  ·  ${t('secrets')}: ${state.eggs}/3  ·  ${t('score')}: ${score}`;
  showScreen('levelDone');
}

function onGameOver(win) {
  sfx(win ? 'win' : 'lose');
  playMusic('menu');
  showHint(null);
  $('end').dataset.win = win ? '1' : '';
  $('endTitle').textContent = t(win ? 'win' : 'lose');
  $('endScore').textContent = t('score') + ': ' + score;
  $('saveRow').classList.remove('hidden');
  showScreen('end');
}

function setPause(on) {
  if (!state || state.over) return;
  state.paused = on;
  releaseKeys();
  showScreen(on ? 'pause' : null);
}


function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem('nc_records')) || [];
  } catch (e) {
    return [];
  }
}

function saveRecord(name, pts) {
  const list = loadRecords();
  list.push({ name, pts });
  list.sort((a, b) => b.pts - a.pts);
  localStorage.setItem('nc_records', JSON.stringify(list.slice(0, 8)));
}

function showRecords() {
  const list = loadRecords();
  const ol = $('recList');
  ol.innerHTML = '';
  if (!list.length) {
    const li = document.createElement('li');
    li.textContent = t('noRecords');
    ol.appendChild(li);
  }
  for (const r of list) {
    const li = document.createElement('li');
    li.textContent = r.name + ' — ' + r.pts;
    ol.appendChild(li);
  }
  showScreen('records');
}


function updateHud() {
  if (!state) return;
  $('hudLevel').textContent = (state.n + 1) + '. ' + t(state.lvl.name);
  $('hudHearts').textContent = '❤'.repeat(Math.max(state.hearts, 0)) + '♡'.repeat(Math.max(3 - state.hearts, 0));
  $('hudSnow').textContent = state.snow + '/' + SNOW_MAX;
  $('hudEggs').textContent = state.eggs + '/3';
  $('hudScore').textContent = score;
}

// внутри канвас всегда 768x480, на экране растягиваем под окно
function resize() {
  const free = window.innerHeight - $('hud').offsetHeight - $('bottom').offsetHeight - 4;
  const k = Math.min(window.innerWidth / W, free / H);
  cv.style.width = Math.floor(W * k) + 'px';
  cv.style.height = Math.floor(H * k) + 'px';
  $('app').style.width = Math.floor(W * k) + 'px';
}


// нажатие и отпускание действия - общее для клавиатуры и тач-кнопок
function press(name, down) {
  if (down && !keys[name] && state && !state.paused && !state.over) {
    if (name === 'jump') state.player.jumpBuf = 0.15;
    if (name === 'throw') throwBall();
    if (name === 'build') buildBlock();
  }
  keys[name] = down;
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
  KeyX: 'throw', KeyJ: 'throw',
  KeyC: 'build', KeyK: 'build',
};

document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state && !state.over) setPause(!state.paused);
    return;
  }
  const action = KEYMAP[e.code];
  if (!action) return;
  e.preventDefault();
  press(action, true);
});

document.addEventListener('keyup', e => {
  const action = KEYMAP[e.code];
  if (action) press(action, false);
});

window.addEventListener('blur', releaseKeys);

document.querySelectorAll('#pad button').forEach(b => {
  const name = b.dataset.key;
  const up = () => {
    press(name, false);
    b.classList.remove('down');
  };
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    press(name, true);
    b.classList.add('down');
  });
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('contextmenu', e => e.preventDefault());
});


document.querySelectorAll('[data-lang]').forEach(b => {
  b.onclick = () => {
    lang = b.dataset.lang;
    localStorage.setItem('lang', lang);
    applyLang();
  };
});
document.querySelectorAll('.mute').forEach(b => {
  b.onclick = () => {
    toggleMute();
    updateMuteIcons();
  };
});
document.querySelectorAll('.toMenu').forEach(b => {
  b.onclick = () => {
    if (state) state.over = true;
    showHint(null);
    showScreen('menu');
    playMusic('menu');
  };
});

// браузер не даёт играть звук до первого клика, поэтому музыку меню включаем по нему
document.addEventListener('pointerdown', () => {
  if (!musicScene) playMusic('menu');
}, { once: true });

function updateMuteIcons() {
  document.querySelectorAll('.mute').forEach(b => {
    b.textContent = muted ? '🔇' : '🔊';
  });
}

$('intro').onclick = () => {
  showScreen('menu');
  playMusic('menu');
};

$('btnPlay').onclick = newGame;
$('btnRecords').onclick = showRecords;
$('btnBack').onclick = () => showScreen('menu');
$('btnPause').onclick = () => setPause(true);
$('btnResume').onclick = () => setPause(false);

$('btnRestart').onclick = () => {
  score = levelStartScore;
  begin(state.n);
};

$('btnNext').onclick = () => begin(state.n + 1);

$('btnAgain').onclick = () => {
  if ($('end').dataset.win) {
    newGame();
  } else {
    score = levelStartScore;
    begin(state.n);
  }
};

$('btnSave').onclick = () => {
  const name = $('nameInput').value.trim() || '???';
  saveRecord(name, score);
  $('saveRow').classList.add('hidden');
  showRecords();
};


let last = performance.now();

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.033);
  last = now;

  if (state && !state.paused && !state.over) update(dt);
  if (state) draw();
  else {
    ctx.fillStyle = '#0b1a33';
    ctx.fillRect(0, 0, W, H);
  }
  updateHud();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
applyLang();
updateMuteIcons();
requestAnimationFrame(frame);
