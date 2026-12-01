// EMBERFALL world: generation, survival rules, crafting, building, enemy AI.
// Pure logic, no DOM: it runs in the browser and in a headless node test.
import {
  BEAST, DAY_LENGTH, FIRE, FORESTS, LAKE, NIGHTS_TO_WIN, NIGHT_LENGTH, NODE, PLAYER,
  RECIPES, ROCK_ZONE, RUINS, SPAWN, STATS, WORLD,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_DIE = 2;
export const EVENT_WIN = 4;
export const EVENT_PICKUP = 8;
export const EVENT_CRAFT = 16;
export const EVENT_BUILD = 32;
export const EVENT_BEAST_DIE = 64;
export const EVENT_NIGHT = 128;
export const EVENT_DAWN = 256;
export const EVENT_DENIED = 512;
export const EVENT_EAT = 1024;
export const EVENT_HEAL = 2048;
export const EVENT_GROWL = 8192;
export const EVENT_CAW = 16384;
export const EVENT_CHOP = 32768;
export const EVENT_MINE = 65536;

const CYCLE = DAY_LENGTH + NIGHT_LENGTH;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
function inEllipse(x, y, e) {
  const dx = (x - e.x) / e.rx;
  const dy = (y - e.y) / e.ry;
  return dx * dx + dy * dy < 1;
}
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createWorld(rng) {
  const state = {
    seed: 0,
    time: 0,
    day: 1,
    phase: 'day',
    phaseT: 0,
    outcome: null,
    score: 0,
    player: null,
    nodes: [],
    structures: [],
    beasts: [],
    crows: [],
    particles: [],
    floaters: [],
    toasts: [],
    respawns: [],
    decor: [],
    shake: 0,
    hurtFlash: 0,
    nightSpawned: 0,
    crowSpawnedToday: false,
    buildMode: null,
    nextId: 1,
  };

  function toast(text, color) {
    state.toasts.push({ text, life: 3.6, color: color ?? '#f2ead8' });
    if (state.toasts.length > 4) state.toasts.shift();
  }
  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, life: 1.2, color: color ?? '#f2ead8' });
  }
  function burst(x, y, kind, n, color) {
    for (let i = 0; i < n; i += 1) {
      if (state.particles.length > 420) return;
      const a = rng.next() * Math.PI * 2;
      const sp = rng.range(20, 130);
      state.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: rng.range(0.4, 1.0), maxLife: 1.0, kind, color, size: rng.range(2, 5),
      });
    }
  }
  function ember(x, y) {
    if (state.particles.length > 420) return;
    state.particles.push({
      x: x + rng.range(-8, 8), y: y + rng.range(-4, 4),
      vx: rng.range(-6, 6), vy: rng.range(-55, -25),
      life: rng.range(0.6, 1.4), maxLife: 1.4, kind: 'ember', color: '#ffb347', size: rng.range(1.5, 3),
    });
  }

  function scatterNode(kind, zone, count) {
    for (let i = 0; i < count; i += 1) {
      const x = rng.range(zone.x - zone.rx, zone.x + zone.rx);
      const y = rng.range(zone.y - zone.ry, zone.y + zone.ry);
      if (dist(x, y, SPAWN.x, SPAWN.y) < 170) continue;
      if (inEllipse(x, y, LAKE)) continue;
      if (state.nodes.some((n) => dist(n.x, n.y, x, y) < 56)) continue;
      state.nodes.push({
        id: state.nextId, kind, x, y,
        hp: NODE[kind].hp, maxHp: NODE[kind].hp, sway: rng.next() * Math.PI * 2,
      });
      state.nextId += 1;
    }
  }

  function genWorld() {
    state.nodes = [];
    state.structures = [];
    state.beasts = [];
    state.crows = [];
    state.particles = [];
    state.floaters = [];
    state.toasts = [];
    state.respawns = [];
    state.decor = [];
    for (let i = 0; i < 380; i += 1) {
      state.decor.push({
        x: rng.range(40, WORLD.width - 40), y: rng.range(40, WORLD.height - 40),
        kind: rng.pick(['tuft', 'tuft', 'tuft', 'pebble', 'flower']),
        rot: rng.next() * Math.PI * 2, s: rng.range(0.7, 1.4),
      });
    }
    scatterNode('tree', FORESTS[0], 26);
    scatterNode('tree', FORESTS[1], 22);
    scatterNode('tree', { x: 1280, y: 800, rx: 1200, ry: 750 }, 8);
    scatterNode('rock', ROCK_ZONE, 14);
    scatterNode('rock', { x: 1280, y: 800, rx: 1200, ry: 750 }, 12);
    scatterNode('bush', { x: 1280, y: 800, rx: 1150, ry: 700 }, 22);
    scatterNode('flint', { x: 1950, y: 620, rx: 420, ry: 260 }, 8);
    scatterNode('flint', { x: 1280, y: 800, rx: 900, ry: 600 }, 5);
    scatterNode('flint', RUINS, 6);
    scatterNode('rock', RUINS, 4);
    // Ruin pillars: stone nodes that read as old walls.
    for (let i = 0; i < 3; i += 1) {
      state.nodes.push({
        id: state.nextId, kind: 'rock', ruin: true,
        x: RUINS.x - 60 + i * 60, y: RUINS.y - 30,
        hp: NODE.rock.hp, maxHp: NODE.rock.hp, sway: 0,
      });
      state.nextId += 1;
    }
  }

  function resetPlayer() {
    state.player = {
      x: SPAWN.x, y: SPAWN.y, dir: -Math.PI / 2,
      hp: STATS.maxHp, hunger: STATS.maxHunger, warmth: STATS.maxWarmth,
      stamina: STATS.maxStamina,
      moving: false, sprinting: false, walkPhase: 0,
      swingT: 0, swingKind: 'hand', gatherT: 0, gatherTarget: null,
      inv: { wood: 0, stone: 0, berry: 0, flint: 0, bandage: 0, torch: 0 },
      axe: false, pickaxe: false, torchLit: false,
      kills: 0, gathered: 0, built: 0, crafted: 0,
    };
  }

  function reset() {
    state.time = 0;
    state.day = 1;
    state.phase = 'day';
    state.phaseT = 0;
    state.outcome = null;
    state.score = 0;
    state.shake = 0;
    state.hurtFlash = 0;
    state.nightSpawned = 0;
    state.crowSpawnedToday = false;
    state.buildMode = null;
    state.nextId = 1;
    genWorld();
    resetPlayer();
    toast('Day 1 — gather wood and stone before dark.', '#e8a33d');
    toast('The fire is your only friend at night.', '#b9b09a');
  }

  function nearestNode(x, y, range) {
    let best = null;
    let bestD = range;
    for (const n of state.nodes) {
      const d = dist(x, y, n.x, n.y);
      if (d < bestD + NODE[n.kind].radius) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  function nearestFire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const s of state.structures) {
      if (s.kind !== 'campfire') continue;
      const d = dist(x, y, s.x, s.y);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best ? { s: best, d: bestD } : null;
  }

  function blockedAt(x, y, ignoreBeast) {
    for (const n of state.nodes) {
      if (dist(x, y, n.x, n.y) < PLAYER.radius + NODE[n.kind].radius - 6) return true;
    }
    for (const s of state.structures) {
      if (s.kind === 'wall' && dist(x, y, s.x, s.y) < PLAYER.radius + 24) return true;
      if (s.kind === 'workbench' && dist(x, y, s.x, s.y) < PLAYER.radius + 24) return true;
    }
    if (!ignoreBeast) {
      for (const b of state.beasts) {
        if (dist(x, y, b.x, b.y) < PLAYER.radius + 14) return true;
      }
    }
    return false;
  }

  function canPlace(kind, x, y) {
    const p = state.player;
    if (!p || state.outcome) return { ok: false, reason: 'not now' };
    if (dist(x, y, p.x, p.y) > 150) return { ok: false, reason: 'too far — build near yourself' };
    if (x < 40 || y < 40 || x > WORLD.width - 40 || y > WORLD.height - 40) return { ok: false, reason: 'too close to the edge' };
    if (inEllipse(x, y, LAKE)) return { ok: false, reason: 'cannot build in the lake' };
    for (const n of state.nodes) {
      if (dist(x, y, n.x, n.y) < 52) return { ok: false, reason: 'blocked by the wilds' };
    }
    for (const s of state.structures) {
      if (dist(x, y, s.x, s.y) < 56) return { ok: false, reason: 'too close to another build' };
    }
    if (dist(x, y, p.x, p.y) < 44) return { ok: false, reason: 'too close to you' };
    return { ok: true };
  }

  function tryCraft(id) {
    const recipe = RECIPES[id];
    const p = state.player;
    if (!recipe || !p || state.outcome) return EVENT_DENIED;
    if (recipe.needsWorkbench && !state.structures.some((s) => s.kind === 'workbench')) {
      toast(`Needs a Workbench first.`, '#ff5340');
      return EVENT_DENIED;
    }
    for (const [res, n] of Object.entries(recipe.cost)) {
      if ((p.inv[res] ?? 0) < n) {
        toast(`Not enough ${res} for ${recipe.name}.`, '#ff5340');
        return EVENT_DENIED;
      }
    }
    // Placed builds pay when they go down, not when the ghost is picked up.
    if (recipe.kind !== 'place') {
      for (const [res, n] of Object.entries(recipe.cost)) p.inv[res] -= n;
    }
    p.crafted += 1;
    if (recipe.kind === 'tool') {
      if (id === 'axe') p.axe = true;
      if (id === 'pickaxe') p.pickaxe = true;
      if (id === 'torch') {
        p.torchLit = true;
        p.inv.torch = 1;
      }
      toast(`Crafted ${recipe.name}.`, '#7ec850');
      return EVENT_CRAFT;
    }
    if (recipe.kind === 'use') {
      p.inv.bandage += 1;
      toast(`Crafted a Bandage. Press Q to use it.`, '#7ec850');
      return EVENT_CRAFT;
    }
    state.buildMode = id;
    toast(`${recipe.name} — click the ground to place it. Right-click to cancel.`, '#e8a33d');
    return EVENT_CRAFT;
  }

  function tryPlace(kind, x, y) {
    const p = state.player;
    const recipe = RECIPES[kind];
    if (!recipe || !p) return EVENT_DENIED;
    const check = canPlace(kind, x, y);
    if (!check.ok) {
      toast(check.reason, '#ff5340');
      return EVENT_DENIED;
    }
    for (const [res, n] of Object.entries(recipe.cost)) {
      if ((p.inv[res] ?? 0) < n) {
        toast(`Not enough ${res} for ${recipe.name}.`, '#ff5340');
        return EVENT_DENIED;
      }
    }
    for (const [res, n] of Object.entries(recipe.cost)) p.inv[res] -= n;
    const hp = kind === 'wall' ? 60 : kind === 'campfire' ? 9999 : kind === 'spike' ? 30 : 80;
    state.structures.push({
      id: state.nextId, kind, x, y, hp, maxHp: hp, lit: kind === 'campfire',
    });
    state.nextId += 1;
    p.built += 1;
    state.buildMode = null;
    burst(x, y, 'chip', 10, '#d8c49a');
    toast(kind === 'campfire' ? 'The fire catches. Stay in its light.' : `Built ${recipe.name}.`, '#7ec850');
    return EVENT_BUILD;
  }

  function gatherHit(node) {
    const p = state.player;
    const spec = NODE[node.kind];
    const hasTool = (node.kind === 'tree' && p.axe) || (node.kind === 'rock' && p.pickaxe);
    const yieldMap = hasTool ? spec.toolYield : spec.yield;
    node.hp -= 1;
    let evt = EVENT_PICKUP;
    for (const [res, n] of Object.entries(yieldMap)) {
      p.inv[res] = (p.inv[res] ?? 0) + n;
      p.gathered += n;
      floater(node.x, node.y - 26, `+${n} ${res.toUpperCase()}`, '#ffd23e');
    }
    if (node.kind === 'tree') {
      evt = EVENT_CHOP;
      burst(node.x, node.y, 'chip', 8, '#8a6a3f');
    } else if (node.kind === 'rock') {
      evt = EVENT_MINE;
      burst(node.x, node.y, 'chip', 8, '#9a9da4');
    } else {
      burst(node.x, node.y, 'leaf', 8, '#7ec850');
    }
    if (node.hp <= 0) {
      const idx = state.nodes.indexOf(node);
      if (idx !== -1) state.nodes.splice(idx, 1);
      state.respawns.push({ kind: node.kind, t: 90 });
      burst(node.x, node.y, 'leaf', 16, node.kind === 'tree' ? '#3a7340' : '#9a9da4');
      if (node.kind === 'tree') toast('A pine comes down. The forest grows back — slowly.', '#b9b09a');
    }
    return evt;
  }

  function swingAttack() {
    const p = state.player;
    p.swingT = PLAYER.swingSeconds;
    p.swingKind = p.axe ? 'axe' : 'hand';
    let evt = 0;
    const inArc = (tx, ty, range) => {
      const d = dist(p.x, p.y, tx, ty);
      if (d > range + 20) return false;
      const a = Math.atan2(ty - p.y, tx - p.x);
      let diff = Math.abs(a - p.dir);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      return diff < PLAYER.attackArc;
    };
    for (const b of [...state.beasts]) {
      if (inArc(b.x, b.y, PLAYER.attackRange)) {
        b.hp -= p.axe ? 20 : 12;
        b.hitFlash = 0.15;
        floater(b.x, b.y - 20, `-${p.axe ? 20 : 12}`, '#ff5340');
        burst(b.x, b.y, 'spark', 8, '#ff5340');
        if (b.hp <= 0) killBeast(b);
        evt |= EVENT_HIT;
      }
    }
    for (const c of [...state.crows]) {
      if (inArc(c.x, c.y, PLAYER.attackRange + 10)) {
        burst(c.x, c.y, 'feather', 10, '#17161c');
        state.crows.splice(state.crows.indexOf(c), 1);
        floater(c.x, c.y - 10, 'SWATTED', '#f2ead8');
        evt |= EVENT_HIT;
      }
    }
    const node = nearestNode(p.x + Math.cos(p.dir) * 40, p.y + Math.sin(p.dir) * 40, 60);
    if (node && inArc(node.x, node.y, PLAYER.attackRange + 24)) {
      evt |= gatherHit(node);
    }
    return evt;
  }

  function killBeast(b) {
    const idx = state.beasts.indexOf(b);
    if (idx !== -1) state.beasts.splice(idx, 1);
    state.player.kills += 1;
    burst(b.x, b.y, 'poof', 16, '#3a3348');
    floater(b.x, b.y - 24, 'SLAIN', '#ffd23e');
  }

  function spawnBeast() {
    const edge = rng.int(0, 3);
    let x;
    let y;
    if (edge === 0) { x = rng.range(60, WORLD.width - 60); y = 60; }
    else if (edge === 1) { x = rng.range(60, WORLD.width - 60); y = WORLD.height - 60; }
    else if (edge === 2) { x = 60; y = rng.range(60, WORLD.height - 60); }
    else { x = WORLD.width - 60; y = rng.range(60, WORLD.height - 60); }
    const night = state.day;
    state.beasts.push({
      id: state.nextId, x, y,
      hp: BEAST.baseHp + BEAST.hpPerNight * (night - 1),
      maxHp: BEAST.baseHp + BEAST.hpPerNight * (night - 1),
      speed: BEAST.baseSpeed + BEAST.speedPerNight * (night - 1),
      state: 'seek', biteCd: 0, hitFlash: 0,
      circleAngle: rng.next() * Math.PI * 2,
      boldT: rng.range(4, 9), chargeT: 0, growled: false,
    });
    state.nextId += 1;
  }

  function spawnCrow() {
    const x = rng.range(100, WORLD.width - 100);
    const y = 80;
    state.crows.push({ id: state.nextId, x, y, state: 'approach', flap: 0 });
    state.nextId += 1;
  }

  function stepBeasts(dt) {
    const p = state.player;
    let evt = 0;
    for (const b of [...state.beasts]) {
      b.biteCd = Math.max(0, b.biteCd - dt);
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      b.boldT -= dt;
      const fire = nearestFire(b.x, b.y);
      const fireD = fire ? fire.d : Infinity;
      if (state.phase === 'day') {
        // Dawn burns them; they flee for the tree line.
        b.hp -= 30 * dt;
        const a = Math.atan2(b.y - p.y, b.x - p.x);
        b.x += Math.cos(a) * b.speed * 1.4 * dt;
        b.y += Math.sin(a) * b.speed * 1.4 * dt;
        if (b.hp <= 0 || b.x < 30 || b.y < 30 || b.x > WORLD.width - 30 || b.y > WORLD.height - 30) {
          if (b.hp <= 0) burst(b.x, b.y, 'poof', 10, '#3a3348');
          state.beasts.splice(state.beasts.indexOf(b), 1);
        }
        continue;
      }
      if (fire && fireD < FIRE.burnRadius) {
        // The fire itself burns them; they scramble out of it.
        b.hp -= FIRE.burnDps * dt;
        const a = Math.atan2(b.y - fire.s.y, b.x - fire.s.x);
        b.x += Math.cos(a) * b.speed * dt;
        b.y += Math.sin(a) * b.speed * dt;
        if (b.hp <= 0) {
          killBeast(b);
          evt |= EVENT_BEAST_DIE;
        }
        continue;
      }
      const playerNearFire = fire && dist(p.x, p.y, fire.s.x, fire.s.y) < FIRE.safeRadius;
      const dPlayer = dist(b.x, b.y, p.x, p.y);
      if (b.chargeT > 0) {
        b.chargeT -= dt;
        const a = Math.atan2(p.y - b.y, p.x - b.x);
        b.x += Math.cos(a) * b.speed * 1.7 * dt;
        b.y += Math.sin(a) * b.speed * 1.7 * dt;
      } else if (playerNearFire && fire) {
        // Circle the firelight, testing the camp's walls.
        b.circleAngle += dt * 0.45;
        const tx = fire.s.x + Math.cos(b.circleAngle) * (FIRE.safeRadius + 55);
        const ty = fire.s.y + Math.sin(b.circleAngle) * (FIRE.safeRadius + 55);
        const a = Math.atan2(ty - b.y, tx - b.x);
        b.x += Math.cos(a) * b.speed * 0.8 * dt;
        b.y += Math.sin(a) * b.speed * 0.8 * dt;
        if (b.boldT <= 0) {
          b.boldT = rng.range(8, 13);
          // At most two beasts charge at once: a lone keeper can hold the line.
          const charging = state.beasts.filter((other) => other.chargeT > 0).length;
          if (charging < 2) b.chargeT = 2.2;
          if (!b.growled) {
            b.growled = true;
            evt |= EVENT_GROWL;
          }
        }
      } else {
        const a = Math.atan2(p.y - b.y, p.x - b.x);
        b.x += Math.cos(a) * b.speed * dt;
        b.y += Math.sin(a) * b.speed * dt;
      }
      b.x = clamp(b.x, 20, WORLD.width - 20);
      b.y = clamp(b.y, 20, WORLD.height - 20);
      // Chew the nearest wall in reach.
      for (const s of [...state.structures]) {
        if (s.kind !== 'wall') continue;
        if (dist(b.x, b.y, s.x, s.y) < 46) {
          s.hp -= BEAST.chewDps * dt;
          if (rng.chance(dt * 2)) burst(s.x, s.y, 'chip', 3, '#8a6a3f');
          if (s.hp <= 0) {
            burst(s.x, s.y, 'chip', 14, '#8a6a3f');
            state.structures.splice(state.structures.indexOf(s), 1);
            toast('A wall has been torn down!', '#ff5340');
          }
          break;
        }
      }
      // Step on a spike.
      for (const s of [...state.structures]) {
        if (s.kind !== 'spike') continue;
        if (dist(b.x, b.y, s.x, s.y) < 30) {
          b.hp -= 15;
          s.hp -= 10;
          floater(b.x, b.y - 20, '-15 SPIKE', '#ffd23e');
          burst(b.x, b.y, 'spark', 8, '#ffd23e');
          if (s.hp <= 0) state.structures.splice(state.structures.indexOf(s), 1);
          if (b.hp <= 0) {
            killBeast(b);
            evt |= EVENT_BEAST_DIE;
          }
          break;
        }
      }
      // Bite the player.
      if (state.beasts.includes(b) && dPlayer < 42 && b.biteCd <= 0) {
        b.biteCd = BEAST.biteCooldown;
        p.hp -= BEAST.biteDamage;
        state.hurtFlash = 0.5;
        state.shake = 10;
        floater(p.x, p.y - 28, `-${BEAST.biteDamage}`, '#ff5340');
        burst(p.x, p.y, 'spark', 8, '#ff5340');
        evt |= EVENT_HIT;
      }
    }
    return evt;
  }

  function stepCrows(dt) {
    const p = state.player;
    let evt = 0;
    for (const c of [...state.crows]) {
      c.flap += dt * 10;
      if (c.state === 'approach') {
        const a = Math.atan2(p.y - c.y, p.x - c.x);
        c.x += Math.cos(a) * 120 * dt;
        c.y += Math.sin(a) * 120 * dt;
        if (dist(c.x, c.y, p.x, p.y) < 34) {
          if (p.inv.berry > 0) {
            p.inv.berry -= 1;
            toast('A crow stole a berry!', '#ff5340');
            evt |= EVENT_CAW;
          }
          c.state = 'flee';
        }
      } else {
        const a = Math.atan2(c.y - WORLD.height / 2, c.x - WORLD.width / 2);
        c.x += Math.cos(a) * 170 * dt;
        c.y += Math.sin(a) * 170 * dt;
        if (c.x < 20 || c.y < 20 || c.x > WORLD.width - 20 || c.y > WORLD.height - 20) {
          state.crows.splice(state.crows.indexOf(c), 1);
        }
      }
    }
    return evt;
  }

  function step(dt, act) {
    if (state.outcome) {
      // Let particles settle behind the end screen.
      updateParticles(dt);
      return 0;
    }
    const p = state.player;
    let evt = 0;

    // ---- clock ----
    const prevPhase = state.phase;
    state.time += dt;
    const cycleT = state.time % CYCLE;
    state.day = Math.floor(state.time / CYCLE) + 1;
    state.phase = cycleT < DAY_LENGTH ? 'day' : 'night';
    state.phaseT = state.phase === 'day' ? cycleT / DAY_LENGTH : (cycleT - DAY_LENGTH) / NIGHT_LENGTH;
    if (prevPhase !== state.phase) {
      if (state.phase === 'night') {
        evt |= EVENT_NIGHT;
        toast(`Night ${state.day} falls — the beasts are coming.`, '#ff5340');
        const count = 1 + state.day;
        for (let i = 0; i < count; i += 1) spawnBeast();
        state.nightSpawned = count;
      } else {
        evt |= EVENT_DAWN;
        if (state.day >= NIGHTS_TO_WIN + 1) {
          state.outcome = 'won';
          evt |= EVENT_WIN;
          return evt;
        }
        toast(`Dawn of day ${state.day}. You lived through the night.`, '#ffd23e');
        state.crowSpawnedToday = false;
      }
    }
    // The win does not depend on catching the phase flip: reaching day 8
    // at all means the seventh night is over.
    if (state.day >= NIGHTS_TO_WIN + 1 && !state.outcome) {
      state.outcome = 'won';
      evt |= EVENT_WIN;
      return evt;
    }
    // Trickle more beasts as the night drags on.
    if (state.phase === 'night') {
      const want = 1 + state.day + Math.floor((cycleT - DAY_LENGTH) / 25);
      if (state.beasts.length < want && rng.chance(dt * 0.25)) {
        spawnBeast();
        state.nightSpawned += 1;
      }
    }
    // One crow a day, from day 1.
    if (state.phase === 'day' && !state.crowSpawnedToday && state.phaseT > 0.15) {
      state.crowSpawnedToday = true;
      spawnCrow();
      evt |= EVENT_CAW;
    }

    // ---- actions ----
    if (act.craftId) evt |= tryCraft(act.craftId);
    if (act.placeKind && act.placeX !== undefined) evt |= tryPlace(act.placeKind, act.placeX, act.placeY);
    if (act.cancelBuild) state.buildMode = null;
    if (act.eatPressed) {
      if (p.inv.berry > 0 && p.hunger < STATS.maxHunger) {
        p.inv.berry -= 1;
        p.hunger = Math.min(STATS.maxHunger, p.hunger + 22);
        p.hp = Math.min(STATS.maxHp, p.hp + 2);
        evt |= EVENT_EAT;
      } else if (p.inv.berry <= 0) {
        toast('No berries. Find a berry bush.', '#ff5340');
        evt |= EVENT_DENIED;
      }
    }
    if (act.bandagePressed) {
      if (p.inv.bandage > 0 && p.hp < STATS.maxHp) {
        p.inv.bandage -= 1;
        p.hp = Math.min(STATS.maxHp, p.hp + 35);
        evt |= EVENT_HEAL;
      } else if (p.inv.bandage <= 0) {
        toast('No bandage. Craft one from berries + flint.', '#ff5340');
        evt |= EVENT_DENIED;
      }
    }

    // ---- movement ----
    const mx = act.moveX || 0;
    const my = act.moveY || 0;
    const mag = Math.hypot(mx, my);
    p.moving = mag > 0.01;
    const wantSprint = !!act.sprint && p.stamina > 0 && p.moving;
    p.sprinting = wantSprint;
    if (wantSprint) p.stamina = Math.max(0, p.stamina - STATS.staminaDrainSprint * dt);
    else p.stamina = Math.min(STATS.maxStamina, p.stamina + STATS.staminaRegen * dt);
    if (p.moving) {
      const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
      const nx = mx / (mag || 1);
      const ny = my / (mag || 1);
      const baseAngle = Math.atan2(ny, nx);
      p.dir = baseAngle;
      p.walkPhase += dt * (wantSprint ? 13 : 9);
      // Slide around trees and rocks: try the intended direction, then
      // nearby angles, so a single trunk can never wedge the player.
      let moved = false;
      for (const off of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6]) {
        const a = baseAngle + off;
        const sx = Math.cos(a) * speed * dt;
        const sy = Math.sin(a) * speed * dt;
        if (!blockedAt(p.x + sx, p.y + sy, false)) {
          p.x += sx;
          p.y += sy;
          moved = true;
          break;
        }
      }
      if (!moved) {
        const stepX = nx * speed * dt;
        const stepY = ny * speed * dt;
        if (!blockedAt(p.x + stepX, p.y, false)) p.x += stepX;
        if (!blockedAt(p.x, p.y + stepY, false)) p.y += stepY;
      }
      p.x = clamp(p.x, 24, WORLD.width - 24);
      p.y = clamp(p.y, 24, WORLD.height - 24);
    }

    // ---- attack / gather ----
    p.swingT = Math.max(0, p.swingT - dt);
    if (act.attackPressed && p.swingT <= 0) {
      evt |= swingAttack();
    }
    const target = nearestNode(p.x, p.y, PLAYER.gatherRange);
    p.gatherTarget = target;
    if (act.interactHeld && target) {
      const hasTool = (target.kind === 'tree' && p.axe) || (target.kind === 'rock' && p.pickaxe);
      p.gatherT += dt;
      const need = hasTool ? PLAYER.gatherSecondsTool : PLAYER.gatherSecondsHands;
      if (p.gatherT >= need) {
        p.gatherT = 0;
        evt |= gatherHit(target);
      }
      if (rng.chance(dt * 6)) {
        burst(target.x, target.y - 10, 'chip', 2, target.kind === 'tree' ? '#8a6a3f' : '#9a9da4');
      }
    } else {
      p.gatherT = 0;
    }

    // ---- survival drains ----
    const fire = nearestFire(p.x, p.y);
    const nearFire = fire && fire.d < FIRE.lightRadius;
    p.hunger = Math.max(0, p.hunger - STATS.hungerPerSecond * dt);
    if (state.phase === 'night') {
      if (nearFire) p.warmth = Math.min(STATS.maxWarmth, p.warmth + STATS.warmthNearFire * dt);
      else p.warmth = Math.max(0, p.warmth - STATS.warmthDrainNight * (p.torchLit ? 0.5 : 1) * dt);
    } else {
      p.warmth = Math.min(STATS.maxWarmth, p.warmth + STATS.warmthRecoverDay * dt);
    }
    if (p.hunger <= 0) p.hp -= STATS.starveHpPerSecond * dt;
    if (p.warmth <= STATS.coldThreshold) p.hp -= STATS.coldHpPerSecond * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      state.outcome = 'dead';
      evt |= EVENT_DIE;
      return evt;
    }

    // ---- enemies ----
    evt |= stepBeasts(dt);
    evt |= stepCrows(dt);

    // ---- respawns ----
    for (const r of [...state.respawns]) {
      r.t -= dt;
      if (r.t <= 0) {
        state.respawns.splice(state.respawns.indexOf(r), 1);
        const zone = r.kind === 'tree'
          ? FORESTS[rng.int(0, 1)]
          : { x: 1280, y: 800, rx: 1150, ry: 700 };
        const x = rng.range(zone.x - zone.rx, zone.x + zone.rx);
        const y = rng.range(zone.y - zone.ry, zone.y + zone.ry);
        if (inEllipse(x, y, LAKE)) continue;
        if (state.nodes.some((n) => dist(n.x, n.y, x, y) < 56)) continue;
        state.nodes.push({
          id: state.nextId, kind: r.kind, x, y,
          hp: NODE[r.kind].hp, maxHp: NODE[r.kind].hp, sway: rng.next() * Math.PI * 2,
        });
        state.nextId += 1;
      }
    }

    // ---- ambience ----
    if (state.phase === 'day' && rng.chance(dt * 1.2)) {
      state.particles.push({
        x: p.x + rng.range(-500, 500), y: p.y + rng.range(-300, 300),
        vx: rng.range(12, 30), vy: rng.range(6, 18),
        life: rng.range(2, 4), maxLife: 4, kind: 'leaf', color: '#7da050', size: 3,
      });
    }
    for (const s of state.structures) {
      if (s.kind === 'campfire' && rng.chance(dt * 22)) ember(s.x, s.y - 8);
    }
    if (p.torchLit && rng.chance(dt * 10)) ember(p.x, p.y - 14);

    updateParticles(dt);

    state.score = (state.day - 1) * 100 + p.gathered * 2 + p.built * 15 + p.kills * 10
      + (state.outcome === 'won' ? 500 : 0);
    state.shake = Math.max(0, state.shake - dt * 30);
    state.hurtFlash = Math.max(0, state.hurtFlash - dt);
    return evt;
  }

  function updateParticles(dt) {
    for (const pt of [...state.particles]) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'ember') pt.vy -= 12 * dt;
      if (pt.life <= 0) state.particles.splice(state.particles.indexOf(pt), 1);
    }
    for (const f of [...state.floaters]) {
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) state.floaters.splice(state.floaters.indexOf(f), 1);
    }
    for (const t of [...state.toasts]) {
      t.life -= dt;
      if (t.life <= 0) state.toasts.splice(state.toasts.indexOf(t), 1);
    }
  }

  reset();
  return {
    state,
    reset,
    step,
    canPlace,
    nearestFire,
    nearestNode,
    LAKE,
    FORESTS,
    ROCK_ZONE,
    RUINS,
    SPAWN,
  };
}
