// The screenshot scenes behind ?shot=day|dusk|night|dawn. Each one stages a
// real game state — a fresh world, resources and structures placed through
// the same state the game plays with — then steps the rules forward a short
// while so fire, particles and beasts are mid-motion. The frame is what a
// short game really looks like, and the same seed always gives the same frame.
import { DAY_LENGTH, NIGHT_LENGTH, NODE, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

const CYCLE = DAY_LENGTH + NIGHT_LENGTH;

function addNode(world, kind, x, y) {
  const s = world.state;
  s.nodes.push({
    id: s.nextId, kind, x, y,
    hp: NODE[kind].hp, maxHp: NODE[kind].hp, sway: 0.7,
  });
  s.nextId += 1;
  return s.nodes[s.nodes.length - 1];
}

function addStructure(world, kind, x, y) {
  const s = world.state;
  const hp = kind === 'wall' ? 60 : kind === 'campfire' ? 9999 : kind === 'spike' ? 30 : 80;
  s.structures.push({ id: s.nextId, kind, x, y, hp, maxHp: hp, lit: kind === 'campfire' });
  s.nextId += 1;
  return s.structures[s.structures.length - 1];
}

function buildCamp(world, big) {
  const s = world.state;
  const cx = 1280;
  const cy = 820;
  addStructure(world, 'campfire', cx, cy);
  if (big) addStructure(world, 'campfire', cx + 190, cy + 120);
  addStructure(world, 'workbench', cx + 90, cy - 60);
  const walls = big
    ? [[-140, -120], [-40, -140], [60, -140], [150, -110], [170, -10], [150, 110], [40, 150], [-60, 150], [-160, 100], [-180, 0]]
    : [[-110, -90], [0, -120], [110, -90], [130, 20], [-130, 20]];
  for (const [dx, dy] of walls) addStructure(world, 'wall', cx + dx, cy + dy);
  const spikes = big ? [[-80, 60], [80, -70], [200, 40], [-190, -60]] : [[-60, 60], [70, -70]];
  for (const [dx, dy] of spikes) addStructure(world, 'spike', cx + dx, cy + dy);
  return { cx, cy };
}

function idleStep(world, seconds, act) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, act ?? { moveX: 0, moveY: 0 });
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any other name stages the day scene.
 */
export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  s.crowSpawnedToday = true;
  // Fresh toasts per scene: reset() leaves day-1 advice behind.
  s.toasts = [];

  if (name === 'dusk') {
    // A built camp at dusk, craft panel open, tools in hand.
    const { cx, cy } = buildCamp(world, false);
    s.time = DAY_LENGTH * 0.92;
    s.day = 1;
    s.phase = 'day';
    s.phaseT = 0.92;
    const p = s.player;
    p.x = cx - 280;
    p.y = cy + 80;
    p.dir = -Math.PI / 2;
    p.axe = true;
    p.pickaxe = true;
    p.inv = { wood: 12, stone: 8, berry: 6, flint: 4, bandage: 1, torch: 0 };
    p.gathered = 34;
    p.built = 8;
    s.toasts.push({ text: 'Dusk — the camp is built. Light the fire before dark.', life: 3.6, color: '#e8a33d' });
    idleStep(world, 1.2);
    return { screen: SCREEN_PLAY, craftOpen: true, panelShiftX: -180 };
  }

  if (name === 'night') {
    // Night 3, midnight: beasts ring the firelight, one on the spikes.
    const { cx, cy } = buildCamp(world, false);
    s.time = 2 * CYCLE + DAY_LENGTH + 35;
    s.day = 3;
    s.phase = 'night';
    s.phaseT = 0.5;
    const p = s.player;
    p.x = cx + 30;
    p.y = cy + 40;
    p.dir = Math.PI / 4;
    p.axe = true;
    p.pickaxe = true;
    p.hp = 62;
    p.hunger = 55;
    p.warmth = 41;
    p.inv = { wood: 4, stone: 3, berry: 2, flint: 1, bandage: 0, torch: 1 };
    p.torchLit = true;
    p.gathered = 58;
    p.built = 8;
    p.kills = 5;
    s.toasts.push({ text: 'Night 3 — hold the fireline.', life: 3.6, color: '#ff8a7a' });
    // Six beasts just outside the safe radius, circling.
    const fire = s.structures.find((st) => st.kind === 'campfire');
    const spike = s.structures.find((st) => st.kind === 'spike');
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const r = 300 + (i % 2) * 40;
      s.beasts.push({
        id: s.nextId, x: fire.x + Math.cos(a) * r, y: fire.y + Math.sin(a) * r,
        hp: 35, maxHp: 35, speed: 104, state: 'seek', biteCd: 0, hitFlash: 0,
        circleAngle: a, boldT: 8, chargeT: 0, growled: false,
      });
      s.nextId += 1;
    }
    // One beast caught on the spikes.
    s.beasts.push({
      id: s.nextId, x: spike.x + 6, y: spike.y + 4,
      hp: 12, maxHp: 35, speed: 104, state: 'seek', biteCd: 0, hitFlash: 0.1,
      circleAngle: 0, boldT: 8, chargeT: 0, growled: false,
    });
    s.nextId += 1;
    idleStep(world, 1.0);
    return { screen: SCREEN_PLAY, craftOpen: false };
  }

  if (name === 'dawn') {
    // Dawn of day 8: victory over a large camp.
    const { cx, cy } = buildCamp(world, true);
    s.time = 7 * CYCLE + 1;
    s.day = 8;
    s.phase = 'day';
    s.phaseT = 0.01;
    s.outcome = 'won';
    const p = s.player;
    p.x = cx + 30;
    p.y = cy + 60;
    p.dir = -Math.PI / 2;
    p.axe = true;
    p.pickaxe = true;
    p.torchLit = true;
    p.hp = 88;
    p.hunger = 70;
    p.warmth = 96;
    p.inv = { wood: 18, stone: 12, berry: 9, flint: 6, bandage: 2, torch: 1 };
    p.gathered = 142;
    p.built = 19;
    p.kills = 17;
    // The win screen reads state.score; the stepped world never recomputes
    // it once the outcome is set, so score the staged run by hand.
    s.score = 7 * 100 + p.gathered * 2 + p.built * 15 + p.kills * 10 + 500;
    idleStep(world, 1.0);
    return { screen: SCREEN_WIN, craftOpen: false };
  }

  // Day: morning in the pines, mid-chop, lake in the distance.
  const p = s.player;
  p.x = 1500;
  p.y = 620;
  p.dir = Math.PI / 4;
  const tree = addNode(world, 'tree', 1560, 580);
  addNode(world, 'tree', 1440, 540);
  addNode(world, 'tree', 1620, 700);
  addNode(world, 'bush', 1420, 700);
  addNode(world, 'rock', 1660, 640);
  s.time = DAY_LENGTH * 0.3;
  s.phaseT = 0.3;
  p.axe = false;
  p.inv = { wood: 6, stone: 4, berry: 5, flint: 2, bandage: 0, torch: 0 };
  p.gathered = 17;
  s.toasts.push({ text: 'Day 1 — gather wood and stone before dark.', life: 3.6, color: '#e8a33d' });
  s.toasts.push({ text: 'The fire is your only friend at night.', life: 3.6, color: '#b9b09a' });
  idleStep(world, 1.5, { moveX: 0, moveY: 0, interactHeld: true });
  // Freeze the frame mid-swing with a fresh floater.
  p.swingT = 0.34;
  p.swingKind = 'hand';
  p.dir = Math.atan2(tree.y - p.y, tree.x - p.x);
  s.floaters.push({ x: tree.x, y: tree.y - 26, text: '+2 WOOD', life: 1.2, color: '#ffd23e' });
  return { screen: SCREEN_PLAY, craftOpen: false };
}
