// 遭遇配置：唯一事实来源。
//
// 设计依据见方案文档：
//   「固定遭遇，不刷随机怪」——第 80 行
//   「敌人以可见标记出现在地图上；可绕开部分普通战，Boss 必须打」——第 133 行
//   「无随机遇敌」——第 137 / 224 行
//
// 规则：
//   1) 只有 ENCOUNTER_SCENES 里列出的场景才生成敌人标记；其余场景一律是安全区。
//   2) 标记是地图上的实体（见 render.js 的 drawEncounter），玩家走到标记附近才开战。
//   3) 安全区即使误配了标记，applySpawnConfig 也会清空并在控制台报错。

// 安全区：任何情况下不生成怪物
export const SAFE_SCENES = ['post_office', 'apartment', 'lighthouse', 'seacave'];

// 刷怪地图 → 敌人标记列表
//   id     唯一标记 id（也是「已击败一次性遭遇」的存档键）
//   enc    ENCOUNTERS 里的遭遇 id
//   x/y    所在格（渲染与判定取格中心 x+0.5, y+0.5）
//   cond   出现条件（checkCond 语法）；不满足时既不显示也不触发
//   once   击败后永久消失
//   hideIf 满足时隐藏（一般写 defeated:<enc>，防止手动重复触发）
//   boss   Boss 标记，判定半径更大、带光环
//   intro  开战文案
export const ENCOUNTER_SCENES = {
  backyard: [
    { id: 'yard_bats', enc: 'bats2', x: 20, y: 6, cond: 'flag:yard_bats_ready', once: true,
      intro: '你靠近信箱时，头顶传来翅膀拍打铁皮的声音。' },
    { id: 'yard_mud', enc: 'mud2', x: 11, y: 12, cond: 'flag:q4_started', hideIf: 'defeated:fogmud',
      intro: '两团雾泥从墙角的排水口挤出来。' },
  ],
  dock: [
    { id: 'dock_drunk', enc: 'drunk1', x: 8, y: 10, cond: 'flag:q2_started', once: true,
      intro: '一个醉汉从货堆后晃出来，挡住了去仓库的路。' },
  ],
  warehouse: [
    { id: 'wh_boss', enc: 'boss1', x: 12, y: 5, cond: 'flag:q2_started', hideIf: 'defeated:boss1', once: true, boss: true,
      intro: '仓库深处的雾忽然浓了一倍。' },
  ],
  oldstreet: [
    { id: 'os_thieves', enc: 'fake1', x: 14, y: 9, cond: 'flag:q7_started', once: true,
      intro: '穿邮差制服的人从钟楼台阶后走出来，脚步没有声音。' },
    { id: 'os_rust', enc: 'rust2', x: 21, y: 11, cond: 'chapter2', once: true,
      intro: '锈邮差提着空邮包，在雾里慢慢转过头。' },
  ],
  clocktower: [
    { id: 'ct_boss', enc: 'boss2', x: 10, y: 4, cond: 'flag:q6_started', hideIf: 'defeated:boss2', once: true, boss: true,
      intro: '守夜人的灯从齿轮之间照下来。' },
  ],
  market: [
    { id: 'mk_thieves', enc: 'thief2', x: 17, y: 10, cond: 'flag:q7_started', once: true,
      intro: '有人撞了你一下，手已经伸进邮包。' },
  ],
  underground: [
    { id: 'ug_fake', enc: 'fake2', x: 14, y: 4, cond: 'flag:q12_started', once: true,
      intro: '假邮差从阴影里走出来，邮包里塞满别人的信。' },
    { id: 'ug_smugglers', enc: 'smuggler2', x: 5, y: 10, cond: 'flag:q11_started', once: true,
      intro: '两个走私客从货箱后站起来。' },
  ],
  deepwell: [
    { id: 'dw_boss_w', enc: 'boss3', x: 3, y: 7, cond: 'flag:q10_started', hideIf: 'defeated:boss3', once: true, boss: true,
      intro: '水面鼓起一个巨大的泡，然后整口井开始晃动。' },
    { id: 'dw_boss_e', enc: 'boss3', x: 18, y: 7, cond: 'flag:q10_started', hideIf: 'defeated:boss3', once: true, boss: true,
      intro: '水面鼓起一个巨大的泡，然后整口井开始晃动。' },
  ],
  customs: [
    { id: 'cu_dolls', enc: 'guard2', x: 8, y: 4, cond: 'flag:q9_started', once: true,
      intro: '大厅两侧的傀儡同时发出上弦的声音。' },
  ],
  archive: [
    { id: 'ar_guard', enc: 'guard2', x: 16, y: 7, cond: 'flag:q10_started', once: true,
      intro: '档案架之间，海关傀儡睁开了眼。' },
  ],
  wreckbay: [
    { id: 'wb_smuggler', enc: 'smuggler2', x: 10, y: 10, cond: 'flag:q13_started', once: true,
      intro: '走私客从沉船后面绕出来，刀上还沾着盐。' },
  ],
  towertop: [
    { id: 'tt_boss', enc: 'boss4', x: 9, y: 3, cond: 'flag:q14_started', hideIf: 'defeated:boss4', once: true, boss: true,
      intro: '透镜里的光被一团影子吞掉了。' },
  ],
};

// 运行时参数
export const ENCOUNTER_GUARDS = {
  contactRadius: 0.62,   // 普通标记的触发距离（格）
  bossRadius: 1.0,       // Boss 标记的触发距离
  aggroHint: 2.2,        // 进入这个距离显示「!」与名字
  entryGraceTiles: 0.6,  // 进场景/战斗结束后走开这么远才重新武装
  minSpawnDist: 2.5,     // 校验：标记距出生点
  minExitDist: 2,        // 校验：标记距出口
  minMarkerGap: 1.2,     // 校验：标记之间
};

export function isSpawnScene(sceneId) {
  return Object.prototype.hasOwnProperty.call(ENCOUNTER_SCENES, sceneId);
}

export function isSafeScene(sceneId) {
  return !isSpawnScene(sceneId);
}

export function placementsFor(sceneId) {
  return (ENCOUNTER_SCENES[sceneId] || []).slice();
}

// 运行时把配置挂到场景对象上；安全区强制清空
export function applySpawnConfig(scenes) {
  for (const scene of Object.values(scenes)) {
    scene.safe = isSafeScene(scene.id);
    scene.encounters = placementsFor(scene.id);
    if (scene.safe && scene.encounters.length) {
      console.error(`[spawn] 安全区 ${scene.id} 配置了 ${scene.encounters.length} 个敌人标记，已全部忽略`);
      scene.ignoredEncounters = scene.encounters.slice();
      scene.encounters = [];
    }
    if (!scene.safe && !scene.encounters.length) {
      console.error(`[spawn] 刷怪图 ${scene.id} 没有任何敌人标记`);
    }
  }
  return scenes;
}
