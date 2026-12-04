// Отрисовка. Картинки берутся из папки img/ по имени (img/mouse.png и т.д.).
// Если файла нет - рисуем фигурами, так что можно добавлять по одной
const SPRITE_NAMES = [
  'nutcracker', 'nutcracker_run1', 'nutcracker_run2', 'nutcracker_jump',
  'mouse', 'torch', 'king', 'tree',
  'ground', 'dirt', 'platform', 'ice', 'drift', 'block', 'stove', 'fire',
  'nut', 'checkpoint', 'ball', 'sign', 'bg1', 'bg2',
  'egg_baursak', 'egg_dombra', 'egg_bars', 'egg_terricon', 'egg_coal', 'egg_helmet',
];

const sprites = {};
for (const name of SPRITE_NAMES) {
  const img = new Image();
  img.onload = () => { sprites[name] = img; };
  img.src = 'img/' + name + '.png';
}

// рисует картинку по нижнему центру, flip - отразить по горизонтали.
// ширину берём по пропорциям картинки, чтобы не сплющить
function sprite(name, x, bottom, w, h, flip) {
  const img = sprites[name];
  if (!img) return false;
  w = h * img.width / img.height;
  ctx.save();
  ctx.translate(x, bottom);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
  return true;
}

// картинка ровно в клетку
function tileSprite(name, x, y) {
  if (!sprites[name]) return false;
  ctx.drawImage(sprites[name], x, y, TILE, TILE);
  return true;
}

function circle(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(r, 0), 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(rx, 0), Math.max(ry, 0), 0, 0, Math.PI * 2);
  ctx.fill();
}

function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}


function draw() {
  const s = state;
  drawSky(s);

  ctx.save();
  ctx.translate(-Math.round(s.camX), 0);

  for (const h of s.heat) drawHeat(h, s.time);
  drawTiles(s);
  for (const d of s.drifts) drawDrift(d, s.time);
  for (const sg of s.signs) drawSign(sg);
  for (const cp of s.checkpoints) drawCheckpoint(cp, s.time);
  if (s.tree) drawTree(s.tree, s.time);
  for (const it of s.items) if (!it.taken) drawItem(it, s.time);
  for (const b of s.blocks.values()) drawBlock(b, s.time);
  for (const b of s.balls) drawBall(b);
  for (const m of s.mice) drawMouse(m, s.time);
  drawPlayer(s.player, s.time);

  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (const pf of s.puffs) {
    ctx.globalAlpha = Math.min(pf.life * 2, 1);
    ctx.fillRect(pf.x - 2, pf.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;

  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,.6)';
  for (const tx of s.texts) {
    ctx.globalAlpha = Math.min(tx.life * 2, 1);
    ctx.strokeText(tx.text, tx.x, tx.y);
    ctx.fillStyle = tx.color;
    ctx.fillText(tx.text, tx.x, tx.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (const f of s.flakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (s.king && s.king.awake && s.king.hp > 0) drawBossBar(s.king);
}

// небо, луна, терриконы и дома на фоне
function drawSky(s) {
  // свой фон уровня: повторяем по ширине и двигаем медленнее камеры
  const bg = sprites[s.lvl.bg];
  if (bg) {
    const off = -((s.camX * 0.3) % W);
    ctx.drawImage(bg, off, 0, W, H);
    ctx.drawImage(bg, off + W, 0, W, H);
    return;
  }

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1a33');
  g.addColorStop(1, '#2b4470');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  circle(620, 70, 28, '#f3efd6');
  circle(608, 62, 26, 'rgba(11,26,51,.25)');

  ctx.fillStyle = '#1b2c4a';
  for (const hl of s.hills) {
    const x = hl.x - s.camX * 0.2;
    if (x > W + 200 || x + hl.w < -200) continue;
    ctx.beginPath();
    ctx.moveTo(x, 400);
    ctx.lineTo(x + hl.w / 2, 400 - hl.h);
    ctx.lineTo(x + hl.w, 400);
    ctx.fill();
  }

  for (const hs of s.houses) {
    const x = hs.x - s.camX * 0.4;
    if (x > W || x + hs.w < 0) continue;
    const top = 420 - hs.h;
    rect(x, top, hs.w, hs.h, '#223658');
    rect(x, top, hs.w, 5, '#dfe9f5');
    for (let wy = top + 12; wy < 400; wy += 16) {
      for (let wx = x + 7; wx < x + hs.w - 10; wx += 14) {
        const lit = Math.sin(hs.seed + wx * 1.3 + wy * 0.7) > 0.3;
        rect(wx, wy, 6, 8, lit ? '#f2c14e' : '#16243d');
      }
    }
  }
}

function drawTiles(s) {
  const c0 = Math.max(0, Math.floor(s.camX / TILE));
  const c1 = Math.min(s.cols - 1, c0 + Math.ceil(W / TILE) + 1);

  for (let r = 0; r < ROWS; r++) {
    for (let c = c0; c <= c1; c++) {
      const ch = s.grid[r][c];
      const x = c * TILE, y = r * TILE;
      const capped = !solid(c, r - 1);

      if (ch === '#') {
        // ground.png - верхняя плитка со снегом, dirt.png - земля внутри
        if (capped && tileSprite('ground', x, y)) continue;
        if (!capped && tileSprite('dirt', x, y)) continue;
        rect(x, y, TILE, TILE, '#4b3a4f');
        rect(x + 4, y + 18, 6, 4, '#3d2f41');
        rect(x + 24, y + 30, 8, 4, '#3d2f41');
        if (capped) snowCap(x, y);
      } else if (ch === '=') {
        if (tileSprite('platform', x, y)) continue;
        rect(x, y, TILE, 16, '#7a4f2a');
        rect(x, y + 14, TILE, 2, '#5a3a1e');
        rect(x + 19, y, 2, 16, '#5a3a1e');
        if (capped) snowCap(x, y);
      } else if (ch === 'i') {
        if (tileSprite('ice', x, y)) continue;
        rect(x, y, TILE, TILE, '#8fd3f0');
        ctx.strokeStyle = 'rgba(255,255,255,.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 6, y + 14);
        ctx.lineTo(x + 16, y + 6);
        ctx.moveTo(x + 22, y + 22);
        ctx.lineTo(x + 34, y + 12);
        ctx.stroke();
      }
    }
  }
}

function snowCap(x, y) {
  rect(x, y, TILE, 7, '#f2f7fc');
  circle(x + 10, y + 7, 4, '#f2f7fc');
  circle(x + 28, y + 6, 3, '#f2f7fc');
}

function drawHeat(h, time) {
  const g = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, HEAT_RANGE);
  g.addColorStop(0, 'rgba(255,140,40,.35)');
  g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(h.x, h.y, HEAT_RANGE, 0, Math.PI * 2);
  ctx.fill();

  if (sprite(h.kind, h.x, h.y + 20, TILE, TILE)) return;

  const f = Math.sin(time * 14 + h.x) * 2;
  if (h.kind === 'stove') {
    rect(h.x - 16, h.y - 12, 32, 32, '#7a3324');
    rect(h.x + 6, h.y - 26, 7, 14, '#5a2418');
    rect(h.x - 9, h.y + 2, 18, 12, '#ffb53a');
    circle(h.x + 9, h.y - 32 - f, 4, 'rgba(200,200,220,.3)');
  } else {
    rect(h.x - 5, h.y + 4, 10, 16, '#e9e0c9');
    circle(h.x, h.y - 2, 8 + f, '#ff7a1a');
    circle(h.x, h.y, 4, '#ffe27a');
  }
}

function drawDrift(d, time) {
  if (d.full && sprite('drift', d.x, d.y, TILE, TILE)) return;
  ellipse(d.x, d.y - 1, 20, 4, 'rgba(0,0,0,.25)');
  if (d.full) {
    circle(d.x - 9, d.y - 8, 10, '#f4f9ff');
    circle(d.x + 9, d.y - 7, 9, '#f4f9ff');
    circle(d.x, d.y - 14, 12, '#fff');
    const a = (Math.sin(time * 3 + d.x) + 1) / 2;
    circle(d.x + 4, d.y - 20, 2, `rgba(160,220,255,${a})`);
  } else {
    ellipse(d.x, d.y - 4, 14, 4, '#cbd8e4');
  }
}

function drawSign(sg) {
  if (sprite('sign', sg.x, sg.y, TILE, TILE)) return;
  if (sprite('sign', sg.x, sg.y, TILE, TILE)) return;
  rect(sg.x - 2, sg.y - 30, 4, 30, '#5a3a1e');
  rect(sg.x - 14, sg.y - 40, 28, 18, '#8a5a2e');
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', sg.x, sg.y - 26);
}

function drawCheckpoint(cp, time) {
  if (cp.on) {
    const g = ctx.createRadialGradient(cp.x, cp.y - 49, 2, cp.x, cp.y - 49, 30);
    g.addColorStop(0, 'rgba(255,220,120,.6)');
    g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cp.x - 30, cp.y - 80, 60, 60);
  }
  if (sprite('checkpoint', cp.x, cp.y, TILE, TILE * 1.5)) {
    if (!cp.on) {
      // ещё не взят - картинка потемнее
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(cp.x - 20, cp.y - 60, TILE, 60);
    }
    return;
  }
  rect(cp.x - 2, cp.y - 44, 4, 44, '#333');
  rect(cp.x - 8, cp.y - 56, 16, 14, '#444');
  if (cp.on) {
    rect(cp.x - 5, cp.y - 53, 10, 8, Math.sin(time * 10) > -0.8 ? '#ffe27a' : '#ffc94a');
  } else {
    rect(cp.x - 5, cp.y - 53, 10, 8, '#667');
  }
}

function drawTree(tr, time) {
  if (sprite('tree', tr.x, tr.y, 64, 96)) return;
  rect(tr.x - 5, tr.y - 14, 10, 14, '#5b3a1e');
  ctx.fillStyle = '#1f7a40';
  for (let i = 0; i < 4; i++) {
    const by = tr.y - 12 - i * 20, hw = 38 - i * 8;
    ctx.beginPath();
    ctx.moveTo(tr.x - hw, by);
    ctx.lineTo(tr.x + hw, by);
    ctx.lineTo(tr.x, by - 32);
    ctx.fill();
  }
  const lights = [[-20, -20], [16, -24], [-10, -40], [12, -48], [-4, -64], [6, -78]];
  lights.forEach(([lx, ly], i) => {
    const on = Math.sin(time * 4 + i * 1.7) > 0;
    circle(tr.x + lx, tr.y + ly, 3, on ? '#ffd84a' : '#c33');
  });
  circle(tr.x, tr.y - 106, 6, '#ffd84a');
  const colors = ['#d23b3b', '#3b7bd2', '#e0b030', '#9b4fd1'];
  colors.forEach((col, i) => {
    rect(tr.x - 34 + i * 18, tr.y - 12, 14, 12, col);
    rect(tr.x - 28 + i * 18, tr.y - 12, 2, 12, '#fff');
  });
}

function drawItem(it, time) {
  const bob = Math.sin(time * 3 + it.x) * 3;
  if (it.type === 'nut') {
    if (sprite('nut', it.x, it.y + bob + 10, 20, 20)) return;
    ellipse(it.x, it.y + bob, 8, 10, '#a0662b');
    ctx.strokeStyle = '#6b4018';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(it.x, it.y + bob - 9);
    ctx.lineTo(it.x, it.y + bob + 9);
    ctx.stroke();
    return;
  }
  // пасхалка - золотая звезда
  const g = ctx.createRadialGradient(it.x, it.y + bob, 2, it.x, it.y + bob, 26);
  g.addColorStop(0, 'rgba(255,226,122,.7)');
  g.addColorStop(1, 'rgba(255,226,122,0)');
  ctx.fillStyle = g;
  ctx.fillRect(it.x - 26, it.y + bob - 26, 52, 52);
  // eBaursak -> egg_baursak
  if (sprite('egg_' + it.key.slice(1).toLowerCase(), it.x, it.y + bob + 16, 32, 32)) return;
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5 + time;
    const rr = i % 2 ? 6 : 13;
    ctx.lineTo(it.x + Math.cos(a) * rr, it.y + bob + Math.sin(a) * rr);
  }
  ctx.fill();
}

function drawBlock(b, time) {
  const k = 0.45 + 0.55 * Math.max(b.hp, 0) / 3;
  const size = 38 * k;
  const bottom = b.y + 20;
  if (sprites.block) {
    ctx.globalAlpha = k;
    ctx.drawImage(sprites.block, b.x - 20, b.y - 20, TILE, TILE);
    ctx.globalAlpha = 1;
    if (b.melting) circle(b.x + size / 3, bottom - 4 + (time * 40) % 16, 2.5, '#8fd0f5');
    return;
  }
  ctx.fillStyle = '#f6fbff';
  ctx.strokeStyle = '#9fb6ca';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(b.x - 19, bottom - 38, 38, 38, 5);
  ctx.globalAlpha = k;
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(b.x - 17, bottom - 19);
  ctx.lineTo(b.x + 17, bottom - 19);
  ctx.moveTo(b.x, bottom - 38);
  ctx.lineTo(b.x, bottom - 19);
  ctx.stroke();
  if (b.melting) {
    const dy = (time * 40) % 16;
    circle(b.x + size / 3, bottom - 4 + dy, 2.5, '#8fd0f5');
  }
}

function drawBall(b) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h - b.r;
  if (sprites.ball) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(b.spin);
    ctx.drawImage(sprites.ball, -b.r, -b.r, b.r * 2, b.r * 2);
    ctx.restore();
    return;
  }
  circle(cx, cy, b.r, '#fff');
  ctx.strokeStyle = '#a9c0d4';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, b.r * 0.6, b.spin, b.spin + 1.5);
  ctx.stroke();
}

function drawMouse(m, time) {
  const cx = m.x + m.w / 2;
  const bottom = m.y + m.h;
  const king = m.type === 'king';
  if (king && m.inv > 0 && Math.floor(time * 20) % 2) return;
  const big = king ? 92 : m.h * 1.4;
  if (sprite(m.type, cx, bottom + (king ? 4 : 0), big, big, m.dir > 0)) return;

  const sz = king ? 24 : 10;
  const cy = bottom - sz * 0.8;
  const color = king ? '#70708a' : m.type === 'torch' ? '#a8865f' : '#a9a9b3';
  const step = Math.sin(time * 18 + m.wob) * 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(m.dir, 1);

  if (king) {
    ctx.fillStyle = '#a3202a';
    ctx.beginPath();
    ctx.moveTo(-sz * 0.6, -sz * 0.6);
    ctx.lineTo(-sz * 1.5, sz * 0.8);
    ctx.lineTo(sz * 0.2, sz * 0.8);
    ctx.fill();
  }

  ctx.strokeStyle = '#d99a9a';
  ctx.lineWidth = king ? 4 : 2;
  ctx.beginPath();
  ctx.moveTo(-sz, 0);
  ctx.quadraticCurveTo(-sz * 1.8, -sz * 0.8 + step, -sz * 2.3, -sz * 0.3);
  ctx.stroke();

  rect(-sz * 0.6 + step, sz * 0.4, 3, sz * 0.4, '#d99a9a');
  rect(sz * 0.4 - step, sz * 0.4, 3, sz * 0.4, '#d99a9a');
  ellipse(0, 0, sz * 1.1, sz * 0.75, color);
  circle(sz * 0.9, -sz * 0.25, sz * 0.55, color);
  circle(sz * 0.6, -sz * 0.85, sz * 0.35, color);
  circle(sz * 0.6, -sz * 0.85, sz * 0.2, '#e8a3b0');
  circle(sz * 1.1, -sz * 0.4, king ? 3 : 1.8, king ? '#e33' : '#111');
  circle(sz * 1.45, -sz * 0.2, king ? 3.5 : 2, '#e8a3b0');
  ctx.restore();

  if (king) {
    const top = cy - sz * 1.2;
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.moveTo(cx - 14, top);
    ctx.lineTo(cx - 14, top - 14);
    ctx.lineTo(cx - 7, top - 7);
    ctx.lineTo(cx, top - 16);
    ctx.lineTo(cx + 7, top - 7);
    ctx.lineTo(cx + 14, top - 14);
    ctx.lineTo(cx + 14, top);
    ctx.fill();
  }
  if (m.type === 'torch') {
    const tx = cx + m.dir * 6;
    const fl = Math.sin(time * 20 + m.wob) * 1.5;
    rect(tx - 1, cy - 22, 2, 12, '#6b4a2a');
    circle(tx, cy - 24, 4 + fl, '#ff9a2a');
    circle(tx, cy - 24, 2, '#ffe27a');
  }
}

// Щелкунчик: красный мундир, высокая шапка, большая челюсть
function drawPlayer(p, time) {
  if (p.inv > 0 && Math.floor(time * 12) % 2) return;
  const cx = p.x + p.w / 2;
  const bottom = p.y + p.h;
  const moving = p.onGround && Math.abs(p.vx) > 20;

  // кадр: прыжок, бег (два кадра по очереди) или стоит
  let frame = 'nutcracker';
  if (!p.onGround && sprites.nutcracker_jump) frame = 'nutcracker_jump';
  else if (moving && sprites.nutcracker_run1 && sprites.nutcracker_run2) {
    frame = Math.floor(p.anim / 30) % 2 ? 'nutcracker_run2' : 'nutcracker_run1';
  }
  // если кадров бега нет - пусть хотя бы подпрыгивает на ходу
  const bob = moving && frame === 'nutcracker' ? Math.abs(Math.sin(p.anim * 0.06)) * 3 : 0;
  if (sprite(frame, cx, bottom + 2 - bob, 34, 52, p.face < 0)) return;

  const leg = moving ? Math.sin(p.anim * 0.08) * 4 : 0;

  ctx.save();
  ctx.translate(cx, bottom);
  ctx.scale(p.face, 1);

  rect(-9 + leg, -8, 7, 8, '#1a1a1a');
  rect(2 - leg, -8, 7, 8, '#1a1a1a');
  rect(-9, -16, 18, 9, '#2c4fa3');
  rect(-11, -29, 22, 14, '#c8312f');
  rect(-11, -18, 22, 2, '#f2c14e');
  rect(-1, -27, 2, 2, '#f2c14e');
  rect(-1, -23, 2, 2, '#f2c14e');
  rect(-3 - leg / 2, -27, 6, 11, '#a82624');

  rect(-7, -38, 14, 10, '#f3c9a0');
  rect(-8, -31, 15, 4, '#fff');
  rect(0, -31, 8, 2, '#222');
  circle(3, -35, 1.6, '#111');
  circle(-1, -32.5, 1.5, '#e88');

  rect(-8, -52, 16, 15, '#111');
  rect(-8, -41, 16, 2, '#f2c14e');
  circle(0, -54, 3, '#c8312f');
  ctx.restore();
}

function drawBossBar(k) {
  const w = 300;
  const x = (W - w) / 2;
  rect(x - 2, 14, w + 4, 14, '#000');
  rect(x, 16, w * k.hp / k.maxHp, 10, '#c8312f');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('👑 ' + t('king'), W / 2, 44);
}
