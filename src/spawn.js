// 刷怪规则：唯一事实来源。
// 设计原则：
//   1) 只有 SPAWN_SCENES 里列出的场景允许出现遭遇战；未列出的场景一律视为安全区。
//   2) 刷怪场景还必须把允许触发的 zone id 明确列出来；场景里多出来的 zone 会被忽略并上报。
//   3) 运行时还有进入场景的“武装延迟”，避免从出口/传送点踩进 zone 立刻开战。

// 允许刷怪的地图 → 允许触发的 zone（其余 zone 一律拒绝）
export const SPAWN_SCENES = {
  backyard: { zones: ['yard_bats', 'yard_mud'] },
  dock: { zones: ['dock_drunk'] },
  warehouse: { zones: ['wh_boss'] },
  oldstreet: { zones: ['os_thieves', 'os_rust'] },
  clocktower: { zones: ['ct_boss'] },
  market: { zones: ['mk_thieves'] },
  underground: { zones: ['ug_fake', 'ug_smugglers'] },
  deepwell: { zones: ['dw_boss'] },
  customs: { zones: ['cu_dolls'] },
  archive: { zones: ['ar_guard'] },
  wreckbay: { zones: ['wb_smuggler'] },
  towertop: { zones: ['tt_boss'] },
};

// 明确的安全区（必须与 SPAWN_SCENES 互斥，validate-scenes/validate-spawn 会校验）
export const SAFE_SCENES = ['post_office', 'apartment', 'lighthouse', 'seacave'];

// 运行时保险参数
export const SPAWN_GUARDS = {
  entryGraceTiles: 0.75, // 进入场景后至少移动这么多格，zone 才会武装
  entryGraceMs: 400, // 或等待这么久（防卡在出口原地）
  exitPadding: 2, // 校验用：zone 不得贴出口（格）
  spawnPadding: 2, // 校验用：zone 不得贴出生点（格）
};

export function isSpawnScene(sceneId) {
  return Object.prototype.hasOwnProperty.call(SPAWN_SCENES, sceneId);
}

export function isSafeScene(sceneId) {
  return !isSpawnScene(sceneId);
}

export function allowedZoneIds(sceneId) {
  const rule = SPAWN_SCENES[sceneId];
  return rule ? rule.zones.slice() : [];
}

// 唯一的刷怪判定入口：场景允许 + zone 在白名单里
export function spawnAllowedFor(sceneId, zoneId) {
  const rule = SPAWN_SCENES[sceneId];
  if (!rule) return false;
  if (zoneId === undefined) return true;
  return rule.zones.includes(zoneId);
}

// 把配置挂到场景对象上，供渲染/调试面板与运行时断言使用
export function applySpawnConfig(scenes) {
  for (const scene of Object.values(scenes)) {
    scene.spawnAllowed = isSpawnScene(scene.id);
    scene.safe = !scene.spawnAllowed;
    scene.allowedZoneIds = allowedZoneIds(scene.id);
    scene.zones = scene.zones || [];
    if (scene.safe && scene.zones.length) {
      // 安全区不允许有 zone：宁可让开发期直接报错，也不要线上误刷
      console.error(`[spawn] 安全区 ${scene.id} 配置了 ${scene.zones.length} 个 zone，已全部忽略`);
      scene.ignoredZones = scene.zones.slice();
      scene.zones = [];
    }
    if (scene.spawnAllowed) {
      const allowed = new Set(scene.allowedZoneIds);
      const rejected = scene.zones.filter((z) => !allowed.has(z.id));
      if (rejected.length) {
        console.error(`[spawn] 场景 ${scene.id} 存在未在白名单中的 zone：${rejected.map((z) => z.id).join(', ')}`);
        scene.zones = scene.zones.filter((z) => allowed.has(z.id));
      }
    }
  }
  return scenes;
}
