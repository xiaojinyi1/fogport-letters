// 游戏状态与规则：场景、任务、背包、装备、技能、商店、合成、存档。
import { ENCOUNTER_GUARDS, isSpawnScene } from './spawn.js';
import {
  CHAPTERS, MAX_LEVEL, LEVEL_EXP, BASE_STATS, GROWTH,
  ITEMS, EQUIP_SLOTS, SKILLS, SKILL_BRANCHES,
  ENEMIES, ENCOUNTERS, QUESTS, SHOPS, RECIPES, ENDINGS, STATUS_INFO,
} from './data.js';
import { SCENES, SCENE_ORDER } from './scenes.js';
import { npcDialogue } from './dialogues.js';
import { Battle } from './battle.js';

const SAVE_KEY = 'fogport_saves_v2';
const SETTINGS_KEY = 'fogport_settings_v1';
export const SAVE_SLOTS = [
  { id: 'manual1', name: '存档一', kind: 'manual' },
  { id: 'manual2', name: '存档二', kind: 'manual' },
  { id: 'manual3', name: '存档三', kind: 'manual' },
  { id: 'auto1', name: '自动存档 · 章节', kind: 'auto' },
  { id: 'auto2', name: '自动存档 · 首领', kind: 'auto' },
];
const WALK = new Set(['.', ',', 'f', 'd', 'S', 's', 'w', 'p', '=', '+']);
const FOOT_R = 0.28;      // 脚底碰撞半径（瓦片）
const WALK_SPEED = 4.6;   // 格/秒
const ACCEL = 14;         // 速度插值系数

export function makeState() {
  return {
    version: 2,
    chapter: 1,
    sceneId: 'post_office',
    x: 9, y: 8, px: 9.5, py: 8.5, dir: 'up',
    playtime: 0, moving: false,
    ending: null,
    hero: {
      level: 1, exp: 0, hp: 60, mp: 20, gold: 0, points: 1,
      skills: {}, equip: { weapon: null, armor: null, accA: null, accB: null },
      bag: [], recipes: ['r_bandage', 'r_tidebrew', 'r_mask'],
    },
    quests: {},
    flags: {},
    world: { chests: [], taken: [], encounters: [], defeated: {}, visited: {} },
    stats: { battles: 0, steps: 0 },
  };
}

export class Game {
  constructor({ audio } = {}) {
    this.audio = audio || null;
    this.ui = null;
    this.state = null;
    this.battle = null;
    this.onUpdate = () => {};
    this.vel = { x: 0, y: 0 };
    this.stepAcc = 0;
    this.spawnBlockedLog = [];
    this.encounterArmed = true;
    this.pendingEncounter = null;
    this.entryPos = null;
    this.battleGracePos = null;
    this.settings = { volume: 0.7, textSpeed: 1, reduceMotion: false };
    this.loadSettings();
  }

  // ---------- 基础 ----------
  get flags() { return this.state.flags; }
  get chapter() { return this.state.chapter; }
  get sceneId() { return this.state.sceneId; }
  get hero() { return this.state.hero; }
  scene() { return SCENES[this.state.sceneId]; }
  chapterInfo(n = this.state.chapter) { return CHAPTERS[n - 1]; }

  toast(text, kind = 'info') { this.ui?.toast(text, kind); }
  saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch (e) { /* ignore */ } }
  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) Object.assign(this.settings, JSON.parse(raw));
    } catch (e) { /* ignore */ }
  }

  // ---------- 属性 ----------
  heroStats() {
    const h = this.hero;
    const lv = h.level - 1;
    let maxHp = BASE_STATS.maxHp + lv * GROWTH.maxHp;
    let maxMp = BASE_STATS.maxMp + lv * GROWTH.maxMp;
    let atk = BASE_STATS.atk + lv * GROWTH.atk;
    let def = BASE_STATS.def + lv * GROWTH.def;
    let spd = BASE_STATS.spd + (h.level >= 2 ? Math.floor(h.level / 2) : 0);
    let luck = BASE_STATS.luck + Math.floor(h.level / 4);
    let crit = 0, escape = 0.6, regen = 0, dodge = 0;
    // 装备
    for (const slot of Object.keys(h.equip)) {
      const id = h.equip[slot];
      const it = ITEMS[id];
      if (!it) continue;
      maxHp += it.hp || 0; maxMp += it.mp || 0;
      atk += it.atk || 0; def += it.def || 0; spd += it.spd || 0; luck += it.luck || 0;
    }
    // 被动技能
    for (const id of Object.keys(h.skills)) {
      const sk = SKILLS[id];
      if (!sk || sk.kind !== 'passive') continue;
      const p = sk.passive || {};
      maxHp += p.maxHp || 0; maxMp += p.maxMp || 0;
      atk += p.atk || 0; def += p.def || 0; spd += p.spd || 0; luck += p.luck || 0;
      crit += p.crit || 0; escape += p.escape || 0; regen += p.regen || 0;
    }
    return { maxHp, maxMp, atk, def, spd, luck, crit: 0.05 + crit, escape: Math.min(0.9, escape), regen, dodge };
  }

  clampVitals() {
    const s = this.heroStats();
    const h = this.hero;
    h.hp = Math.max(0, Math.min(h.hp, s.maxHp));
    h.mp = Math.max(0, Math.min(h.mp, s.maxMp));
  }

  expToNext() {
    const lv = this.hero.level;
    if (lv >= MAX_LEVEL) return 0;
    return LEVEL_EXP[lv] - LEVEL_EXP[lv - 1];
  }
  expInLevel() {
    const lv = this.hero.level;
    return this.hero.exp - LEVEL_EXP[lv - 1];
  }

  gainExp(amount) {
    const h = this.hero;
    if (h.level >= MAX_LEVEL) return [];
    h.exp += amount;
    const levels = [];
    while (h.level < MAX_LEVEL && h.exp >= LEVEL_EXP[h.level]) {
      h.level += 1;
      h.points += 1;
      const s = this.heroStats();
      h.hp = Math.min(s.maxHp, h.hp + GROWTH.maxHp);
      h.mp = Math.min(s.maxMp, h.mp + GROWTH.maxMp);
      levels.push(h.level);
    }
    return levels;
  }

  // ---------- 背包 ----------
  itemCount(id) {
    const it = this.hero.bag.find((b) => b.id === id);
    return it ? it.qty : 0;
  }
  hasItem(id, n = 1) { return this.itemCount(id) >= n; }
  bagUsed() { return this.hero.bag.length; }
  bagFull() { return this.hero.bag.length >= 40; }

  addItem(id, qty = 1) {
    const def = ITEMS[id];
    if (!def || qty <= 0) return true;
    const stack = def.type !== 'equip';
    const slot = this.hero.bag.find((b) => b.id === id);
    if (stack && slot) { slot.qty += qty; this.notify('item:' + id); return true; }
    if (this.bagFull()) { this.toast('背包已满，无法放入 ' + def.name, 'warn'); return false; }
    this.hero.bag.push({ id, qty });
    this.notify('item:' + id);
    return true;
  }

  removeItem(id, qty = 1) {
    const slot = this.hero.bag.find((b) => b.id === id);
    if (!slot || slot.qty < qty) return false;
    slot.qty -= qty;
    if (slot.qty <= 0) this.hero.bag = this.hero.bag.filter((b) => b !== slot);
    return true;
  }

  useItem(id, inBattle = false) {
    const def = ITEMS[id];
    if (!def || def.type !== 'consumable') return false;
    if (!this.hasItem(id)) return false;
    const s = this.heroStats();
    const e = def.effect || {};
    if (e.hp && this.hero.hp >= s.maxHp && !e.mp) { this.toast('生命已满。', 'warn'); return false; }
    if (e.mp && this.hero.mp >= s.maxMp && !e.hp) { this.toast('精力已满。', 'warn'); return false; }
    if (e.hp) this.hero.hp = Math.min(s.maxHp, this.hero.hp + e.hp);
    if (e.mp) this.hero.mp = Math.min(s.maxMp, this.hero.mp + e.mp);
    if (e.cure) {
      if (this.battle) for (const c of e.cure) delete this.battle.pStatus[c];
    }
    this.removeItem(id, 1);
    this.audio?.sfx('confirm');
    this.toast(`使用了 ${def.name}`);
    this.ui?.refreshHud();
    return true;
  }

  equipItem(id) {
    const def = ITEMS[id];
    if (!def || def.type !== 'equip') return false;
    if (!this.hasItem(id)) return false;
    const eq = this.hero.equip;
    let slot = def.slot === 'accessory' ? (!eq.accA ? 'accA' : 'accB') : def.slot;
    if (slot === 'accB' && eq.accB) {
      // 替换 B
      this.addItem(eq.accB, 1);
    } else if (eq[slot]) {
      this.addItem(eq[slot], 1);
    }
    this.removeItem(id, 1);
    eq[slot] = id;
    this.clampVitals();
    this.ui?.refreshHud();
    this.audio?.sfx('metal');
    return true;
  }

  unequip(slot) {
    const id = this.hero.equip[slot];
    if (!id) return false;
    if (this.bagFull()) { this.toast('背包已满。', 'warn'); return false; }
    this.hero.equip[slot] = null;
    this.addItem(id, 1);
    this.clampVitals();
    this.ui?.refreshHud();
    return true;
  }

  // ---------- 技能 ----------
  skillLevelReq(tier) { return tier; }
  canLearnSkill(id) {
    const sk = SKILLS[id];
    if (!sk) return { ok: false, why: '未知技能' };
    if (this.hero.skills[id]) return { ok: false, why: '已学会' };
    if (this.hero.points <= 0) return { ok: false, why: '没有技能点' };
    if (this.hero.level < sk.tier) return { ok: false, why: `需要等级 ${sk.tier}` };
    return { ok: true };
  }
  learnSkill(id) {
    const r = this.canLearnSkill(id);
    if (!r.ok) { this.toast(r.why, 'warn'); return false; }
    this.hero.skills[id] = 1;
    this.hero.points -= 1;
    this.clampVitals();
    this.audio?.sfx('confirm');
    this.toast(`学会了「${SKILLS[id].name}」`);
    this.ui?.refreshHud();
    return true;
  }
  respec() {
    const cost = this.flags.respec_used ? 100 : 0;
    if (cost && this.hero.gold < cost) { this.toast('金币不足 100。', 'warn'); return false; }
    if (cost) this.hero.gold -= cost;
    this.flags.respec_used = 1;
    this.hero.points += Object.keys(this.hero.skills).length;
    this.hero.skills = {};
    this.clampVitals();
    this.toast(cost ? '已洗点，消耗 100 金币。' : '首次洗点免费。');
    this.ui?.refreshHud();
    return true;
  }

  // ---------- 任务 ----------
  questStep(id) { const q = this.state.quests[id]; return q ? q.step : -1; }

  questStatus(id) { return this.state.quests[id]?.status; }
  questDef(id) { return QUESTS[id]; }
  activeQuests() {
    return Object.keys(this.state.quests)
      .filter((id) => this.state.quests[id].status !== 'done')
      .map((id) => ({ id, ...QUESTS[id], ...this.state.quests[id] }));
  }
  questProgressText(id) {
    const def = QUESTS[id];
    const q = this.state.quests[id];
    if (!def || !q) return '';
    const step = def.steps[q.step];
    if (!step) return '';
    if (step.n) return `${step.text}（${Math.min(q.prog, step.n)}/${step.n}）`;
    return step.text;
  }
  stepDone(id, idx) {
    const q = this.state.quests[id];
    if (!q) return false;
    if (q.status === 'done') return true;
    return q.step > idx;
  }

  startQuest(id) {
    if (this.state.quests[id]) return false;
    const def = QUESTS[id];
    if (!def) return false;
    this.state.quests[id] = { status: 'active', step: 0, prog: 0, startedAt: this.state.playtime };
    this.flags[`q_${id}`] = 1;
    this.toast(`接受任务：${def.name}`, 'quest');
    this.audio?.sfx('page');
    this.ui?.refreshQuestTracker();
    return true;
  }

  advanceQuest(id) {
    const q = this.state.quests[id];
    const def = QUESTS[id];
    if (!q || !def || q.status !== 'active') return false;
    q.step += 1;
    q.prog = 0;
    if (q.step >= def.steps.length) q.status = 'return';
    this.ui?.refreshQuestTracker();
    return true;
  }

  completeQuest(id) {
    const q = this.state.quests[id];
    const def = QUESTS[id];
    if (!q || !def || q.status === 'done') return false;
    q.status = 'done';
    q.step = def.steps.length;
    this.flags[`${id}_done`] = 1;
    const rw = def.rewards || {};
    const levels = this.gainExp(rw.exp || 0);
    this.hero.gold += rw.gold || 0;
    for (const [item, n] of rw.items || []) this.addItem(item, n);
    this.toast(`任务完成：${def.name}`, 'quest');
    this.audio?.sfx('jingle-victory');
    if (levels.length) this.toast(`升级！当前等级 ${this.hero.level}`, 'level');
    this.notify(`flag:${id}_done=1`);
    this.ui?.refreshHud();
    this.ui?.refreshQuestTracker();
    this.saveAuto('auto1');
    return true;
  }

  notify(event) {
    for (const id of Object.keys(this.state.quests)) {
      const q = this.state.quests[id];
      if (q.status !== 'active') continue;
      const def = QUESTS[id];
      const step = def.steps[q.step];
      if (!step) continue;
      if (!this.eventMatches(step.t, event)) continue;
      if (step.n && step.n > 1) {
        q.prog += 1;
        if (q.prog < step.n) { this.ui?.refreshQuestTracker(); continue; }
      }
      q.step += 1;
      q.prog = 0;
      if (q.step >= def.steps.length) {
        q.status = 'return';
        this.toast(`任务可交付：${def.name}`, 'quest');
      } else {
        this.toast(`任务更新：${def.name}`, 'quest');
      }
      this.audio?.sfx('page');
      this.ui?.refreshQuestTracker();
    }
    this.syncQuests();
  }

  // 把已经由状态满足的步骤一次性补齐（收集/到达/击杀/旗标），避免依赖事件顺序。
  syncQuests() {
    for (const [id, q] of Object.entries(this.state.quests)) {
      if (q.status !== 'active') continue;
      const def = QUESTS[id];
      if (!def) continue;
      let guard = 0;
      while (guard++ < 8) {
        const step = def.steps[q.step];
        if (!step) break;
        let ok = false;
        if (step.t.startsWith('item:')) ok = this.itemCount(step.t.slice(5)) >= (step.n || 1);
        else if (step.t.startsWith('kill:')) ok = (this.state.world.defeated[step.t.slice(5)] || 0) >= (step.n || 1);
        else if (step.t.startsWith('scene:')) ok = !!this.state.world.visited[step.t.slice(6)];
        else if (step.t.startsWith('flag:')) {
          const [k, v] = step.t.slice(5).split('=');
          ok = String(this.state.flags[k]) === v;
        }
        if (!ok) break;
        q.step += 1;
        q.prog = 0;
        if (q.step >= def.steps.length) {
          q.status = 'return';
          this.toast(`任务可交付：${def.name}`, 'quest');
        }
        this.ui?.refreshQuestTracker();
      }
    }
  }

  eventMatches(trigger, event) {
    if (!trigger || !event) return false;
    if (trigger === event) return true;
    if (trigger.startsWith('kill:') && event.startsWith('kill:')) {
      return trigger.slice(5) === event.slice(5);
    }
    if (trigger.startsWith('item:') && event.startsWith('item:')) {
      return trigger.slice(5) === event.slice(5);
    }
    if (trigger.startsWith('flag:') && event.startsWith('flag:')) {
      return trigger.slice(5) === event.slice(5);
    }
    return false;
  }

  // ---------- 标志与条件 ----------
  setFlag(key, value = 1) {
    this.flags[key] = value;
    this.notify(`flag:${key}=${value}`);
  }

  checkCond(cond) {
    if (cond === undefined || cond === null || cond === '') return true;
    if (typeof cond === 'function') return !!cond(this);
    if (cond === 'chapter2') return this.state.chapter >= 2;
    if (cond === 'chapter3') return this.state.chapter >= 3;
    if (cond === 'chapter4') return this.state.chapter >= 4;
    if (cond === 'has_letter') return this.hasItem('letter');
    if (cond === 'has_pass') return this.hasItem('pass');
    if (cond === 'has_key_lh') return this.hasItem('key_lh');
    if (cond.startsWith('not:')) return !this.checkCond(cond.slice(4));
    if (cond.startsWith('flag:')) {
      const body = cond.slice(5);
      const i = body.indexOf('=');
      if (i < 0) return !!this.flags[body];
      const k = body.slice(0, i), v = body.slice(i + 1);
      return String(this.flags[k] ?? '') === v;
    }
    if (cond.startsWith('defeated:')) return !!this.state.world.defeated[cond.slice(9)];
    if (cond.startsWith('item:')) return this.hasItem(cond.slice(5));
    if (cond.startsWith('quest:')) {
      const st = this.questStatus(cond.slice(6));
      return st === 'active' || st === 'return';
    }
    return false;
  }

  // ---------- 场景 ----------
  tileAt(x, y, scene = this.scene()) {
    if (!scene) return '#';
    const row = scene.map[y];
    if (!row) return '#';
    return row[x] || '#';
  }

  objectAt(x, y, scene = this.scene()) {
    return scene.objects.find((o) => o.x === x && o.y === y && this.checkCond(o.cond));
  }

  npcAt(x, y, scene = this.scene()) {
    return scene.npcs.find((n) => n.x === x && n.y === y && this.checkCond(n.cond));
  }

  isBlocked(x, y) {
    if (!WALK.has(this.tileAt(x, y))) return true;
    const obj = this.objectAt(x, y);
    if (obj && obj.solid !== false) return true;
    if (this.npcAt(x, y)) return true;
    return false;
  }

  faceTarget() {
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[this.state.dir] || [0, 1];
    return { x: this.state.x + d[0], y: this.state.y + d[1] };
  }

  exitAt(x, y) {
    return this.scene().exits.find((e) => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
  }

  encounterCenter(p) { return { x: p.x + 0.5, y: p.y + 0.5 }; }

  placeAt(x, y, dir) {
    const st = this.state;
    st.x = x; st.y = y;
    st.px = x + 0.5; st.py = y + 0.5;
    if (dir) st.dir = dir;
    this.vel.x = 0; this.vel.y = 0; this.stepAcc = 0;
    this.state.moving = false;
  }

  syncFeet() {
    const st = this.state;
    st.x = Math.floor(st.px);
    st.y = Math.floor(st.py);
  }

  enterScene(id, pos = {}, { silent = false } = {}) {
    const scene = SCENES[id];
    if (!scene) return;
    this.state.sceneId = id;
    this.placeAt(pos.x ?? scene.spawn.x, pos.y ?? scene.spawn.y, pos.dir ?? scene.spawn.dir ?? 'down');
    if (Number.isFinite(pos.px) && Number.isFinite(pos.py)) {
      this.state.px = pos.px; this.state.py = pos.py; this.syncFeet();
    }
    this.state.world.visited[id] = 1;
    // 进入场景先解除武装：必须真的走开一段距离，标记才会重新生效，
    // 避免从出口/传送点直接贴到敌人身上立刻开战。
    this.encounterArmed = false;
    this.pendingEncounter = null;
    this.rearmDist = ENCOUNTER_GUARDS.entryGraceTiles;
    this.entryPos = { px: this.state.px, py: this.state.py };
    this.notify('scene:' + id);
    if (!silent) {
      this.audio?.sceneMusic(scene.music);
      this.ui?.onSceneEnter(scene);
      this.ui?.renderWorld();
      this.ui?.refreshHud();
    }
    this.ui?.refreshQuestTracker();
  }

  canEnterExit(exit) {
    if (!this.checkCond(exit.cond)) return { ok: false, why: exit.locked || '现在还不能过去。' };
    return { ok: true };
  }

  solidTile(tx, ty) {
    if (!WALK.has(this.tileAt(tx, ty))) return true;
    const obj = this.objectAt(tx, ty);
    if (obj && obj.solid !== false) return true;
    if (this.npcAt(tx, ty)) return true;
    return false;
  }

  // 以脚底为圆心、FOOT_R 为半径做四角采样，保证不切角、可贴墙滑动
  blockedAt(px, py, r = FOOT_R) {
    if (this.solidTile(Math.floor(px - r), Math.floor(py - r))
      || this.solidTile(Math.floor(px + r), Math.floor(py - r))
      || this.solidTile(Math.floor(px - r), Math.floor(py + r))
      || this.solidTile(Math.floor(px + r), Math.floor(py + r))) return true;
    const scene = this.scene();
    if (!scene) return false;
    // 物件与 NPC 也参与碰撞：按 0.72 格的方形范围近似
    const hit = (tx, ty, inset = 0.16) => px + r > tx + inset && px - r < tx + 1 - inset
      && py + r > ty + inset && py - r < ty + 1 - inset;
    for (const o of scene.objects || []) {
      if (o.solid === false) continue;
      if (hit(o.x, o.y)) return true;
    }
    for (const n of scene.npcs || []) {
      if (n.hidden) continue;
      if (hit(n.x, n.y, 0.22)) return true;
    }
    return false;
  }

  stopMoving() {
    this.vel.x = 0; this.vel.y = 0;
    if (this.state) this.state.moving = false;
  }

  // 每帧调用：dirs 为 'up'/'down'/'left'/'right' 的 Set
  updateMovement(dt, dirs) {
    if (!this.state || this.battle || this.ui?.blockingInput()) { this.stopMoving(); return false; }
    const st = this.state;
    let ix = 0, iy = 0;
    if (dirs.has('left')) ix -= 1;
    if (dirs.has('right')) ix += 1;
    if (dirs.has('up')) iy -= 1;
    if (dirs.has('down')) iy += 1;
    const len = Math.hypot(ix, iy);
    if (len > 0) {
      ix /= len; iy /= len;
      st.dir = Math.abs(ix) > Math.abs(iy) + 0.001 ? (ix < 0 ? 'left' : 'right') : (iy < 0 ? 'up' : 'down');
    }
    const k = Math.min(1, dt * ACCEL);
    this.vel.x += (ix * WALK_SPEED - this.vel.x) * k;
    this.vel.y += (iy * WALK_SPEED - this.vel.y) * k;
    if (Math.abs(this.vel.x) < 0.01) this.vel.x = 0;
    if (Math.abs(this.vel.y) < 0.01) this.vel.y = 0;

    const stepX = this.vel.x * dt;
    if (stepX) {
      if (!this.blockedAt(st.px + stepX, st.py)) st.px += stepX;
      else this.vel.x = 0;
    }
    const stepY = this.vel.y * dt;
    if (stepY) {
      if (!this.blockedAt(st.px, st.py + stepY)) st.py += stepY;
      else this.vel.y = 0;
    }

    const moved = Math.hypot(stepX, stepY);
    if (!this.encounterArmed) {
      const ref = this.entryPos || this.battleGracePos;
      if (!ref || Math.hypot(st.px - ref.px, st.py - ref.py) >= (this.rearmDist || ENCOUNTER_GUARDS.entryGraceTiles)) {
        this.encounterArmed = true;
      }
    }
    st.moving = moved > 0.0005;
    if (st.moving) {
      st.stats.steps += moved;
      this.stepAcc += moved;
      if (this.stepAcc >= 0.55) { this.stepAcc = 0; this.audio?.sfx('step'); }
    }

    const nx = Math.floor(st.px), ny = Math.floor(st.py);
    if (nx !== st.x || ny !== st.y) {
      st.x = nx; st.y = ny;
      const exit = this.exitAt(nx, ny);
      if (exit) {
        const r = this.canEnterExit(exit);
        if (!r.ok) { this.toast(r.why, 'warn'); this.audio?.sfx('error'); return false; }
        this.enterScene(exit.to, exit.spawn);
        this.audio?.sfx('door');
        this.afterMove();
        return true;
      }
      this.afterMove();
    }
    this.checkEncounters();
    return st.moving;
  }

  // 立即走一格：仅测试/调试使用，正常操作走 updateMovement
  tryMove(dx, dy) {
    if (!this.state || this.battle || this.ui?.blockingInput()) return false;
    if (typeof dx === 'string') {
      const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dx];
      if (!d) return false;
      [dx, dy] = d;
    }
    const st = this.state;
    const dir = dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down';
    st.dir = dir;
    const nx = st.x + dx, ny = st.y + dy;
    const exit = this.exitAt(nx, ny);
    if (exit) {
      const r = this.canEnterExit(exit);
      if (!r.ok) { this.toast(r.why, 'warn'); this.audio?.sfx('error'); return false; }
      this.enterScene(exit.to, exit.spawn);
      this.audio?.sfx('door');
      this.afterMove();
      return true;
    }
    if (this.blockedAt(nx + 0.5, ny + 0.5)) return false;
    st.px = nx + 0.5; st.py = ny + 0.5; this.syncFeet();
    this.vel.x = 0; this.vel.y = 0;
    this.state.stats.steps += 1;
    this.audio?.sfx('step');
    this.afterMove();
    return true;
  }

  afterMove() {
    this.ui?.renderWorld();
    this.ui?.refreshHud();
    this.checkEncounters();
  }

  // 当前场景里满足条件、尚未击败的敌人标记
  activeEncounters() {
    const scene = this.scene();
    if (!scene || !scene.encounters) return [];
    const done = this.state.world?.encounters || [];
    return scene.encounters.filter((p) => {
      if (!this.checkCond(p.cond)) return false;
      if (p.once && done.includes(p.id)) return false;
      if (p.hideIf && this.checkCond(p.hideIf)) return false;
      return true;
    });
  }

  encounterDistance(p) {
    const st = this.state;
    const c = this.encounterCenter(p);
    return Math.hypot(st.px - c.x, st.py - c.y);
  }

  // 标记与玩家之间不能隔着墙：沿线段采样，遇到实心格就放弃
  hasLineOfSight(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(d / 0.25));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const tx = Math.floor(x0 + (x1 - x0) * t);
      const ty = Math.floor(y0 + (y1 - y0) * t);
      if (this.solidTile(tx, ty)) return false;
    }
    return true;
  }

  // 唯一的遭遇入口：可见标记 + 接触距离 + 视线 + 宽限
  checkEncounters() {
    const scene = this.scene();
    const st = this.state;
    if (!scene || !st) return;
    if (scene.safe || !isSpawnScene(scene.id)) return;
    if (!scene.encounters?.length) return;
    if (this.battle || this.ui?.blockingInput()) return;
    if (!this.encounterArmed) return;
    for (const p of this.activeEncounters()) {
      const c = this.encounterCenter(p);
      const r = p.boss ? ENCOUNTER_GUARDS.bossRadius : ENCOUNTER_GUARDS.contactRadius;
      if (Math.hypot(st.px - c.x, st.py - c.y) > r) continue;
      if (this.exitAt(Math.floor(st.px), Math.floor(st.py))) continue;
      if (!this.hasLineOfSight(st.px, st.py, c.x, c.y)) continue;
      this.pendingEncounter = p;
      this.stopMoving();
      this.startBattle(p.enc, { encounterId: p.id, intro: p.intro });
      return;
    }
  }

  // 调试/测试：返回当前场景的标记状态
  spawnReport() {
    const scene = this.scene();
    if (!scene) return null;
    const active = this.activeEncounters().map((p) => p.id);
    return {
      sceneId: scene.id,
      safe: !!scene.safe,
      total: (scene.encounters || []).length,
      active,
      defeated: (this.state.world?.encounters || []).slice(),
    };
  }

  reportSpawnBlock(sceneId, encounterId, reason) {
    this.spawnBlockedLog.push({ sceneId, encounterId, reason, at: Date.now() });
    if (this.spawnBlockedLog.length < 20) {
      console.error(`[spawn] 已阻止开战：${sceneId} / ${encounterId} / ${reason}`);
    }
  }

  // ---------- 交互 ----------
  targetInteraction() {
    const t = this.faceTarget();
    const npc = this.npcAt(t.x, t.y);
    if (npc) return { kind: 'npc', npc, x: t.x, y: t.y };
    const obj = this.objectAt(t.x, t.y);
    if (obj) return { kind: 'object', obj, x: t.x, y: t.y };
    return null;
  }

  interact() {
    if (this.battle || this.ui?.blockingInput()) return;
    const target = this.targetInteraction();
    if (!target) { this.toast('这里没有可以交互的东西。', 'dim'); return; }
    if (target.kind === 'npc') return this.talkTo(target.npc.npc);
    return this.useObject(target.obj);
  }

  talkTo(npcId) {
    this.notify('talk:' + npcId);
    const id = npcDialogue(this, npcId);
    if (!id) { this.toast('对方没有回应。', 'dim'); return; }
    this.audio?.sfx('open');
    this.ui?.startDialogue(id, npcId);
  }

  useObject(obj) {
    const label = obj.label || '';
    switch (obj.kind) {
      case 'chest': {
        if (this.state.world.chests.includes(obj.id)) { this.toast('箱子已经空了。', 'dim'); return; }
        this.state.world.chests.push(obj.id);
        for (const [id, n] of obj.loot || []) this.addItem(id, n);
        const names = (obj.loot || []).map(([id, n]) => `${ITEMS[id]?.name || id}×${n}`).join('、');
        this.toast(`打开箱子：${names}`, 'loot');
        this.audio?.sfx('open');
        this.ui?.renderWorld();
        return;
      }
      case 'item': {
        if (this.state.world.taken.includes(obj.id)) { this.toast('这里已经空了。', 'dim'); return; }
        this.state.world.taken.push(obj.id);
        this.addItem(obj.item, obj.qty || 1);
        this.setFlag(`took_${obj.id}`, 1);
        this.toast(`获得 ${ITEMS[obj.item]?.name || obj.item}`, 'loot');
        this.audio?.sfx('coins');
        this.ui?.renderWorld();
        return;
      }
      case 'mailbox': {
        if (this.flags.yard_mailbox_used) { this.toast('信箱里只剩下潮湿的广告纸。', 'dim'); return; }
        this.setFlag('yard_mailbox_used', 1);
        this.addItem('stamp', 1);
        this.addItem('fog_crystal', 1);
        this.toast('信箱里躺着一枚邮戳和一小块雾结晶。', 'loot');
        this.audio?.sfx('open');
        this.ui?.showLore('信箱', '铁皮信箱的内壁结着一层盐。\n一枚黄铜邮戳压在广告纸下面，旁边还有一小块发烫的晶体，像被雾冻住的呼吸。\n你把它们一起收进邮包。');
        return;
      }
      case 'lore':
      case 'sign': {
        if (obj.flag) this.setFlag(obj.flag, 1);
        this.ui?.showLore(label || '刻痕', obj.text || '');
        this.audio?.sfx('page');
        return;
      }
      case 'counter': {
        this.ui?.openShop('supply');
        return;
      }
      case 'stall': {
        this.ui?.openShop('flea');
        return;
      }
      case 'boat': {
        if (!this.checkCond(obj.cond)) { this.toast(obj.locked || '船夫不在。', 'warn'); return; }
        this.enterScene(obj.to, obj.spawn || {});
        this.audio?.sfx('door');
        return;
      }
      case 'manhole': {
        if (!this.checkCond(obj.cond)) { this.toast(obj.locked || '井盖锈死了。', 'warn'); return; }
        this.enterScene(obj.to, obj.spawn || {});
        this.audio?.sfx('door');
        return;
      }
      case 'lens': {
        if (!this.checkCond('flag:boss4_down')) { this.toast('灯还没有完全亮起来。', 'warn'); return; }
        this.ui?.showEndingChoice();
        return;
      }
      case 'lamp':
        this.toast('灯芯烧得很稳。', 'dim');
        return;
      default:
        this.toast(label ? `${label}：没有别的了。` : '没有反应。', 'dim');
    }
  }

  // ---------- 战斗 ----------
  startBattle(encId, ctx = {}) {
    if (this.battle) return;
    if (ctx.encounterId) {
      const scene = this.scene();
      const p = (scene?.encounters || []).find((x) => x.id === ctx.encounterId);
      if (!p || !this.activeEncounters().some((x) => x.id === p.id)) {
        this.reportSpawnBlock(scene?.id || '?', ctx.encounterId, 'encounter-not-active');
        return;
      }
    } else if (!ctx.scripted) {
      this.reportSpawnBlock(this.scene()?.id || '?', encId, 'unregistered-battle');
      return;
    }
    const enc = ENCOUNTERS[encId];
    if (!enc) return;
    this.battle = new Battle(this, encId, { ...ctx, onUpdate: () => this.ui?.renderBattle() });
    this.audio?.sfx('hit');
    this.ui?.showBattle(enc, ctx.intro);
    this.ui?.renderBattle();
  }

  finishBattle(result) {
    const b = this.battle;
    if (!b) return;
    const wasRepeatable = this.pendingEncounter && this.pendingEncounter.once === false;
    this.battle = null;
    this.encounterArmed = false;
    this.battleGracePos = { px: this.state.px, py: this.state.py };
    this.rearmDist = wasRepeatable ? 2.4 : ENCOUNTER_GUARDS.entryGraceTiles;
    if (result === 'win' && this.pendingEncounter) {
      const p = this.pendingEncounter;
      const done = this.state.world.encounters || (this.state.world.encounters = []);
      if (p.once && !done.includes(p.id)) done.push(p.id);
    }
    this.pendingEncounter = null;
    this.ui?.hideBattle();
    if (result === 'win') {
      this.state.stats.battles += 1;
      this.ui?.renderWorld();
      this.ui?.refreshHud();
      if (this.ui?.pendingChapter) {
        const ch = this.ui.pendingChapter;
        this.ui.pendingChapter = null;
        this.setChapter(ch);
      }
    } else if (result === 'lose') {
      this.ui?.showDefeat();
    }
    this.saveAuto('auto2');
  }

  onBattleWin(enc, rewards) {
    for (const [id, n] of rewards.drops || []) this.addItem(id, n);
    this.hero.gold += rewards.gold || 0;
    const levels = this.gainExp(rewards.exp || 0);
    for (const id of enc.enemies) {
      this.state.world.defeated[id] = (this.state.world.defeated[id] || 0) + 1;
      this.notify('kill:' + id);
    }
    if (enc.id === 'boss2') this.setFlag('clock_fixed', 1);
    if (enc.boss) {
      this.setFlag(`${enc.id}_down`, 1);
      if (enc.id === 'boss4') this.setFlag('boss4_down', 1);
      this.saveAuto('auto2');
    }
    if (levels.length) this.toast(`升级！当前等级 ${this.hero.level}`, 'level');
    this.ui?.refreshHud();
    this.ui?.renderWorld();
  }

  setChapter(n) {
    const prev = this.state.chapter;
    this.state.chapter = Math.max(this.state.chapter, n);
    this.flags[`chapter${n}`] = 1;
    if (this.state.chapter !== prev) {
      this.audio?.sfx('jingle-chapter');
      this.toast(`进入${this.chapterInfo().name}`, 'chapter');
      this.saveAuto('auto1');
      this.ui?.refreshHud();
    }
  }

  reviveAtPostOffice() {
    const lost = Math.floor(this.hero.gold * 0.5);
    this.hero.gold -= lost;
    const s = this.heroStats();
    this.hero.hp = s.maxHp;
    this.hero.mp = s.maxMp;
    this.enterScene('post_office', { x: 9, y: 8, dir: 'up' });
    this.toast(`你在邮局的长椅上醒来。损失 ${lost} 金币。`, 'warn');
    this.ui?.hideBattle();
    this.ui?.hideDefeat();
    this.ui?.refreshHud();
    this.ui?.renderWorld();
  }

  // ---------- 对话动作 ----------
  runAction(action) {
    if (!action) return;
    const [verb, ...rest] = String(action).split(':');
    const arg = rest.join(':');
    switch (verb) {
      case 'give': {
        const [id, n] = arg.split(':');
        if (id === 'gold') { this.hero.gold += Number(n || 0); this.ui?.refreshHud(); return; }
        this.addItem(id, Number(n || 1));
        return;
      }
      case 'take': {
        const [id, n] = arg.split(':');
        this.removeItem(id, Number(n || 1));
        this.ui?.refreshHud();
        return;
      }
      case 'gold': {
        this.hero.gold += Number(arg || 0);
        this.ui?.refreshHud();
        return;
      }
      case 'flag': {
        const [k, v] = arg.split('=');
        this.setFlag(k, v === undefined ? 1 : v);
        return;
      }
      case 'quest': {
        const [sub, id] = arg.split(':');
        if (sub === 'start') this.startQuest(id);
        else if (sub === 'advance') this.advanceQuest(id);
        else if (sub === 'done') this.completeQuest(id);
        return;
      }
      case 'chapter': this.setChapter(Number(arg)); return;
      case 'save': this.saveAuto(arg === 'auto' ? 'auto1' : (arg || 'auto1')); return;
      case 'shop': this.ui?.openShop(arg || 'supply'); return;
      case 'ending': this.startEnding(arg); return;
      default: return;
    }
  }

  // ---------- 商店 / 合成 ----------
  buy(id) {
    const def = ITEMS[id];
    if (!def || !def.price) return false;
    if (def.type === 'equip' && this.bagFull()) { this.toast('背包已满。', 'warn'); return false; }
    if (this.hero.gold < def.price) { this.toast('金币不足。', 'warn'); this.audio?.sfx('error'); return false; }
    if (!this.addItem(id, 1)) return false;
    this.hero.gold -= def.price;
    this.audio?.sfx('coins');
    this.ui?.refreshHud();
    return true;
  }

  sell(id) {
    const def = ITEMS[id];
    if (!def || def.type === 'key') { this.toast('关键物品不能出售。', 'warn'); return false; }
    if (!this.hasItem(id)) return false;
    const price = Math.max(1, Math.floor((def.price || 0) * 0.5));
    this.removeItem(id, 1);
    this.hero.gold += price;
    this.toast(`卖出 ${def.name}，获得 ${price} 金币`);
    this.audio?.sfx('coins');
    this.ui?.refreshHud();
    return true;
  }

  recipeAvailable(r) {
    if (r.unlock === 'start') return true;
    if (this.hero.recipes.includes(r.id)) return true;
    if (r.unlock === 'shop') return true;
    if (r.unlock.startsWith('flag:')) return this.checkCond(r.unlock);
    return false;
  }

  canCraft(r) {
    return (r.cost || []).every(([id, n]) => this.hasItem(id, n));
  }

  craft(rid) {
    const r = RECIPES[rid];
    if (!r) return false;
    if (!this.recipeAvailable(r)) { this.toast('还没有学会这个配方。', 'warn'); return false; }
    if (!this.canCraft(r)) { this.toast('材料不足。', 'warn'); this.audio?.sfx('error'); return false; }
    for (const [id, n] of r.cost) this.removeItem(id, n);
    const [out, qty] = r.out;
    if (!this.addItem(out, qty)) return false;
    this.toast(`制作成功：${ITEMS[out]?.name || out}`, 'loot');
    this.audio?.sfx('confirm');
    this.ui?.refreshHud();
    return true;
  }

  // ---------- 结局 ----------
  startEnding(id) {
    const e = ENDINGS[id];
    if (!e) return;
    this.state.ending = id;
    this.ui?.showEnding(e);
    this.saveAuto('auto2');
    this.audio?.sfx('jingle-ending');
  }

  // ---------- 存档 ----------
  normalizeState() {
    this.state.version = 2;
    if (!this.state.stats) this.state.stats = { battles: 0, steps: 0 };
    const w = this.state.world || (this.state.world = {});
    w.chests = w.chests || [];
    w.taken = w.taken || [];
    w.defeated = w.defeated || {};
    w.visited = w.visited || {};
    // 旧档只有 world.zones（区域 id）；迁移为「已击败标记」列表
    if (!Array.isArray(w.encounters)) w.encounters = Array.isArray(w.zones) ? w.zones.slice() : [];
    delete w.zones;
  }

  allSaves() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch (e) { return {}; }
  }

  slotInfo(slot) {
    const saves = this.allSaves();
    const d = saves[slot];
    if (!d) return null;
    return { ...d.meta, slot };
  }

  save(slot, kind = 'manual') {
    const saves = this.allSaves();
    const meta = {
      savedAt: Date.now(),
      chapter: this.state.chapter,
      sceneId: this.state.sceneId,
      sceneName: this.scene()?.name || '',
      level: this.hero.level,
      playtime: Math.floor(this.state.playtime),
      hp: this.hero.hp,
      ending: this.state.ending,
    };
    saves[slot] = { meta, state: JSON.parse(JSON.stringify(this.state)) };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saves));
      this.toast(kind === 'auto' ? '已自动存档' : '已存档');
      this.audio?.sfx('confirm');
      return true;
    } catch (e) {
      this.toast('存档失败：浏览器存储不可用。', 'warn');
      return false;
    }
  }

  saveAuto(slot = 'auto1') { return this.save(slot, 'auto'); }

  loadSlot(slot) {
    const saves = this.allSaves();
    const d = saves[slot];
    if (!d || !d.state) { this.toast('存档为空。', 'warn'); return false; }
    this.state = JSON.parse(JSON.stringify(d.state));
    this.normalizeState();
    if (!Number.isFinite(this.state.px)) this.state.px = this.state.x + 0.5;
    if (!Number.isFinite(this.state.py)) this.state.py = this.state.y + 0.5;
    this.enterScene(this.state.sceneId, { x: this.state.x, y: this.state.y, px: this.state.px, py: this.state.py, dir: this.state.dir });
    this.ui?.onLoad();
    this.clampVitals();
    this.audio?.sceneMusic(this.scene()?.music);
    return true;
  }

  hasSaves() { return Object.keys(this.allSaves()).length > 0; }

  exportSave() {
    return JSON.stringify({ app: 'fogport-letters', version: 2, exportedAt: new Date().toISOString(), state: this.state }, null, 2);
  }

  importSave(text) {
    try {
      const data = JSON.parse(text);
      const st = data.state || data;
      if (!st || !st.hero || !st.sceneId) throw new Error('bad save');
      this.state = st;
      this.normalizeState();
      if (!Number.isFinite(this.state.px)) this.state.px = this.state.x + 0.5;
    if (!Number.isFinite(this.state.py)) this.state.py = this.state.y + 0.5;
    this.enterScene(this.state.sceneId, { x: this.state.x, y: this.state.y, px: this.state.px, py: this.state.py, dir: this.state.dir });
      this.ui?.onLoad();
      this.clampVitals();
      this.toast('存档已导入。');
      return true;
    } catch (e) {
      this.toast('存档文件无法读取。', 'warn');
      return false;
    }
  }

  newGame() {
    this.state = makeState();
    this.enterScene('post_office', { x: 9, y: 8, dir: 'up' });
    this.saveAuto('auto1');
    this.ui?.onNewGame();
    this.audio?.sceneMusic(this.scene()?.music);
  }

  // ---------- 工具 ----------
  statusInfo(key) { return STATUS_INFO[key] || { name: key, bad: false, desc: '' }; }
  itemDef(id) { return ITEMS[id]; }
  skillDef(id) { return SKILLS[id]; }
  enemyDef(id) { return ENEMIES[id]; }
  equipSlots() { return EQUIP_SLOTS; }
  recipes() { return Object.values(RECIPES); }
  shops() { return SHOPS; }
}
