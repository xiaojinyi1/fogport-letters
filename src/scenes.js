// 场景与地图。每个场景为 16px 瓦片网格，视口约 21×13 瓦片。
// 图例见 assets.js 的 TILE_CHARS：'.' 草 ',' 草簇 'f' 花 'd' 土路 'S' 沙 '~' 水
// 's' 石地板 'w' 木地板 'p' 栈桥 '=' 石板路 '#' 石墙 'B' 砖墙 'W' 木墙 'G' 灰墙
// 't' 松树 'o' 橙树 'b' 灌木 'r' 石块 'c' 木箱 'l' 路灯 'x' 栅栏 '+' 门

import { applySpawnConfig } from './spawn.js';

const R = (ch, n) => ch.repeat(n);
const line = (w, fill, edits = {}) => {
  const a = Array(w).fill(fill);
  for (const [x, s] of Object.entries(edits)) {
    for (let i = 0; i < s.length; i++) {
      const ix = Number(x) + i;
      if (ix >= 0 && ix < w) a[ix] = s[i];
    }
  }
  return a.join('');
};

// ---- 邮局大厅 ----
const postOfficeMap = (() => {
  const m = [R('#', 28), R('#', 28)];
  for (let y = 2; y < 16; y++) m.push('#' + R('w', 26) + '#');
  m.push(line(28, '#', { 12: '++' }));
  m.push(R('#', 28));
  return m;
})();

// ---- 邮局后院 ----
const backyardMap = (() => {
  const m = [line(28, '#', { 12: '++' })];
  for (let y = 1; y < 17; y++) {
    const edits = { 0: 'x', 27: 'x' };
    if (y >= 8 && y <= 10) edits[27] = '.';
    // 从后门通往院门的土路，再横一条通往码头方向
    edits[12] = 'd'; edits[13] = 'd';
    if (y === 9) for (let x = 3; x <= 24; x++) edits[x] = 'd';
    m.push(line(28, '.', edits));
  }
  m.push(R('x', 28));
  return m;
})();

// ---- 码头栈桥 ----
const dockMap = (() => {
  const m = [];
  for (let y = 0; y < 18; y++) {
    let edits = { 0: R('d', 16) };
    if (y >= 1 && y <= 3) edits = { 0: R('d', 2) + R('#', 9) + R('d', 5) };
    if (y === 3) edits = { 0: R('d', 2) + R('#', 4) + '++' + R('#', 3) + R('d', 5) };
    if (y >= 10 && y <= 12) edits = { 0: R('d', 16), 16: 'pppp' };
    m.push(line(28, '~', edits));
  }
  return m;
})();

// ---- 码头仓库 ----
const warehouseMap = (() => {
  const m = [R('#', 24)];
  for (let y = 1; y < 15; y++) m.push('#' + R('w', 22) + '#');
  m.push(line(24, '#', { 11: '++' }));
  return m;
})();

// ---- 旧城街 ----
const oldstreetMap = (() => {
  const m = [];
  for (let y = 0; y < 18; y++) {
    let row;
    if (y === 0 || y === 1) row = R('#', 28);
    else if (y === 2) row = line(28, '#', { 7: '+', 14: '+' });
    else if (y >= 3 && y <= 5) row = line(28, '=', { 0: '##', 27: '#' });
    else if (y === 6) row = line(28, '=', { 0: '##', 18: '####++####', 27: '#' });
    else if (y >= 7 && y <= 12) {
      const left = y >= 9 && y <= 11 ? '==' : '##';
      const right = y >= 9 && y <= 11 ? '==' : '#';
      row = line(28, '=', { 0: left, 27: right });
    } else if (y === 13) row = line(28, '#', { 5: '+' });
    else row = R('#', 28);
    m.push(row);
  }
  return m;
})();

// ---- 钟楼内部 ----
const clocktowerMap = (() => {
  const m = [R('#', 22)];
  for (let y = 1; y < 15; y++) {
    let row = '#' + R('s', 20) + '#';
    if (y === 3 || y === 4) row = line(22, 's', { 0: '#', 21: '#', 4: '#', 17: '#' });
    if (y === 9) row = line(22, 's', { 0: '#', 21: '#', 10: '#' });
    m.push(row);
  }
  m.push(line(22, '#', { 10: '++' }));
  return m;
})();

// ---- 市场 ----
const marketMap = (() => {
  const m = [line(28, '#', { 6: '++' })];
  for (let y = 1; y < 17; y++) {
    const edits = { 0: 'x', 27: 'x' };
    if (y >= 8 && y <= 11) { edits[0] = '='; edits[26] = '='; }
    m.push(line(28, '=', edits));
  }
  m.push(R('#', 28));
  return m;
})();

// ---- 公寓 ----
const apartmentMap = (() => {
  const m = [R('#', 22), R('#', 22)];
  for (let y = 2; y < 12; y++) {
    let row = '#' + R('w', 20) + '#';
    if (y === 5) row = line(22, 'w', { 0: '#', 21: '#', 10: '#' });
    if (y === 8) row = line(22, 'w', { 0: '#', 21: '#', 6: '#', 15: '#' });
    m.push(row);
  }
  m.push(line(22, '#', { 10: '++' }));
  m.push(R('#', 22));
  return m;
})();

// ---- 地下邮道 ----
const undergroundMap = (() => {
  const m = [];
  for (let y = 0; y < 18; y++) {
    let row;
    if (y === 0) row = line(28, '#', { 24: '++' });
    else if (y === 1) row = line(28, '#', { 2: R('s', 19), 22: 'ss', 24: 'ss' });
    else if (y >= 2 && y <= 5) row = line(28, '#', { 2: R('s', 19), 22: 'ss' });
    else if (y === 6) row = line(28, '#', { 2: R('s', 19), 22: 'ss' });
    else if (y === 7 || y === 8) row = line(28, '#', { 22: 'ss' });
    else if (y === 9) row = line(28, '#', { 22: 'ssssss' });
    else if (y === 10 || y === 11) row = line(28, '#', { 2: R('s', 7), 22: 'ssssss' });
    else if (y === 12 || y === 13) row = line(28, '#', { 1: R('s', 8), 22: 'ss' });
    else if (y === 14 || y === 15) row = line(28, '#', { 0: R('s', 26) });
    else if (y === 16) row = line(28, '#', { 0: R('s', 26) });
    else row = R('#', 28);
    m.push(row);
  }
  return m;
})();

// ---- 深井 ----
const deepwellMap = (() => {
  const m = [line(22, '#', { 10: '++' })];
  for (let y = 1; y < 15; y++) {
    let row;
    if (y <= 3) row = line(22, '#', { 4: R('s', 14) });
    else if (y <= 11) row = line(22, '#', { 3: 's', 4: R('~', 14), 18: 's' });
    else row = line(22, '#', { 4: R('s', 14) });
    m.push(row);
  }
  m.push(R('#', 22));
  return m;
})();

// ---- 海关大厅 ----
const customsMap = (() => {
  const m = [line(28, '#', { 18: '++' })];
  for (let y = 1; y < 16; y++) {
    let row = line(28, 's', { 0: '#', 27: '#' });
    if (y === 6) row = line(28, 's', { 0: '#', 27: '#', 5: '##', 14: '##', 21: '##' });
    if (y === 10) row = line(28, 's', { 0: '#', 27: '#', 8: '##', 17: '##' });
    m.push(row);
  }
  m.push(line(28, '#', { 13: '++' }));
  m.push(R('#', 28));
  return m;
})();

// ---- 档案库 ----
const archiveMap = (() => {
  const m = [R('#', 24), R('#', 24)];
  for (let y = 2; y < 14; y++) {
    let row = '#' + R('s', 22) + '#';
    if (y === 4 || y === 7 || y === 10) row = line(24, 's', { 0: '#', 23: '#', 3: R('#', 4), 10: R('#', 4), 17: R('#', 4) });
    m.push(row);
  }
  m.push(line(24, '#', { 11: '++' }));
  m.push(R('#', 24));
  return m;
})();

// ---- 沉船湾 ----
const wreckbayMap = (() => {
  const m = [];
  for (let y = 0; y < 18; y++) {
    let row;
    if (y === 0) row = line(28, '~', { 0: R('S', 19), 19: R('#', 8) });
    else if (y === 1 || y === 2 || y === 3) row = line(28, 'S', { 19: R('#', 8), 27: '~' });
    else if (y === 4) row = line(28, 'S', { 19: '###++####', 27: '~' });
    else if (y === 5) row = line(28, 'S', { 24: R('~', 4) });
    else if (y === 6) row = line(28, 'S', { 18: R('~', 10) });
    else if (y <= 12) row = line(28, 'S', { 18: R('~', 10) });
    else if (y <= 15) row = line(28, 'S', { 25: 'SSS' });
    else row = R('S', 28);
    m.push(row);
  }
  return m;
})();

// ---- 海蚀洞 ----
const seacaveMap = (() => {
  const m = [];
  for (let y = 0; y < 16; y++) {
    let row;
    if (y === 0) row = R('#', 24);
    else if (y === 1) row = line(24, '#', { 2: R('s', 20) });
    else if (y >= 2 && y <= 6) {
      row = '#' + R('s', 22) + '#';
      if (y === 2 || y === 3) row = line(24, 's', { 0: '#', 23: '#', 6: '###', 14: '###' });
    } else if (y === 7) row = line(24, 's', { 0: '#', 23: '#', 8: '###', 15: '###' });
    else if (y === 8) row = line(24, 's', { 0: '===', 23: '#' });
    else if (y >= 9 && y <= 12) row = line(24, 's', { 0: '#', 23: '#', 4: R('~', 11), 18: R('~', 3) });
    else if (y === 13) row = line(24, 's', { 0: '#', 23: '#', 3: '##', 7: '##', 16: '##' });
    else if (y === 14) row = line(24, 's', { 0: '#', 23: '#' });
    else row = R('#', 24);
    m.push(row);
  }
  return m;
})();

// ---- 灯塔内部 ----
const lighthouseMap = (() => {
  const m = [line(22, '#', { 10: '++' })];
  for (let y = 1; y < 16; y++) {
    let row = '#' + R('s', 20) + '#';
    if (y === 4 || y === 8) row = line(22, 's', { 0: '#', 21: '#', 5: '##', 15: '##' });
    if (y === 12) row = line(22, 's', { 0: '#', 21: '#', 9: '##' });
    m.push(row);
  }
  m.push(line(22, '#', { 10: '++' }));
  m.push(R('#', 22));
  return m;
})();

// ---- 塔顶 ----
const towertopMap = (() => {
  const m = [R('~', 20), R('~', 20)];
  for (let y = 2; y < 14; y++) m.push('~~' + R('s', 16) + '~~');
  m.push(line(20, '#', { 9: '++' }));
  m.push(R('~', 20));
  return m;
})();

export const SCENES = {
  post_office: {
    id: 'post_office', name: '雾港邮局 · 大厅', area: '邮局区', chapter: 1, indoor: true, map: postOfficeMap,
    spawn: { x: 13, y: 13, dir: 'up' },
    exits: [{ x: 12, y: 16, w: 2, h: 1, to: 'backyard', spawn: { x: 13, y: 1, dir: 'down' } }],
    npcs: [{ npc: 'erin', x: 9, y: 5, dir: 'down' }],
    objects: [
      { kind: 'counter', x: 4, y: 7 }, { kind: 'counter', x: 5, y: 7 }, { kind: 'counter', x: 6, y: 7 }, { kind: 'counter', x: 7, y: 7 }, { kind: 'counter', x: 8, y: 7 },
      { kind: 'counter', x: 11, y: 7 }, { kind: 'counter', x: 12, y: 7 }, { kind: 'counter', x: 13, y: 7 }, { kind: 'counter', x: 14, y: 7 }, { kind: 'counter', x: 15, y: 7 },
      { kind: 'lore', id: 'po_notice', x: 2, y: 3, label: '邮局公告', text: `公告：因雾季来临，末班邮路提前至黄昏。\n招：临时邮差一名，需认得字、走得动路、不怕雾。\n落款处的名字被雨水晕开了。` },
      { kind: 'lore', id: 'po_slots', x: 25, y: 6, label: '分信格', text: `一整面墙的分信格。每个格子上都贴着姓，最下面一格空着，标签写着「雾港」。` },
      { kind: 'crate', x: 2, y: 14 }, { kind: 'crate', x: 25, y: 14 }, { kind: 'barrel', x: 24, y: 4 },
      { kind: 'lamp', x: 20, y: 11 }, { kind: 'lamp', x: 6, y: 11 },
    ],
    zones: [],
    ambient: { fog: 0.35, light: 'warm' },
    music: 'chapter',
  },

  backyard: {
    id: 'backyard', name: '邮局后院', area: '邮局区', chapter: 1, map: backyardMap,
    spawn: { x: 13, y: 1, dir: 'down' },
    exits: [
      { x: 12, y: 0, w: 2, h: 1, to: 'post_office', spawn: { x: 13, y: 14, dir: 'up' } },
      { x: 26, y: 8, w: 2, h: 3, to: 'dock', spawn: { x: 1, y: 9, dir: 'right' }, cond: 'has_letter', locked: '雾太大，邮局的门卫不会放一个没拿到信的人出门。' },
    ],
    npcs: [],
    objects: [
      { kind: 'mailbox', id: 'yard_mailbox', x: 22, y: 4, label: '后院信箱' },
      { kind: 'crate', x: 5, y: 2 }, { kind: 'crate', x: 6, y: 2 }, { kind: 'barrel', x: 6, y: 3 },
      { kind: 'lore', id: 'yard_poster', x: 3, y: 14, label: '褪色海报', text: `一张寻人启事：\n「沈砚，灯塔守望，三十年前九月十七日夜出海未归。\n若有人见过他，请把信送到灯塔。」\n纸角被人反复摸过，已经起毛。` },
      { kind: 'crate', x: 24, y: 13 }, { kind: 'barrel', x: 23, y: 15 },
    ],
    zones: [
      { id: 'yard_bats', x: 18, y: 5, w: 6, h: 4, enc: 'bats2', cond: 'flag:yard_bats_ready', once: true, intro: '你靠近信箱时，头顶传来翅膀拍打铁皮的声音。' },
      { id: 'yard_mud', x: 9, y: 11, w: 5, h: 3, enc: 'mud2', cond: 'flag:q4_started', hideIf: 'defeated:fogmud', intro: '两团雾泥从墙角的排水口挤出来。' },
    ],
    ambient: { fog: 0.62, light: 'cold' },
    music: 'chapter',
  },

  dock: {
    facade: true,
    id: 'dock', name: '码头栈桥', area: '码头', chapter: 1, map: dockMap,
    spawn: { x: 1, y: 9, dir: 'right' },
    exits: [
      { x: 0, y: 8, w: 1, h: 3, to: 'backyard', spawn: { x: 26, y: 9, dir: 'left' } },
      { x: 6, y: 3, w: 2, h: 1, to: 'warehouse', spawn: { x: 11, y: 13, dir: 'up' }, cond: 'flag:q2_started', locked: '仓库门锁着。得先和老陶谈谈。' },
      { x: 0, y: 14, w: 2, h: 3, to: 'oldstreet', spawn: { x: 2, y: 9, dir: 'right' }, cond: 'chapter2', locked: '通往旧城的路被雾封住了。先把邮局的差事办完。' },
    ],
    npcs: [
      { npc: 'laotao', x: 8, y: 8, dir: 'down' },
      { npc: 'paperboy', x: 11, y: 13, dir: 'left' },
    ],
    objects: [
      { kind: 'boat', x: 19, y: 11, label: '小渔船', to: 'wreckbay', cond: 'chapter4', locked: '船夫摇摇头：「雾季不出海。除非你有灯塔的信。」' },
      { kind: 'crate', x: 4, y: 11 }, { kind: 'crate', x: 5, y: 11 }, { kind: 'barrel', x: 12, y: 6 },
      { kind: 'sign', x: 3, y: 8, text: `木牌：\n「雾港码头 · 末班船已停航」\n下面有人用炭笔写：「灯还亮着。」` },
      { kind: 'lamp', x: 13, y: 5 }, { kind: 'lamp', x: 13, y: 13 },
      { kind: 'lore', id: 'dock_buoy', x: 17, y: 6, label: '浮标', text: `浮标上缠着海草和一段断绳。绳结是灯塔守望常用的双环结。` },
    ],
    zones: [
      { id: 'dock_drunk', x: 6, y: 9, w: 4, h: 3, enc: 'drunk1', cond: 'flag:q2_started', once: true, intro: '一个醉汉从货堆后晃出来，挡住了去仓库的路。' },
    ],
    ambient: { fog: 0.7, light: 'cold' },
    music: 'chapter',
  },

  warehouse: {
    id: 'warehouse', name: '码头仓库', area: '码头', chapter: 1, indoor: true, map: warehouseMap,
    spawn: { x: 11, y: 13, dir: 'up' },
    exits: [{ x: 11, y: 15, w: 2, h: 1, to: 'dock', spawn: { x: 6, y: 4, dir: 'down' } }],
    npcs: [],
    objects: [
      { kind: 'chest', id: 'wh_chest', x: 3, y: 4, loot: [['rust', 2], ['salt', 1]] },
      { kind: 'lore', id: 'wh_manifest', x: 20, y: 4, label: '货单', text: `货单上的日期停在三十年前九月十七日，货物一栏写着：\n「灯油二十桶、信一袋、名册一册。」\n最下面一行被人用指甲划掉了。` },
      { kind: 'crate', x: 4, y: 12 }, { kind: 'crate', x: 5, y: 12 }, { kind: 'crate', x: 6, y: 12 },
      { kind: 'crate', x: 18, y: 12 }, { kind: 'crate', x: 19, y: 12 }, { kind: 'barrel', x: 18, y: 13 },
      { kind: 'lamp', x: 11, y: 8 }, { kind: 'lamp', x: 6, y: 7 },
    ],
    zones: [
      { id: 'wh_boss', x: 8, y: 3, w: 8, h: 5, enc: 'boss1', cond: 'flag:q2_started', hideIf: 'defeated:boss1', once: true, intro: '仓库深处的雾忽然浓了一倍。' },
    ],
    ambient: { fog: 0.5, light: 'dim' },
    music: 'chapter',
  },

  oldstreet: {
    facade: true,
    id: 'oldstreet', name: '旧城街', area: '旧城', chapter: 2, map: oldstreetMap,
    spawn: { x: 2, y: 9, dir: 'right' },
    exits: [
      { x: 0, y: 9, w: 2, h: 3, to: 'dock', spawn: { x: 1, y: 15, dir: 'up' } },
      { x: 26, y: 9, w: 2, h: 3, to: 'market', spawn: { x: 1, y: 9, dir: 'right' } },
      { x: 22, y: 6, w: 2, h: 1, to: 'clocktower', spawn: { x: 10, y: 13, dir: 'up' }, cond: 'flag:q5_started', locked: '钟楼的门锁着，锁孔里塞满了锈。' },
      { x: 5, y: 13, w: 1, h: 1, to: 'apartment', spawn: { x: 10, y: 11, dir: 'up' } },
    ],
    npcs: [
      { npc: 'watchmaker', x: 10, y: 5, dir: 'down' },
      { npc: 'apo', x: 6, y: 11, dir: 'right' },
      { npc: 'shen', x: 15, y: 10, dir: 'down', ghost: true, cond: 'flag:seen_shen' },
    ],
    objects: [
      { kind: 'lamp', x: 4, y: 6 }, { kind: 'lamp', x: 15, y: 6 }, { kind: 'lamp', x: 24, y: 10 },
      { kind: 'sign', x: 13, y: 7, text: `路牌：\n左：码头 · 邮局\n右：市场\n上：钟楼（已停）\n「已停」两个字是后来刻上去的。` },
      { kind: 'lore', id: 'os_echo', x: 24, y: 12, label: '回声井', text: `井口很浅，喊一声，雾会把声音还回来。\n你听见的却是自己的声音在说：「别把信交出去。」` },
      { kind: 'manhole', x: 24, y: 12, label: '地下邮道入口', to: 'underground', cond: 'chapter3', locked: '井盖被海关的封条压死了。第三章才用得着。' },
      { kind: 'crate', x: 2, y: 12 }, { kind: 'barrel', x: 3, y: 12 },
    ],
    zones: [
      { id: 'os_thieves', x: 12, y: 8, w: 6, h: 3, enc: 'fake1', cond: 'flag:q7_started', once: true, intro: '穿邮差制服的人从钟楼台阶后走出来，脚步没有声音。' },
      { id: 'os_rust', x: 19, y: 10, w: 5, h: 3, enc: 'rust2', cond: 'chapter2', once: true, intro: '锈邮差提着空邮包，在雾里慢慢转过头。' },
    ],
    ambient: { fog: 0.66, light: 'cold' },
    music: 'chapter',
  },

  clocktower: {
    dark: true,
    id: 'clocktower', name: '钟楼内部', area: '旧城', chapter: 2, indoor: true, map: clocktowerMap,
    spawn: { x: 10, y: 13, dir: 'up' },
    exits: [{ x: 10, y: 15, w: 2, h: 1, to: 'oldstreet', spawn: { x: 22, y: 8, dir: 'down' } }],
    npcs: [],
    objects: [
      { kind: 'item', id: 'ct_gear', item: 'gear', qty: 1, x: 3, y: 3, label: '齿轮' },
      { kind: 'chest', id: 'ct_chest', x: 18, y: 12, loot: [['rust', 2], ['ink', 1]] },
      { kind: 'lore', id: 'ct_pendulum', x: 11, y: 2, label: '钟摆', text: `钟摆停在三点十七分。摆锤上刻着一行小字：\n「不是所有停下的东西都坏了。有些是在等。」` },
      { kind: 'lamp', x: 4, y: 11 }, { kind: 'lamp', x: 17, y: 11 },
      { kind: 'crate', x: 16, y: 3 }, { kind: 'crate', x: 17, y: 3 },
    ],
    zones: [
      { id: 'ct_boss', x: 7, y: 2, w: 8, h: 5, enc: 'boss2', cond: 'flag:q6_started', hideIf: 'defeated:boss2', once: true, intro: '守夜人的灯从齿轮之间照下来。' },
    ],
    ambient: { fog: 0.4, light: 'dim' },
    music: 'chapter',
  },

  market: {
    facade: true,
    id: 'market', name: '市场', area: '市场', chapter: 2, map: marketMap,
    spawn: { x: 1, y: 9, dir: 'right' },
    exits: [
      { x: 0, y: 8, w: 2, h: 4, to: 'oldstreet', spawn: { x: 25, y: 10, dir: 'left' } },
      { x: 6, y: 0, w: 2, h: 1, to: 'apartment', spawn: { x: 10, y: 11, dir: 'down' } },
    ],
    npcs: [
      { npc: 'flea', x: 13, y: 7, dir: 'down' },
      { npc: 'paperboy', x: 20, y: 11, dir: 'left' },
    ],
    objects: [
      { kind: 'stall', x: 6, y: 6 }, { kind: 'stall', x: 18, y: 6 }, { kind: 'stall', x: 9, y: 12 },
      { kind: 'lamp', x: 3, y: 5 }, { kind: 'lamp', x: 24, y: 5 }, { kind: 'lamp', x: 3, y: 13 }, { kind: 'lamp', x: 24, y: 13 },
      { kind: 'sign', x: 24, y: 11, text: `木牌：\n「市场 · 雾季照常」\n下面一行小字：「旧货摊收旧信，按斤称。」` },
      { kind: 'crate', x: 8, y: 15 }, { kind: 'crate', x: 9, y: 15 }, { kind: 'barrel', x: 10, y: 15 },
    ],
    zones: [
      { id: 'mk_thieves', x: 15, y: 9, w: 5, h: 3, enc: 'thief2', cond: 'flag:q7_started', once: true, intro: '有人撞了你一下，手已经伸进邮包。' },
    ],
    ambient: { fog: 0.5, light: 'warm' },
    music: 'chapter',
  },

  apartment: {
    id: 'apartment', name: '公寓', area: '市场', chapter: 2, indoor: true, map: apartmentMap,
    spawn: { x: 10, y: 11, dir: 'up' },
    exits: [{ x: 10, y: 12, w: 2, h: 1, to: 'market', spawn: { x: 7, y: 1, dir: 'down' } }],
    npcs: [{ npc: 'landlord', x: 14, y: 6, dir: 'left' }],
    objects: [
      { kind: 'lore', id: 'ap_letter', x: 3, y: 3, label: '信箱', text: `一排住户信箱，其中一格的锁被撬了。里面塞着一张纸条：\n「旧信换钱，明晚钟楼下。」` },
      { kind: 'lore', id: 'ap_photo', x: 18, y: 3, label: '旧照片', text: `墙上的照片里，年轻的海关员和灯塔守望并肩站着。\n照片背面写着：「沈砚、陶、我。九月十七。」` },
      { kind: 'crate', x: 3, y: 10 }, { kind: 'crate', x: 4, y: 10 }, { kind: 'barrel', x: 17, y: 10 },
      { kind: 'lamp', x: 7, y: 3 }, { kind: 'lamp', x: 15, y: 10 },
    ],
    zones: [],
    ambient: { fog: 0.25, light: 'warm' },
    music: 'chapter',
  },

  underground: {
    dark: true,
    id: 'underground', name: '地下邮道', area: '地下', chapter: 3, map: undergroundMap,
    spawn: { x: 1, y: 15, dir: 'up' },
    exits: [
      { x: 0, y: 14, w: 1, h: 3, to: 'oldstreet', spawn: { x: 24, y: 12, dir: 'up' } },
      { x: 24, y: 0, w: 2, h: 1, to: 'customs', spawn: { x: 13, y: 15, dir: 'up' } },
      { x: 26, y: 9, w: 2, h: 3, to: 'deepwell', spawn: { x: 10, y: 2, dir: 'down' }, cond: 'flag:q10_started', locked: '深井的闸门被海关封了。档案员说，需要一份潮汐档案。' },
    ],
    npcs: [{ npc: 'smuggler', x: 5, y: 11, dir: 'right' }],
    objects: [
      { kind: 'lore', id: 'ug_map', x: 22, y: 15, label: '邮道图', text: `墙上钉着一张手绘邮道图。所有线路都通向同一个地方：灯塔。\n图角写着：「末班信差：沈砚。未归。」` },
      { kind: 'chest', id: 'ug_chest', x: 2, y: 11, loot: [['caltrop', 3], ['flare', 1]] },
      { kind: 'crate', x: 9, y: 6 }, { kind: 'crate', x: 9, y: 7 }, { kind: 'barrel', x: 16, y: 13 },
      { kind: 'lamp', x: 3, y: 3 }, { kind: 'lamp', x: 16, y: 3 }, { kind: 'lamp', x: 19, y: 8 }, { kind: 'lamp', x: 3, y: 13 },
    ],
    zones: [
      { id: 'ug_fake', x: 11, y: 4, w: 6, h: 2, enc: 'fake2', cond: 'flag:q12_started', once: true, intro: '假邮差从阴影里走出来，邮包里塞满别人的信。' },
      { id: 'ug_smugglers', x: 3, y: 8, w: 6, h: 3, enc: 'smuggler2', cond: 'flag:q11_started', once: true, intro: '两个走私客从货箱后站起来。' },
    ],
    ambient: { fog: 0.55, light: 'dim' },
    music: 'chapter',
  },

  deepwell: {
    dark: true,
    id: 'deepwell', name: '深井', area: '地下', chapter: 3, indoor: true, map: deepwellMap,
    spawn: { x: 10, y: 2, dir: 'down' },
    exits: [{ x: 10, y: 0, w: 2, h: 1, to: 'underground', spawn: { x: 25, y: 10, dir: 'left' } }],
    npcs: [],
    objects: [
      { kind: 'lore', id: 'dw_rope', x: 3, y: 4, label: '井绳', text: `井绳上挂着三十年前的铜牌，牌上刻着水位：\n「九月十七，潮至塔顶。」` },
      { kind: 'chest', id: 'dw_chest', x: 18, y: 12, loot: [['seaglass', 2], ['whaleoil', 1]] },
      { kind: 'lamp', x: 4, y: 12 }, { kind: 'lamp', x: 17, y: 4 },
    ],
    zones: [
      { id: 'dw_boss', x: 3, y: 5, w: 16, h: 6, enc: 'boss3', cond: 'flag:q10_started', hideIf: 'defeated:boss3', once: true, intro: '水面鼓起一个巨大的泡，然后整口井开始晃动。' },
    ],
    ambient: { fog: 0.5, light: 'dim' },
    music: 'chapter',
  },

  customs: {
    id: 'customs', name: '海关大厅', area: '海关', chapter: 3, map: customsMap,
    spawn: { x: 13, y: 14, dir: 'up' },
    exits: [
      { x: 13, y: 16, w: 2, h: 1, to: 'underground', spawn: { x: 25, y: 1, dir: 'down' } },
      { x: 18, y: 0, w: 2, h: 1, to: 'archive', spawn: { x: 11, y: 12, dir: 'up' }, cond: 'has_pass', locked: '档案库的门需要海关通行证。' },
    ],
    npcs: [
      { npc: 'officer', x: 7, y: 8, dir: 'right' },
      { npc: 'archivist', x: 19, y: 6, dir: 'down' },
    ],
    objects: [
      { kind: 'lore', id: 'cu_ledger', x: 2, y: 3, label: '登记簿', text: `登记簿上三十年前那一页被整齐地撕掉了，只剩下装订线。\n撕口很平，是用尺子比着裁的。` },
      { kind: 'lore', id: 'cu_seal', x: 25, y: 3, label: '海关大印', text: `铜印上刻着「雾港海关」。印泥干得像一块旧伤。` },
      { kind: 'crate', x: 2, y: 14 }, { kind: 'crate', x: 25, y: 14 },
      { kind: 'lamp', x: 4, y: 6 }, { kind: 'lamp', x: 23, y: 6 }, { kind: 'lamp', x: 4, y: 12 }, { kind: 'lamp', x: 23, y: 12 },
    ],
    zones: [
      { id: 'cu_dolls', x: 6, y: 3, w: 6, h: 3, enc: 'guard2', cond: 'flag:q9_started', once: true, intro: '大厅两侧的傀儡同时发出上弦的声音。' },
    ],
    ambient: { fog: 0.4, light: 'cold' },
    music: 'chapter',
  },

  archive: {
    dark: true,
    id: 'archive', name: '海关档案库', area: '海关', chapter: 3, indoor: true, map: archiveMap,
    spawn: { x: 11, y: 12, dir: 'up' },
    exits: [{ x: 11, y: 14, w: 2, h: 1, to: 'customs', spawn: { x: 18, y: 2, dir: 'down' } }],
    npcs: [],
    objects: [
      { kind: 'item', id: 'ar_archive', item: 'archive', qty: 1, x: 20, y: 3, label: '潮汐档案' },
      { kind: 'lore', id: 'ar_shelf', x: 4, y: 3, label: '档案架', text: `整排档案都写着同一个日期：九月十七。\n每一份的结论都被墨水涂掉，只剩一句：「不予记载。」` },
      { kind: 'chest', id: 'ar_chest', x: 3, y: 12, loot: [['old_stamp', 1], ['ink', 2]] },
      { kind: 'lamp', x: 8, y: 6 }, { kind: 'lamp', x: 16, y: 9 },
    ],
    zones: [
      { id: 'ar_guard', x: 14, y: 6, w: 6, h: 3, enc: 'guard2', cond: 'flag:q10_started', once: true, intro: '档案架之间，海关傀儡睁开了眼。' },
    ],
    ambient: { fog: 0.3, light: 'dim' },
    music: 'chapter',
  },

  wreckbay: {
    facade: true,
    id: 'wreckbay', name: '沉船湾', area: '沉船湾', chapter: 4, map: wreckbayMap,
    spawn: { x: 1, y: 9, dir: 'right' },
    exits: [
      { x: 0, y: 8, w: 1, h: 3, to: 'dock', spawn: { x: 19, y: 12, dir: 'down' } },
      { x: 22, y: 4, w: 2, h: 1, to: 'lighthouse', spawn: { x: 10, y: 14, dir: 'up' }, cond: 'has_key_lh', locked: '灯塔的门锁着。鲸骨牌后面应该挂着钥匙。' },
      { x: 26, y: 13, w: 2, h: 2, to: 'seacave', spawn: { x: 1, y: 8, dir: 'right' } },
    ],
    npcs: [{ npc: 'keeper', x: 6, y: 6, dir: 'down' }],
    objects: [
      { kind: 'lore', id: 'wb_ship', x: 14, y: 11, label: '沉船残骸', text: `半截船身埋在沙里，船名只剩一个「信」字。\n舱门内侧刻着：「把名字带回去。」` },
      { kind: 'chest', id: 'wb_chest', x: 4, y: 13, loot: [['whaleoil', 2], ['rust', 2]] },
      { kind: 'crate', x: 9, y: 12 }, { kind: 'barrel', x: 10, y: 12 },
      { kind: 'lamp', x: 3, y: 11 }, { kind: 'sign', x: 12, y: 9, text: `木牌：\n「沉船湾 · 禁止打捞」\n「禁止」两个字被海浪磨得几乎看不见。` },
    ],
    zones: [
      { id: 'wb_smuggler', x: 8, y: 9, w: 5, h: 3, enc: 'smuggler2', cond: 'flag:q13_started', once: true, intro: '走私客从沉船后面绕出来，刀上还沾着盐。' },
    ],
    ambient: { fog: 0.72, light: 'cold' },
    music: 'chapter',
  },

  seacave: {
    dark: true,
    id: 'seacave', name: '海蚀洞', area: '沉船湾', chapter: 4, indoor: true, map: seacaveMap,
    spawn: { x: 1, y: 8, dir: 'right' },
    exits: [{ x: 0, y: 8, w: 1, h: 1, to: 'wreckbay', spawn: { x: 25, y: 13, dir: 'left' } }],
    npcs: [{ npc: 'shen', x: 20, y: 2, dir: 'down', ghost: true }],
    objects: [
      { kind: 'item', id: 'sc_parcel', item: 'old_stamp', qty: 1, x: 4, y: 3, label: '三十年前的邮包' },
      { kind: 'lore', id: 'sc_letter', x: 19, y: 3, label: '未寄出的信', flag: 'unsent_found',
        text: `岩缝里卡着一封没有邮戳的信。
收件人：沈砚。
寄件人：灯塔守。
信纸被盐雾浸得发硬，却没有拆开过。` },
      { kind: 'lore', id: 'sc_wall', x: 12, y: 12, label: '岩壁刻痕', text: `岩壁上密密麻麻刻着名字，几千个。\n最上面一行是：「雾港全体收信人」。` },
      { kind: 'chest', id: 'sc_chest', x: 16, y: 12, loot: [['seaglass', 3], ['tide_brew', 1]] },
      { kind: 'lamp', x: 7, y: 11 },
    ],
    zones: [],
    ambient: { fog: 0.55, light: 'dim' },
    music: 'chapter',
  },

  lighthouse: {
    id: 'lighthouse', name: '灯塔内部', area: '灯塔', chapter: 4, indoor: true, map: lighthouseMap,
    spawn: { x: 10, y: 14, dir: 'up' },
    exits: [
      { x: 10, y: 16, w: 2, h: 1, to: 'wreckbay', spawn: { x: 22, y: 5, dir: 'down' } },
      { x: 10, y: 0, w: 2, h: 1, to: 'towertop', spawn: { x: 10, y: 12, dir: 'up' }, cond: 'flag:q13_done', locked: '通往塔顶的梯子被锁住了。灯塔守说，灯亮之前谁都不许上去。' },
    ],
    npcs: [],
    objects: [
      { kind: 'lore', id: 'lh_log', x: 4, y: 3, label: '守望日志', text: `最后一页：「九月十七，雾至。灯油尚余二十桶。若有人读到这行字，请替我把信送到。」\n签名是沈砚。` },
      { kind: 'lore', id: 'lh_oil', x: 17, y: 6, label: '储油间', text: `二十桶灯油整齐码着，一桶都没动过。\n桶盖上用粉笔写着：「留给最后一班。」` },
      { kind: 'chest', id: 'lh_chest', x: 3, y: 10, loot: [['whaleoil', 2], ['flare', 2]] },
      { kind: 'lamp', x: 6, y: 7 }, { kind: 'lamp', x: 15, y: 11 },
    ],
    zones: [],
    ambient: { fog: 0.35, light: 'warm' },
    music: 'chapter',
  },

  towertop: {
    id: 'towertop', name: '灯塔塔顶', area: '灯塔', chapter: 4, map: towertopMap,
    spawn: { x: 10, y: 12, dir: 'up' },
    exits: [{ x: 9, y: 14, w: 2, h: 1, to: 'lighthouse', spawn: { x: 10, y: 1, dir: 'down' } }],
    npcs: [],
    objects: [
      { kind: 'lens', id: 'tt_lens', x: 10, y: 4, label: '灯塔透镜', ending: true },
      { kind: 'lore', id: 'tt_railing', x: 3, y: 3, label: '栏杆', text: `栏杆上挂着几十个旧邮牌，每个牌子上都有名字和日期。\n最新的一块是空的。` },
      { kind: 'lamp', x: 3, y: 9 }, { kind: 'lamp', x: 16, y: 9 },
    ],
    zones: [
      { id: 'tt_boss', x: 6, y: 2, w: 8, h: 4, enc: 'boss4', cond: 'flag:q14_started', hideIf: 'defeated:boss4', once: true, intro: '透镜里的光被一团影子吞掉了。' },
    ],
    ambient: { fog: 0.8, light: 'cold' },
    music: 'chapter',
  },
};

// 将刷怪白名单/安全区标记应用到每个场景（唯一事实来源见 src/spawn.js）
applySpawnConfig(SCENES);


// 装饰层：室外随机树丛/花，室内地毯。纯视觉，不参与碰撞。
const hash2 = (x, y, s = 0) => (((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) >>> 0);
for (const sc of Object.values(SCENES)) {
  sc.decor = [];
  sc.rugs = [];
  if (!sc.indoor) {
    for (let y = 1; y < sc.map.length - 1; y++) {
      for (let x = 1; x < sc.map[0].length - 1; x++) {
        const ch = sc.map[y][x];
        if (ch !== '.' && ch !== ',') continue;
        const h = hash2(x, y, 7);
        if (h % 11 !== 0) continue;
        if (sc.exits.some((e) => Math.abs(x - e.x) <= 2 && Math.abs(y - e.y) <= 2)) continue;
        if (Math.abs(x - sc.spawn.x) <= 2 && Math.abs(y - sc.spawn.y) <= 2) continue;
        if ((sc.objects || []).some((o) => Math.abs(x - o.x) <= 1 && Math.abs(y - o.y) <= 1)) continue;
        if ((sc.npcs || []).some((n) => Math.abs(x - n.x) <= 1 && Math.abs(y - n.y) <= 1)) continue;
        if (h % 3 === 0) sc.decor.push({ kind: 'tree', x, y, v: (h >> 5) % 3 });
        else if (h % 3 === 1) sc.decor.push({ kind: 'bush', x, y });
        else sc.decor.push({ kind: 'flower', x, y, v: (h >> 7) % 3 });
      }
    }
  }
}

// 额外的环境道具：只放在实心地面上，沿墙摆放，避免堵路。
const EXTRA_PROPS = {
  backyard: [
    ['crate', 2, 2], ['crate', 3, 2], ['barrel', 2, 3], ['barrel', 25, 2],
    ['crate', 24, 3], ['sign', 10, 2], ['lamp', 7, 6], ['lamp', 19, 10],
    ['lore', 5, 10, { label: '散落的邮袋', text: `几只被雨泡软的邮袋堆在墙边。袋口都封着，收件人一栏被水洇成一片。` }],
  ],
  dock: [
    ['crate', 3, 5], ['crate', 4, 5], ['crate', 4, 6], ['barrel', 2, 7],
    ['barrel', 6, 6], ['stall', 12, 6], ['sign', 9, 12], ['lamp', 5, 9], ['lamp', 13, 9],
    ['lore', 14, 3, { label: '码头告示', text: `「雾大，泊位停用。船只出入须经海关登记。」
告示右下角有人用炭笔添了一句：登记处的人已经三天没来了。` }],
  ],
  market: [
    ['stall', 4, 4], ['stall', 9, 4], ['stall', 15, 4], ['stall', 20, 4],
    ['crate', 2, 7], ['crate', 3, 7], ['crate', 24, 6], ['barrel', 2, 10],
    ['barrel', 25, 10], ['lamp', 7, 8], ['lamp', 18, 10], ['sign', 13, 13],
    ['lore', 22, 2, { label: '旧货摊的价牌', text: `一块木牌：「旧货不问来路，只问价钱。」
背面另有一行小字：本摊不卖雾里捡来的东西。` }],
  ],
  warehouse: [
    ['crate', 3, 3], ['crate', 4, 3], ['crate', 3, 4], ['crate', 5, 4],
    ['barrel', 7, 3], ['barrel', 8, 3], ['crate', 20, 5], ['crate', 21, 5],
    ['barrel', 19, 10], ['lamp', 6, 8], ['lamp', 17, 11],
  ],
  underground: [
    ['crate', 3, 2], ['crate', 4, 2], ['barrel', 2, 5], ['lamp', 6, 3],
    ['lamp', 8, 11], ['lamp', 15, 15], ['lamp', 24, 10], ['crate', 24, 15],
    ['lore', 20, 15, { label: '墙上的刻痕', text: `砖缝里刻着一串日期，最后一行是今天。
旁边刻着一个小小的邮戳图案。` }],
  ],
  customs: [
    ['counter', 4, 2], ['counter', 5, 2], ['counter', 6, 2], ['counter', 21, 2],
    ['counter', 22, 2], ['crate', 2, 14], ['crate', 3, 14], ['lamp', 9, 8], ['lamp', 18, 8],
    ['lore', 24, 10, { label: '查验记录', text: `「本月扣留：无主信件三封，旧邮票若干，雾结晶一块。」
最后一行写着：「全部移交档案库。」` }],
  ],
  archive: [
    ['counter', 3, 3], ['counter', 4, 3], ['counter', 19, 3], ['counter', 20, 3],
    ['crate', 2, 10], ['crate', 21, 10], ['lamp', 8, 5], ['lamp', 15, 9],
  ],
  clocktower: [
    ['crate', 4, 4], ['barrel', 17, 4], ['crate', 17, 10], ['lamp', 7, 7], ['lamp', 14, 11],
    ['lore', 3, 12, { label: '停摆的说明', text: `「钟摆于上月十七日停摆。原因：雾。
维修申请已提交，等待批复。」墨迹很新。` }],
  ],
  deepwell: [
    ['crate', 3, 3], ['barrel', 18, 3], ['lamp', 7, 8], ['lamp', 14, 8], ['crate', 3, 12],
  ],
  apartment: [
    ['crate', 2, 3], ['barrel', 18, 3], ['lamp', 5, 9], ['lamp', 16, 9],
    ['lore', 18, 10, { label: '墙上的租约', text: `一张租约钉在墙上，租客姓名一栏空着。
房东在下面用铅笔写：「等信来。」` }],
  ],
  wreckbay: [
    ['crate', 3, 4], ['crate', 4, 4], ['barrel', 2, 6], ['stall', 8, 5],
    ['lamp', 12, 9], ['lore', 9, 11, { label: '搁浅的船骸', text: `半截船骨埋在沙里，船名只剩一个「雾」字。
船舱里塞满了没寄出去的信。` }],
  ],
  seacave: [
    ['crate', 2, 12], ['barrel', 21, 3], ['lamp', 8, 8], ['lamp', 15, 11],
  ],
  lighthouse: [
    ['crate', 3, 12], ['barrel', 18, 12], ['lamp', 6, 7], ['lamp', 15, 11],
  ],
  towertop: [['crate', 3, 11], ['barrel', 16, 11]],
  post_office: [
    ['crate', 2, 3], ['crate', 25, 3], ['barrel', 24, 12], ['lamp', 20, 11],
    ['lore', 2, 10, { label: '投递须知', text: `「一、信在人在。
二、雾里不要应答陌生的呼唤。
三、若地址不存在，把信带回来。」` }],
  ],
};
for (const [sid, list] of Object.entries(EXTRA_PROPS)) {
  const sc = SCENES[sid];
  if (!sc) continue;
  for (const item of list) {
    const [kind, x, y, opt] = item;
    if ((sc.objects || []).some((o) => o.x === x && o.y === y)) continue;
    sc.objects.push({ kind, x, y, ...(opt || {}) });
  }
}

// 灯泡与地面线索不参与碰撞：前者太细，后者本就铺在地上。
// 必须在 EXTRA_PROPS 合并之后执行，否则后期补的灯仍会挡路。
for (const scene of Object.values(SCENES)) {
  for (const obj of scene.objects || []) {
    if (obj.kind === 'lamp' || obj.kind === 'lore') obj.solid = false;
  }
}

// 地毯等纯装饰，不参与碰撞。
const RUGS = {
  post_office: [{ x: 9, y: 9, w: 8, h: 3 }],
  apartment: [{ x: 8, y: 6, w: 6, h: 4 }],
  customs: [{ x: 11, y: 9, w: 6, h: 3 }],
  lighthouse: [{ x: 8, y: 5, w: 4, h: 3 }],
};
for (const [sid, rugs] of Object.entries(RUGS)) SCENES[sid].rugs = rugs;

export const SCENE_ORDER = ['post_office', 'backyard', 'dock', 'warehouse', 'oldstreet', 'clocktower', 'market', 'apartment', 'underground', 'deepwell', 'customs', 'archive', 'wreckbay', 'seacave', 'lighthouse', 'towertop'];
