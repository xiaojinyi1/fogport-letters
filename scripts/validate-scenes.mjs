// 地图与场景数据校验：行宽、出生点、出口、NPC/物件坐标、区域是否落在可行走位置。
import { SCENES } from '../src/scenes.js';

const WALK = new Set(['.', ',', 'f', 'd', 'S', 's', 'w', 'p', '=', '+']);
let errors = 0;
const fail = (m) => { console.error('✗ ' + m); errors++; };

for (const [id, sc] of Object.entries(SCENES)) {
  const rows = sc.map;
  const w = Math.max(...rows.map((r) => r.length));
  rows.forEach((r, y) => {
    if (r.length !== w) fail(`${id} 第 ${y} 行宽度 ${r.length} ≠ ${w}`);
  });
  const at = (x, y) => (rows[y] && rows[y][x]) || '#';
  const walkable = (x, y) => WALK.has(at(x, y));

  if (!walkable(sc.spawn.x, sc.spawn.y)) fail(`${id} 出生点 (${sc.spawn.x},${sc.spawn.y}) 不可行走，瓦片 '${at(sc.spawn.x, sc.spawn.y)}'`);

  for (const ex of sc.exits) {
    let ok = false;
    for (let y = ex.y; y < ex.y + ex.h; y++) for (let x = ex.x; x < ex.x + ex.w; x++) if (walkable(x, y)) ok = true;
    if (!ok) fail(`${id} 出口 → ${ex.to} 区域 (${ex.x},${ex.y},${ex.w},${ex.h}) 没有可行走瓦片`);
    if (!SCENES[ex.to]) fail(`${id} 出口指向不存在的场景 ${ex.to}`);
    const sp = ex.spawn;
    if (sp && SCENES[ex.to] && !WALK.has((SCENES[ex.to].map[sp.y] || '')[sp.x])) {
      fail(`${id} → ${ex.to} 落点 (${sp.x},${sp.y}) 不可行走`);
    }
  }

  for (const n of sc.npcs) {
    if (!walkable(n.x, n.y)) fail(`${id} NPC ${n.npc} 位于不可行走瓦片 (${n.x},${n.y}) '${at(n.x, n.y)}'`);
  }
  for (const o of sc.objects) {
    if (o.x == null || o.y == null) fail(`${id} 物件 ${o.kind}/${o.id} 缺少坐标`);
    else if (o.x < 0 || o.y < 0 || o.x >= w || o.y >= rows.length) fail(`${id} 物件 ${o.kind}/${o.id} 越界 (${o.x},${o.y})`);
  }
  for (const z of sc.zones) {
    if (z.x + z.w > w || z.y + z.h > rows.length) fail(`${id} 区域 ${z.id} 越界`);
  }
  console.log(`· ${id.padEnd(12)} ${w}×${rows.length}  npc:${sc.npcs.length} obj:${sc.objects.length} zone:${sc.zones.length}`);
}

console.log(errors ? `\n${errors} 个问题` : '\n全部通过');
process.exit(errors ? 1 : 0);
