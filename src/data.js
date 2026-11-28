// 《雾港来信》核心数据：属性、物品、技能、敌人、任务、商店、配方、结局与素材登记。
// 所有数值按方案文档：初始 60/20/8/3/6/3，等级上限 12，每级 1 技能点，洗点 100 金（首次免费）。

export const CHAPTERS = [
  { id: 1, name: '第一章 · 雾中来信', area: '邮局区 / 码头' },
  { id: 2, name: '第二章 · 停摆的钟', area: '旧城 / 市场' },
  { id: 3, name: '第三章 · 潮汐档案', area: '地下邮道 / 海关' },
  { id: 4, name: '第四章 · 最后一班', area: '沉船湾 / 灯塔' },
];

export const MAX_LEVEL = 12;
// 升到下一级所需累计经验（索引 = 当前等级）
export const LEVEL_EXP = [0, 50, 90, 140, 200, 270, 350, 440, 540, 650, 770, 900, 9999];

export const BASE_STATS = { maxHp: 60, maxMp: 20, atk: 8, def: 3, spd: 6, luck: 3 };
export const GROWTH = { maxHp: 8, maxMp: 3, atk: 2, def: 1 };

export const ITEMS = {
  // ---- 消耗品 8 ----
  bread:      { id: 'bread', name: '面包', type: 'consumable', icon: 'resource_wheat', price: 8, desc: '邮局隔壁面包房昨夜的剩货。恢复 15 点生命。', effect: { hp: 15 } },
  tea:        { id: 'tea', name: '热茶', type: 'consumable', icon: 'flask_half', price: 10, desc: '用灯塔煤油炉煮的粗茶，苦，但暖。恢复 8 点精力。', effect: { mp: 8 } },
  bandage:    { id: 'bandage', name: '止血绷带', type: 'consumable', icon: 'flask_full', price: 18, desc: '旧制服上撕下的布条，用盐水和墨汁消过毒。恢复 30 点生命。', effect: { hp: 30 } },
  mint:       { id: 'mint', name: '薄荷糖', type: 'consumable', icon: 'resource_wheat', price: 6, desc: '报童兜售的糖，凉得让舌头失去知觉。解除中毒。', effect: { cure: ['poison'] } },
  mask:       { id: 'mask', name: '雾口罩', type: 'consumable', icon: 'shield', price: 22, desc: '浸过盐水的厚布口罩。三回合内防御 +3。', effect: { buff: { def: 3, turns: 3 } } },
  tide_brew:  { id: 'tide_brew', name: '潮汐药水', type: 'consumable', icon: 'flask_full', price: 35, desc: '海玻璃泡出的青色药液。恢复 40 生命与 10 精力。', effect: { hp: 40, mp: 10 } },
  ration:     { id: 'ration', name: '干粮', type: 'consumable', icon: 'resource_wheat', price: 12, desc: '硬得能敲钉子的压缩饼。恢复 20 点生命。', effect: { hp: 20 } },
  match:      { id: 'match', name: '火柴', type: 'consumable', icon: 'fire', price: 5, desc: '划亮一瞬，照见雾里的东西。两回合内攻击 +2。', effect: { buff: { atk: 2, turns: 2 } } },

  // ---- 关键物品 8（不可出售）----
  letter:     { id: 'letter', name: '最后一封信', type: 'key', icon: 'book_closed', desc: '没有寄件人，收信人一栏只写着「雾港」。信封上的邮戳是三十年前的。' },
  stamp:      { id: 'stamp', name: '邮戳', type: 'key', icon: 'flag_square', desc: '邮局的黄铜邮戳，刻着「雾港 · 末班」。盖下它，信就算投递过了。' },
  address:    { id: 'address', name: '地址簿', type: 'key', icon: 'book_open', desc: '艾琳的地址簿。许多地址被墨水涂掉，只剩下旧城、海关与灯塔。' },
  pass:       { id: 'pass', name: '海关通行证', type: 'key', icon: 'tag_1', desc: '一张盖了海关章的硬纸。夜里进档案库需要它。' },
  key_lh:     { id: 'key_lh', name: '灯塔钥匙', type: 'key', icon: 'lock_open', desc: '黄铜钥匙，挂着鲸骨牌。牌上刻着「沈」。' },
  archive:    { id: 'archive', name: '潮汐档案', type: 'key', icon: 'notepad', desc: '海关档案库里唯一一份没有被涂改的档案：三十年前，雾港为了不被遗忘，把整座旧城沉进了海里。' },
  old_stamp:  { id: 'old_stamp', name: '旧邮票', type: 'key', icon: 'flag_square', desc: '一枚褪色的邮票，图案是被雾吞掉一半的灯塔。' },
  fog_crystal:{ id: 'fog_crystal', name: '雾结晶', type: 'key', icon: 'exploding', desc: '在邮局后院信箱里结出的盐状晶体，握久了会发烫。' },

  // ---- 材料 8 ----
  rust:       { id: 'rust', name: '锈铁片', type: 'material', icon: 'resource_iron', price: 6, desc: '从旧邮包上剥下的铁片，锈得像一片枯叶。' },
  seaglass:   { id: 'seaglass', name: '海玻璃', type: 'material', icon: 'flask_half', price: 8, desc: '被浪磨圆的玻璃，泛着幽幽的青色。' },
  gear:       { id: 'gear', name: '钟表齿轮', type: 'material', icon: 'timer_CW_50', price: 14, desc: '钟楼停摆那天崩落的齿轮，齿口还很锋利。' },
  whaleoil:   { id: 'whaleoil', name: '鲸油', type: 'material', icon: 'flask_full', price: 12, desc: '灯塔的燃料，腥而稠，点起来是冷白色的火。' },
  ink:        { id: 'ink', name: '墨水瓶', type: 'material', icon: 'book_closed', price: 5, desc: '邮局柜台的公用墨水，冻得发稠。' },
  salt:       { id: 'salt', name: '盐包', type: 'material', icon: 'resource_wheat', price: 4, desc: '码头工人用来腌鱼的粗盐，也能用来腌住雾。' },
  flare:      { id: 'flare', name: '信号弹', type: 'material', icon: 'fire', price: 20, desc: '用鲸油和铁蒺藜做的土制信号弹，能在雾里烧出一小块清楚的夜。' },
  caltrop:    { id: 'caltrop', name: '铁蒺藜', type: 'material', icon: 'resource_iron', price: 7, desc: '黑市论把卖的小铁刺，撒在栈桥上是老规矩。' },

  // ---- 装备 13 ----
  staff:      { id: 'staff', name: '邮差短杖', type: 'equip', slot: 'weapon', icon: 'sword', price: 30, atk: 4, desc: '黄铜包头的短杖，敲人比敲邮戳响。攻击 +4。' },
  tideblade:  { id: 'tideblade', name: '潮汐短刃', type: 'equip', slot: 'weapon', icon: 'sword', price: 90, atk: 7, spd: 1, desc: '黑市货，刃口有海盐的纹路。攻击 +7，速度 +1。' },
  uniform:    { id: 'uniform', name: '旧制服', type: 'equip', slot: 'armor', icon: 'shield', price: 25, def: 3, hp: 8, desc: '前任邮差的制服，肩线磨得发亮。防御 +3，生命 +8。' },
  boots:      { id: 'boots', name: '防水靴', type: 'equip', slot: 'armor', icon: 'shield', price: 40, def: 2, spd: 1, desc: '码头买的胶靴，踩潮水不湿脚。防御 +2，速度 +1。' },
  gloves:     { id: 'gloves', name: '盐渍手套', type: 'equip', slot: 'armor', icon: 'shield', price: 30, def: 1, atk: 1, desc: '厚帆布手套，盐粒硌手。防御 +1，攻击 +1。' },
  satchel:    { id: 'satchel', name: '铁皮邮包', type: 'equip', slot: 'armor', icon: 'pouch', price: 60, def: 4, hp: 12, desc: '焊了铁皮的邮包，挡得住一刀。防御 +4，生命 +12。' },
  watch:      { id: 'watch', name: '铜制怀表', type: 'equip', slot: 'accessory', icon: 'timer_CW_50', price: 70, spd: 1, luck: 1, desc: '修表匠的旧怀表，针停在三点十七分。速度 +1，幸运 +1。' },
  lamp:       { id: 'lamp', name: '雾灯', type: 'equip', slot: 'accessory', icon: 'fire', price: 80, luck: 2, def: 1, desc: '罩着青玻璃的提灯，雾里能照出三步远。幸运 +2，防御 +1。' },
  charm:      { id: 'charm', name: '守望护符', type: 'equip', slot: 'accessory', icon: 'crown_a', price: 95, hp: 10, def: 2, desc: '老陶用鲸骨刻的护符，说是灯塔守望的旧俗。生命 +10，防御 +2。' },
  nightcap:   { id: 'nightcap', name: '夜航帽', type: 'equip', slot: 'accessory', icon: 'book_open', price: 75, mp: 6, spd: 1, desc: '灯塔守望戴的软帽，帽檐压得很低。精力 +6，速度 +1。' },
  staff_up:   { id: 'staff_up', name: '强化邮杖', type: 'equip', slot: 'weapon', icon: 'sword', price: 0, atk: 8, spd: 1, desc: '邮差短杖加了一圈锈铁箍。攻击 +8，速度 +1。' },
  uniform_up: { id: 'uniform_up', name: '加固制服', type: 'equip', slot: 'armor', icon: 'shield', price: 0, def: 6, hp: 18, desc: '旧制服上缝满铁片，沉，但踏实。防御 +6，生命 +18。' },
  watch_up:   { id: 'watch_up', name: '校准怀表', type: 'equip', slot: 'accessory', icon: 'timer_CW_50', price: 0, spd: 2, luck: 2, desc: '重新校准的怀表，指针走得像潮水。速度 +2，幸运 +2。' },
};

export const EQUIP_SLOTS = [
  { id: 'weapon', name: '武器' },
  { id: 'armor', name: '护甲' },
  { id: 'accA', name: '饰品 A' },
  { id: 'accB', name: '饰品 B' },
];

export const ITEM_CATEGORIES = { consumable: '消耗品', key: '关键物品', material: '材料', equip: '装备' };

// 技能树：3 分支 × 6 节点（4 主动 + 2 被动），等级门槛 1/4/7
export const SKILL_BRANCHES = [
  { id: 'post', name: '邮差', icon: 'flag_square', blurb: '靠脚程与路线活着的人。' },
  { id: 'watch', name: '守望', icon: 'shield', blurb: '把门守住，把信护好。' },
  { id: 'tide', name: '潮汐', icon: 'flask_full', blurb: '借海的力量，也还海的债。' },
];

export const SKILLS = {
  // 邮差
  quick_step: { id: 'quick_step', branch: 'post', name: '疾步', tier: 1, kind: 'active', cost: 4, cd: 3, icon: 'direction_n', desc: '三回合内速度 +3。雾里的人追不上你。', effect: { buff: { spd: 3, turns: 3 } } },
  route_wise: { id: 'route_wise', branch: 'post', name: '邮路熟稔', tier: 1, kind: 'passive', icon: 'flag_square', desc: '被动：速度 +1，逃跑成功率 +10%。', passive: { spd: 1, escape: 0.1 } },
  deliver_mark:{ id: 'deliver_mark', branch: 'post', name: '投递标记', tier: 4, kind: 'active', cost: 5, cd: 2, icon: 'exploding', desc: '造成 110% 伤害并标记目标，三回合内其受到伤害 +25%。', effect: { dmg: 1.1, status: { mark: 3 } } },
  light_load: { id: 'light_load', branch: 'post', name: '轻装', tier: 4, kind: 'passive', icon: 'pouch', desc: '被动：最大精力 +6，速度 +1。', passive: { maxMp: 6, spd: 1 } },
  return_letter:{ id: 'return_letter', branch: 'post', name: '退信', tier: 7, kind: 'active', cost: 7, cd: 3, icon: 'book_closed', desc: '造成 160% 伤害，并驱散目标的强化效果。', effect: { dmg: 1.6, dispel: true } },
  evade:      { id: 'evade', branch: 'post', name: '紧急闪避', tier: 7, kind: 'active', cost: 6, cd: 3, icon: 'direction_n', desc: '两回合内获得 50% 闪避，且下一次受到的伤害减半。', effect: { buff: { dodge: 0.5, turns: 2 } } },

  // 守望
  seal:       { id: 'seal', branch: 'watch', name: '护封', tier: 1, kind: 'active', cost: 4, cd: 2, icon: 'shield', desc: '获得 12 点护盾，持续到被打破。', effect: { shield: 12 } },
  iron_bag:   { id: 'iron_bag', branch: 'watch', name: '铁邮袋', tier: 1, kind: 'passive', icon: 'pouch', desc: '被动：防御 +2，最大生命 +10。', passive: { def: 2, maxHp: 10 } },
  refuse:     { id: 'refuse', branch: 'watch', name: '拒收', tier: 4, kind: 'active', cost: 5, cd: 3, icon: 'lock_closed', desc: '两回合内受到的伤害 -40%，并反弹 6 点伤害。', effect: { buff: { guard: 0.4, thorns: 6, turns: 2 } } },
  first_aid:  { id: 'first_aid', branch: 'watch', name: '应急处理', tier: 4, kind: 'passive', icon: 'flask_full', desc: '被动：每回合恢复 3 点生命。', passive: { regen: 3 } },
  stance:     { id: 'stance', branch: 'watch', name: '守望姿态', tier: 7, kind: 'active', cost: 5, cd: 3, icon: 'structure_tower', desc: '三回合内防御 +6，且每回合恢复 4 点精力。', effect: { buff: { def: 6, mpRegen: 4, turns: 3 } } },
  return_mail:{ id: 'return_mail', branch: 'watch', name: '回邮', tier: 7, kind: 'active', cost: 7, cd: 3, icon: 'book_open', desc: '恢复 30% 最大生命，并解除自身所有负面状态。', effect: { healPct: 0.3, cleanse: true } },

  // 潮汐
  tide_strike:{ id: 'tide_strike', branch: 'tide', name: '潮击', tier: 1, kind: 'active', cost: 4, cd: 1, icon: 'flask_full', desc: '造成 150% 伤害。最简单，也最像海。', effect: { dmg: 1.5 } },
  tide_body:  { id: 'tide_body', branch: 'tide', name: '潮汐体质', tier: 1, kind: 'passive', icon: 'suit_hearts', desc: '被动：最大生命 +10，最大精力 +5。', passive: { maxHp: 10, maxMp: 5 } },
  salt_mist:  { id: 'salt_mist', branch: 'tide', name: '盐雾', tier: 4, kind: 'active', cost: 5, cd: 3, icon: 'exploding', desc: '对所有敌人造成 70% 伤害并致盲两回合。', effect: { dmg: 0.7, target: 'all', status: { blind: 2 } } },
  night_sail: { id: 'night_sail', branch: 'tide', name: '夜航', tier: 4, kind: 'passive', icon: 'direction_n', desc: '被动：暴击率 +8%，幸运 +1。', passive: { crit: 0.08, luck: 1 } },
  undertow:   { id: 'undertow', branch: 'tide', name: '暗流', tier: 7, kind: 'active', cost: 6, cd: 3, icon: 'flask_half', desc: '造成 100% 伤害，并使目标中毒、减速三回合。', effect: { dmg: 1.0, status: { poison: 3, slow: 3 } } },
  pulse:      { id: 'pulse', branch: 'tide', name: '灯塔脉冲', tier: 7, kind: 'active', cost: 8, cd: 4, icon: 'structure_tower', desc: '对所有敌人造成 130% 伤害，并清除自身致盲。', effect: { dmg: 1.3, target: 'all', cleanse: ['blind'] } },
};

export const STATUS_INFO = {
  poison: { name: '中毒', bad: true, desc: '每回合损失 4 点生命。' },
  slow:   { name: '减速', bad: true, desc: '速度降低 30%。' },
  shield: { name: '护盾', good: true, desc: '吸收伤害直到耗尽。' },
  mark:   { name: '标记', bad: true, desc: '受到的伤害 +25%。' },
  weak:   { name: '虚弱', bad: true, desc: '造成的伤害 -25%。' },
  stun:   { name: '眩晕', bad: true, desc: '跳过下一次行动。' },
  blind:  { name: '致盲', bad: true, desc: '攻击有 40% 概率落空。' },
  haste:  { name: '加速', good: true, desc: '速度提高 30%。' },
  strength:{ name: '强化', good: true, desc: '攻击 +25%。' },
  guard:  { name: '守备', good: true, desc: '受到的伤害降低。' },
  dodge:  { name: '闪避', good: true, desc: '有概率完全躲开攻击。' },
  regen:  { name: '回复', good: true, desc: '每回合恢复生命。' },
};

// 敌人：11 普通 + 4 Boss。sprite 指向图集坐标；tint 用于换色与阶段区分。
export const ENEMIES = {
  fogbat:     { id: 'fogbat', name: '雾蝠', lv: 1, hp: 18, atk: 7, def: 1, spd: 9, luck: 3, exp: 10, gold: 5, sprite: { sheet: 'td', c: 0, r: 10 }, tint: '#9fb3b8', skills: ['bite', 'screech'], drops: [['seaglass', 0.25]] },
  fogmud:     { id: 'fogmud', name: '雾泥', lv: 1, hp: 26, atk: 6, def: 3, spd: 4, luck: 1, exp: 12, gold: 6, sprite: { sheet: 'td', c: 0, r: 9 }, tint: '#7fae9e', skills: ['slam', 'spray'], drops: [['salt', 0.35]] },
  drunk:      { id: 'drunk', name: '码头醉汉', lv: 2, hp: 34, atk: 9, def: 2, spd: 5, luck: 2, exp: 16, gold: 10, sprite: { sheet: 'ru', c: 23, r: 12 }, tint: '#c98f6a', skills: ['slam', 'swear'], drops: [['caltrop', 0.3]] },
  boss1:      { id: 'boss1', name: '雾中邮差', lv: 4, hp: 120, atk: 12, def: 5, spd: 7, luck: 4, exp: 80, gold: 50, boss: true, sprite: { sheet: 'td', c: 1, r: 8 }, tint: '#5f7d86', skills: ['heavy', 'spray', 'charge'], drops: [['old_stamp', 1], ['rust', 0.8]] },
  rustpost:   { id: 'rustpost', name: '锈邮差', lv: 3, hp: 40, atk: 11, def: 4, spd: 7, luck: 3, exp: 22, gold: 12, sprite: { sheet: 'td', c: 3, r: 9 }, tint: '#8d7a5e', skills: ['heavy', 'bite'], drops: [['rust', 0.5]] },
  pickpocket: { id: 'pickpocket', name: '扒手', lv: 3, hp: 32, atk: 10, def: 3, spd: 12, luck: 6, exp: 20, gold: 15, sprite: { sheet: 'ru', c: 23, r: 0 }, tint: '#b06a5a', skills: ['stab', 'steal'], drops: [['seaglass', 0.3]] },
  fogcrow:    { id: 'fogcrow', name: '雾鸦', lv: 4, hp: 38, atk: 12, def: 3, spd: 11, luck: 5, exp: 24, gold: 12, sprite: { sheet: 'td', c: 0, r: 10 }, tint: '#4a5560', skills: ['peck', 'screech'], drops: [['seaglass', 0.3]] },
  boss2:      { id: 'boss2', name: '钟楼守夜人', lv: 6, hp: 180, atk: 15, def: 7, spd: 8, luck: 4, exp: 120, gold: 70, boss: true, sprite: { sheet: 'td', c: 0, r: 8 }, tint: '#7d94a8', skills: ['heavy', 'guard_up', 'charge'], drops: [['gear', 1], ['rust', 0.8]] },
  fakepost:   { id: 'fakepost', name: '假邮差', lv: 5, hp: 55, atk: 14, def: 5, spd: 9, luck: 4, exp: 30, gold: 18, sprite: { sheet: 'ru', c: 23, r: 9 }, tint: '#8a6d3b', skills: ['stab', 'deliver'], drops: [['ink', 0.4]] },
  mailgrub:   { id: 'mailgrub', name: '邮蛆', lv: 4, hp: 30, atk: 9, def: 4, spd: 5, luck: 2, exp: 18, gold: 8, sprite: { sheet: 'td', c: 0, r: 9 }, tint: '#a7c46e', skills: ['spray', 'slam'], drops: [['ink', 0.45]] },
  lostguard:  { id: 'lostguard', name: '失落守卫', lv: 6, hp: 70, atk: 15, def: 8, spd: 6, luck: 2, exp: 36, gold: 20, sprite: { sheet: 'td', c: 1, r: 8 }, tint: '#6f7c6a', skills: ['heavy', 'guard_up'], drops: [['rust', 0.6]] },
  customsdoll:{ id: 'customsdoll', name: '海关傀儡', lv: 6, hp: 65, atk: 16, def: 9, spd: 5, luck: 3, exp: 38, gold: 22, sprite: { sheet: 'td', c: 2, r: 8 }, tint: '#94a6a8', skills: ['slam', 'seal_up'], drops: [['gear', 0.4]] },
  boss3:      { id: 'boss3', name: '潮汐巨兽', lv: 8, hp: 260, atk: 18, def: 8, spd: 7, luck: 4, exp: 180, gold: 100, boss: true, sprite: { sheet: 'td', c: 1, r: 9 }, tint: '#3f8f8a', scale: 1.35, skills: ['tide_slam', 'spray', 'charge'], drops: [['seaglass', 1], ['whaleoil', 0.8]] },
  smuggler:   { id: 'smuggler', name: '走私客', lv: 7, hp: 60, atk: 17, def: 6, spd: 10, luck: 5, exp: 40, gold: 25, sprite: { sheet: 'td', c: 4, r: 9 }, tint: '#7a5f45', skills: ['stab', 'caltrop_throw'], drops: [['caltrop', 0.5]] },
  boss4:      { id: 'boss4', name: '灯塔吞噬者', lv: 10, hp: 340, atk: 20, def: 10, spd: 9, luck: 5, exp: 260, gold: 150, boss: true, sprite: { sheet: 'td', c: 1, r: 10 }, tint: '#6fd0d8', scale: 1.5, skills: ['devour', 'spray', 'charge'], drops: [['fog_crystal', 1], ['whaleoil', 1]] },
};

// 敌人技能（意图与数值）
export const ENEMY_SKILLS = {
  bite:        { name: '撕咬', kind: 'attack', mult: 1.0, desc: '扑上来咬' },
  peck:        { name: '啄击', kind: 'attack', mult: 1.05, desc: '俯冲啄' },
  slam:        { name: '重击', kind: 'attack', mult: 1.2, desc: '抡起手臂' },
  heavy:       { name: '重击', kind: 'attack', mult: 1.5, desc: '蓄力挥下' },
  stab:        { name: '刺击', kind: 'attack', mult: 1.15, desc: '亮出刀' },
  screech:     { name: '尖啸', kind: 'debuff', status: { weak: 2 }, desc: '尖啸' },
  spray:       { name: '喷雾', kind: 'debuff', status: { poison: 3 }, desc: '喷出雾' },
  swear:       { name: '醉骂', kind: 'debuff', status: { blind: 2 }, desc: '骂骂咧咧' },
  steal:       { name: '扒窃', kind: 'attack', mult: 0.8, gold: 8, desc: '伸手摸包' },
  deliver:     { name: '投递', kind: 'attack', mult: 1.3, desc: '举起邮包' },
  seal_up:     { name: '封条', kind: 'buff', status: { strength: 3 }, desc: '贴封条' },
  guard_up:    { name: '守夜', kind: 'guard', desc: '举起灯' },
  charge:      { name: '蓄力', kind: 'charge', desc: '深深吸气' },
  tide_slam:   { name: '潮涌', kind: 'attack', mult: 1.35, desc: '掀起水墙' },
  caltrop_throw:{ name: '撒蒺藜', kind: 'debuff', status: { slow: 2, poison: 2 }, desc: '撒出铁刺' },
  devour:      { name: '吞灯', kind: 'attack', mult: 1.45, desc: '扑向灯火' },
};

// 遭遇组
export const ENCOUNTERS = {
  bats2:    { id: 'bats2', name: '雾蝠', enemies: ['fogbat', 'fogbat'], bg: 'yard', intro: '两只雾蝠从信箱顶上倒挂下来。' },
  bats3:    { id: 'bats3', name: '雾蝠群', enemies: ['fogbat', 'fogbat', 'fogbat'], bg: 'yard', intro: '雾里传来细碎的振翅声。' },
  mud2:     { id: 'mud2', name: '雾泥', enemies: ['fogmud', 'fogmud'], bg: 'dock', intro: '栈桥缝里涌出两团湿冷的泥。' },
  drunk1:   { id: 'drunk1', name: '码头醉汉', enemies: ['drunk'], bg: 'dock', intro: '醉汉提着空酒瓶挡在栈桥中央。' },
  boss1:    { id: 'boss1', name: '雾中邮差', enemies: ['boss1'], bg: 'warehouse', boss: true, intro: '仓库尽头，一个披着旧邮包的身影抬起头。它的脸在雾里，像一张被水泡过的邮票。' },
  rust2:    { id: 'rust2', name: '锈邮差', enemies: ['rustpost', 'rustpost'], bg: 'oldstreet', intro: '两个锈迹斑斑的邮差从钟楼阴影里走出来。' },
  thief2:   { id: 'thief2', name: '扒手', enemies: ['pickpocket', 'pickpocket'], bg: 'market', intro: '两个扒手从摊位后闪出。' },
  fake1:    { id: 'fake1', name: '假邮差', enemies: ['fakepost'], bg: 'oldstreet', intro: '穿邮差制服的人转过身，胸口别着一张空白名牌。' },
  crow2:    { id: 'crow2', name: '雾鸦', enemies: ['fogcrow', 'fogcrow'], bg: 'oldstreet', intro: '雾鸦落在钟楼的指针上，又一同扑下。' },
  boss2:    { id: 'boss2', name: '钟楼守夜人', enemies: ['boss2'], bg: 'clocktower', boss: true, intro: '守夜人的灯照过来，光里全是灰。' },
  fake2:    { id: 'fake2', name: '假邮差', enemies: ['fakepost', 'mailgrub'], bg: 'underground', intro: '假邮差吹了声口哨，邮蛆从墙缝里钻出来。' },
  guard2:   { id: 'guard2', name: '失落守卫', enemies: ['lostguard', 'customsdoll'], bg: 'customs', intro: '海关大厅的傀儡与守卫同时睁开了眼。' },
  boss3:    { id: 'boss3', name: '潮汐巨兽', enemies: ['boss3'], bg: 'deepwell', boss: true, intro: '深井的水面隆起，像有什么东西在底下翻身。' },
  smuggler2:{ id: 'smuggler2', name: '走私客', enemies: ['smuggler', 'smuggler'], bg: 'underground', intro: '两个走私客抽出短刀。' },
  boss4:    { id: 'boss4', name: '灯塔吞噬者', enemies: ['boss4'], bg: 'lighthouse', boss: true, intro: '灯塔的光被一团巨大的影子吞掉了。' },
};

export const QUESTS = {
  q1_letter: {
    id: 'q1_letter', ch: 1, type: 'main', name: '最后一封信',
    desc: '艾琳把一封没有寄件人的信交给你。收信人一栏只写着「雾港」，地址指向码头的老陶。',
    giver: 'erin', deliver: 'laotao',
    steps: [
      { t: 'item:stamp', text: '在后院信箱取回邮戳' },
      { t: 'scene:dock', text: '前往码头栈桥' },
      { t: 'talk:laotao', text: '把信交给老陶' },
    ],
    rewards: { exp: 30, gold: 15, items: [['tea', 1]] },
  },
  q2_fogpost: {
    id: 'q2_fogpost', ch: 1, type: 'main', name: '雾中邮差',
    desc: '老陶说信上的字迹属于沈砚——三十年前沉船那晚的灯塔守望。仓库里有个「邮差」在等你。',
    giver: 'laotao', deliver: 'laotao',
    steps: [
      { t: 'scene:warehouse', text: '进入码头仓库' },
      { t: 'kill:boss1', n: 1, text: '击败雾中邮差' },
      { t: 'item:old_stamp', n: 1, text: '取回旧邮票' },
    ],
    rewards: { exp: 60, gold: 40, items: [['staff', 1]] },
  },
  q3_breakfast: {
    id: 'q3_breakfast', ch: 1, type: 'side', name: '早餐冷了',
    desc: '阿婆每天给码头的老伴送早餐，今天雾太大，她走不动了。',
    giver: 'apo', deliver: 'apo',
    steps: [
      { t: 'item:bread', n: 1, text: '买一份面包' },
      { t: 'scene:dock', text: '把早餐带到码头' },
      { t: 'talk:laotao', text: '交给老陶' },
    ],
    rewards: { exp: 20, gold: 15, items: [['tea', 2]] },
  },
  q4_lostparcel: {
    id: 'q4_lostparcel', ch: 1, type: 'side', name: '丢失的邮包',
    desc: '报童说有一只邮包被雾泥拖进了后院。',
    giver: 'paperboy', deliver: 'paperboy',
    steps: [
      { t: 'scene:backyard', text: '回到后院' },
      { t: 'kill:fogmud', n: 2, text: '从雾泥手里夺回邮包' },
    ],
    rewards: { exp: 25, gold: 20, items: [['seaglass', 1]] },
  },
  q5_address: {
    id: 'q5_address', ch: 2, type: 'main', name: '失落的地址',
    desc: '地址簿上能看清的只剩旧城钟楼。修表匠说，钟停的那天，全城的地址都被改过一次。',
    giver: 'watchmaker', deliver: 'watchmaker',
    steps: [
      { t: 'talk:watchmaker', text: '向修表匠打听钟楼' },
      { t: 'item:gear', n: 1, text: '找到钟表齿轮' },
    ],
    rewards: { exp: 50, gold: 30, items: [['watch', 1]] },
  },
  q6_clock: {
    id: 'q6_clock', ch: 2, type: 'main', name: '钟楼停摆',
    desc: '钟楼里有人不肯让时间往前走。指针停在三点十七分。',
    giver: 'watchmaker', deliver: 'watchmaker',
    steps: [
      { t: 'scene:clocktower', text: '进入钟楼' },
      { t: 'kill:boss2', n: 1, text: '击败钟楼守夜人' },
      { t: 'flag:clock_fixed=1', text: '让钟重新走动' },
    ],
    rewards: { exp: 100, gold: 60, items: [['gear', 1]] },
  },
  q7_fakepost: {
    id: 'q7_fakepost', ch: 2, type: 'side', name: '假邮差',
    desc: '房东说有个穿制服的人挨家挨户收「旧信」，收走的信再没回来。',
    giver: 'landlord', deliver: 'landlord',
    steps: [
      { t: 'kill:fakepost', n: 1, text: '在旧城街击败假邮差' },
      { t: 'scene:apartment', text: '回公寓告诉房东' },
    ],
    rewards: { exp: 40, gold: 35, items: [['ink', 2]] },
  },
  q8_echo: {
    id: 'q8_echo', ch: 2, type: 'side', name: '旧城回声',
    desc: '旧城街的雾会把人的话还回来，只是还回来的不是本人的声音。',
    giver: 'apo', deliver: 'apo',
    steps: [
      { t: 'scene:oldstreet', text: '在旧城街听一次回声' },
      { t: 'flag:echo_heard=1', text: '记住回声里的名字' },
    ],
    rewards: { exp: 30, gold: 20 },
  },
  q9_customs: {
    id: 'q9_customs', ch: 3, type: 'main', name: '海关夜班',
    desc: '要进档案库，得有海关的夜间通行证。海关员说，章可以盖，但你得替他值半班。',
    giver: 'officer', deliver: 'officer',
    steps: [
      { t: 'talk:officer', text: '和海关员交涉' },
      { t: 'kill:customsdoll', n: 1, text: '清理大厅里的傀儡' },
      { t: 'item:pass', n: 1, text: '取得海关通行证' },
    ],
    rewards: { exp: 60, gold: 40, items: [['pass', 1]] },
  },
  q10_tidearchive: {
    id: 'q10_tidearchive', ch: 3, type: 'main', name: '潮汐档案',
    desc: '档案库里所有关于沉船的记录都被撕走了，只剩一份没被改过的《潮汐档案》。',
    giver: 'archivist', deliver: 'archivist',
    steps: [
      { t: 'scene:archive', text: '进入海关档案库' },
      { t: 'item:archive', n: 1, text: '找到潮汐档案' },
      { t: 'kill:boss3', n: 1, text: '击败深井里的潮汐巨兽' },
    ],
    rewards: { exp: 140, gold: 80, items: [['tideblade', 1]] },
  },
  q11_smuggler: {
    id: 'q11_smuggler', ch: 3, type: 'side', name: '走私名单',
    desc: '海关员想要一份走私客的名单，而走私客想要一条能离开雾港的路。',
    giver: 'smuggler', deliver: 'officer',
    steps: [
      { t: 'talk:smuggler', text: '和走私客谈条件' },
      { t: 'item:flare', n: 1, text: '用信号弹换来名单' },
      { t: 'talk:officer', text: '把名单交给海关员' },
    ],
    rewards: { exp: 50, gold: 60, items: [['tide_brew', 2]] },
  },
  q12_mailway: {
    id: 'q12_mailway', ch: 3, type: 'side', name: '地下邮道',
    desc: '档案员说地下邮道里还留着最后一班没送出去的信。',
    giver: 'archivist', deliver: 'archivist',
    steps: [
      { t: 'scene:underground', text: '进入地下邮道' },
      { t: 'kill:fakepost', n: 1, text: '清掉盘踞的假邮差' },
    ],
    rewards: { exp: 45, gold: 30, items: [['whaleoil', 1]] },
  },
  q13_keeper: {
    id: 'q13_keeper', ch: 4, type: 'main', name: '灯塔守',
    desc: '灯塔守把钥匙藏在鲸骨牌后面。他说，灯亮之前，谁都不许上去。',
    giver: 'keeper', deliver: 'keeper',
    steps: [
      { t: 'talk:keeper', text: '找到灯塔守' },
      { t: 'item:key_lh', n: 1, text: '取得灯塔钥匙' },
    ],
    rewards: { exp: 80, gold: 50, items: [['lamp', 1]] },
  },
  q14_lastshift: {
    id: 'q14_lastshift', ch: 4, type: 'main', name: '最后一班',
    desc: '塔顶的光被吞掉了。最后一封信要在此刻决定去处。',
    giver: 'keeper', deliver: null,
    steps: [
      { t: 'scene:towertop', text: '登上塔顶' },
      { t: 'kill:boss4', n: 1, text: '击败灯塔吞噬者' },
    ],
    rewards: { exp: 200, gold: 120, items: [['whaleoil', 2]] },
  },
  q15_wreckparcel: {
    id: 'q15_wreckparcel', ch: 4, type: 'side', name: '沉船湾的包裹',
    desc: '海蚀洞里有一只三十年前的邮包，收件人是阿婆。',
    giver: 'keeper', deliver: 'apo',
    steps: [
      { t: 'scene:seacave', text: '进入海蚀洞' },
      { t: 'item:old_stamp', n: 1, text: '找到旧邮包' },
      { t: 'talk:apo', text: '把包裹带回给阿婆' },
    ],
    rewards: { exp: 60, gold: 40, items: [['charm', 1]] },
  },
  q16_unsent: {
    id: 'q16_unsent', ch: 4, type: 'side', name: '未寄出的信',
    desc: '海蚀洞的岩缝里塞着一封没寄出的信，收件人是「沈砚」，寄件人是「灯塔守」。',
    giver: 'keeper', deliver: 'keeper',
    steps: [
      { t: 'scene:seacave', text: '探索海蚀洞' },
      { t: 'flag:unsent_found=1', text: '找到未寄出的信' },
      { t: 'talk:keeper', text: '把信带给灯塔守' },
    ],
    rewards: { exp: 70, gold: 50, items: [['watch_up', 1]] },
  },
};

export const SHOPS = {
  supply: {
    id: 'supply', name: '邮局补给柜', npc: '艾琳',
    greet: '艾琳把柜台上的算盘往旁边推了推：「都是些不值钱的东西，路上用得着。」',
    stock: ['bread', 'tea', 'bandage', 'mask', 'ration', 'mint'],
    sellRate: 0.5,
  },
  flea: {
    id: 'flea', name: '市场旧货摊', npc: '旧货商',
    greet: '旧货商掀开一块油布，露出下面一排旧东西：「看中哪个，自己说价。」',
    stock: ['boots', 'gloves', 'watch', 'lamp', 'seaglass', 'salt'],
    sellRate: 0.5,
  },
  black: {
    id: 'black', name: '黑市', npc: '走私客',
    greet: '走私客把灯芯拧小：「只卖不问来路的东西。你也一样。」',
    stock: ['tide_brew', 'caltrop', 'flare', 'whaleoil', 'tideblade'],
    sellRate: 0.5,
  },
};

export const RECIPES = {
  r_bandage: { id: 'r_bandage', out: ['bandage', 1], cost: [['ink', 1], ['old_stamp', 1]], unlock: 'start', desc: '把旧邮票上的胶洗下来，混进墨水和布条里。' },
  r_tidebrew:{ id: 'r_tidebrew', out: ['tide_brew', 1], cost: [['seaglass', 1], ['fog_crystal', 1]], unlock: 'start', desc: '海玻璃遇上雾结晶，会渗出带咸味的青色液体。' },
  r_mask:    { id: 'r_mask', out: ['mask', 1], cost: [['salt', 1], ['ink', 1]], unlock: 'start', desc: '盐水浸透的厚布，再用墨汁封边。' },
  r_flare:   { id: 'r_flare', out: ['flare', 1], cost: [['whaleoil', 1], ['caltrop', 1]], unlock: 'shop', desc: '鲸油灌进铁蒺藜的空壳，点燃就是一小块夜。' },
  r_saltmist:{ id: 'r_saltmist', out: ['flare', 2], cost: [['salt', 1], ['seaglass', 1]], unlock: 'flag:q12_done', desc: '咸雾弹的土法——盐与玻璃磨成粉，装进薄纸袋。' },
  r_staff:   { id: 'r_staff', out: ['staff_up', 1], cost: [['staff', 1], ['rust', 1]], unlock: 'flag:q5_done', desc: '给短杖箍上一圈锈铁，敲起来更沉。' },
  r_uniform: { id: 'r_uniform', out: ['uniform_up', 1], cost: [['uniform', 1], ['rust', 1]], unlock: 'shop', desc: '把铁片缝进制服内衬，走路会响。' },
  r_watch:   { id: 'r_watch', out: ['watch_up', 1], cost: [['watch', 1], ['gear', 1]], unlock: 'flag:q16_done', desc: '换上新齿轮，让指针重新跟上潮水。' },
};

export const ENDINGS = {
  truth: {
    id: 'truth', name: '送达真相', icon: 'book_open',
    text: '你把信读给整座雾港听。\n\n信里写着三十年前那个夜晚：旧城即将被遗忘，灯塔守望沈砚把全城的名字抄进一封信，投进海里，让海替城市记住。雾不是诅咒，是这座城市不肯松手的呼吸。\n\n读完最后一个名字时，雾开始退。港口的灯一盏接一盏亮起来，像有人在很远的地方，终于收到了信。\n\n天亮时，旧城的屋顶从水下露出来。人们站在岸边，第一次看清自己住在一座怎样的城上。',
  },
  sink: {
    id: 'sink', name: '沉信保港', icon: 'flask_half',
    text: '你把信重新封好，走到塔顶的栏杆边。\n\n雾港需要这封信，就像需要雾。有些真相一旦被读完，城市就会醒来，而醒来的城市会发现自己站在水里。\n\n信落进海里，没有声音。灯塔的光转了一圈，又一圈。雾合拢过来，温柔得像一层被子。\n\n第二天，码头照常开工。没有人记得昨夜塔顶发生过什么，只有你的邮包里多了一小片海玻璃。',
  },
  burn: {
    id: 'burn', name: '焚信断链', icon: 'fire',
    text: '你划亮最后一根火柴。\n\n未寄出的那封信先烧起来，火苗是冷白色的。你看见纸上的名字一个一个卷曲、发亮、熄灭——沈砚、老陶、阿婆、报童、整条旧城街。\n\n雾像被抽走了骨头，迅速退向海面。灯塔的光第一次照到了对岸。\n\n城市会记得什么？也许什么都不记得。但从此以后，雾港的孩子们可以在晴天看见海平线，而不用再听大人说「雾里有东西」。\n\n你把灰烬撒进风里。最后一班邮差，下班了。',
  },
};

export const ASSET_REGISTRY = [
  { pack: 'Tiny Town', author: 'Kenney', license: 'CC0 1.0', url: 'https://kenney.nl/assets/tiny-town', use: '地面、建筑、树木、道具瓦片' },
  { pack: 'Tiny Dungeon', author: 'Kenney', license: 'CC0 1.0', url: 'https://kenney.nl/assets/tiny-dungeon', use: '地下场景瓦片、敌人与 NPC 立绘' },
  { pack: 'RPG Urban Pack', author: 'Kenney', license: 'CC0 1.0', url: 'https://kenney.nl/assets/rpg-urban-pack', use: '城镇道具、六类角色行走图' },
  { pack: 'Pirate Pack', author: 'Kenney', license: 'CC0 1.0', url: 'https://kenney.nl/assets/pirate-pack', use: '海水、船只剪影' },
  { pack: 'Board Game Icons', author: 'Kenney', license: 'CC0 1.0', url: 'https://kenney.nl/assets/board-game-icons', use: '物品、技能、界面图标' },
  { pack: 'Interface Sounds', author: 'Kenney', license: 'CC0 1.0', url: 'https://kenney.nl/assets/interface-sounds', use: '点击、确认、取消、翻页音效' },
  { pack: 'RPG Audio', author: 'Kenney', license: 'CC0 1.0', url: 'https://kenney.nl/assets/rpg-audio', use: '脚步、开门、金币、打击音效' },
  { pack: 'Music Jingles', author: 'Kenney', license: 'CC0 1.0', url: 'https://kenney.nl/assets/music-jingles', use: '章节、胜利、结局短乐句' },
  { pack: 'Pixel UI Pack', author: 'Kenney', license: 'CC0 1.0', url: 'https://kenney.nl/assets/pixel-ui-pack', use: '界面风格参考（本作以 CSS 重绘）' },
  { pack: 'Noto Sans SC', author: 'Google / Adobe', license: 'OFL 1.1', url: 'https://fonts.google.com/noto/specimen/Noto+Sans+SC', use: '中文正文与标题字体（子集化）' },
];

export const TIPS = [
  '雾里看不清的东西，走近了也不一定看得清。',
  '敌人头顶的意图，是它下一回合要做的事。',
  '邮差短杖也能敲开一些东西。',
  '存档点在菜单里，随时可以写一封「给未来的自己」的信。',
  '有些支线不会改变主线，但会改变你离开时带走的东西。',
];
