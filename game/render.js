import { H, TILE, W, DAY_TICKS, hash2 } from './config.js';
import { terrainAt } from './world.js';

const rr = (c, x, y, w, h, r) => {
  c.beginPath(); c.roundRect(x, y, w, h, r);
};

export function render(ctx, state, canvas) {
  const sx = canvas.width / W, sy = canvas.height / H;
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const p = state.world.player;
  const camX = Math.max(W / 2, Math.min(state.world.width - W / 2, p.x));
  const camY = Math.max(H / 2, Math.min(state.world.height - H / 2, p.y));
  const ox = W / 2 - camX, oy = H / 2 - camY;
  ctx.save(); ctx.translate(ox, oy);
  const left = camX - W / 2 - TILE, top = camY - H / 2 - TILE;
  for (let y = Math.floor(top / TILE); y <= Math.ceil((camY + H / 2) / TILE); y++) {
    for (let x = Math.floor(left / TILE); x <= Math.ceil((camX + W / 2) / TILE); x++) {
      const kind = terrainAt(x * TILE + 8, y * TILE + 8, state.world.seed);
      const noise = hash2(x, y, 11, state.world.seed);
      ctx.fillStyle = kind === 'water' ? `rgb(${19 + noise * 4|0},${43 + noise * 8|0},${49 + noise * 10|0})` : kind === 'moss' ? `rgb(${61 + noise * 14|0},${82 + noise * 12|0},${61 + noise * 9|0})` : `rgb(${50 + noise * 12|0},${59 + noise * 10|0},${48 + noise * 9|0})`;
      ctx.fillRect(x * TILE, y * TILE, TILE + 1, TILE + 1);
      if (kind === 'water') {
        ctx.strokeStyle = 'rgba(154,194,176,.08)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x * TILE + 25, y * TILE + 21, 8 + noise * 9, 3 + noise * 2, -.25, .1, 2.7); ctx.stroke();
      } else {
        for (let k = 0; k < 2; k++) {
          const r = hash2(x * 2 + k, y, 33, state.world.seed);
          ctx.fillStyle = r > .5 ? 'rgba(16,31,27,.11)' : 'rgba(179,157,105,.08)';
          ctx.beginPath(); ctx.ellipse(x * TILE + 8 + r * 31, y * TILE + 8 + hash2(y, x, k + 1, state.world.seed) * 31, 3 + r * 5, 2 + r * 3, r * 2, 0, 6.3); ctx.fill();
        }
      }
    }
  }
  for (const prop of state.world.props) {
    const x = prop.x * TILE + 24, y = prop.y * TILE + 30;
    if (x < camX - 530 || x > camX + 530 || y < camY - 350 || y > camY + 350) continue;
    if (prop.kind === 'reed') drawReed(ctx, x, y, prop.size);
    else drawSnag(ctx, x, y, prop.size);
  }
  for (const node of state.world.nodes) if (!node.taken) drawNode(ctx, node, Math.hypot(node.x - p.x, node.y - p.y) <= 115);
  for (const wall of state.world.walls) drawWall(ctx, wall);
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1.45, 1.45);
  drawPlayer(ctx, { ...p, x: 0, y: 0 }, state); ctx.restore();
  if (state.wallKit > 0 && state.world.lastPointer) drawGhost(ctx, state.world.lastPointer, state.wallKit);
  ctx.restore();

  const night = state.tick % (DAY_TICKS * 2) >= DAY_TICKS;
  if (night) {
    ctx.fillStyle = 'rgba(7,15,31,.48)'; ctx.fillRect(0, 0, W, H);
    const lightX = W / 2 + (state.flareTicks ? 0 : 15), lightY = H / 2 + 8;
    const glow = ctx.createRadialGradient(lightX, lightY, 24, lightX, lightY, state.flareTicks ? 210 : 88);
    glow.addColorStop(0, 'rgba(255,218,155,.34)'); glow.addColorStop(.45, 'rgba(255,177,95,.12)'); glow.addColorStop(1, 'rgba(255,177,95,0)');
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    if (state.wraith) drawWraith(ctx, { ...state.wraith, x: state.wraith.x + ox, y: state.wraith.y + oy, aimX: state.wraith.aimX + ox, aimY: state.wraith.aimY + oy }, state.tick);
  }
  drawAtmosphere(ctx, state);
  drawHud(ctx, state, night);
  if (state.ended) drawEnd(ctx, state);
}

function drawReed(c, x, y, scale) {
  c.save(); c.translate(x, y); c.strokeStyle = '#839c70'; c.lineWidth = 2.4 * scale; c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const dx = (i - 2) * 4 * scale, ht = (19 + ((i * 7) % 11)) * scale;
    c.beginPath(); c.moveTo(dx, 7); c.quadraticCurveTo(dx - 3, -ht * .5, dx + (i - 2) * 2, -ht); c.stroke();
    c.fillStyle = '#aa9872'; c.beginPath(); c.ellipse(dx + (i - 2) * 2, -ht, 2.3 * scale, 5.7 * scale, -.2, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = 'rgba(13,26,22,.22)'; c.beginPath(); c.ellipse(0, 8, 12, 4, 0, 0, 7); c.fill(); c.restore();
}

function drawSnag(c, x, y, scale) {
  c.fillStyle = 'rgba(11,20,19,.35)'; c.beginPath(); c.ellipse(x, y + 4, 18 * scale, 7 * scale, -.2, 0, 7); c.fill();
  c.strokeStyle = '#413c32'; c.lineWidth = 5 * scale; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x - 1, y - 22 * scale); c.lineTo(x + 8 * scale, y - 32 * scale); c.stroke();
  c.strokeStyle = '#79664a'; c.lineWidth = 2 * scale; c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x + 14 * scale, y - 20 * scale); c.stroke();
}

function drawNode(c, n, nearby) {
  const x = n.x, y = n.y;
  c.fillStyle = 'rgba(5,13,12,.28)'; c.beginPath(); c.ellipse(x, y + 15, 21, 8, 0, 0, 7); c.fill();
  if (n.kind === 'peat') {
    drawReed(c, x, y - 12, 1.2);
    c.fillStyle = '#997e59'; c.beginPath(); c.moveTo(x - 18, y + 8); c.lineTo(x - 12, y - 11); c.lineTo(x - 1, y - 18); c.lineTo(x + 15, y - 8); c.lineTo(x + 18, y + 9); c.closePath(); c.fill();
    c.fillStyle = '#c0a071'; c.beginPath(); c.ellipse(x - 2, y - 10, 8, 4, -.4, 0, 7); c.fill();
    c.strokeStyle = 'rgba(232,201,144,.48)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#f2dfb2'; c.font = 'bold 14px system-ui'; c.textAlign = 'center'; if (nearby) c.fillText('+2 PEAT', x, y - 59);
  } else {
    for (let i = 0; i < 7; i++) { const a = i * 2.4; c.fillStyle = ['#779171','#69856b','#879c78'][i % 3]; c.beginPath(); c.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 7, 8, 7, a, 0, 7); c.fill(); }
    for (let i = 0; i < 4; i++) { c.fillStyle = '#bd5460'; c.beginPath(); c.arc(x - 8 + i * 5, y - 3 + (i % 2) * 5, 3.2, 0, 7); c.fill(); c.fillStyle = 'rgba(255,214,171,.6)'; c.beginPath(); c.arc(x - 9 + i * 5, y - 4 + (i % 2) * 5, 1, 0, 7); c.fill(); }
    c.fillStyle = '#f2dfb2'; c.font = 'bold 11px system-ui'; c.textAlign = 'center'; if (nearby) c.fillText('BOG BERRIES', x, y - 23);
  }
}

function drawWall(c, w) {
  c.fillStyle = 'rgba(5,12,13,.34)'; c.beginPath(); c.ellipse(w.x, w.y + 13, 27, 9, 0, 0, 7); c.fill();
  c.fillStyle = '#736247'; rr(c, w.x - 24, w.y - 18, 48, 32, 8); c.fill();
  c.fillStyle = '#9a835e'; rr(c, w.x - 20, w.y - 19, 40, 17, 7); c.fill();
  c.fillStyle = '#b69c70'; c.beginPath(); c.ellipse(w.x - 7, w.y - 11, 8, 3, -.2, 0, 7); c.fill();
  for (let i = 0; i < w.hp; i++) { c.fillStyle = '#d5bd83'; c.fillRect(w.x - 8 + i * 8, w.y + 5, 5, 2); }
}

function drawPlayer(c, p, state) {
  c.fillStyle = 'rgba(4,12,13,.38)'; c.beginPath(); c.ellipse(p.x, p.y + 12, 18, 9, 0, 0, 7); c.fill();
  c.fillStyle = '#75968b'; c.strokeStyle = '#b7c5a7'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(p.x, p.y + 1, 14, 18, -.13, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#b5885f'; c.beginPath(); c.arc(p.x, p.y - 12, 8, 0, 7); c.fill();
  c.fillStyle = '#d0b488'; c.beginPath(); c.ellipse(p.x + 1, p.y - 16, 11, 4, 0, Math.PI, 7); c.fill();
  c.fillStyle = '#584a39'; c.fillRect(p.x - 12, p.y - 16, 24, 3);
  c.fillStyle = '#816948'; rr(c, p.x + 9, p.y - 2, 9, 13, 3); c.fill();
  const flame = state.flareTicks > 0;
  c.fillStyle = flame ? '#ffcf7d' : '#d9bd7f'; c.beginPath(); c.arc(p.x + 15, p.y + 5, flame ? 4.4 : 2.8, 0, 7); c.fill();
  if (flame) { c.fillStyle = 'rgba(255,187,92,.18)'; c.beginPath(); c.arc(p.x + 15, p.y + 5, 12, 0, 7); c.fill(); }
}

function drawWraith(c, w, tick) {
  const x = w.x, y = w.y, pulse = .5 + Math.sin(tick * .12) * .12;
  c.fillStyle = 'rgba(219,87,122,.16)'; c.beginPath(); c.arc(x, y, 28, 0, 7); c.fill();
  if (w.phase === 'tell') {
    c.strokeStyle = `rgba(248,95,114,${pulse + .25})`; c.lineWidth = 3; c.setLineDash([9, 8]); c.beginPath(); c.moveTo(x, y); c.lineTo(w.aimX, w.aimY); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(244,83,105,.2)'; c.beginPath(); c.arc(x, y, 34 + (tick % 12), 0, 7); c.fill();
  }
  c.save(); c.translate(x, y); c.scale(1.2, 1.2);
  c.fillStyle = `rgba(123,180,179,${pulse})`; c.beginPath(); c.moveTo(-18, 18); c.quadraticCurveTo(-29, -1, -13, -20); c.quadraticCurveTo(0, -35, 17, -16); c.quadraticCurveTo(28, -2, 18, 17); c.quadraticCurveTo(4, 8, 0, 27); c.quadraticCurveTo(-8, 10, -18, 18); c.fill();
  c.fillStyle = '#ddedd2'; c.beginPath(); c.ellipse(-7, -10, 3.5, 2, 0, 0, 7); c.ellipse(7, -10, 3.5, 2, 0, 0, 7); c.fill();
  c.fillStyle = '#e88d87'; c.beginPath(); c.arc(-7, -10, 1.4, 0, 7); c.arc(7, -10, 1.4, 0, 7); c.fill(); c.restore();
}

function drawGhost(c, pt, kits) {
  c.globalAlpha = kits ? .85 : .17; c.strokeStyle = kits ? '#c2dea5' : '#dc8c75'; c.lineWidth = 2; c.setLineDash([5, 4]); rr(c, pt.x - 22, pt.y - 14, 44, 28, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  c.fillStyle = '#d5e7b9'; c.font = 'bold 11px system-ui'; c.textAlign = 'center'; c.fillText('PLACE WALL', pt.x, pt.y - 25);
}

function drawHud(c, state, night) {
  c.save(); c.textBaseline = 'middle';
  c.fillStyle = 'rgba(12,25,28,.88)'; rr(c, 18, 16, 342, 92, 18); c.fill();
  c.strokeStyle = 'rgba(215,198,159,.2)'; c.lineWidth = 1; c.stroke();
  c.fillStyle = '#eadfbe'; c.font = '700 14px system-ui'; c.textAlign = 'left'; c.fillText('HEALTH', 34, 39); c.fillText('HUNGER', 34, 73);
  bar(c, 101, 32, 235, 14, state.health, state.attackFlash ? '#f07b73' : '#ca7666');
  bar(c, 101, 66, 235, 14, state.hunger, state.hunger < 25 ? '#dd9262' : '#d5b36e');
  c.fillStyle = '#f1e8cf'; c.font = '700 12px system-ui'; c.textAlign = 'right'; c.fillText(String(state.health), 351, 39); c.fillText(String(state.hunger), 351, 73);

  c.fillStyle = 'rgba(12,25,28,.88)'; rr(c, W - 326, 16, 308, 90, 18); c.fill(); c.fillStyle = '#b4a889'; c.textAlign = 'left'; c.font = '700 10px system-ui'; c.fillText('THE LOW BOG · SURVIVAL LOG', W - 306, 38);
  c.fillStyle = night ? '#e69884' : '#e9c988'; c.font = '800 18px Georgia'; c.fillText(state.ended === 'survived' ? 'DAWN · SURVIVED' : night && state.tick < DAY_TICKS + 160 ? 'DUSK · NIGHTFALL' : night ? 'NIGHT WATCH' : 'LOW BOG · DAYLIGHT', W - 306, 65);
  c.fillStyle = '#b9b399'; c.font = '11px system-ui'; c.fillText(`NIGHT ${Math.max(1, state.nightCount)}   ·   ${state.flareTicks ? 'FLARE LIT' : 'FLARE DARK'}`, W - 306, 87);

  c.fillStyle = 'rgba(12,25,28,.92)'; rr(c, 18, H - 72, W - 36, 54, 16); c.fill();
  const slots = [
    ['01', 'PEAT', state.peat, 'Fuel / walls'], ['C', 'SOD WALL', state.wallKit, `Craft · ${3} peat`],
    ['02', 'BOG BERRIES', state.berries, 'Eat · restore hunger'], ['F', 'FLARE', state.flareTicks ? 'LIT' : 'DARK', 'Light · 1 peat'],
  ];
  let xx = 35;
  for (const [key, title, count, hint] of slots) {
    c.fillStyle = 'rgba(233,222,191,.13)'; rr(c, xx, H - 62, 38, 34, 10); c.fill();
    c.fillStyle = '#d6cba9'; c.textAlign = 'center'; c.font = '700 11px system-ui'; c.fillText(key, xx + 19, H - 45);
    c.fillStyle = '#dfd4b8'; c.textAlign = 'left'; c.font = '700 13px system-ui'; c.fillText(title, xx + 48, H - 51);
    c.fillStyle = '#e4c68b'; c.font = '800 14px system-ui'; c.fillText(String(count), xx + 48, H - 32);
    c.fillStyle = '#b3b49c'; c.font = '11px system-ui'; c.fillText(hint, xx + (String(count).length > 2 ? 104 : 69), H - 32);
    xx += 228;
  }
  if (state.noticeTicks > 0 && state.notice && state.ended !== 'survived') {
    c.font = '600 13px system-ui'; const width = Math.min(450, c.measureText(state.notice).width + 38);
    c.fillStyle = 'rgba(17,28,31,.9)'; rr(c, W / 2 - width / 2, 121, width, 38, 13); c.fill();
    c.strokeStyle = 'rgba(227,205,158,.24)'; c.stroke(); c.fillStyle = '#f2e2be'; c.textAlign = 'center'; c.fillText(state.notice, W / 2, 140);
  }
  c.fillStyle = '#d5ccb0'; c.font = '10px system-ui'; c.textAlign = 'center'; c.fillText('WASD MOVE   ·   CLICK GATHER   ·   C CRAFT WALL   ·   RIGHT CLICK BUILD   ·   2 EAT   ·   F FLARE   ·   R RESTART', W / 2, H - 87);
  c.restore();
}

function bar(c, x, y, w, h, value, color) {
  c.fillStyle = 'rgba(0,0,0,.45)'; rr(c, x, y, w, h, 7); c.fill();
  c.fillStyle = color; rr(c, x, y, w * Math.max(0, Math.min(1, value / 100)), h, 7); c.fill();
}

function drawEnd(c, state) {
  if (state.ended === 'survived') {
    c.fillStyle = 'rgba(12,29,32,.87)'; rr(c, W / 2 - 232, 125, 464, 94, 16); c.fill();
    c.textAlign = 'center'; c.fillStyle = '#f2d48f'; c.font = 'bold 30px Georgia';
    c.fillText('DAWN HOLDS', W / 2, 162);
    c.fillStyle = '#e6ddc4'; c.font = '14px system-ui';
    c.fillText('One night survived. One light kept alive.', W / 2, 188);
    c.fillStyle = '#b9c6ad'; c.font = '11px system-ui'; c.fillText('PRESS R TO BEGIN AGAIN', W / 2, 207);
    return;
  }
  c.fillStyle = 'rgba(6,13,20,.72)'; c.fillRect(0, 0, W, H);
  c.textAlign = 'center'; c.fillStyle = state.ended === 'survived' ? '#f2d48f' : '#e78c82'; c.font = 'bold 46px Georgia';
  c.fillText(state.ended === 'survived' ? 'DAWN HOLDS' : 'THE BOG GOES QUIET', W / 2, H / 2 - 24);
  c.fillStyle = '#e8e0ca'; c.font = '15px system-ui'; c.fillText(state.ended === 'survived' ? 'You kept one light alive through the long dark.' : 'The wraith found the dark inside your defenses.', W / 2, H / 2 + 10);
  c.fillStyle = '#cfbd95'; c.font = '700 12px system-ui'; c.fillText('PRESS R TO BEGIN AGAIN', W / 2, H / 2 + 52);
}

// Ambient color follows the actual clock; it remains visible in the playable view.
function drawAtmosphere(c, state) {
  const phase = state.tick % (DAY_TICKS * 2);
  const dusk = phase >= DAY_TICKS - 160 && phase < DAY_TICKS + 160;
  const dawn = state.ended === 'survived';
  if (dusk || dawn) {
    const wash = c.createLinearGradient(0, H, W, 0);
    wash.addColorStop(0, dusk ? 'rgba(229,149,81,.23)' : 'rgba(236,212,145,.18)');
    wash.addColorStop(.52, 'rgba(111,143,146,.02)');
    wash.addColorStop(1, dusk ? 'rgba(36,65,108,.24)' : 'rgba(131,183,182,.11)');
    c.fillStyle = wash; c.fillRect(0, 0, W, H);
  }
  const drift = Math.sin(state.tick / 180) * 28;
  for (let band = 0; band < 3; band++) {
    c.fillStyle = dawn ? 'rgba(191,216,199,.12)' : 'rgba(164,194,185,.045)';
    c.beginPath(); c.ellipse(190 + band * 310 + drift, 205 + band * 125, 260, 23 + band * 8, -.16, 0, Math.PI * 2); c.fill();
  }
}
