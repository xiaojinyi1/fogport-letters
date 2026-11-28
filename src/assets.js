// 素材加载与精灵绘制。
// 图集来自 Kenney（CC0）：tiny-town / tiny-dungeon / rpg-urban-pack / pirate-pack。
export const TILE = 16;
export const SCALE = 3;
export const VIEW_W = 21; // 瓦片数
export const VIEW_H = 13;
export const PX_W = VIEW_W * TILE * SCALE; // 1008
export const PX_H = VIEW_H * TILE * SCALE; // 624

const SHEETS = {
  tt: { src: 'assets/tiles/tiny-town.png' },
  td: { src: 'assets/tiles/tiny-dungeon.png' },
  ru: { src: 'assets/tiles/rpg-urban.png' },
  pirate: { src: 'assets/tiles/pirate.png' },
  ship: { src: 'assets/sprites/ship2.png' },
};

export const images = {};

export function loadImages() {
  const jobs = Object.entries(SHEETS).map(([key, s]) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { images[key] = img; resolve(img); };
    img.onerror = () => { images[key] = null; resolve(null); };
    img.src = s.src;
  }));
  return Promise.all(jobs);
}

// 地图字符 → 图集坐标（src 为 16px 时按瓦片取）
export const TILE_DEFS = {
  '.': { sheet: 'tt', c: 0, r: 0 },
  ',': { sheet: 'tt', c: 1, r: 0 },
  f:   { sheet: 'tt', c: 2, r: 0 },
  d:   { sheet: 'tt', c: 1, r: 2 },
  s:   { sheet: 'tt', c: 1, r: 9 },
  w:   { proc: 'wood' },
  '=': { sheet: 'tt', c: 1, r: 9, shade: '#00000020' },
  p:   { proc: 'pier' },
  '+': { sheet: 'tt', c: 1, r: 7 },
  '#': { sheet: 'tt', c: 0, r: 4 },
  '~': { sheet: 'pirate', c: 8, r: 4, big: true, shade: 'rgba(8,34,52,0.32)' },
  S:   { sheet: 'pirate', c: 4, r: 4, big: true },
  x:   { sheet: 'tt', c: 0, r: 0 },
  T:   { sheet: 'tt', c: 4, r: 0 },
  t:   { sheet: 'tt', c: 3, r: 0 },
  b:   { sheet: 'tt', c: 5, r: 0 },
};

export const SPRITES = {
  mailbox: { sheet: 'tt', c: 8, r: 8 },
  crate:   { sheet: 'td', c: 1, r: 6 },
  counter: { sheet: 'td', c: 0, r: 6 },
  barrel:  { sheet: 'tt', c: 10, r: 10 },
  chest:   { sheet: 'td', c: 8, r: 7 },
  sign:    { sheet: 'tt', c: 11, r: 7 },
  stall:   { sheet: 'ru', c: 6, r: 8 },
  tree_green: { sheet: 'tt', c: 4, r: 0, tint: '#1d4d20', tintAlpha: 0.5 },
  tree_orange:{ sheet: 'tt', c: 3, r: 0, tint: '#7a3d14', tintAlpha: 0.42 },
  bush:    { sheet: 'tt', c: 5, r: 0, tint: '#22561f', tintAlpha: 0.5 },
  vase:    { sheet: 'tt', c: 7, r: 10 },
  boat:    { sheet: 'ship', c: 0, r: 0, w: 64, h: 64, custom: true },
};

export const CHAR_BASES = {
  player:      { base: 0,  tint: null },
  erin:        { base: 15, tint: null },
  laotao:      { base: 6,  tint: null },
  paperboy:    { base: 0,  tint: '#c98f6a' },
  apo:         { base: 15, tint: '#c9bfae' },
  watchmaker:  { base: 6,  tint: '#b08a5a' },
  flea:        { base: 12, tint: '#c9a35a' },
  landlord:    { base: 3,  tint: '#c98f8f' },
  officer:     { base: 9,  tint: '#8f9fae' },
  archivist:   { base: 15, tint: '#8fa8c9' },
  smuggler:    { base: 12, tint: '#6a5a4a' },
  keeper:      { base: 6,  tint: '#9aa8b0' },
};

export const ENEMY_SPRITES = {
  fogbat:      { sheet: 'td', c: 0, r: 10, tint: '#9fb3b8', scale: 1.6 },
  fogmud:      { sheet: 'td', c: 0, r: 9, tint: '#7fae9e', scale: 1.6 },
  drunk:       { sheet: 'ru', c: 24, r: 12, tint: '#c98f6a', scale: 1.6 },
  boss1:       { sheet: 'td', c: 1, r: 8, tint: '#5f7d86', scale: 2.4 },
  rustpost:    { sheet: 'td', c: 3, r: 9, tint: '#8d7a5e', scale: 1.6 },
  pickpocket:  { sheet: 'ru', c: 24, r: 0, tint: '#b06a5a', scale: 1.6 },
  fogcrow:     { sheet: 'td', c: 0, r: 10, tint: '#3a4550', scale: 1.6 },
  boss2:       { sheet: 'td', c: 0, r: 8, tint: '#7d94a8', scale: 2.4 },
  fakepost:    { sheet: 'ru', c: 24, r: 9, tint: '#8a6d3b', scale: 1.6 },
  mailgrub:    { sheet: 'td', c: 0, r: 9, tint: '#a7c46e', scale: 1.3 },
  lostguard:   { sheet: 'td', c: 1, r: 8, tint: '#6f7c6a', scale: 1.7 },
  customsdoll: { sheet: 'td', c: 2, r: 8, tint: '#94a6a8', scale: 1.7 },
  boss3:       { sheet: 'td', c: 1, r: 9, tint: '#3f8f8a', scale: 2.6 },
  smuggler:    { sheet: 'td', c: 4, r: 9, tint: '#7a5f45', scale: 1.6 },
  boss4:       { sheet: 'td', c: 1, r: 10, tint: '#6fd0d8', scale: 2.8 },
};

function tintCanvas(img, sx, sy, sw, sh, tint, size, tintAlpha = 0.42) {
  const c = document.createElement('canvas');
  c.width = sw; c.height = sh;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  if (tint) {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = tint;
    g.globalAlpha = tintAlpha;
    g.fillRect(0, 0, sw, sh);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  if (size && size !== sw) {
    const c2 = document.createElement('canvas');
    c2.width = size; c2.height = size;
    const g2 = c2.getContext('2d');
    g2.imageSmoothingEnabled = false;
    g2.drawImage(c, 0, 0, sw, sh, 0, 0, size, size);
    return c2;
  }
  return c;
}

// 供 DOM 使用：把角色/敌人画成 dataURL
export function charCanvas(who, dir = 'down', frame = 1, size = 0) {
  const def = CHAR_BASES[who] || CHAR_BASES.player;
  const img = images.ru;
  if (!img) return null;
  const cols = { left: 23, down: 24, up: 25, right: 26 };
  const sx = (cols[dir] ?? 24) * 16;
  const sy = (def.base + Math.min(frame, 2)) * 16;
  return tintCanvas(img, sx, sy, 16, 16, def.tint, size || 16);
}

export function charURL(who, dir = 'down', frame = 1, size = 96) {
  const c = charCanvas(who, dir, frame, size);
  return c ? c.toDataURL() : '';
}

export function spriteCanvas(name, size = 16) {
  const def = SPRITES[name];
  if (!def || def.custom) return null;
  const img = images[def.sheet];
  if (!img) return null;
  return tintCanvas(img, def.c * 16, def.r * 16, 16, 16, def.tint || null, size, def.tintAlpha ?? 0.42);
}

export function enemyCanvas(id) {
  const def = ENEMY_SPRITES[id];
  if (!def) return null;
  const img = images[def.sheet];
  if (!img) return null;
  return tintCanvas(img, def.c * 16, def.r * 16, 16, 16, def.tint, 16);
}

export function enemyURL(id, size = 128) {
  const def = ENEMY_SPRITES[id];
  if (!def) return '';
  const img = images[def.sheet];
  if (!img) return '';
  return tintCanvas(img, def.c * 16, def.r * 16, 16, 16, def.tint, size).toDataURL();
}

export function propURL(name, size = 48) {
  const def = SPRITES[name];
  if (!def) return '';
  const img = images[def.sheet];
  if (!img) return '';
  // 16px 瓦片道具，透明背景
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, def.c * 16, def.r * 16, 16, 16, 0, 0, size, size);
  return c.toDataURL();
}

export function iconURL(name) {
  return `assets/icons/${name}.png`;
}
