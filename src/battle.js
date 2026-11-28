// 回合制战斗：1 对 1-3，速度排序，意图预告，状态与冷却，Boss 二阶段。
import { ITEMS, SKILLS, ENEMIES, ENEMY_SKILLS, ENCOUNTERS, STATUS_INFO } from './data.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Battle {
  constructor(game, encId, ctx = {}) {
    this.game = game;
    this.enc = ENCOUNTERS[encId];
    this.ctx = ctx;
    this.onUpdate = ctx.onUpdate || (() => {});
    this.boss = !!this.enc.boss;
    const s = game.heroStats();
    this.stats = s;
    this.enemies = this.enc.enemies.map((id, i) => {
      const d = ENEMIES[id];
      return {
        uid: i, id, name: d.name, lv: d.lv,
        hp: d.hp, maxHp: d.hp, atk: d.atk, def: d.def, spd: d.spd, luck: d.luck,
        exp: d.exp, gold: d.gold, boss: !!d.boss, scale: d.scale || 1,
        status: {}, intent: null, charged: false, phase: 1, guard: 0,
      };
    });
    this.round = 0;
    this.cd = {};
    this.pBuff = { atk: 0, def: 0, spd: 0, guard: 0, dodge: 0, thorns: 0, mpRegen: 0 };
    this.pBuffTurns = {};
    this.pStatus = {};
    this.shield = 0;
    this.phase = 'init';
    this.log = [];
    this.order = [];
    this.qi = 0;
    this.result = null;
    this.busy = false;
    this.addLog(this.enc.intro, 'intro');
    this.start();
  }

  get hero() { return this.game.hero; }
  get playerAlive() { return this.hero.hp > 0; }
  get aliveEnemies() { return this.enemies.filter((e) => e.hp > 0); }

  start() {
    this.beginRound();
  }

  addLog(text, kind = '') {
    this.log.push({ text, kind });
    if (this.log.length > 60) this.log.shift();
    this.onUpdate();
  }

  effectiveSpd(e) {
    let spd = e.spd + (e === this ? 0 : 0);
    if (this.pStatus.slow) spd *= 0.7;
    if (this.pStatus.haste) spd *= 1.3;
    return spd;
  }

  playerSpd() {
    let spd = this.stats.spd + this.pBuff.spd;
    if (this.pStatus.slow) spd *= 0.7;
    if (this.pStatus.haste) spd *= 1.3;
    return spd;
  }

  playerAtk() {
    let atk = this.stats.atk + this.pBuff.atk;
    if (this.pStatus.strength) atk *= 1.25;
    if (this.pStatus.weak) atk *= 0.75;
    return atk;
  }

  playerDef() {
    let def = this.stats.def + this.pBuff.def;
    return def;
  }

  beginRound() {
    this.round += 1;
    this.phase = 'busy';
    this.pBuff.guard = 0;
    this.pBuff.dodge = 0;
    this.pBuff.thorns = 0;
    // 意图
    for (const e of this.aliveEnemies) {
      if (!e.intent) e.intent = this.pickIntent(e);
    }
    // 回合开始状态
    if (this.pStatus.regen) this.healPlayer(4, '回复');
    const list = [];
    for (const e of this.aliveEnemies) list.push({ kind: 'enemy', ref: e, spd: e.spd * (e.status.slow ? 0.7 : 1) });
    list.push({ kind: 'player', spd: this.playerSpd() });
    list.sort((a, b) => b.spd - a.spd || (a.kind === 'player' ? -1 : 1));
    this.order = list;
    this.qi = 0;
    this.phase = 'player';
    this.onUpdate();
    this.advance();
  }

  pickIntent(e) {
    const d = ENEMIES[e.id];
    const pool = d.skills || ['bite'];
    const key = pool[Math.floor(Math.random() * pool.length)];
    return { key, ...ENEMY_SKILLS[key] };
  }

  async advance() {
    if (this.phase === 'won' || this.phase === 'lost' || this.phase === 'fled') return;
    while (this.qi < this.order.length) {
      const slot = this.order[this.qi];
      if (slot.kind === 'player') {
        if (this.pStatus.stun) {
          this.addLog('你被眩晕，错过了这一回合。', 'bad');
          delete this.pStatus.stun;
          this.qi += 1;
          await wait(420);
          continue;
        }
        this.phase = 'player';
        this.onUpdate();
        return;
      }
      const e = slot.ref;
      if (!e || e.hp <= 0) { this.qi += 1; continue; }
      if (e.status.stun) {
        this.addLog(`${e.name} 被眩晕，动弹不得。`, 'good');
        delete e.status.stun;
        this.qi += 1;
        this.onUpdate();
        await wait(420);
        continue;
      }
      this.phase = 'busy';
      this.onUpdate();
      await wait(320);
      this.enemyAct(e);
      this.qi += 1;
      if (this.checkEnd()) return;
      this.onUpdate();
      await wait(520);
    }
    this.endRound();
  }

  endRound() {
    if (this.phase === 'won' || this.phase === 'lost') return;
    // 冷却
    for (const k of Object.keys(this.cd)) { this.cd[k] -= 1; if (this.cd[k] <= 0) delete this.cd[k]; }
    // 玩家状态
    if (this.pStatus.poison) {
      this.hero.hp = Math.max(0, this.hero.hp - 4);
      this.addLog('中毒夺走 4 点生命。', 'bad');
    }
    for (const k of Object.keys(this.pStatus)) {
      this.pStatus[k] -= 1;
      if (this.pStatus[k] <= 0) delete this.pStatus[k];
    }
    for (const k of Object.keys(this.pBuffTurns)) {
      this.pBuffTurns[k] -= 1;
      if (this.pBuffTurns[k] <= 0) { delete this.pBuffTurns[k]; this.pBuff[k] = 0; }
    }
    if (this.pStatus.regen) this.healPlayer(4, '半瓶药');
    // 敌人状态
    for (const e of this.aliveEnemies) {
      if (e.status.poison) {
        e.hp = Math.max(0, e.hp - 4);
        this.addLog(`${e.name} 因中毒损失 4 点生命。`, 'good');
      }
      for (const k of Object.keys(e.status)) {
        e.status[k] -= 1;
        if (e.status[k] <= 0) delete e.status[k];
      }
      e.intent = null;
    }
    this.checkEnd();
    if (this.phase === 'won' || this.phase === 'lost') return;
    this.beginRound();
  }

  checkEnd() {
    if (this.hero.hp <= 0) {
      this.hero.hp = 0;
      this.phase = 'lost';
      this.addLog('你倒下了。雾漫过脚踝。', 'bad');
      this.result = { type: 'lose' };
      this.onUpdate();
      return true;
    }
    if (this.aliveEnemies.length === 0) {
      this.phase = 'won';
      const exp = this.enemies.reduce((a, e) => a + e.exp, 0);
      const gold = this.enemies.reduce((a, e) => a + e.gold, 0);
      this.result = { type: 'win', exp, gold, drops: this.rollDrops() };
      this.addLog('战斗结束。', 'good');
      this.onUpdate();
      this.game.onBattleWin(this.enc, this.result);
      return true;
    }
    return false;
  }

  rollDrops() {
    const drops = [];
    for (const id of this.enc.enemies) {
      const d = ENEMIES[id];
      for (const [item, chance] of d.drops || []) {
        if (chance >= 1 || Math.random() < chance) {
          const found = drops.find((x) => x[0] === item);
          if (found) found[1] += 1; else drops.push([item, 1]);
        }
      }
    }
    return drops;
  }

  // ---------- 伤害 ----------
  calcDamage(atk, def, mult, { crit = 0.05, target = null } = {}) {
    let base = atk * mult - def * 0.55;
    base *= 0.9 + Math.random() * 0.2;
    let isCrit = false;
    if (Math.random() < crit + (this.pStatus.strength ? 0.02 : 0)) { base *= 1.5; isCrit = true; }
    if (target && target.status && target.status.mark) base *= 1.25;
    if (target && target.guard) base *= 0.5;
    return { dmg: Math.max(1, Math.round(base)), crit: isCrit };
  }

  hitEnemy(e, raw, opts = {}) {
    let dmg = raw;
    if (e.status && e.status.guard) dmg = Math.round(dmg * 0.5);
    e.hp = Math.max(0, e.hp - dmg);
    if (this.pBuff.thorns) {
      // 玩家守备反弹
      this.hero.hp = Math.max(0, this.hero.hp - 0);
    }
    this.addLog(`${opts.label || '你'} 对 ${e.name} 造成 ${dmg} 点伤害${opts.crit ? '（暴击）' : ''}。`, opts.crit ? 'crit' : '');
    if (e.hp <= 0) this.addLog(`${e.name} 倒下了。`, 'good');
    if (e.boss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      e.atk = Math.round(e.atk * 1.18);
      e.status.strength = 99;
      this.addLog(`${e.name} 发出一声不像人的低鸣，雾从它身体里涌出来。`, 'bad');
    }
    this.onUpdate();
  }

  hitPlayer(raw, label = '') {
    if (this.pBuff.dodge && Math.random() < this.pBuff.dodge) {
      this.addLog(`你侧身闪开了${label}。`, 'good');
      return 0;
    }
    let dmg = Math.round(raw * (1 - (this.pBuff.guard || 0)));
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, dmg);
      this.shield -= absorbed;
      dmg -= absorbed;
      this.addLog(`护盾吸收了 ${absorbed} 点伤害。`, 'good');
    }
    if (dmg > 0) this.hero.hp = Math.max(0, this.hero.hp - dmg);
    this.addLog(`${label || '攻击'} 造成 ${dmg} 点伤害。`, 'bad');
    if (this.pBuff.thorns) {
      this.addLog(`守备反弹 ${this.pBuff.thorns} 点伤害。`, 'good');
      const e = this.aliveEnemies[0];
      if (e) this.hitEnemy(e, this.pBuff.thorns, { label: '反弹' });
    }
    this.onUpdate();
    return dmg;
  }

  healPlayer(n, label = '') {
    const before = this.hero.hp;
    this.hero.hp = Math.min(this.stats.maxHp, this.hero.hp + n);
    if (label) this.addLog(`${label}恢复了 ${this.hero.hp - before} 点生命。`, 'good');
    this.onUpdate();
  }

  useMp(n) { this.hero.mp = Math.max(0, this.hero.mp - n); }

  // ---------- 敌人行动 ----------
  enemyAct(e) {
    const it = e.intent || this.pickIntent(e);
    e.intent = null;
    const label = `${e.name} 的${it.name}`;
    if (Math.random() < (e.status.blind ? 0.4 : 0)) {
      this.addLog(`${e.name} 在雾里扑空了。`, 'good');
      return;
    }
    switch (it.kind) {
      case 'attack': {
        const mult = it.mult * (e.charged ? 1.5 : 1);
        e.charged = false;
        const { dmg, crit } = this.calcDamage(e.atk, this.playerDef(), mult, { crit: e.luck * 0.01 });
        this.hitPlayer(dmg, label + (crit ? '（暴击）' : ''));
        if (it.gold) {
          const steal = Math.min(it.gold, this.hero.gold);
          this.hero.gold -= steal;
          this.addLog(`${e.name} 顺走了 ${steal} 金币。`, 'bad');
        }
        break;
      }
      case 'debuff': {
        for (const [k, turns] of Object.entries(it.status || {})) {
          this.pStatus[k] = Math.max(this.pStatus[k] || 0, turns);
          this.addLog(`你陷入了${STATUS_INFO[k]?.name || k}。`, 'bad');
        }
        break;
      }
      case 'buff': {
        for (const [k, turns] of Object.entries(it.status || {})) {
          e.status[k] = Math.max(e.status[k] || 0, turns);
        }
        this.addLog(`${e.name} 的气势变了。`, 'bad');
        break;
      }
      case 'guard': {
        e.guard = 1;
        e.status.strength = Math.max(e.status.strength || 0, 2);
        this.addLog(`${e.name} 摆出了守备的架势。`, '');
        break;
      }
      case 'charge': {
        e.charged = true;
        this.addLog(`${e.name} 深深吸了一口气。`, 'bad');
        break;
      }
      default: break;
    }
    this.onUpdate();
  }

  // ---------- 玩家行动 ----------
  canAct() { return this.phase === 'player' && !this.busy; }

  attack(uid) {
    if (!this.canAct()) return;
    const e = this.enemies.find((x) => x.uid === uid && x.hp > 0) || this.aliveEnemies[0];
    if (!e) return;
    if (this.pStatus.blind && Math.random() < 0.4) {
      this.addLog('你在雾里挥空了。', 'bad');
    } else {
      const { dmg, crit } = this.calcDamage(this.playerAtk(), e.def, 1.0, { crit: this.stats.crit });
      this.hitEnemy(e, dmg, { label: '你', crit });
    }
    this.playerActed();
  }

  guard() {
    if (!this.canAct()) return;
    this.pBuff.guard = 0.5;
    this.hero.mp = Math.min(this.stats.maxMp, this.hero.mp + 2);
    this.addLog('你握紧邮杖，摆出守备姿势。', 'good');
    this.playerActed();
  }

  flee() {
    if (!this.canAct()) return;
    if (this.boss) { this.addLog('雾把退路合上了。首领战无法逃跑。', 'bad'); return; }
    const avg = this.aliveEnemies.reduce((a, e) => a + e.spd, 0) / Math.max(1, this.aliveEnemies.length);
    const chance = Math.max(0.15, Math.min(0.9, 0.6 + (this.playerSpd() - avg) * 0.02));
    if (Math.random() < chance) {
      this.phase = 'fled';
      this.addLog('你冲进雾里，甩掉了它们。', 'good');
      this.result = { type: 'flee' };
      this.onUpdate();
      return;
    }
    this.addLog('逃跑失败，雾把路绕了回来。', 'bad');
    this.playerActed();
  }

  useSkill(id, targetUid) {
    if (!this.canAct()) return;
    const sk = SKILLS[id];
    if (!sk) return;
    if (this.hero.mp < sk.cost) { this.addLog('精力不足。', 'bad'); return; }
    if (this.cd[id] > 0) { this.addLog('技能还在冷却。', 'bad'); return; }
    this.useMp(sk.cost);
    if (sk.cd > 0) this.cd[id] = sk.cd + 1;
    this.addLog(`你使出了「${sk.name}」。`, 'act');
    const ef = sk.effect || {};
    let targets = [];
    if (ef.target === 'all') targets = this.aliveEnemies.slice();
    else {
      const t = this.enemies.find((x) => x.uid === targetUid && x.hp > 0) || this.aliveEnemies[0];
      if (t) targets = [t];
    }
    if (ef.dmg) {
      for (const t of targets) {
        if (this.pStatus.blind && Math.random() < 0.4) { this.addLog(`「${sk.name}」在雾里落空了。`, 'bad'); continue; }
        const { dmg, crit } = this.calcDamage(this.playerAtk(), t.def, ef.dmg * 1.4, { crit: this.stats.crit + 0.03 });
        this.hitEnemy(t, dmg, { label: sk.name, crit });
        if (ef.status && t.hp > 0) {
          for (const [k, turns] of Object.entries(ef.status)) t.status[k] = Math.max(t.status[k] || 0, turns);
        }
        if (ef.dispel && t.hp > 0) {
          for (const k of ['strength', 'guard', 'haste', 'shield']) delete t.status[k];
          this.addLog(`${t.name} 的强化被驱散了。`, 'good');
        }
      }
    }
    if (ef.healPct) this.healPlayer(Math.round(this.stats.maxHp * ef.healPct), '回邮');
    if (ef.shield) {
      this.shield += ef.shield;
      this.addLog(`你获得了 ${ef.shield} 点护盾。`, 'good');
    }
    if (ef.buff) {
      for (const [k, v] of Object.entries(ef.buff)) {
        if (k === 'turns') continue;
        this.pBuff[k] = Math.max(this.pBuff[k] || 0, v);
        this.pBuffTurns[k] = ef.buff.turns || 2;
      }
      this.addLog('你的状态提升了。', 'good');
    }
    if (ef.cleanse) {
      const list = Array.isArray(ef.cleanse) ? ef.cleanse : Object.keys(this.pStatus);
      for (const k of list) delete this.pStatus[k];
      this.addLog('负面状态被清除了。', 'good');
    }
    this.playerActed();
  }

  useItem(id) {
    if (!this.canAct()) return;
    const def = ITEMS[id];
    if (!def || !this.game.hasItem(id)) return;
    const e = def.effect || {};
    if (e.hp) this.healPlayer(e.hp, def.name);
    if (e.mp) this.hero.mp = Math.min(this.stats.maxMp, this.hero.mp + e.mp);
    if (e.cure) for (const k of e.cure) delete this.pStatus[k];
    if (e.buff) {
      for (const [k, v] of Object.entries(e.buff)) {
        if (k === 'turns') continue;
        this.pBuff[k] = Math.max(this.pBuff[k] || 0, v);
        this.pBuffTurns[k] = e.buff.turns || 2;
      }
    }
    this.game.removeItem(id, 1);
    this.addLog(`你使用了 ${def.name}。`, 'act');
    this.playerActed();
  }

  playerActed() {
    if (this.phase !== 'player') return;
    this.phase = 'busy';
    this.qi += 1;
    this.onUpdate();
    this.checkEnd();
    if (this.phase === 'won' || this.phase === 'lost') return;
    setTimeout(() => this.advance(), 420);
  }

  finishWin() {
    this.game.finishBattle('win');
  }
  finishLose() {
    this.game.finishBattle('lose');
  }
  finishFlee() {
    this.game.finishBattle('flee');
  }

  statusLabel(key) { return STATUS_INFO[key]?.name || key; }
  itemList() { return this.game.hero.bag.filter((b) => ITEMS[b.id]?.type === 'consumable'); }
  skillList() { return Object.keys(this.game.hero.skills).map((id) => SKILLS[id]).filter(Boolean); }
  cooldownOf(id) { return this.cd[id] || 0; }
}
