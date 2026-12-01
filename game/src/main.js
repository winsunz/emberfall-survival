// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five screens: title, play, paused, dead and won.
//
// ?seed=N fixes the world. ?shot=day|dusk|night|dawn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?selftest=1 runs a scripted player
// through full games headlessly and reports the outcome in the page, so a
// machine can check the game is winnable, losable and error-free.
import { BEST_KEY, DAY_LENGTH, NIGHT_LENGTH, RECIPES, RECIPE_ORDER, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BEAST_DIE, EVENT_CAW, EVENT_CHOP, EVENT_CRAFT, EVENT_DAWN, EVENT_DENIED,
  EVENT_DIE, EVENT_EAT, EVENT_GROWL, EVENT_HEAL, EVENT_HIT, EVENT_MINE,
  EVENT_NIGHT, EVENT_PICKUP, EVENT_WIN, createWorld,
} from './world.js';
import { createAudio } from './audio.js';
import {
  ACTION_BANDAGE, ACTION_CONFIRM, ACTION_CRAFT, ACTION_EAT, ACTION_MUTE,
  ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
const CYCLE = DAY_LENGTH + NIGHT_LENGTH;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const errlog = document.getElementById('errlog');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message ?? event.error));
  if (errlog) errlog.textContent = window.__errors.join(' | ');
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function soundFor(events) {
  if (events & EVENT_HIT) audio.hurt();
  if (events & EVENT_CHOP) audio.chop();
  if (events & EVENT_MINE) audio.mine();
  if (events & EVENT_PICKUP) audio.pickup();
  if (events & EVENT_CRAFT) audio.craft();
  if (events & EVENT_EAT) audio.eat();
  if (events & EVENT_HEAL) audio.heal();
  if (events & EVENT_BEAST_DIE) audio.beastDie();
  if (events & EVENT_NIGHT) audio.nightfall();
  if (events & EVENT_DAWN) audio.dawn();
  if (events & EVENT_GROWL) audio.growl();
  if (events & EVENT_CAW) audio.caw();
  if (events & EVENT_DENIED) audio.denied();
  if (events & EVENT_WIN) audio.win();
  if (events & EVENT_DIE) audio.lose();
}

function runShot(name) {
  const scene = stageShot(name, world);
  const ui = {
    craftOpen: scene.craftOpen,
    buildKind: null,
    mouseWorld: null,
    placeOk: true,
    placeReason: '',
    muted: audio.isMuted(),
    best: readBest(),
    panelRects: [],
    panelShiftX: scene.panelShiftX ?? 0,
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui, STEP);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// ---- headless self-test: a scripted player plays full games ----

/** Build-ghost watchdog: how long the current ghost has been open, and the
 *  game time until which the bot stops retrying a build that would not place. */
let botBuildModeSince = -1;
let botBuildCooldownUntil = 0;

function botAct(s, mode) {
  const p = s.player;
  const act = { moveX: 0, moveY: 0, sprint: false, interactHeld: false, attackPressed: false };
  if (mode === 'idle') return act;
  const fire = world.nearestFire(p.x, p.y);
  const fireD = fire ? Math.hypot(p.x - fire.s.x, p.y - fire.s.y) : Infinity;
  const moveTo = (tx, ty) => {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > 24) {
      act.moveX = dx / d;
      act.moveY = dy / d;
      act.sprint = d > 200 && p.stamina > 30;
    }
  };
  // Eat / heal when it matters.
  if (p.hunger < 60 && p.inv.berry > 0) act.eatPressed = true;
  if (p.hp < 70 && p.inv.bandage > 0) act.bandagePressed = true;
  // A build ghost that will not place is abandoned after 4 s: food first.
  if (s.buildMode) {
    if (botBuildModeSince < 0) botBuildModeSince = s.time;
    if (s.time - botBuildModeSince > 4) {
      act.cancelBuild = true;
      botBuildCooldownUntil = s.time + 25;
      botBuildModeSince = -1;
      return act;
    }
  } else {
    botBuildModeSince = -1;
  }
  // Night: stay in the firelight. Chargers come to you — meet them at the edge.
  if (s.phase === 'night') {
    if (fire && fireD > 120) {
      moveTo(fire.s.x, fire.s.y);
      return act;
    }
    let near = null;
    let nearD = 80;
    for (const b of s.beasts) {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < nearD) {
        nearD = d;
        near = b;
      }
    }
    if (near) {
      p.dir = Math.atan2(near.y - p.y, near.x - p.x);
      act.attackPressed = true;
    }
    return act;
  }
  // Day: craft what we can afford, in priority order — never while starving.
  const starving = p.hunger < 45 && p.inv.berry === 0;
  const craftOrder = ['campfire', 'axe', 'pickaxe', 'workbench', 'wall', 'spike', 'bandage'];
  for (const id of craftOrder) {
    if (starving) break;
    const r = RECIPES[id];
    const afford = Object.entries(r.cost).every(([res, n]) => (p.inv[res] ?? 0) >= n);
    const already = id === 'axe' ? p.axe : id === 'pickaxe' ? p.pickaxe : false;
    const haveFire = s.structures.some((st) => st.kind === 'campfire');
    const haveBench = s.structures.some((st) => st.kind === 'workbench');
    if (!afford || already) continue;
    if (id === 'campfire' && haveFire) continue;
    if (id === 'workbench' && haveBench) continue;
    if (id === 'wall' && (s.structures.filter((st) => st.kind === 'wall').length >= 4 || !haveBench)) continue;
    if (id === 'spike' && (s.structures.filter((st) => st.kind === 'spike').length >= 2 || !haveBench)) continue;
    if (id === 'bandage' && p.inv.bandage >= 2) continue;
    if (r.kind === 'place' && s.time < botBuildCooldownUntil) continue;
    if (r.kind === 'place') {
      // Place it by the campfire, in the clearing the fire already proved.
      // Rotate the spot each second so one blocked corner never stalls us.
      if (s.buildMode === id) {
        // Anchor the build to a fixed point: the fire when there is one,
        // the spawn meadow for the first fire. A moving anchor is a chase
        // the bot can never win.
        const fire = world.nearestFire(p.x, p.y);
        const anchor = fire ? fire.s : world.SPAWN;
        const cx = anchor.x;
        const cy = anchor.y;
        const spots = [[110, 0], [-110, 0], [0, 110], [0, -110], [80, 80], [-80, -80]];
        const spot = spots[Math.floor(s.time) % spots.length];
        const tx = cx + spot[0];
        const ty = cy + spot[1];
        const d = Math.hypot(tx - p.x, ty - p.y);
        if (d > 60) {
          moveTo(tx, ty);
          return act;
        }
        act.placeKind = id;
        act.placeX = tx;
        act.placeY = ty;
        return act;
      }
      act.craftId = id;
      return act;
    }
    act.craftId = id;
    return act;
  }
  // Gather the nearest node we still need.
  const need = { wood: 14, stone: 12, berry: p.hunger < 50 ? 12 : 6, flint: 4 };
  let target = null;
  let targetD = Infinity;
  for (const n of s.nodes) {
    const res = n.kind === 'tree' ? 'wood' : n.kind === 'rock' ? 'stone' : n.kind === 'bush' ? 'berry' : 'flint';
    // Before the first fire exists, wood and stone come first — no detours.
    const needFire = !s.structures.some((st) => st.kind === 'campfire');
    if (needFire && res !== 'wood' && res !== 'stone') continue;
    // Starving: food first, everything else waits.
    if (p.hunger < 35 && res !== 'berry') continue;
    // Flint is the bottleneck for bandages: fetch it before anything else.
    if (!needFire && (p.inv.flint ?? 0) < 2 && res !== 'flint') continue;
    if ((p.inv[res] ?? 0) >= need[res]) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < targetD) {
      targetD = d;
      target = n;
    }
  }
  if (target) {
    if (targetD > 56) moveTo(target.x, target.y);
    else {
      p.dir = Math.atan2(target.y - p.y, target.x - p.x);
      act.interactHeld = true;
    }
  }
  return act;
}

function runSelftest() {
  const out = { errors: window.__errors, games: [] };  function play(mode) {
    world.reset();
    botBuildModeSince = -1;
    botBuildCooldownUntil = 0;
    const s = world.state;
    let steps = 0;
    const maxSteps = 8 * CYCLE * 60;
    while (!s.outcome && steps < maxSteps) {
      world.step(STEP, botAct(s, mode));
      steps += 1;
    }
    return {
      mode,
      outcome: s.outcome ?? 'timeout',
      day: s.day,
      score: s.score,
      gathered: s.player.gathered,
      built: s.player.built,
      kills: s.player.kills,
      steps,
    };
  }
  out.games.push(play('bot'));
  out.games.push(play('idle'));
  out.ok = out.games[0].outcome === 'won'
    && out.games[1].outcome === 'dead'
    && window.__errors.length === 0;
  const div = document.getElementById('selftest');
  if (div) div.textContent = JSON.stringify(out);
  document.title = `selftest ${out.ok ? 'PASS' : 'FAIL'}`;
  window.__selftest = out;
}

function runGame() {
  const input = createInput(canvas);
  const ui = {
    craftOpen: false,
    buildKind: null,
    mouseWorld: null,
    placeOk: true,
    placeReason: '',
    muted: false,
    best: readBest(),
    panelRects: [],
  };
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    ui.craftOpen = false;
    screen = SCREEN_PLAY;
    announce('Playing. Gather before night falls.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    const nights = won ? 7 : world.state.day - 1;
    if (nights > ui.best) {
      ui.best = nights;
      saveBest(nights);
    }
    announce(won ? 'You survived all seven nights.' : `You fell on night ${world.state.day}.`);
  }

  function mouseWorld() {
    const cam = world.state.cam ?? { x: 0, y: 0 };
    return { x: input.mouse.x + cam.x, y: input.mouse.y + cam.y };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      ui.muted = audio.toggleMute();
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) {
        audio.unlock();
        audio.uiClick();
        startGame();
      }
      return;
    }
    if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (actions & ACTION_RESTART) {
        audio.uiClick();
        startGame();
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (world.state.buildMode) {
        world.state.buildMode = null;
      } else if (ui.craftOpen) {
        ui.craftOpen = false;
      } else if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_CONFIRM) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // Playing.
    if (actions & ACTION_CRAFT) {
      ui.craftOpen = !ui.craftOpen;
      world.state.buildMode = null;
      audio.uiClick();
    }
    const num = input.numberPressed();
    if (num >= 1 && num <= RECIPE_ORDER.length) {
      if (ui.craftOpen) {
        const id = RECIPE_ORDER[num - 1];
        const events = world.step(0, { craftId: id });
        soundFor(events);
        audio.unlock();
        if (world.state.buildMode) ui.craftOpen = false;
      }
    }
    if (input.mouse.clicked) {
      audio.unlock();
      if (ui.craftOpen) {
        const mx = input.mouse.x;
        const my = input.mouse.y;
        for (const rect of ui.panelRects) {
          if (mx >= rect.x && mx <= rect.x + rect.w && my >= rect.y && my <= rect.y + rect.h) {
            const events = world.step(0, { craftId: rect.id });
            soundFor(events);
            if (world.state.buildMode) ui.craftOpen = false;
            break;
          }
        }
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const dir = input.direction();
    const mw = mouseWorld();
    ui.mouseWorld = mw;
    ui.buildKind = world.state.buildMode;
    if (ui.buildKind) {
      const check = world.canPlace(ui.buildKind, mw.x, mw.y);
      ui.placeOk = check.ok;
      ui.placeReason = check.reason ?? '';
    }
    const act = {
      moveX: dir.x,
      moveY: dir.y,
      sprint: input.sprint(),
      interactHeld: input.interactHeld(),
      attackPressed: false,
    };
    if (input.mouse.clicked && !ui.craftOpen) {
      if (ui.buildKind) {
        const events = world.step(0, { placeKind: ui.buildKind, placeX: mw.x, placeY: mw.y });
        soundFor(events);
      } else {
        world.state.player.dir = Math.atan2(mw.y - world.state.player.y, mw.x - world.state.player.x);
        act.attackPressed = true;
      }
    }
    if (input.mouse.rightClicked && ui.buildKind) world.state.buildMode = null;
    const events = world.step(STEP, act);
    soundFor(events);
    if (events & EVENT_DIE) endGame(false);
    else if (events & EVENT_WIN) endGame(true);
    audio.crackle(STEP, !!world.nearestFire(world.state.player.x, world.state.player.y)
      && world.nearestFire(world.state.player.x, world.state.player.y).d < 300);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY && !ui.craftOpen) {
      while (accumulator >= STEP && screen === SCREEN_PLAY && !ui.craftOpen) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // The craft panel pauses the world, but the frame still renders.
    ui.mouseWorld = mouseWorld();
    ui.buildKind = world.state.buildMode;
    if (ui.buildKind && ui.mouseWorld) {
      const check = world.canPlace(ui.buildKind, ui.mouseWorld.x, ui.mouseWorld.y);
      ui.placeOk = check.ok;
      ui.placeReason = check.reason ?? '';
    }
    renderer.draw(world.state, screen, ui, STEP);
    input.endFrame();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Eat / bandage keys are handled here so they fire once per press even
  // though step() runs inside the fixed-step loop.
  const eatBandage = (event) => {
    if (screen !== SCREEN_PLAY || ui.craftOpen) return;
    if (event.code === 'KeyF') {
      const events = world.step(0, { eatPressed: true });
      soundFor(events);
    }
    if (event.code === 'KeyQ') {
      const events = world.step(0, { bandagePressed: true });
      soundFor(events);
    }
  };
  window.addEventListener('keydown', eatBandage);

  announce('Emberfall. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else if (selftest) {
  // Run after load so the error hook is in place.
  setTimeout(runSelftest, 50);
} else runGame();
