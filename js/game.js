// Логика: физика, Щелкунчик, мыши, снег

const TILE = 40;
const ROWS = 12;
const W = 768;
const H = 480;

const GRAVITY = 1800;
const JUMP = 640;
const RUN = 210;
const SNOW_MAX = 10;
const DRIFT_SNOW = 5;
const BLOCK_COST = 2;
const HEAT_RANGE = TILE * 1.6;

let state = null;
let score = 0;
const keys = { left: false, right: false, jump: false, throw: false, build: false };

function startLevel(n) {
  const lvl = LEVELS[n];
  const grid = lvl.map.map(row => row.split(''));

  const s = {
    n, lvl, grid,
    cols: grid[0].length,
    player: null,
    king: null,
    tree: null,
    mice: [], balls: [], items: [], drifts: [], heat: [], signs: [], checkpoints: [],
    blocks: new Map(),
    texts: [], puffs: [], flakes: [], hills: [], houses: [],
    snow: 3,
    hearts: 3,
    eggs: 0,
    camX: 0,
    sign: null,
    winTimer: 0,
    paused: false,
    over: false,
    time: 0,
  };

  let egg = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < s.cols; c++) {
      const ch = grid[r][c];
      if (ch === '.' || ch === '#' || ch === '=' || ch === 'i') continue;
      grid[r][c] = '.';
      const x = c * TILE, y = r * TILE;

      if (ch === 'P') s.player = makePlayer(x, y);
      else if (ch === 's') s.drifts.push({ x: x + 20, y: y + 40, full: true, timer: 0 });
      else if (ch === 'p') s.heat.push({ x: x + 20, y: y + 20, kind: 'stove' });
      else if (ch === 'f') s.heat.push({ x: x + 20, y: y + 20, kind: 'fire' });
      else if (ch === 'n') s.items.push({ type: 'nut', x: x + 20, y: y + 20 });
      else if (ch === 'e') s.items.push({ type: 'egg', key: lvl.eggs[egg++], x: x + 20, y: y + 20 });
      else if (ch === 'c') s.checkpoints.push({ x: x + 20, y: y + 40, on: false });
      else if (ch === 'm') s.mice.push(makeMouse('mouse', x, y));
      else if (ch === 't') s.mice.push(makeMouse('torch', x, y));
      else if (ch === 'K') {
        s.king = makeKing(x, y);
        s.mice.push(s.king);
      }
      else if (ch === 'T') s.tree = { x: x + 20, y: y + 40 };
      else if (ch >= '1' && ch <= '9') s.signs.push({ x: x + 20, y: y + 40, key: 'h' + ch });
    }
  }
  s.spawn = { x: s.player.x, y: s.player.y };

  // фон: терриконы и дома, двигаются медленнее камеры
  for (let i = 0; i < 14; i++) s.hills.push({ x: i * 260 + Math.random() * 80, w: 160 + Math.random() * 120, h: 90 + Math.random() * 70 });
  for (let i = 0; i < 40; i++) s.houses.push({ x: i * 110 + Math.random() * 30, w: 50 + Math.random() * 40, h: 60 + Math.random() * 80, seed: Math.random() * 100 });
  for (let i = 0; i < 70; i++) s.flakes.push({ x: Math.random() * W, y: Math.random() * H, v: 20 + Math.random() * 40, r: 1 + Math.random() * 2 });

  state = s;
}

function makePlayer(x, y) {
  return { x: x + 7, y: y + 4, w: 26, h: 36, vx: 0, vy: 0, face: 1, onGround: false, ground: '.',
           inv: 0, coyote: 0, jumpBuf: 0, throwCd: 0, anim: 0 };
}

function makeMouse(type, x, y) {
  return { type, x: x + 6, y: y + 20, w: 28, h: 20, vx: 0, vy: 0, dir: -1, hp: 1,
           speed: type === 'torch' ? 50 : 65, wob: Math.random() * 6 };
}

function makeKing(x, y) {
  return { type: 'king', x, y: y - 16, w: 56, h: 56, vx: 0, vy: 0, dir: -1, hp: 10, maxHp: 10,
           speed: 70, jumpT: 2, spawnT: 4, inv: 0, awake: false, wob: 0 };
}


function tile(c, r) {
  if (c < 0 || c >= state.cols) return '#';
  if (r < 0 || r >= ROWS) return '.';
  return state.grid[r][c];
}

function solid(c, r) {
  const ch = tile(c, r);
  return ch === '#' || ch === '=' || ch === 'i' || state.blocks.has(c + ',' + r);
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function addText(x, y, text, color) {
  state.texts.push({ x, y, text, color: color || '#fff', life: 1 });
}

function puff(x, y, n) {
  for (let i = 0; i < (n || 8); i++) {
    state.puffs.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 160, life: 0.5 + Math.random() * 0.3 });
  }
}

// движение с проверкой стен, сначала по x, потом по y
function moveBody(b, dt) {
  b.hitWall = false;
  b.x += b.vx * dt;
  const top = Math.floor(b.y / TILE);
  const bottom = Math.floor((b.y + b.h - 1) / TILE);

  if (b.vx > 0) {
    const c = Math.floor((b.x + b.w) / TILE);
    for (let r = top; r <= bottom; r++) {
      if (solid(c, r)) {
        b.x = c * TILE - b.w - 0.01;
        b.vx = 0;
        b.hitWall = true;
        break;
      }
    }
  } else if (b.vx < 0) {
    const c = Math.floor(b.x / TILE);
    for (let r = top; r <= bottom; r++) {
      if (solid(c, r)) {
        b.x = (c + 1) * TILE;
        b.vx = 0;
        b.hitWall = true;
        break;
      }
    }
  }

  b.vy = Math.min(b.vy + GRAVITY * dt, 900);
  b.y += b.vy * dt;
  b.onGround = false;
  const left = Math.floor(b.x / TILE);
  const right = Math.floor((b.x + b.w - 0.01) / TILE);

  if (b.vy > 0) {
    const r = Math.floor((b.y + b.h) / TILE);
    for (let c = left; c <= right; c++) {
      if (solid(c, r)) {
        b.y = r * TILE - b.h;
        b.vy = 0;
        b.onGround = true;
        b.ground = tile(c, r);
        break;
      }
    }
  } else if (b.vy < 0) {
    const r = Math.floor(b.y / TILE);
    for (let c = left; c <= right; c++) {
      if (solid(c, r)) {
        b.y = (r + 1) * TILE;
        b.vy = 0;
        break;
      }
    }
  }
}


function update(dt) {
  const s = state;
  s.time += dt;

  updatePlayer(dt);
  if (s.over) return;
  updateMice(dt);
  updateBalls(dt);
  updateWorld(dt);

  const p = s.player;
  const target = p.x + p.w / 2 - W / 2 + p.face * 60;
  s.camX += (target - s.camX) * Math.min(1, dt * 5);
  s.camX = Math.max(0, Math.min(s.camX, s.cols * TILE - W));

  s.mice = s.mice.filter(m => m.hp > 0);

  if (s.winTimer > 0) {
    s.winTimer -= dt;
    if (s.winTimer <= 0) finishLevel();
  }
}

function updatePlayer(dt) {
  const s = state;
  const p = s.player;

  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (dir) p.face = dir;

  // на льду разгон и торможение медленные - скользим
  const ice = p.onGround && p.ground === 'i';
  const accel = ice ? 350 : p.onGround ? 2200 : 1300;
  const target = dir * RUN * (ice ? 1.3 : 1);
  if (p.vx < target) p.vx = Math.min(p.vx + accel * dt, target);
  else if (p.vx > target) p.vx = Math.max(p.vx - accel * dt, target);

  p.coyote = p.onGround ? 0.1 : p.coyote - dt;
  p.jumpBuf -= dt;
  if (p.jumpBuf > 0 && p.coyote > 0) {
    p.vy = -JUMP;
    p.jumpBuf = 0;
    p.coyote = 0;
    sfx('jump');
  }
  // отпустил кнопку - прыжок ниже
  if (!keys.jump && p.vy < -250) p.vy += GRAVITY * dt;

  moveBody(p, dt);
  p.anim += Math.abs(p.vx) * dt;
  p.inv -= dt;
  p.throwCd -= dt;

  if (p.y > H + 60) fall();
}

function hurtPlayer(dir) {
  const s = state;
  const p = s.player;
  if (p.inv > 0 || s.winTimer > 0) return;
  s.hearts--;
  p.inv = 1.5;
  p.vy = -350;
  p.vx = dir * 250;
  sfx('hurt');
  if (s.hearts <= 0) gameOver();
}

function fall() {
  const s = state;
  const p = s.player;
  s.hearts--;
  sfx('hurt');
  if (s.hearts <= 0) {
    gameOver();
    return;
  }
  p.x = s.spawn.x;
  p.y = s.spawn.y;
  p.vx = p.vy = 0;
  p.inv = 1.5;
}

function gameOver() {
  state.over = true;
  onGameOver(false);
}

function finishLevel() {
  state.over = true;
  onLevelDone();
}


function throwBall() {
  const s = state;
  if (!s || s.paused || s.over) return;
  const p = s.player;
  if (p.throwCd > 0) return;
  if (s.snow < 1) {
    showToast(t('noSnow'));
    sfx('nope');
    return;
  }
  s.snow -= 1;
  p.throwCd = 0.3;
  const r = 7;
  s.balls.push({
    x: p.x + p.w / 2 + p.face * 12 - r, y: p.y + 8, w: r * 2, h: r * 2, r,
    vx: p.face * 330 + p.vx * 0.3, vy: -160, life: 2.6, spin: 0, kills: 0,
  });
  sfx('throw');
}

// блок ставится перед героем: сначала пробуем заткнуть яму, потом ступенька
function buildBlock() {
  const s = state;
  if (!s || s.paused || s.over) return;
  const p = s.player;
  if (s.snow < BLOCK_COST) {
    showToast(t('noSnow'));
    sfx('nope');
    return;
  }

  const c = Math.floor((p.x + p.w / 2) / TILE) + p.face;
  const foot = Math.floor((p.y + p.h - 1) / TILE);
  let r = -1;
  if (foot + 1 < ROWS && !solid(c, foot + 1)) r = foot + 1;
  else if (!solid(c, foot)) r = foot;

  const box = { x: c * TILE, y: r * TILE, w: TILE, h: TILE };
  if (r < 0 || overlap(box, p) || s.mice.some(m => overlap(box, m))) {
    showToast(t('cantBuild'));
    sfx('nope');
    return;
  }

  s.blocks.set(c + ',' + r, { c, r, x: c * TILE + 20, y: r * TILE + 20, hp: 3, melting: false });
  s.snow -= BLOCK_COST;
  puff(c * TILE + 20, r * TILE + 20, 5);
  sfx('build');
}


function updateMice(dt) {
  const s = state;
  const p = s.player;

  for (const m of s.mice) {
    if (m.hp <= 0) continue;
    if (m.type === 'king') {
      updateKing(m, dt);
    } else if (Math.abs(m.x - p.x) < W) {
      const ice = m.onGround && m.ground === 'i';
      m.vx = m.dir * m.speed * (ice ? 1.5 : 1);
      moveBody(m, dt);
      if (m.hitWall) {
        m.dir = -m.dir;
      } else if (m.onGround && !ice) {
        // не падаем с края. На льду не успевают затормозить
        const fc = Math.floor((m.dir > 0 ? m.x + m.w + 2 : m.x - 2) / TILE);
        const fr = Math.floor((m.y + m.h + 4) / TILE);
        if (!solid(fc, fr)) m.dir = -m.dir;
      }
      if (m.y > H + 50) m.hp = 0;
    }

    if (m.hp > 0 && overlap(p, m)) {
      const stomp = p.vy > 0 && p.y + p.h - m.y < 20;
      if (stomp) {
        hitMouse(m);
        p.vy = -420;
      } else {
        hurtPlayer(m.x + m.w / 2 < p.x + p.w / 2 ? 1 : -1);
      }
    }
  }
}

function updateKing(k, dt) {
  const s = state;
  const p = s.player;
  if (!k.awake) {
    if (p.x < k.x - 13 * TILE) return;
    k.awake = true;
    showToast(t('kingComes'), 2500);
    sfx('wave');
    playMusic('boss');
  }

  k.inv -= dt;
  k.jumpT -= dt;
  k.spawnT -= dt;
  const angry = k.hp <= k.maxHp / 2;

  k.vx = k.dir * k.speed * (angry ? 1.4 : 1);
  if (k.onGround && k.jumpT <= 0) {
    k.vy = -560;
    k.jumpT = 2 + Math.random() * 2;
  }
  moveBody(k, dt);

  const arena = s.lvl.arena * TILE;
  if (k.x < arena) {
    k.x = arena;
    k.dir = 1;
  } else if (k.hitWall) {
    k.dir = -k.dir;
  } else if (k.onGround && Math.random() < dt * 0.6) {
    k.dir = p.x < k.x ? -1 : 1;
  }

  if (k.spawnT <= 0) {
    k.spawnT = angry ? 4 : 6;
    if (s.mice.length < 6) {
      const m = makeMouse('mouse', k.x + 14, k.y + 16);
      m.dir = p.x < k.x ? -1 : 1;
      s.mice.push(m);
    }
  }
}

function hitMouse(m) {
  const s = state;
  if (m.type === 'king') {
    if (m.inv > 0) return;
    m.hp--;
    m.inv = 0.7;
    sfx('bossHit');
    puff(m.x + m.w / 2, m.y + 10, 10);
    if (m.hp <= 0) {
      score += 1000;
      addText(m.x + m.w / 2, m.y, '+1000', '#ffe27a');
      sfx('kingDown');
      s.winTimer = 2;
      for (const other of s.mice) other.hp = 0;
    }
    return;
  }
  m.hp = 0;
  score += 50;
  addText(m.x + m.w / 2, m.y, '+50', '#ffe27a');
  puff(m.x + m.w / 2, m.y + 10, 6);
  sfx('squeak');
}

// ком катится по земле и растёт, на льду не тормозит
function updateBalls(dt) {
  const s = state;
  for (const b of s.balls) {
    if (b.onGround) {
      b.r = Math.min(b.r + 9 * dt, 16);
      if (b.ground !== 'i') b.vx *= 1 - 0.5 * dt;
      const cx = b.x + b.w / 2, by = b.y + b.h;
      b.w = b.h = Math.round(b.r * 2);
      b.x = cx - b.w / 2;
      b.y = by - b.h;
    }
    moveBody(b, dt);
    b.spin += b.vx * dt / b.r;
    b.life -= dt;

    for (const h of s.heat) {
      if (Math.hypot(b.x - h.x, b.y - h.y) < HEAT_RANGE) b.r -= 12 * dt;
    }

    for (const m of s.mice) {
      if (m.hp <= 0 || !overlap(b, m)) continue;
      hitMouse(m);
      b.kills++;
      if (m.type === 'king' || b.kills >= 3) b.dead = true;
    }

    if (b.hitWall || b.life <= 0 || Math.abs(b.vx) < 30 || b.r < 5 || b.y > H) b.dead = true;
    if (b.dead && b.y < H) puff(b.x + b.w / 2, b.y + b.h / 2, 6);
  }
  s.balls = s.balls.filter(b => !b.dead);
}

function updateWorld(dt) {
  const s = state;
  const p = s.player;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;

  for (const d of s.drifts) {
    if (!d.full) {
      d.timer -= dt;
      if (d.timer <= 0) d.full = true;
    } else if (Math.abs(cx - d.x) < 24 && Math.abs(p.y + p.h - d.y) < 30 && s.snow < SNOW_MAX) {
      d.full = false;
      d.timer = 8;
      s.snow = Math.min(s.snow + DRIFT_SNOW, SNOW_MAX);
      addText(d.x, d.y - 40, '+' + DRIFT_SNOW + ' ❄', '#bfe6ff');
      puff(d.x, d.y - 10, 8);
      sfx('collect');
    }
  }

  for (const it of s.items) {
    if (it.taken || Math.abs(cx - it.x) > 24 || Math.abs(cy - it.y) > 28) continue;
    it.taken = true;
    if (it.type === 'nut') {
      score += 10;
      addText(it.x, it.y - 10, '+10', '#ffe27a');
      sfx('nut');
    } else {
      score += 200;
      s.eggs++;
      addText(it.x, it.y - 10, '+200 ✦', '#ffe27a');
      showToast('✦ ' + t(it.key), 5000);
      sfx('egg');
    }
  }

  for (const cp of s.checkpoints) {
    if (!cp.on && Math.abs(cx - cp.x) < 24 && Math.abs(p.y + p.h - cp.y) < 40) {
      cp.on = true;
      s.spawn = { x: cp.x - p.w / 2, y: cp.y - p.h - 4 };
      sfx('checkpoint');
    }
  }

  // подсказка от ближайшей таблички
  let sign = null;
  for (const sg of s.signs) {
    if (Math.abs(cx - sg.x) < 100 && Math.abs(p.y + p.h - sg.y) < 90) sign = sg.key;
  }
  if (sign !== s.sign) {
    s.sign = sign;
    showHint(sign ? t(sign) : null);
  }

  // тепло: печки, огонь и мыши с факелами
  const heat = s.heat.map(h => ({ x: h.x, y: h.y, r: HEAT_RANGE }));
  for (const m of s.mice) {
    if (m.type === 'torch' && m.hp > 0) heat.push({ x: m.x + m.w / 2, y: m.y, r: TILE * 1.4 });
  }
  for (const [key, b] of s.blocks) {
    b.melting = heat.some(h => Math.hypot(b.x - h.x, b.y - h.y) < h.r);
    if (b.melting) b.hp -= dt;
    if (b.hp <= 0) {
      s.blocks.delete(key);
      puff(b.x, b.y, 8);
      sfx('melt');
    }
  }

  for (const h of s.heat) {
    if (h.kind !== 'fire') continue;
    if (overlap(p, { x: h.x - 12, y: h.y - 4, w: 24, h: 24 })) hurtPlayer(cx < h.x ? -1 : 1);
  }

  if (s.tree && Math.abs(cx - s.tree.x) < 30 && Math.abs(p.y + p.h - s.tree.y) < 40 && !s.winTimer) {
    sfx('win');
    finishLevel();
    return;
  }

  for (const f of s.flakes) {
    f.y += f.v * dt;
    f.x += Math.sin(s.time + f.y * 0.02) * 15 * dt;
    if (f.y > H) {
      f.y = -5;
      f.x = Math.random() * W;
    }
  }
  for (const pf of s.puffs) {
    pf.x += pf.vx * dt;
    pf.y += pf.vy * dt;
    pf.vy += 400 * dt;
    pf.life -= dt;
  }
  s.puffs = s.puffs.filter(pf => pf.life > 0);
  for (const tx of s.texts) {
    tx.y -= 30 * dt;
    tx.life -= dt;
  }
  s.texts = s.texts.filter(tx => tx.life > 0);
}
