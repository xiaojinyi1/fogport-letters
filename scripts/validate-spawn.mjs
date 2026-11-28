// 校验刷怪/安全区配置：node scripts/validate-spawn.mjs
import { SCENES } from '../src/scenes.js';
import { SPAWN_SCENES, SAFE_SCENES, SPAWN_GUARDS, isSpawnScene } from '../src/spawn.js';
import { ENCOUNTERS } from '../src/data.js';

const errors = [];
const fail = (msg) => errors.push(msg);
const WALK = new Set(['.', ',', 'f', 'd', 'S', 's', 'w', 'p', '=', '+']);

const sceneIds = Object.keys(SCENES);
for (const id of sceneIds) {
  const scene = SCENES[id];
  const spawn = isSpawnScene(id);
  if (spawn && SAFE_SCENES.includes(id)) fail(`${id}: 同时出现在 SPAWN_SCENES 与 SAFE_SCENES`);
  if (!spawn && !SAFE_SCENES.includes(id)) fail(`${id}: 已按安全区处理，但未列入 SAFE_SCENES（请显式标注）`);
  if (spawn && !SPAWN_SCENES[id].zones.length) fail(`${id}: 在刷怪白名单里却没有配置任何 zone`);
  if (!spawn && (scene.ignoredZones?.length || scene.zones.length)) fail(`${id}: 安全区不应含 zone`);
}

for (const [id, rule] of Object.entries(SPAWN_SCENES)) {
  const scene = SCENES[id];
  if (!scene) { fail(`SPAWN_SCENES.${id}: 场景不存在`); continue; }
  if (scene.safe) fail(`${id}: 被标为安全区，却出现在刷怪白名单`);
  const actual = new Set((scene.ignoredZones || []).concat(scene.zones || []).map((z) => z.id));
  for (const zid of rule.zones) if (!actual.has(zid)) fail(`${id}: 白名单 zone ${zid} 在场景里不存在`);
  for (const zid of actual) if (!rule.zones.includes(zid)) fail(`${id}: 场景 zone ${zid} 不在白名单`);

  for (const z of scene.zones || []) {
    if (!ENCOUNTERS[z.enc]) fail(`${id}/${z.id}: 遭遇 ${z.enc} 不存在`);
    if (!z.cond) fail(`${id}/${z.id}: 缺少触发条件 cond（默认规则会导致误刷）`);
    if (!z.once && !z.hideIf) fail(`${id}/${z.id}: 非一次性 zone 必须有 hideIf，避免反复刷怪`);
    if (z.x < 0 || z.y < 0 || z.x + z.w > scene.map[0].length || z.y + z.h > scene.map.length) {
      fail(`${id}/${z.id}: 范围越界`);
    }
    // 出口/出生点不得落在 zone 内
    const pad = SPAWN_GUARDS.exitPadding;
    for (const e of scene.exits) {
      if (z.x < e.x + e.w + pad && z.x + z.w + pad > e.x && z.y < e.y + e.h + pad && z.y + z.h + pad > e.y) {
        fail(`${id}/${z.id}: 与出口 (${e.x},${e.y}) 距离过近（<${pad} 格）`);
      }
    }
    const sp = scene.spawn;
    const nearSpawn = z.x - SPAWN_GUARDS.spawnPadding <= sp.x && sp.x <= z.x + z.w + SPAWN_GUARDS.spawnPadding
      && z.y - SPAWN_GUARDS.spawnPadding <= sp.y && sp.y <= z.y + z.h + SPAWN_GUARDS.spawnPadding;
    if (nearSpawn) fail(`${id}/${z.id}: 与出生点 (${sp.x},${sp.y}) 距离过近`);
    // 触发格必须是玩家真的能站上去的格子（允许 zone 里有水/墙作为布景，但不能一个可走格都没有）
    const blocked = new Set();
    for (const n of scene.npcs || []) blocked.add(`${n.x},${n.y}`);
    for (const o of scene.objects || []) blocked.add(`${o.x},${o.y}`);
    let walkable = 0;
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        if (WALK.has(scene.map[y]?.[x] || '#') && !blocked.has(`${x},${y}`)) walkable++;
      }
    }
    if (walkable < 4) fail(`${id}/${z.id}: 可触发格只有 ${walkable} 个（<4），可能被布景/物件占满`);
    if (walkable > 0 && !z.intro) fail(`${id}/${z.id}: 缺少 intro 文案`);
  }
}

console.log('场景配置：');
for (const id of sceneIds) {
  const s = SCENES[id];
  console.log(`  ${id.padEnd(12)} ${(s.safe ? '安全区' : '刷怪图').padEnd(4)} zones=${(s.zones || []).length}`);
}
console.log(`\n安全区（${SAFE_SCENES.length}）：${SAFE_SCENES.join(', ')}`);
console.log(`刷怪图（${Object.keys(SPAWN_SCENES).length}）：${Object.keys(SPAWN_SCENES).join(', ')}`);
if (errors.length) {
  console.error(`\n✗ ${errors.length} 个问题：`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('\n✓ 刷怪配置校验通过');
