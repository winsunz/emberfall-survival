// EMBERFALL renderer: every pixel is drawn here — terrain, firelight,
// the player, the beasts, the HUD, the craft panel and the end screens.
import {
  BEAST, DAY_LENGTH, FIRE, FONT, FORESTS, LAKE, NIGHTS_TO_WIN, NIGHT_LENGTH, NODE, PALETTE,
  RECIPES, RECIPE_ORDER, ROCK_ZONE, STATS, VIEW, WORLD,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'dead';
export const SCREEN_WIN = 'won';

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW.width;
  light.height = VIEW.height;
  const lctx = light.getContext('2d');
  let t = 0;

  function circle(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function text(str, x, y, size, color, align, weight) {
    ctx.font = `${weight ?? 600} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align ?? 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  function bar(x, y, w, h, frac, color, label, valueText) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.max(0, Math.min(1, frac))), h - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    text(label, x, y - 8, 11, PALETTE.text, 'left', 700);
    if (valueText) text(valueText, x + w, y - 8, 11, PALETTE.text, 'right', 700);
  }

  function drawGround(state) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cam = state.cam;
    // Biome patches, drawn in world space then translated by the camera.
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const f of FORESTS) {
      ctx.fillStyle = PALETTE.forestFloor;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, f.rx, f.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const rz = ROCK_ZONE;
    ctx.fillStyle = PALETTE.rockGround;
    ctx.beginPath();
    ctx.ellipse(rz.x, rz.y, rz.rx, rz.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    const lake = LAKE;
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(lake.x, lake.y, lake.rx + 26, lake.ry + 22, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(lake.x, lake.y, 20, lake.x, lake.y, lake.rx);
    grad.addColorStop(0, PALETTE.waterDeep);
    grad.addColorStop(1, PALETTE.water);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(lake.x, lake.y, lake.rx, lake.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(lake.x, lake.y, lake.rx - 26, lake.ry - 20, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Scattered decor.
    for (const d of state.decor) {
      if (d.x < cam.x - 30 || d.x > cam.x + VIEW.width + 30 || d.y < cam.y - 30 || d.y > cam.y + VIEW.height + 30) continue;
      if (d.kind === 'tuft') {
        ctx.strokeStyle = '#55763a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(d.x - 5 * d.s, d.y);
        ctx.lineTo(d.x - 7 * d.s, d.y - 9 * d.s);
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x, d.y - 11 * d.s);
        ctx.moveTo(d.x + 5 * d.s, d.y);
        ctx.lineTo(d.x + 7 * d.s, d.y - 9 * d.s);
        ctx.stroke();
      } else if (d.kind === 'pebble') {
        circle(d.x, d.y, 3 * d.s, '#7d7a6e');
      } else {
        circle(d.x, d.y, 3 * d.s, '#d8a0b0');
        circle(d.x + 4, d.y - 2, 2.5 * d.s, '#e8c85a');
      }
    }
    ctx.restore();
  }

  function drawTree(n, sway) {
    const x = n.x;
    const y = n.y;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 4, y - 6, 8, 16);
    const lean = Math.sin(t * 0.8 + sway) * 2;
    const layers = [[-26, 22, 0], [-19, 17, -16], [-12, 12, -30]];
    for (const [w, h, dy] of layers) {
      ctx.fillStyle = PALETTE.pine;
      ctx.beginPath();
      ctx.moveTo(x + lean + w, y + dy + 8);
      ctx.lineTo(x + lean, y + dy - h);
      ctx.lineTo(x + lean - w, y + dy + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.pineLight;
    ctx.beginPath();
    ctx.moveTo(x + lean - 8, y - 22);
    ctx.lineTo(x + lean, y - 40);
    ctx.lineTo(x + lean + 8, y - 22);
    ctx.closePath();
    ctx.fill();
    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 16, y - 52, 32, 5);
      ctx.fillStyle = PALETTE.ok;
      ctx.fillRect(x - 15, y - 51, 30 * (n.hp / n.maxHp), 3);
    }
  }

  function drawNode(n) {
    const x = n.x;
    const y = n.y;
    if (n.kind === 'tree') {
      drawTree(n, n.sway);
      return;
    }
    if (n.kind === 'rock') {
      if (n.ruin) {
        ctx.fillStyle = PALETTE.ruin;
        ctx.fillRect(x - 12, y - 34, 24, 40);
        ctx.fillStyle = '#7e776e';
        ctx.fillRect(x - 14, y - 38, 28, 8);
        text('II', x, y - 12, 16, '#6a635b', 'center', 700);
        return;
      }
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 10);
      ctx.lineTo(x - 14, y - 18);
      ctx.lineTo(x + 6, y - 24);
      ctx.lineTo(x + 22, y - 6);
      ctx.lineTo(x + 16, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 18);
      ctx.lineTo(x + 6, y - 24);
      ctx.lineTo(x + 14, y - 8);
      ctx.lineTo(x - 4, y - 2);
      ctx.closePath();
      ctx.fill();
      return;
    }
    if (n.kind === 'bush') {
      ctx.fillStyle = '#3f6b2e';
      circle(x - 10, y - 4, 12, '#3f6b2e');
      circle(x + 10, y - 4, 12, '#3f6b2e');
      circle(x, y - 12, 13, '#4c7d38');
      for (const [bx, by] of [[-8, -14], [6, -18], [12, -6], [-2, -4]]) {
        circle(x + bx, y + by, 3.5, PALETTE.berry);
      }
      return;
    }
    // flint
    ctx.fillStyle = PALETTE.flint;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 6);
    ctx.lineTo(x - 4, y - 12);
    ctx.lineTo(x + 4, y - 2);
    ctx.lineTo(x + 12, y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6a655e';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 12);
    ctx.lineTo(x + 2, y - 14);
    ctx.lineTo(x + 4, y - 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawStructure(s) {
    const x = s.x;
    const y = s.y;
    if (s.kind === 'campfire') {
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        circle(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 6, '#8a8d94');
      }
      ctx.strokeStyle = '#6a4a28';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 2);
      ctx.lineTo(x + 12, y - 6);
      ctx.moveTo(x - 12, y - 6);
      ctx.lineTo(x + 12, y - 2);
      ctx.stroke();
      const fl = 1 + Math.sin(t * 11 + x) * 0.12 + Math.sin(t * 23) * 0.06;
      ctx.fillStyle = PALETTE.fireEdge;
      ctx.beginPath();
      ctx.moveTo(x - 13, y - 4);
      ctx.quadraticCurveTo(x - 10, y - 34 * fl, x, y - 40 * fl);
      ctx.quadraticCurveTo(x + 10, y - 34 * fl, x + 13, y - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireMid;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 4);
      ctx.quadraticCurveTo(x - 6, y - 24 * fl, x, y - 28 * fl);
      ctx.quadraticCurveTo(x + 6, y - 24 * fl, x + 8, y - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      circle(x, y - 8, 5 * fl, PALETTE.fireCore);
      return;
    }
    if (s.kind === 'wall') {
      ctx.fillStyle = '#7a5230';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * 16 - 7, y + 16);
        ctx.lineTo(x + i * 16 - 7, y - 18);
        ctx.lineTo(x + i * 16, y - 26);
        ctx.lineTo(x + i * 16 + 7, y - 18);
        ctx.lineTo(x + i * 16 + 7, y + 16);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#5a3a20';
      ctx.fillRect(x - 26, y - 8, 52, 4);
      if (s.hp < s.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x - 24, y - 38, 48, 5);
        ctx.fillStyle = PALETTE.danger;
        ctx.fillRect(x - 23, y - 37, 46 * (s.hp / s.maxHp), 3);
      }
      return;
    }
    if (s.kind === 'spike') {
      ctx.fillStyle = '#c9b18a';
      for (const [sx, sy] of [[-12, 6], [0, -4], [12, 6], [-6, -8], [8, -8]]) {
        ctx.beginPath();
        ctx.moveTo(x + sx - 5, y + sy + 8);
        ctx.lineTo(x + sx, y + sy - 12);
        ctx.lineTo(x + sx + 5, y + sy + 8);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }
    // workbench
    ctx.fillStyle = '#6a4a28';
    ctx.fillRect(x - 22, y - 6, 44, 8);
    ctx.fillRect(x - 18, y + 2, 5, 14);
    ctx.fillRect(x + 13, y + 2, 5, 14);
    ctx.fillStyle = '#c9b18a';
    ctx.fillRect(x - 14, y - 12, 10, 6);
    ctx.fillStyle = '#8a8d94';
    ctx.fillRect(x + 4, y - 12, 12, 5);
  }

  function drawPlayer(p) {
    const x = p.x;
    const y = p.y;
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
    const swing = p.swingT > 0 ? Math.sin((1 - p.swingT / 0.34) * Math.PI) : 0;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // cloak
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 12);
    ctx.quadraticCurveTo(x - 15, y - 8 + bob, x, y - 12 + bob);
    ctx.quadraticCurveTo(x + 15, y - 8 + bob, x + 13, y + 12);
    ctx.closePath();
    ctx.fill();
    // belt + hood
    ctx.fillStyle = '#5a3a20';
    ctx.fillRect(x - 11, y + 2, 22, 3);
    ctx.fillStyle = PALETTE.playerHood;
    circle(x, y - 14 + bob, 10, PALETTE.playerHood);
    ctx.fillStyle = PALETTE.playerSkin;
    const fx = Math.cos(p.dir) * 4;
    const fy = Math.sin(p.dir) * 3;
    circle(x + fx, y - 13 + bob + fy, 5.5, PALETTE.playerSkin);
    // swinging arm / tool
    if (p.swingT > 0) {
      const a = p.dir + (swing - 0.5) * 2.2;
      const hx = x + Math.cos(a) * 26;
      const hy = y - 6 + Math.sin(a) * 26;
      ctx.strokeStyle = '#e8b98a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      if (p.swingKind === 'axe') {
        ctx.strokeStyle = '#6a4a28';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + Math.cos(a + 0.5) * 12, hy + Math.sin(a + 0.5) * 12);
        ctx.stroke();
        ctx.fillStyle = '#c9ccd2';
        ctx.beginPath();
        ctx.arc(hx + Math.cos(a + 0.5) * 14, hy + Math.sin(a + 0.5) * 14, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // torch flame
    if (p.torchLit) {
      const tx = x - Math.cos(p.dir) * 14;
      const ty = y - 8 + Math.sin(t * 9) * 1;
      ctx.fillStyle = PALETTE.fireMid;
      ctx.beginPath();
      ctx.moveTo(tx - 5, ty);
      ctx.quadraticCurveTo(tx, ty - 14, tx + 5, ty);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      circle(tx, ty - 3, 3, PALETTE.fireCore);
    }
  }

  function drawBeast(b, state) {
    const x = b.x;
    const y = b.y;
    const run = Math.sin(t * 14 + b.id) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const flash = b.hitFlash > 0;
    ctx.fillStyle = flash ? '#e8e2d2' : PALETTE.beast;
    ctx.beginPath();
    ctx.ellipse(x, y, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // head toward the player
    const a = Math.atan2(state.player.y - b.y, state.player.x - b.x);
    const hx = x + Math.cos(a) * 18;
    const hy = y + Math.sin(a) * 4;
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 5, hy - 7);
    ctx.lineTo(hx - 8, hy - 15);
    ctx.lineTo(hx - 1, hy - 9);
    ctx.moveTo(hx + 5, hy - 7);
    ctx.lineTo(hx + 8, hy - 15);
    ctx.lineTo(hx + 1, hy - 9);
    ctx.fill();
    // eyes
    circle(hx + Math.cos(a) * 4 - 3, hy - 2, 2, PALETTE.beastEye);
    circle(hx + Math.cos(a) * 4 + 3, hy - 2, 2, PALETTE.beastEye);
    // legs
    ctx.strokeStyle = flash ? '#e8e2d2' : PALETTE.beast;
    ctx.lineWidth = 4;
    for (const [lx, lo] of [[-10, 0], [-3, 1], [4, 0], [11, 1]]) {
      ctx.beginPath();
      ctx.moveTo(x + lx, y + 6);
      ctx.lineTo(x + lx + (lo ? run : -run), y + 13);
      ctx.stroke();
    }
    // tail
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 2);
    ctx.quadraticCurveTo(x - 30, y - 8 + run, x - 28, y + 2);
    ctx.stroke();
    if (b.hp < b.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 18, y - 26, 36, 5);
      ctx.fillStyle = PALETTE.danger;
      ctx.fillRect(x - 17, y - 25, 34 * (b.hp / b.maxHp), 3);
    }
  }

  function drawCrow(c) {
    const x = c.x;
    const y = c.y;
    const flap = Math.sin(c.flap) * 8;
    ctx.fillStyle = PALETTE.crow;
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.quadraticCurveTo(x - 16, y - 8 - flap, x - 20, y - 2 - flap);
    ctx.quadraticCurveTo(x - 12, y + 2, x - 8, y + 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 8, y);
    ctx.quadraticCurveTo(x + 16, y - 8 - flap, x + 20, y - 2 - flap);
    ctx.quadraticCurveTo(x + 12, y + 2, x + 8, y + 2);
    ctx.fill();
    circle(x + 9, y - 3, 4, PALETTE.crow);
    ctx.fillStyle = PALETTE.gold;
    circle(x + 11, y - 4, 1.5, PALETTE.gold);
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      if (pt.kind === 'ember') {
        ctx.fillStyle = pt.color;
        circle(pt.x, pt.y, pt.size, pt.color);
      } else if (pt.kind === 'leaf') {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, pt.size, pt.size * 0.6);
      } else if (pt.kind === 'chip') {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      } else if (pt.kind === 'spark') {
        ctx.fillStyle = '#ffd23e';
        ctx.fillRect(pt.x - 1, pt.y - 1, 3, 3);
      } else if (pt.kind === 'poof') {
        ctx.fillStyle = pt.color;
        circle(pt.x, pt.y, pt.size + (1 - a) * 8, pt.color);
      } else if (pt.kind === 'feather') {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, 5, 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters(state) {
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / 1.2);
      text(f.text, f.x, f.y, 15, f.color, 'center', 800);
    }
    ctx.globalAlpha = 1;
  }

  function drawLighting(state) {
    const p = state.player;
    const isNight = state.phase === 'night';
    const duskT = state.phase === 'day' ? Math.max(0, (state.phaseT - 0.72) / 0.28) : 0;
    if (!isNight && duskT <= 0) return;
    const alpha = isNight ? 0.5 + state.phaseT * 0.32 : duskT * 0.3;
    lctx.clearRect(0, 0, VIEW.width, VIEW.height);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = isNight ? `rgba(5, 8, 22, ${alpha})` : `rgba(60, 24, 48, ${alpha})`;
    lctx.fillRect(0, 0, VIEW.width, VIEW.height);
    lctx.globalCompositeOperation = 'destination-out';
    const cam = state.cam;
    const hole = (wx, wy, r) => {
      const sx = wx - cam.x;
      const sy = wy - cam.y;
      const g = lctx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, r, 0, Math.PI * 2);
      lctx.fill();
    };
    for (const s of state.structures) {
      if (s.kind === 'campfire') hole(s.x, s.y, FIRE.lightRadius);
    }
    hole(p.x, p.y, p.torchLit ? 170 : 70);
    ctx.drawImage(light, 0, 0);
  }

  function drawHUD(state, ui, screen) {
    const p = state.player;
    ctx.fillStyle = PALETTE.hudBg;
    ctx.fillRect(12, 12, 250, 108);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(12.5, 12.5, 250, 108);
    bar(24, 34, 200, 12, p.hp / STATS.maxHp, '#d8443a', 'HP', `${Math.ceil(p.hp)}`);
    bar(24, 58, 200, 12, p.hunger / STATS.maxHunger, '#e8912a', 'HUNGER', `${Math.ceil(p.hunger)}`);
    bar(24, 82, 200, 12, p.warmth / STATS.maxWarmth, '#4a90d8', 'WARMTH', `${Math.ceil(p.warmth)}`);
    bar(24, 106, 200, 12, p.stamina / STATS.maxStamina, '#7ec850', 'STAMINA', `${Math.ceil(p.stamina)}`);

    // Day / night clock, top centre.
    ctx.fillStyle = PALETTE.hudBg;
    ctx.fillRect(VIEW.width / 2 - 150, 12, 300, 52);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.strokeRect(VIEW.width / 2 - 149.5, 12.5, 300, 52);
    const phaseLabel = state.phase === 'day' ? `DAY ${state.day}` : `NIGHT ${state.day}`;
    text(phaseLabel, VIEW.width / 2, 32, 20, state.phase === 'day' ? '#ffd23e' : '#ff8a7a', 'center', 800);
    const frac = state.phase === 'day' ? state.phaseT : state.phaseT;
    const barW = 260;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(VIEW.width / 2 - barW / 2, 50, barW, 6);
    ctx.fillStyle = state.phase === 'day' ? '#ffd23e' : '#7a86c8';
    ctx.fillRect(VIEW.width / 2 - barW / 2, 50, barW * frac, 6);
    text(
      state.phase === 'day' ? `${Math.ceil((1 - state.phaseT) * DAY_LENGTH)}s of light left` : `${Math.ceil((1 - state.phaseT) * NIGHT_LENGTH)}s until dawn`,
      VIEW.width / 2, 66, 11, PALETTE.muted, 'center', 600,
    );

    // Score, top right.
    ctx.fillStyle = PALETTE.hudBg;
    ctx.fillRect(VIEW.width - 222, 12, 210, 64);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.strokeRect(VIEW.width - 221.5, 12.5, 210, 64);
    text(`SCORE  ${state.score}`, VIEW.width - 24, 32, 17, PALETTE.gold, 'right', 800);
    text(`BEASTS SLAIN ${p.kills}   BUILT ${p.built}`, VIEW.width - 24, 56, 12, PALETTE.text, 'right', 600);

    // Threat banner.
    if (state.phase === 'night' && state.beasts.length > 0) {
      const pulse = 0.6 + Math.sin(t * 6) * 0.4;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = 'rgba(120, 16, 10, 0.85)';
      const label = `!  ${state.beasts.length} NIGHT BEAST${state.beasts.length > 1 ? 'S' : ''} AT THE FIRELINE  !`;
      ctx.font = `800 18px ${FONT}`;
      const w = ctx.measureText(label).width + 36;
      ctx.fillRect(VIEW.width / 2 - w / 2, 74, w, 32);
      ctx.strokeStyle = PALETTE.danger;
      ctx.strokeRect(VIEW.width / 2 - w / 2 + 0.5, 74.5, w, 32);
      text(label, VIEW.width / 2, 91, 18, '#ffd9d0', 'center', 800);
      ctx.globalAlpha = 1;
    }

    // Hotbar, bottom centre.
    const slots = [
      ['WOOD', p.inv.wood, '#8a6a3f'],
      ['STONE', p.inv.stone, '#9a9da4'],
      ['BERRY', p.inv.berry, '#c94f5e'],
      ['FLINT', p.inv.flint, '#3d3a38'],
      ['BANDAGE', p.inv.bandage, '#e8e2d2'],
      ['TORCH', p.inv.torch, '#ff8a2a'],
    ];
    const slotW = 86;
    const totalW = slots.length * slotW + (slots.length - 1) * 6;
    let sx = VIEW.width / 2 - totalW / 2;
    const sy = VIEW.height - 74;
    for (const [label, count, color] of slots) {
      ctx.fillStyle = PALETTE.hudBg;
      ctx.fillRect(sx, sy, slotW, 48);
      ctx.strokeStyle = count > 0 ? PALETTE.hudBorder : 'rgba(255,255,255,0.18)';
      ctx.strokeRect(sx + 0.5, sy + 0.5, slotW, 48);
      circle(sx + 16, sy + 16, 7, color);
      text(label, sx + 30, sy + 16, 11, PALETTE.text, 'left', 700);
      text(String(count), sx + slotW - 10, sy + 36, 18, count > 0 ? '#ffd23e' : PALETTE.muted, 'right', 800);
      sx += slotW + 6;
    }
    // One hint line under the hotbar: controls left, tool right.
    const tool = p.axe ? 'STONE AXE' : 'BARE HANDS';
    const tool2 = p.pickaxe ? ' + STONE PICK' : '';
    text('WASD move · SHIFT sprint · E gather · SPACE / CLICK attack · B craft · 1-8 recipes', 16, VIEW.height - 12, 12, PALETTE.muted, 'left', 600);
    text(`TOOL: ${tool}${tool2} · F eat berry · Q bandage · M sound ${ui.muted ? '(muted)' : ''}`, VIEW.width - 16, VIEW.height - 12, 12, PALETTE.muted, 'right', 600);

    // Gather prompt + progress.
    if (state.player.gatherTarget && !state.player.swingT) {
      const n = state.player.gatherTarget;
      const names = { tree: 'CHOP PINE', rock: 'MINE ROCK', bush: 'PICK BERRIES', flint: 'CHIP FLINT' };
      text(`E — ${names[n.kind] ?? 'GATHER'}`, n.x, n.y - 58, 13, '#ffd23e', 'center', 700);
      if (state.player.gatherT > 0) {
        const need = (n.kind === 'tree' && state.player.axe) || (n.kind === 'rock' && state.player.pickaxe)
          ? 0.5 : 0.95;
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(n.x, n.y - 58, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (state.player.gatherT / need));
        ctx.stroke();
      }
    }

    // Build ghost.
    if (ui.buildKind && ui.mouseWorld) {
      const kind = ui.buildKind;
      const wx = ui.mouseWorld.x;
      const wy = ui.mouseWorld.y;
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = ui.placeOk ? '#7ec850' : '#ff5340';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, wy, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const recipe = RECIPES[kind];
      const costText = Object.entries(recipe.cost).map(([r, n]) => `${n} ${r.toUpperCase()}`).join(' + ');
      text(`${recipe.name} — ${costText}`, wx, wy - 44, 13, ui.placeOk ? '#7ec850' : '#ff5340', 'center', 700);
      if (!ui.placeOk && ui.placeReason) text(ui.placeReason, wx, wy + 44, 12, '#ff5340', 'center', 600);
    }

    // Toasts.
    let ty = VIEW.height - 130;
    for (const toastMsg of state.toasts) {
      ctx.globalAlpha = Math.min(1, toastMsg.life);
      text(toastMsg.text, VIEW.width / 2, ty, 14, toastMsg.color, 'center', 700);
      ty -= 22;
    }
    ctx.globalAlpha = 1;

    // Phase banners (play screen only — the end screens have their own titles).
    if (screen === SCREEN_PLAY && state.phase === 'night' && state.phaseT < 0.07) {
      const a = 1 - state.phaseT / 0.07;
      ctx.globalAlpha = a;
      text(`NIGHT ${state.day}`, VIEW.width / 2, VIEW.height / 2 - 60, 54, '#ff8a7a', 'center', 800);
      text('stay in the firelight', VIEW.width / 2, VIEW.height / 2 - 16, 18, PALETTE.text, 'center', 600);
      ctx.globalAlpha = 1;
    }
    if (screen === SCREEN_PLAY && state.phase === 'day' && state.day > 1 && state.phaseT < 0.07) {
      const a = 1 - state.phaseT / 0.07;
      ctx.globalAlpha = a;
      text(`DAY ${state.day}`, VIEW.width / 2, VIEW.height / 2 - 60, 54, '#ffd23e', 'center', 800);
      ctx.globalAlpha = 1;
    }

    // Hurt flash + low HP pulse.
    if (state.hurtFlash > 0) {
      ctx.fillStyle = `rgba(200, 20, 10, ${state.hurtFlash * 0.45})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (state.player.hp < 30 && state.player.hp > 0) {
      const pulse = 0.1 + Math.sin(t * 4) * 0.06;
      ctx.fillStyle = `rgba(200, 20, 10, ${pulse})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawCraftPanel(state, ui) {
    ui.panelRects.length = 0;
    ctx.fillStyle = 'rgba(6, 8, 6, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const pw = 780;
    const ph = 480;
    const px = VIEW.width / 2 - pw / 2 + (ui.panelShiftX ?? 0);
    const py = VIEW.height / 2 - ph / 2;
    ctx.fillStyle = '#1a1d16';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    text('CRAFT & BUILD', VIEW.width / 2, py + 34, 26, PALETTE.gold, 'center', 800);
    text('Click a recipe or press its number key · B closes', VIEW.width / 2, py + 62, 13, PALETTE.muted, 'center', 600);
    const hasBench = state.structures.some((s) => s.kind === 'workbench');
    const cols = 2;
    const cw = (pw - 60) / cols;
    const ch = 84;
    RECIPE_ORDER.forEach((id, i) => {
      const r = RECIPES[id];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = px + 20 + col * (cw + 20);
      const y = py + 84 + row * (ch + 10);
      const locked = r.needsWorkbench && !hasBench;
      const afford = Object.entries(r.cost).every(([res, n]) => (state.player.inv[res] ?? 0) >= n);
      ctx.fillStyle = locked ? 'rgba(255,255,255,0.04)' : afford ? 'rgba(232,163,61,0.12)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = locked ? 'rgba(255,255,255,0.12)' : PALETTE.hudBorder;
      ctx.strokeRect(x + 0.5, y + 0.5, cw, ch);
      text(`${i + 1}`, x + 12, y + 18, 12, PALETTE.muted, 'left', 700);
      text(r.name, x + 34, y + 20, 16, locked ? '#8a8378' : PALETTE.text, 'left', 700);
      const costText = Object.entries(r.cost).map(([res, n]) => `${n} ${res}`).join(' + ');
      text(costText, x + 34, y + 44, 13, locked ? '#8a8378' : '#ffd23e', 'left', 600);
      text(locked ? 'NEEDS A WORKBENCH' : r.desc, x + 34, y + 66, 12, locked ? '#ff5340' : PALETTE.muted, 'left', 600);
      if (r.kind === 'place') text('PLACE', x + cw - 12, y + 20, 11, PALETTE.gold, 'right', 800);
      ui.panelRects.push({ id, x, y, w: cw, h: ch });
    });
    const inv = state.player.inv;
    text(
      `YOU CARRY — wood ${inv.wood} · stone ${inv.stone} · berry ${inv.berry} · flint ${inv.flint} · bandage ${inv.bandage}`,
      VIEW.width / 2, py + ph - 24, 13, PALETTE.text, 'center', 600,
    );
  }

  function drawTitle(state, ui) {
    ctx.fillStyle = '#0c0e0a';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Ember glow backdrop.
    const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height - 80, 40, VIEW.width / 2, VIEW.height - 80, 560);
    g.addColorStop(0, 'rgba(232, 120, 40, 0.35)');
    g.addColorStop(1, 'rgba(12, 14, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text('EMBERFALL', VIEW.width / 2, 150, 84, PALETTE.gold, 'center', 800);
    text('— 余 烬 之 地 —', VIEW.width / 2, 208, 20, PALETTE.muted, 'center', 600);
    text('The long night is coming. You are the last firekeeper.', VIEW.width / 2, 258, 20, PALETTE.text, 'center', 600);
    text('Gather. Craft. Build. Keep the fire alive — and live through 7 nights.', VIEW.width / 2, 288, 18, PALETTE.text, 'center', 600);
    const lines = [
      'WASD / ARROWS — move      SHIFT — sprint      E — gather',
      'SPACE / CLICK — attack      F — eat a berry      Q — bandage',
      'B — craft & build      1-8 — recipes      P — pause      M — sound',
      '',
      'Warmth falls at night away from fire. Hunger never stops.',
      'Night beasts fear the firelight — but they will chew your walls.',
    ];
    lines.forEach((line, i) => {
      text(line, VIEW.width / 2, 350 + i * 28, 15, i < 3 ? PALETTE.text : PALETTE.muted, 'center', 600);
    });
    const pulse = 0.65 + Math.sin(t * 3) * 0.35;
    ctx.globalAlpha = pulse;
    text('CLICK OR PRESS ENTER TO BEGIN', VIEW.width / 2, 580, 22, '#ffd23e', 'center', 800);
    ctx.globalAlpha = 1;
    if (ui.best > 0) text(`Best run: ${ui.best} night${ui.best === 1 ? '' : 's'} survived`, VIEW.width / 2, 626, 14, PALETTE.muted, 'center', 600);
  }

  function drawEnd(state, ui, won) {
    ctx.fillStyle = won ? 'rgba(20, 26, 12, 0.7)' : 'rgba(16, 6, 6, 0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const p = state.player;
    text(
      won ? 'DAWN OF DAY 8' : 'THE FIRE WENT OUT',
      VIEW.width / 2, 190, 56, won ? PALETTE.gold : PALETTE.danger, 'center', 800,
    );
    text(
      won ? 'You kept the last fire alive through 7 nights.' : `You fell on night ${state.day}. The dark takes the ember.`,
      VIEW.width / 2, 248, 20, PALETTE.text, 'center', 600,
    );
    const rows = [
      ['Nights survived', `${won ? NIGHTS_TO_WIN : state.day - 1} / ${NIGHTS_TO_WIN}`],
      ['Resources gathered', `${p.gathered}`],
      ['Things built', `${p.built}`],
      ['Beasts slain', `${p.kills}`],
      ['Score', `${state.score}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 320 + i * 36;
      text(label, VIEW.width / 2 - 140, y, 17, PALETTE.muted, 'left', 600);
      text(value, VIEW.width / 2 + 140, y, 17, PALETTE.text, 'right', 800);
    });
    const pulse = 0.65 + Math.sin(t * 3) * 0.35;
    ctx.globalAlpha = pulse;
    text('PRESS R TO PLAY AGAIN', VIEW.width / 2, 560, 20, '#ffd23e', 'center', 800);
    ctx.globalAlpha = 1;
    if (ui.best > 0) text(`Best run: ${ui.best} nights survived`, VIEW.width / 2, 606, 14, PALETTE.muted, 'center', 600);
  }

  function draw(state, screen, ui, dt) {
    t += dt;
    const p = state.player;
    const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2 + (state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0)));
    const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2 + (state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0)));
    state.cam = { x: camX, y: camY };

    if (screen === SCREEN_TITLE) {
      drawTitle(state, ui);
      return;
    }
    drawGround(state);
    ctx.save();
    ctx.translate(-camX, -camY);
    // World-space draw, far to near.
    const drawables = [];
    for (const n of state.nodes) drawables.push({ y: n.y, fn: () => drawNode(n) });
    for (const s of state.structures) drawables.push({ y: s.y, fn: () => drawStructure(s) });
    for (const b of state.beasts) drawables.push({ y: b.y, fn: () => drawBeast(b, state) });
    for (const c of state.crows) drawables.push({ y: c.y, fn: () => drawCrow(c) });
    drawables.push({ y: p.y, fn: () => drawPlayer(p) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(state);
    drawFloaters(state);
    ctx.restore();

    drawLighting(state);
    drawHUD(state, ui, screen);
    if (ui.craftOpen) drawCraftPanel(state, ui);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(6, 8, 6, 0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      text('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10, 48, PALETTE.text, 'center', 800);
      text('P or ENTER to resume', VIEW.width / 2, VIEW.height / 2 + 40, 16, PALETTE.muted, 'center', 600);
    }
    if (screen === SCREEN_OVER) drawEnd(state, ui, false);
    if (screen === SCREEN_WIN) drawEnd(state, ui, true);
  }

  return { draw };
}
