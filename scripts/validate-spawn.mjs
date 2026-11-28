// 遭遇标记/安全区校验：npm run check 的一部分
// 只读校验，不修改任何文件。
import { SCENES } from '../src/scenes.js';
import { ENCOUNTER_SCENES, SAFE_SCENES, ENCOUNTER_GUARDS, isSpawnScene, applySpawnConfig } from '../src/spawn.js';
import { ENCOUNTERS } from '../src/data.js';

applySpawnConfig(SCENES);

const errors = [];
const fail = (m) => { console.error('✗ ' + m); errors.push(m); };
const WALK = new Set(['.', ',', 'f', 'd', 'S', 's', 'w', 'p', '=', '+']);
const terrainWalk = (sc, x, y) => WALK.has((sc.map[y] || '')[x] || '#');
const solidAt = (sc, x, y) => {
  if (!terrainWalk(sc, x, y)) return true;
  const blocked = new Set([
    ...(sc.objects || []).filter((o) => o.solid !== false).map((o) => `${o.x},${o.y}`),
    ...(sc.npcs || []).map((n) => `${n.x},${n.y}`),
  ]);
  return blocked.has(`${x},${y}`);
};

const sceneIds = Object.keys(SCENES);
const spawnIds = Object.keys(ENCOUNTER_SCENES);

// 1. 两个集合必须恰好覆盖全部场景并互斥
for (const id of sceneIds) {
  const inSpawn = spawnIds.includes(id);
  const inSafe = SAFE_SCENES.includes(id);
  if (inSpawn && inSafe) fail(`${id}: 同时出现在刷怪图与安全区`);
  if (!inSpawn && !inSafe) fail(`${id}: 既未列入刷怪图也未列入安全区`);
  if (inSpawn !== isSpawnScene(id)) fail(`${id}: isSpawnScene 判定与配置不一致`);
}
for (const id of [...spawnIds, ...SAFE_SCENES]) if (!SCENES[id]) fail(`${id}: 场景不存在`);
for (const id of SAFE_SCENES) {
  if ((SCENES[id].encounters || []).length) fail(`${id}: 安全区不应有敌人标记`);
  if (SCENES[id].safe !== true) fail(`${id}: 安全区 safe 标记未生效`);
}

// 2. 标记逐个校验
const seenIds = new Set();
const rows = [];
for (const id of spawnIds) {
  const sc = SCENES[id];
  const list = ENCOUNTER_SCENES[id];
  if (!Array.isArray(list) || !list.length) { fail(`${id}: 刷怪图没有配置任何标记`); continue; }

  // 从出生点洪水填充，得到真正可达的格子
  const reach = new Set();
  if (!solidAt(sc, sc.spawn.x, sc.spawn.y)) {
    const q = [[sc.spawn.x, sc.spawn.y]];
    reach.add(`${sc.spawn.x},${sc.spawn.y}`);
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
        if (reach.has(k)) continue;
        if (nx < 0 || ny < 0 || nx >= sc.map[0].length || ny >= sc.map.length) continue;
        if (solidAt(sc, nx, ny)) continue;
        reach.add(k); q.push([nx, ny]);
      }
    }
  } else {
    fail(`${id}: 出生点本身不可行走`);
  }

  const positions = [];
  for (const p of list) {
    const tag = `${id}/${p.id}`;
    if (seenIds.has(p.id)) fail(`${tag}: 标记 id 重复`);
    seenIds.add(p.id);
    if (!ENCOUNTERS[p.enc]) fail(`${tag}: 遭遇 ${p.enc} 不存在`);
    if (!p.cond) fail(`${tag}: 缺少出现条件 cond`);
    if (!p.once && !p.hideIf) fail(`${tag}: 非一次性标记必须有 hideIf，避免无限触发`);
    if (p.boss) {
      if (!p.hideIf) fail(`${tag}: Boss 标记必须有 hideIf:defeated:<enc>`);
      if (!ENCOUNTERS[p.enc]?.boss) fail(`${tag}: p.boss=true 但遭遇 ${p.enc} 不是 Boss`);
    }
    if (!p.intro) fail(`${tag}: 缺少 intro 文案`);
    if (!Number.isInteger(p.x) || !Number.isInteger(p.y)) { fail(`${tag}: 坐标必须是整数格`); continue; }
    if (p.x < 0 || p.y < 0 || p.x >= sc.map[0].length || p.y >= sc.map.length) { fail(`${tag}: 坐标越界`); continue; }
    if (!terrainWalk(sc, p.x, p.y)) fail(`${tag}: 标记落在不可行走瓦片 '${(sc.map[p.y] || '')[p.x]}'`);
    if (!reach.has(`${p.x},${p.y}`)) fail(`${tag}: 从出生点无法走到标记格`);
    if ((sc.objects || []).some((o) => o.solid !== false && o.x === p.x && o.y === p.y)) fail(`${tag}: 标记与实心物件重叠`);
    if ((sc.npcs || []).some((n) => n.x === p.x && n.y === p.y)) fail(`${tag}: 标记与 NPC 重叠`);
    if (sc.exits.some((e) => p.x >= e.x && p.x < e.x + e.w && p.y >= e.y && p.y < e.y + e.h)) fail(`${tag}: 标记落在出口上`);
    const dSpawn = Math.hypot(p.x - sc.spawn.x, p.y - sc.spawn.y);
    if (dSpawn < ENCOUNTER_GUARDS.minSpawnDist) fail(`${tag}: 距出生点 ${dSpawn.toFixed(1)} 格（<${ENCOUNTER_GUARDS.minSpawnDist}）`);
    for (const e of sc.exits) {
      const cx = Math.max(e.x, Math.min(p.x, e.x + e.w - 1));
      const cy = Math.max(e.y, Math.min(p.y, e.y + e.h - 1));
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d < ENCOUNTER_GUARDS.minExitDist) fail(`${tag}: 距出口 ${d.toFixed(1)} 格（<${ENCOUNTER_GUARDS.minExitDist}）`);
    }
    for (const q of positions) {
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < ENCOUNTER_GUARDS.minMarkerGap) fail(`${tag}: 与 ${q.id} 相距 ${d.toFixed(1)} 格（<${ENCOUNTER_GUARDS.minMarkerGap}）`);
    }
    positions.push(p);
    rows.push([id, p.id, p.enc, `${p.x},${p.y}`, p.boss ? 'BOSS' : '普通', p.once ? '一次性' : '可重复']);
  }
}

// 3. 输出
console.log('场景         标记           遭遇        坐标   类型  重复');
for (const r of rows) console.log(r[0].padEnd(13) + r[1].padEnd(15) + r[2].padEnd(12) + r[3].padEnd(7) + r[4].padEnd(6) + r[5]);
console.log(`\n刷怪图 ${spawnIds.length} 张 / 标记 ${rows.length} 个；安全区 ${SAFE_SCENES.length} 张（${SAFE_SCENES.join('、')}）`);

if (errors.length) {
  console.log('');
  for (const e of errors) console.log('  x ' + e);
  console.log('\n共 ' + errors.length + ' 个问题');
  process.exit(1);
}
console.log('\n全部通过');
