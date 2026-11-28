// 界面层：标题、存档、HUD、对话、菜单八页、商店、战斗、结局、素材来源。
import {
  ITEMS, ITEM_CATEGORIES, EQUIP_SLOTS, SKILLS, SKILL_BRANCHES, STATUS_INFO,
  QUESTS, RECIPES, SHOPS, ENDINGS, ASSET_REGISTRY, CHAPTERS,
} from './data.js';
import { DIALOGUES } from './dialogues.js';
import { charURL, enemyURL, iconURL } from './assets.js';
import { SAVE_SLOTS } from './game.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const NPC_NAMES = {
  erin: '艾琳', laotao: '老陶', paperboy: '报童', apo: '阿婆', watchmaker: '修表匠',
  flea: '旧货商', landlord: '房东', officer: '海关员', archivist: '档案员',
  smuggler: '走私客', keeper: '灯塔守', shen: '沈砚',
};
const NAME_TO_ID = Object.fromEntries(Object.entries(NPC_NAMES).map(([k, v]) => [v, k]));

const ITEM_ICON_FALLBACK = 'flask_half';
const itemIcon = (id) => {
  const it = ITEMS[id];
  return iconURL(it?.icon || ITEM_ICON_FALLBACK);
};
const fmtTime = (sec = 0) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} 小时 ${m} 分` : `${m} 分 ${s % 60} 秒`;
};
const statLine = (def) => {
  const parts = [];
  if (def.atk) parts.push(`攻击 +${def.atk}`);
  if (def.def) parts.push(`防御 +${def.def}`);
  if (def.spd) parts.push(`速度 +${def.spd}`);
  if (def.luck) parts.push(`幸运 +${def.luck}`);
  if (def.hp) parts.push(`生命 +${def.hp}`);
  if (def.mp) parts.push(`精力 +${def.mp}`);
  return parts.join(' · ');
};

export class UI {
  constructor(game) {
    this.game = game;
    this.screen = 'title';
    this.dlg = null;
    this.shopId = null;
    this.menuTab = 'quests';
    this.battleMode = 'root';
    this.pendingAction = null;
    this.victoryShown = false;
    this.pendingChapter = null;
    this.defeatShown = false;
    this.creditsReturn = 'title';
    this.saveMode = 'load';
    this.lastSaveMode = 'title';
  }

  init() {
    // 标题
    $('#btn-new').addEventListener('click', () => this.click(() => this.newGame()));
    $('#btn-continue').addEventListener('click', () => this.click(() => this.continueGame()));
    $('#btn-load-title').addEventListener('click', () => this.click(() => this.showSaveScreen('load', 'title')));
    $('#btn-credits').addEventListener('click', () => this.click(() => this.showCredits('title')));
    // 存档页
    $('#btn-save-back').addEventListener('click', () => this.click(() => {
      if (this.lastSaveMode === 'title') this.showTitle();
      else { this.showGame(); this.openMenu('save'); }
    }));
    // HUD
    $('#btn-menu').addEventListener('click', () => this.click(() => this.openMenu()));
    // 菜单
    $('#btn-menu-close').addEventListener('click', () => this.click(() => this.closeMenu()));
    $('#menu-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-tab]');
      if (!b) return;
      this.click(() => this.setTab(b.dataset.tab));
    });
    // 商店
    $('#btn-shop-close').addEventListener('click', () => this.click(() => this.closeShop()));
    // 结局
    $('#btn-ending-title').addEventListener('click', () => this.click(() => this.backToTitle()));
    $('#btn-ending-credits').addEventListener('click', () => this.click(() => this.showCredits('ending')));
    // 素材
    $('#btn-credits-back').addEventListener('click', () => this.click(() => {
      if (this.creditsReturn === 'ending') { this.hide('#credits'); this.show('#ending'); }
      else if (this.creditsReturn === 'menu') { this.hide('#credits'); this.show('#menu'); }
      else { this.hide('#credits'); this.showTitle(); }
    }));
    // 对话点击
    $('#dialogue').addEventListener('click', (e) => {
      if (e.target.closest('.choice')) return;
      this.advanceDialogue();
    });
    this.bindBattleCommands();
  }

  click(fn) {
    this.game.audio?.sfx('click');
    fn();
  }

  show(sel) { $(sel).classList.remove('hidden'); }
  hide(sel) { $(sel).classList.add('hidden'); }

  // ---------- 屏幕 ----------
  showTitle() {
    this.screen = 'title';
    this.show('#title-screen');
    this.hide('#save-screen'); this.hide('#dialogue'); this.hide('#menu'); this.hide('#shop');
    this.hide('#battle'); this.hide('#ending'); this.hide('#credits');
    $('#hud').classList.add('hidden');
    $('#quest-tracker').classList.add('hidden');
    $('#prompt').classList.add('hidden');
    $('#btn-continue').disabled = !this.game.hasSaves();
  }

  showGame() {
    this.screen = 'game';
    this.hide('#title-screen'); this.hide('#save-screen'); this.hide('#ending'); this.hide('#credits');
    this.show('#hud'); this.show('#quest-tracker');
    this.game.ui.refreshHud();
    this.refreshQuestTracker();
    this.showPrompt(null);
  }

  newGame() {
    this.game.audio?.init();
    this.game.newGame();
    this.showGame();
    this.onSceneEnter(this.game.scene(), true);
  }

  continueGame() {
    const saves = this.game.allSaves();
    const list = Object.entries(saves).filter(([, s]) => s && s.state);
    if (!list.length) { this.toast('还没有存档。', 'warn'); return; }
    list.sort((a, b) => (b[1].savedAt || '').localeCompare(a[1].savedAt || ''));
    this.game.audio?.init();
    if (this.game.loadSlot(list[0][0])) this.showGame();
  }

  backToTitle() {
    this.hide('#ending'); this.hide('#battle'); this.hide('#menu'); this.hide('#shop'); this.hide('#dialogue');
    this.game.battle = null;
    this.showTitle();
  }

  onNewGame() {
    this.showGame();
    this.onSceneEnter(this.game.scene(), true);
    this.toast('按下 Tab 打开邮差手册。', 'dim');
  }

  onLoad() {
    this.showGame();
    this.onSceneEnter(this.game.scene(), true);
  }

  onSceneEnter(scene, silent = false) {
    if (!scene) return;
    this.refreshHud();
    this.refreshQuestTracker();
    const fog = $('#fog-layer');
    if (fog) fog.style.opacity = String(Math.min(1, (scene.ambient?.fog ?? 0.4) * 1.15));
    if (!silent) {
      $('#fade').classList.remove('hidden');
      $('#fade').classList.add('on');
      setTimeout(() => $('#fade').classList.remove('on'), 30);
      setTimeout(() => $('#fade').classList.add('hidden'), 380);
    }
  }

  // ---------- HUD ----------
  refreshHud() {
    const g = this.game;
    if (!g.state) return;
    const s = g.heroStats();
    const ch = CHAPTERS[g.state.chapter - 1];
    const scene = g.scene();
    $('#hud-chapter').textContent = ch ? ch.name.split(' · ')[0] : '';
    $('#hud-area').textContent = scene?.area || '';
    $('#hud-scene').textContent = scene?.name || '';
    $('#hp-fill').style.width = `${Math.max(0, (g.hero.hp / s.maxHp) * 100)}%`;
    $('#mp-fill').style.width = `${Math.max(0, (g.hero.mp / s.maxMp) * 100)}%`;
    $('#hp-num').textContent = `${Math.max(0, Math.round(g.hero.hp))}/${s.maxHp}`;
    $('#mp-num').textContent = `${Math.round(g.hero.mp)}/${s.maxMp}`;
    $('#gold-num').textContent = String(g.hero.gold);
    $('#level-num').textContent = String(g.hero.level);
  }

  refreshQuestTracker() {
    const g = this.game;
    if (!g.state) return;
    const list = g.activeQuests().filter((q) => q.status === 'active' || q.status === 'return').slice(0, 2);
    const body = $('#qt-body');
    if (!list.length) {
      body.innerHTML = '<div class="qt-empty">没有进行中的任务。</div>';
      return;
    }
    body.innerHTML = list.map((q) => {
      const def = QUESTS[q.id];
      return `<div class="qt-quest"><div class="qt-name">${esc(def.name)}${q.status === 'return' ? '（可交付）' : ''}</div><div class="qt-step">${esc(g.questProgressText(q.id))}</div></div>`;
    }).join('');
  }

  showPrompt(text) {
    const el = $('#prompt');
    if (!text) { el.classList.add('hidden'); return; }
    $('#prompt-text').textContent = text;
    el.classList.remove('hidden');
  }

  updatePrompt() {
    if (this.blockingInput() || !this.game.state) { this.showPrompt(null); return; }
    const t = this.game.targetInteraction();
    if (!t) { this.showPrompt(null); return; }
    if (t.kind === 'npc') this.showPrompt(`与 ${NPC_NAMES[t.npc.npc] || t.npc.npc} 交谈`);
    else {
      const o = t.obj;
      const names = { chest: '打开箱子', item: '捡起', mailbox: '查看信箱', sign: '阅读木牌', lore: '查看', counter: '查看柜台', stall: '看看旧货摊', boat: '上船', manhole: '进入地下邮道', lens: '触碰灯塔透镜', lamp: '查看灯' };
      this.showPrompt(o.label || names[o.kind] || '查看');
    }
  }

  toast(text, kind = 'info') {
    const box = document.createElement('div');
    box.className = `toast ${kind}`;
    box.textContent = text;
    $('#toasts').appendChild(box);
    setTimeout(() => box.classList.add('out'), 2600);
    setTimeout(() => box.remove(), 3200);
  }

  // ---------- 对话 ----------
  startDialogue(id, npcId) {
    if (!DIALOGUES[id]) { this.toast('（对话缺失）', 'warn'); return; }
    this.dlg = { id, npcId, index: 0, beats: DIALOGUES[id], typing: null, full: '', note: null };
    this.show('#dialogue');
    this.showPrompt(null);
    this.playBeat();
  }

  closeDialogue() {
    if (this.dlg?.typing) clearInterval(this.dlg.typing);
    this.dlg = null;
    this.hide('#dialogue');
    $('#dlg-choices').innerHTML = '';
    this.game.audio?.sfx('back');
  }

  gotoDialogue(id) {
    if (!id || id === 'end' || !DIALOGUES[id]) { this.closeDialogue(); return; }
    this.dlg.id = id;
    this.dlg.beats = DIALOGUES[id];
    this.dlg.index = 0;
    this.playBeat();
  }

  playBeat() {
    const d = this.dlg;
    if (!d) return;
    let guard = 0;
    while (d.index < d.beats.length) {
      if (guard++ > 40) { this.closeDialogue(); return; }
      const b = d.beats[d.index];
      if (!b) { d.index++; continue; }
      if (b.act && !b.text) {
        const ended = this.runActs(b.act);
        if (ended) return;
        if (b.next) { this.gotoDialogue(b.next); return; }
        d.index++;
        continue;
      }
      if (b.text !== undefined) { this.renderBeat(b); return; }
      if (b.choice) { this.renderChoices(b.choice); return; }
      d.index++;
    }
    if (d.note) { const n = d.note; d.note = null; this.gotoDialogue(n); return; }
    this.closeDialogue();
  }

  currentSpeaker(beat) {
    if (typeof beat.who === 'string') return beat.who;
    if (beat.who) return beat.who(this.game);
    return '';
  }

  renderBeat(beat) {
    const d = this.dlg;
    const who = this.currentSpeaker(beat);
    const text = typeof beat.text === 'function' ? beat.text(this.game) : beat.text;
    const nameEl = $('#dlg-name');
    nameEl.textContent = who || '雾港';
    const pid = NAME_TO_ID[who];
    const img = $('#dlg-portrait-img');
    if (pid) { img.src = charURL(pid, 'down', 1, 96); img.style.visibility = 'visible'; }
    else img.style.visibility = 'hidden';
    $('#dlg-choices').innerHTML = '';
    $('#dlg-next').classList.add('hidden');
    this.typeText(text || '');
    d.currentBeat = beat;
    d.note = beat.next || null;
  }

  typeText(text) {
    const d = this.dlg;
    const el = $('#dlg-text');
    if (d.typing) clearInterval(d.typing);
    d.full = text;
    const speed = Number(this.game.settings.textSpeed ?? 1);
    if (speed <= 0.01) { el.textContent = text; this.finishTyping(); return; }
    el.textContent = '';
    let i = 0;
    d.typing = setInterval(() => {
      i += 1;
      el.textContent = text.slice(0, i);
      if (i >= text.length) { clearInterval(d.typing); d.typing = null; this.finishTyping(); }
    }, Math.max(6, 26 / speed));
  }

  finishTyping() {
    const d = this.dlg;
    if (!d) return;
    if (d.typing) { clearInterval(d.typing); d.typing = null; }
    $('#dlg-text').textContent = d.full;
    const beat = d.currentBeat;
    if (beat?.choice && !$('#dlg-choices').childElementCount) this.renderChoices(beat.choice);
    else $('#dlg-next').classList.remove('hidden');
  }

  renderChoices(choices) {
    const d = this.dlg;
    const box = $('#dlg-choices');
    box.innerHTML = '';
    const available = choices.filter((c) => !c.cond || c.cond(this.game));
    if (!available.length) {
      $('#dlg-next').classList.remove('hidden');
      return;
    }
    for (const c of available) {
      const b = document.createElement('button');
      b.className = 'choice';
      b.textContent = typeof c.label === 'function' ? c.label(this.game) : c.label;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.game.audio?.sfx('select');
        const ended = this.runActs(c.actions || []);
        if (ended) return;
        if (c.next) this.gotoDialogue(c.next);
        else this.advanceDialogue();
      });
      box.appendChild(b);
    }
    $('#dlg-next').classList.add('hidden');
  }

  runActs(acts) {
    for (const a of acts) {
      if (a === 'end') { this.closeDialogue(); return true; }
      if (a.startsWith('shop:') || a.startsWith('ending:')) {
        this.closeDialogue();
        this.game.runAction(a);
        return true;
      }
      this.game.runAction(a);
    }
    return false;
  }

  advanceDialogue() {
    const d = this.dlg;
    if (!d) return;
    if (d.typing) { this.finishTyping(); return; }
    if ($('#dlg-choices').childElementCount) return;
    this.game.audio?.sfx('click');
    d.index += 1;
    if (d.index >= d.beats.length) {
      const n = d.note;
      d.note = null;
      if (n) { this.gotoDialogue(n); return; }
      this.closeDialogue();
      return;
    }
    this.playBeat();
  }

  // 供 main 处理键盘
  handleKey(e) {
    if (this.dlg) {
      if (e.key === 'Escape') { this.closeDialogue(); return true; }
      if (e.key === 'e' || e.key === 'E' || e.key === ' ' || e.key === 'Enter') { this.advanceDialogue(); return true; }
      return false;
    }
    if (this.isOpen('#menu')) { if (e.key === 'Escape' || e.key === 'Tab' || e.key === 'm' || e.key === 'M') this.closeMenu(); return true; }
    if (this.isOpen('#shop')) { if (e.key === 'Escape') this.closeShop(); return true; }
    if (this.isOpen('#save-screen')) { if (e.key === 'Escape') $('#btn-save-back').click(); return true; }
    if (this.isOpen('#credits')) { if (e.key === 'Escape') $('#btn-credits-back').click(); return true; }
    if (this.game.battle) return true;
    if (e.key === 'Tab' || e.key === 'm' || e.key === 'M') { this.openMenu(); return true; }
    if (e.key === 'Escape') { this.openMenu(); return true; }
    return false;
  }

  isOpen(sel) { const el = $(sel); return !!el && !el.classList.contains('hidden'); }

  blockingInput() {
    return !!this.dlg || this.isOpen('#menu') || this.isOpen('#shop') || !!this.game.battle
      || this.isOpen('#ending') || this.isOpen('#title-screen') || this.isOpen('#save-screen')
      || this.isOpen('#credits') || this.isOpen('#defeat-panel');
  }

  renderWorld() { /* 主循环负责绘制 */ }

  showLore(title, text) {
    this.startDialogueRaw([
      { who: title, text },
      { act: ['end'] },
    ]);
  }

  // 用对话界面显示一段说明
  startDialogueRaw(beats) {
    this.dlg = { id: '_lore', npcId: null, index: 0, beats, typing: null, full: '', note: null };
    this.show('#dialogue');
    this.playBeat();
  }

  // ---------- 菜单 ----------
  openMenu(tab = this.menuTab) {
    if (!this.game.state || this.game.battle) return;
    this.game.audio?.sfx('open');
    this.setTab(tab);
    this.show('#menu');
    this.showPrompt(null);
  }

  closeMenu() {
    this.game.audio?.sfx('back');
    this.hide('#menu');
  }

  setTab(tab) {
    this.menuTab = tab;
    for (const b of document.querySelectorAll('#menu-tabs button')) b.classList.toggle('active', b.dataset.tab === tab);
    const body = $('#menu-body');
    switch (tab) {
      case 'quests': body.innerHTML = this.tabQuests(); break;
      case 'bag': body.innerHTML = this.tabBag(); break;
      case 'equip': body.innerHTML = this.tabEquip(); break;
      case 'skills': body.innerHTML = this.tabSkills(); break;
      case 'craft': body.innerHTML = this.tabCraft(); break;
      case 'save': body.innerHTML = this.tabSave(); break;
      case 'settings': body.innerHTML = this.tabSettings(); break;
      case 'credits': body.innerHTML = this.tabCredits(); break;
      default: body.innerHTML = '';
    }
    this.bindTab(tab, body);
  }

  tabQuests() {
    const g = this.game;
    const all = Object.keys(g.state.quests).map((id) => ({ id, ...QUESTS[id], ...g.state.quests[id] }));
    const active = all.filter((q) => q.status !== 'done');
    const done = all.filter((q) => q.status === 'done');
    const card = (q) => {
      const def = QUESTS[q.id];
      const steps = def.steps.map((s, i) => {
        const cls = q.status === 'done' || i < q.step ? 'ok' : i === q.step ? 'cur' : '';
        return `<li class="${cls}">${esc(s.text)}${s.n ? `（${Math.min(q.prog || 0, s.n)}/${s.n}）` : ''}</li>`;
      }).join('');
      return `<div class="quest-card ${q.status === 'return' ? 'ready' : q.status === 'done' ? 'done' : 'active'}">
        <div class="qc-top"><span class="qc-name">${esc(def.name)}</span>
          <span class="qc-tag ${def.type === 'side' ? 'side' : ''}">${def.type === 'side' ? '支线' : '主线'} · 第${def.ch}章</span>
          <span class="qc-status">${q.status === 'return' ? '可交付' : q.status === 'done' ? '已完成' : '进行中'}</span></div>
        <div class="qc-desc">${esc(def.desc)}</div>
        <ul class="qc-steps">${steps}</ul>
      </div>`;
    };
    if (!all.length) return '<h3>任务日志</h3><p>还没有接到任何任务。和邮局里的艾琳谈谈。</p>';
    return `<h3>进行中 <small>${active.length}</small></h3>
      <div class="quest-card-list">${active.map(card).join('') || '<p>空闲。也许该去街上转转。</p>'}</div>
      ${done.length ? `<h3 style="margin-top:22px">已完成 <small>${done.length}</small></h3><div class="quest-card-list">${done.map(card).join('')}</div>` : ''}`;
  }

  tabBag() {
    const g = this.game;
    const bag = g.hero.bag;
    const used = g.bagUsed();
    if (!bag.length) return `<h3>背包 <small>${used}/40</small></h3><p>邮包是空的。面包、药水和材料都会出现在这里。</p>`;
    const rows = bag.map((b) => {
      const def = ITEMS[b.id];
      if (!def) return '';
      return `<button class="item-card" data-item="${b.id}">
        <img src="${itemIcon(b.id)}" alt="" />
        <span><span class="item-name">${esc(def.name)}</span><br><span class="item-sub">${ITEM_CATEGORIES[def.type] || ''}</span></span>
        ${b.qty > 1 ? `<span class="item-qty">×${b.qty}</span>` : ''}
      </button>`;
    }).join('');
    return `<h3>背包 <small>${used}/40 格 · ${g.hero.gold} 金币</small></h3>
      <div class="item-grid">${rows}</div>
      <div class="item-desc" id="bag-desc">选择物品查看说明。</div>`;
  }

  tabEquip() {
    const g = this.game;
    const s = g.heroStats();
    const slots = EQUIP_SLOTS.map((slot) => {
      const id = g.hero.equip[slot.id];
      const def = id ? ITEMS[id] : null;
      return `<div class="equip-row" data-slot="${slot.id}">
        <div><div class="equip-slot-name">${slot.name}</div><div class="equip-name">${def ? esc(def.name) : '— 空 —'}</div></div>
        <div class="equip-stats">${def ? statLine(def) : ''}</div>
        ${def ? `<button class="btn ghost" data-unequip="${slot.id}" style="padding:4px 10px">卸下</button>` : ''}
      </div>`;
    }).join('');
    const equips = g.hero.bag.filter((b) => ITEMS[b.id]?.type === 'equip');
    const list = equips.length ? equips.map((b) => {
      const def = ITEMS[b.id];
      return `<button class="item-card" data-equip="${b.id}"><img src="${itemIcon(b.id)}" alt="" />
        <span><span class="item-name">${esc(def.name)}</span><br><span class="item-sub">${statLine(def)}</span></span></button>`;
    }).join('') : '<p>没有可更换的装备。商店与合成会提供更好的。</p>';
    return `<h3>装备</h3>
      <div class="equip-layout">
        <div><div class="equip-slots">${slots}</div>
          <h3 style="margin-top:18px">当前属性</h3>
          <p>生命 ${s.maxHp} · 精力 ${s.maxMp} · 攻击 ${s.atk} · 防御 ${s.def}<br>速度 ${s.spd} · 幸运 ${s.luck} · 暴击 ${Math.round(s.crit * 100)}%</p></div>
        <div><h3>背包中的装备</h3><div class="equip-list">${list}</div></div>
      </div>`;
  }

  tabSkills() {
    const g = this.game;
    const h = g.hero;
    const branches = SKILL_BRANCHES.map((br) => {
      const nodes = Object.values(SKILLS).filter((sk) => sk.branch === br.id).sort((a, b) => a.tier - b.tier);
      return `<div class="skill-branch"><h3><img src="${iconURL(br.icon)}" alt="" />${br.name}</h3>
        ${nodes.map((sk) => {
          const owned = !!h.skills[sk.id];
          const can = g.canLearnSkill(sk.id);
          const locked = h.level < sk.tier;
          return `<button class="skill-node ${owned ? 'owned' : ''} ${can ? '' : 'locked'}" data-skill="${sk.id}">
            <div class="sn-name">${sk.name}</div>
            <div class="sn-meta">${sk.kind === 'passive' ? '被动' : `主动 · ${sk.cost} 精力 · CD ${sk.cd}`}</div>
            <div class="sn-desc">${sk.desc}</div>
            <div class="sn-tier">${locked ? `需 Lv.${sk.tier}` : `Lv.${sk.tier}`}</div>
          </button>`;
        }).join('')}</div>`;
    }).join('');
    return `<h3>技能树 <small>技能点 ${h.points} · 等级 ${h.level}/12</small></h3>
      <div class="menu-actions"><button class="btn ghost" id="btn-respec">洗点（${g.flags.free_respec ? '100 金币' : '首次免费'}）</button></div>
      <div class="skill-branches">${branches}</div>`;
  }

  tabCraft() {
    const g = this.game;
    const rows = g.recipes().map((r) => {
      const avail = g.recipeAvailable(r);
      const out = ITEMS[r.out[0]];
      const cost = r.cost.map(([id, n]) => {
        const have = g.itemCount(id);
        return `<span class="${have >= n ? '' : 'lack'}">${esc(ITEMS[id]?.name || id)} ${have}/${n}</span>`;
      }).join(' + ');
      return `<div class="craft-row">
        <div class="craft-icon"><img src="${itemIcon(r.out[0])}" alt="" /></div>
        <div class="craft-main"><div class="item-name">${esc(out?.name || r.out[0])}${r.out[1] > 1 ? ` ×${r.out[1]}` : ''}</div>
          <div class="craft-cost">${cost}</div><div class="item-sub">${esc(r.desc)}</div></div>
        <button class="btn" data-craft="${r.id}" ${!avail || !g.canCraft(r) ? 'disabled' : ''}>${avail ? '合成' : '未解锁'}</button>
      </div>`;
    }).join('');
    return `<h3>合成 <small>按配方把材料变成能带走的东西</small></h3><div class="craft-list">${rows}</div>`;
  }

  tabSave() {
    return `<h3>存档 <small>3 个手动位 · 2 个自动位</small></h3>
      <div class="menu-actions">
        <button class="btn" id="btn-export">导出存档文件</button>
        <button class="btn ghost" id="btn-import">导入存档文件</button>
        <input type="file" id="save-file" accept="application/json,.json" class="hidden" />
        <button class="btn ghost" id="btn-save-menu">打开存档页</button>
      </div>
      <p>存档保存在本机浏览器的 localStorage 中。清除浏览器数据会一并清除存档，建议定期导出。</p>
      <div id="menu-save-slots">${this.slotRows('save')}</div>`;
  }

  tabSettings() {
    const st = this.game.settings;
    return `<h3>设置</h3>
      <div class="settings-row"><span class="sr-label">音量</span><input type="range" id="set-volume" min="0" max="100" value="${Math.round(st.volume * 100)}" /><span id="set-volume-num">${Math.round(st.volume * 100)}</span></div>
      <div class="settings-row"><span class="sr-label">文字速度</span><select id="set-speed">
        <option value="0" ${st.textSpeed === 0 ? 'selected' : ''}>瞬间显示</option>
        <option value="1" ${st.textSpeed === 1 ? 'selected' : ''}>正常</option>
        <option value="1.6" ${st.textSpeed === 1.6 ? 'selected' : ''}>较快</option>
      </select></div>
      <div class="settings-row"><span class="sr-label">减少雾效</span><input type="checkbox" id="set-fog" ${st.reduceMotion ? 'checked' : ''} /><span class="item-sub">关闭后画面更清晰，适合低配设备</span></div>
      <div class="settings-row"><span class="sr-label">操作</span><span class="item-sub">WASD / 方向键移动 · E / 空格互动 · Tab / M 菜单 · Esc 返回</span></div>
      <div class="settings-row"><span class="sr-label">回到标题</span><button class="btn ghost" id="btn-title">返回标题页</button></div>
      <p>本作会随时自动存档：进入新章节与击败首领时各写一个自动存档。手动存档不会被覆盖。</p>`;
  }

  tabCredits() {
    return `<h3>素材来源</h3>${this.creditsTable()}
      <p class="item-desc">完整登记见仓库 docs/素材登记表.md。所有素材均为 CC0 1.0 或 OFL 1.1。</p>`;
  }

  bindTab(tab, body) {
    if (tab === 'bag') {
      body.querySelectorAll('[data-item]').forEach((el) => el.addEventListener('click', () => {
        const id = el.dataset.item;
        const def = ITEMS[id];
        body.querySelectorAll('.item-card').forEach((x) => x.classList.toggle('selected', x === el));
        const desc = $('#bag-desc');
        const actions = [];
        if (def.type === 'consumable' && def.effect) actions.push(`<button class="btn" data-use="${id}">使用</button>`);
        if (def.type === 'equip') actions.push(`<button class="btn" data-equip2="${id}">装备</button>`);
        desc.innerHTML = `<b>${esc(def.name)}</b>　${ITEM_CATEGORIES[def.type] || ''}${def.price ? `　售价 ${def.price}` : ''}<br>${esc(def.desc)} ${actions.join(' ')}`;
        desc.querySelector('[data-use]')?.addEventListener('click', () => {
          this.game.audio?.sfx('confirm');
          if (this.game.useItem(id)) { this.setTab('bag'); this.refreshHud(); }
        });
        desc.querySelector('[data-equip2]')?.addEventListener('click', () => {
          if (this.game.equipItem(id)) { this.game.audio?.sfx('metal'); this.setTab('bag'); }
        });
      }));
    }
    if (tab === 'equip') {
      body.querySelectorAll('[data-unequip]').forEach((el) => el.addEventListener('click', () => {
        if (this.game.unequip(el.dataset.unequip)) { this.game.audio?.sfx('metal'); this.setTab('equip'); }
      }));
      body.querySelectorAll('[data-equip]').forEach((el) => el.addEventListener('click', () => {
        if (this.game.equipItem(el.dataset.equip)) { this.game.audio?.sfx('metal'); this.setTab('equip'); }
      }));
    }
    if (tab === 'skills') {
      body.querySelectorAll('[data-skill]').forEach((el) => el.addEventListener('click', () => {
        const sk = SKILLS[el.dataset.skill];
        if (this.game.hero.skills[sk.id]) { this.toast('已经掌握了。', 'dim'); return; }
        if (this.game.learnSkill(sk.id)) { this.game.audio?.sfx('confirm'); this.setTab('skills'); }
        else this.game.audio?.sfx('error');
      }));
      $('#btn-respec')?.addEventListener('click', () => {
        if (this.game.respec()) { this.setTab('skills'); this.refreshHud(); }
      });
    }
    if (tab === 'craft') {
      body.querySelectorAll('[data-craft]').forEach((el) => el.addEventListener('click', () => {
        if (this.game.craft(el.dataset.craft)) { this.game.audio?.sfx('confirm'); this.setTab('craft'); }
        else this.game.audio?.sfx('error');
      }));
    }
    if (tab === 'save') {
      $('#btn-export')?.addEventListener('click', () => this.exportSave());
      $('#btn-import')?.addEventListener('click', () => $('#save-file')?.click());
      $('#save-file')?.addEventListener('change', (e) => this.importSave(e.target.files?.[0]));
      $('#btn-save-menu')?.addEventListener('click', () => { this.hide('#menu'); this.showSaveScreen('save', 'game'); });
      this.bindSlotRows(body);
    }
    if (tab === 'settings') {
      $('#set-volume')?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        this.game.settings.volume = v / 100;
        this.game.audio?.setVolume(v / 100);
        this.game.saveSettings();
        $('#set-volume-num').textContent = String(v);
      });
      $('#set-speed')?.addEventListener('change', (e) => {
        this.game.settings.textSpeed = Number(e.target.value);
        this.game.saveSettings();
      });
      $('#set-fog')?.addEventListener('change', (e) => {
        this.game.settings.reduceMotion = e.target.checked;
        document.body.classList.toggle('reduce-motion', e.target.checked);
        $('#fog-layer').style.opacity = e.target.checked ? '0.15' : '';
        this.game.saveSettings();
      });
      $('#btn-title')?.addEventListener('click', () => this.backToTitle());
    }
  }

  // ---------- 存档页 ----------
  showSaveScreen(mode = 'load', from = 'title') {
    this.saveMode = mode;
    this.lastSaveMode = from;
    if (from === 'title') { this.hide('#title-screen'); this.hide('#credits'); }
    else { this.hide('#menu'); this.show('#stage'); }
    this.show('#save-screen');
    $('#save-slots').innerHTML = this.slotRows(mode, true);
    this.bindSlotRows($('#save-slots'));
  }

  slotRows(mode, detail = false) {
    const saves = this.game.allSaves();
    return SAVE_SLOTS.map((slot) => {
      const d = saves[slot.id];
      const st = d?.state;
      const meta = st
        ? `${CHAPTERS[(st.chapter || 1) - 1].name} · Lv.${st.hero.level} · ${this.sceneName(st.sceneId)} · ${fmtTime(st.playtime)}`
        : (slot.kind === 'auto' ? '尚未写入自动存档' : '空存档位');
      const date = d?.savedAt ? new Date(d.savedAt).toLocaleString('zh-CN', { hour12: false }) : '';
      const actions = [];
      if (st) actions.push(`<button class="btn" data-load="${slot.id}">读取</button>`);
      if (mode === 'save' && slot.kind === 'manual') actions.push(`<button class="btn ghost" data-save="${slot.id}">${st ? '覆盖' : '保存'}</button>`);
      if (st) actions.push(`<button class="btn ghost" data-del="${slot.id}">删除</button>`);
      return `<div class="slot ${slot.kind} ${st ? '' : 'empty'}" data-slot="${slot.id}">
        <div class="slot-tag">${slot.kind === 'auto' ? 'AUTO' : 'MANUAL'}<br>${slot.name}</div>
        <div><div class="slot-main">${meta}</div>
          <div class="slot-meta">${slot.kind === 'auto' ? '系统自动写入' : '手动存档'}${date ? ` · ${date}` : ''}${st ? ` · Lv.${st.hero.level}` : ''}</div></div>
        <div class="slot-actions">${actions.join('')}</div>
      </div>`;
    }).join('');
  }

  sceneName(id) {
    const map = { post_office: '邮局大厅', backyard: '后院', dock: '码头', warehouse: '仓库', oldstreet: '旧城街', clocktower: '钟楼', market: '市场', apartment: '公寓', underground: '地下邮道', deepwell: '深井', customs: '海关', archive: '档案库', wreckbay: '沉船湾', seacave: '海蚀洞', lighthouse: '灯塔', towertop: '塔顶' };
    return map[id] || id;
  }

  bindSlotRows(root) {
    root.querySelectorAll('[data-load]').forEach((el) => el.addEventListener('click', () => {
      this.game.audio?.sfx('confirm');
      if (this.game.loadSlot(el.dataset.load)) { this.hide('#save-screen'); this.showGame(); }
    }));
    root.querySelectorAll('[data-save]').forEach((el) => el.addEventListener('click', () => {
      if (this.game.save(el.dataset.save, 'manual')) {
        root.innerHTML = this.slotRows('save');
        this.bindSlotRows(root);
      }
    }));
    root.querySelectorAll('[data-del]').forEach((el) => el.addEventListener('click', () => {
      if (!confirm('删除这个存档？')) return;
      const saves = this.game.allSaves();
      delete saves[el.dataset.del];
      try { localStorage.setItem('fogport_saves_v2', JSON.stringify(saves)); } catch (e) { /* ignore */ }
      root.innerHTML = this.slotRows(this.saveMode, true);
      this.bindSlotRows(root);
      this.toast('存档已删除。', 'dim');
    }));
  }

  exportSave() {
    const text = this.game.exportSave();
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fogport-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    this.toast('存档已导出。');
  }

  importSave(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (this.game.importSave(String(reader.result))) { this.hide('#menu'); this.showGame(); }
    };
    reader.readAsText(file);
  }

  // ---------- 商店 ----------
  openShop(id) {
    const shop = SHOPS[id];
    if (!shop) return;
    this.shopId = id;
    $('#shop-title').textContent = `${shop.name} · ${shop.npc}`;
    $('#shop-desc').textContent = shop.greet;
    this.renderShop();
    this.show('#shop');
    this.game.audio?.sfx('open');
  }

  closeShop() {
    this.hide('#shop');
    this.game.audio?.sfx('back');
  }

  renderShop() {
    const g = this.game;
    const shop = SHOPS[this.shopId];
    $('#shop-gold').textContent = String(g.hero.gold);
    $('#shop-buy').innerHTML = shop.stock.map((id) => {
      const it = ITEMS[id];
      if (!it) return '';
      const price = it.price || 0;
      return `<button class="shop-item" data-buy="${id}" ${g.hero.gold < price ? 'disabled' : ''}>
        <img src="${itemIcon(id)}" alt="" /><span><span class="si-name">${esc(it.name)}</span><br><span class="si-sub">${esc(it.desc.slice(0, 30))}…</span></span>
        <span class="si-price">${price}</span></button>`;
    }).join('');
    const sellables = g.hero.bag.filter((b) => {
      const it = ITEMS[b.id];
      return it && it.type !== 'key' && it.price;
    });
    $('#shop-sell').innerHTML = sellables.length ? sellables.map((b) => {
      const it = ITEMS[b.id];
      return `<button class="shop-item" data-sell="${b.id}">
        <img src="${itemIcon(b.id)}" alt="" /><span><span class="si-name">${esc(it.name)}</span><br><span class="si-sub">持有 ${b.qty}</span></span>
        <span class="si-price sell">${Math.floor(it.price * shop.sellRate)}</span></button>`;
    }).join('') : '<div class="shop-empty">没有可以出售的东西。</div>';
    $('#shop-buy').querySelectorAll('[data-buy]').forEach((el) => el.addEventListener('click', () => {
      if (g.buy(el.dataset.buy)) { this.game.audio?.sfx('coins'); this.renderShop(); this.refreshHud(); }
    }));
    $('#shop-sell').querySelectorAll('[data-sell]').forEach((el) => el.addEventListener('click', () => {
      if (g.sell(el.dataset.sell)) { this.game.audio?.sfx('coins'); this.renderShop(); this.refreshHud(); }
    }));
  }

  // ---------- 战斗 ----------
  showBattle(enc, intro) {
    this.show('#battle');
    this.battleMode = 'root';
    this.pendingAction = null;
    this.victoryShown = false;
    this.defeatShown = false;
    $('#battle-title').textContent = enc.boss ? '首领战' : '遭遇战';
    if (intro) this.toast(intro, 'dim');
    this.game.audio?.sfx('open');
  }

  hideBattle() {
    this.hide('#battle');
    $('#battle-result')?.remove();
    this.pendingAction = null;
    this.victoryShown = false;
  }

  bindBattleCommands() {
    $('#battle-commands').addEventListener('click', (e) => {
      const b = this.game.battle;
      if (!b) return;
      const btn = e.target.closest('[data-cmd]');
      if (btn) {
        const cmd = btn.dataset.cmd;
        this.game.audio?.sfx('select');
        if (cmd === 'attack') {
          const alive = b.aliveEnemies;
          if (alive.length > 1) { this.pendingAction = { type: 'attack' }; this.battleMode = 'target'; this.renderBattle(); }
          else b.attack(alive[0].uid);
        } else if (cmd === 'skills') { this.battleMode = 'skills'; this.renderBattle(); }
        else if (cmd === 'items') { this.battleMode = 'items'; this.renderBattle(); }
        else if (cmd === 'guard') b.guard();
        else if (cmd === 'flee') b.flee();
        else if (cmd === 'back') { this.battleMode = 'root'; this.pendingAction = null; this.renderBattle(); }
        return;
      }
      const sk = e.target.closest('[data-skill]');
      if (sk && b.canAct()) {
        const s = SKILLS[sk.dataset.skill];
        if (!s) return;
        if (s.effect?.target === 'all' || !s.effect?.dmg) { b.useSkill(s.id); this.battleMode = 'root'; }
        else {
          const alive = b.aliveEnemies;
          if (alive.length > 1) { this.pendingAction = { type: 'skill', id: s.id }; this.battleMode = 'target'; this.renderBattle(); }
          else { b.useSkill(s.id, alive[0].uid); this.battleMode = 'root'; }
        }
        return;
      }
      const it = e.target.closest('[data-item]');
      if (it && b.canAct()) { b.useItem(it.dataset.item); this.battleMode = 'root'; return; }
      const en = e.target.closest('[data-uid]');
      if (en && b.canAct()) {
        const uid = Number(en.dataset.uid);
        if (this.pendingAction?.type === 'attack') b.attack(uid);
        else if (this.pendingAction?.type === 'skill') b.useSkill(this.pendingAction.id, uid);
        this.pendingAction = null; this.battleMode = 'root';
        this.renderBattle();
      }
    });
    $('#battle-enemies').addEventListener('click', (e) => {
      const b = this.game.battle;
      if (!b || !this.pendingAction || !b.canAct()) return;
      const card = e.target.closest('[data-uid]');
      if (!card) return;
      const uid = Number(card.dataset.uid);
      if (this.pendingAction.type === 'attack') b.attack(uid);
      else if (this.pendingAction.type === 'skill') b.useSkill(this.pendingAction.id, uid);
      this.pendingAction = null; this.battleMode = 'root';
      this.renderBattle();
    });
  }

  renderBattle() {
    const b = this.game.battle;
    if (!b) return;
    const s = this.game.heroStats();
    $('#bp-level').textContent = `Lv.${this.game.hero.level}`;
    $('#bp-hp').style.width = `${Math.max(0, (this.game.hero.hp / s.maxHp) * 100)}%`;
    $('#bp-mp').style.width = `${Math.max(0, (this.game.hero.mp / s.maxMp) * 100)}%`;
    $('#bp-hp-num').textContent = `${Math.max(0, Math.round(this.game.hero.hp))}/${s.maxHp}`;
    $('#bp-mp-num').textContent = `${Math.round(this.game.hero.mp)}/${s.maxMp}`;
    const pill = (k, turns) => {
      const info = STATUS_INFO[k] || { name: k, bad: false };
      return `<span class="status-pill ${info.bad ? 'bad' : 'good'}">${info.name}${turns && turns < 90 ? ` ${turns}` : ''}</span>`;
    };
    const pstatus = Object.entries(b.pStatus || {}).map(([k, t]) => pill(k, t)).join('')
      + Object.entries(b.pBuff || {}).filter(([, v]) => v).map(([k]) => pill(k, 0)).join('')
      + (b.shield > 0 ? `<span class="status-pill good">护盾 ${b.shield}</span>` : '');
    $('#bp-status').innerHTML = pstatus;

    $('#battle-enemies').innerHTML = b.enemies.map((e) => {
      const alive = e.hp > 0 && b.phase !== 'fled';
      const intent = e.intent ? `${e.intent.name}` : (e.charged ? '蓄力' : '观察中');
      const st = Object.entries(e.status || {}).map(([k, t]) => pill(k, t)).join('');
      return `<div class="enemy-card ${alive ? '' : 'dead'} ${e.boss ? 'boss' : ''} ${this.pendingAction ? 'targetable' : ''}" data-uid="${e.uid}">
        <div class="enemy-sprite"><img src="${enemyURL(e.id, e.boss ? 168 : 128)}" alt="${esc(e.name)}" /></div>
        <div class="enemy-name">${esc(e.name)}${e.boss ? ' <span class="lv">首领</span>' : `<span class="lv">Lv.${e.lv}</span>`}</div>
        <div class="enemy-hp"><i style="width:${(e.hp / e.maxHp) * 100}%"></i></div>
        <div class="enemy-intent">意图：${esc(intent)}${e.charged ? '（下次更重）' : ''}</div>
        <div class="enemy-status">${st}</div>
      </div>`;
    }).join('');

    const logs = (b.log || []).slice(-9).map((l) => `<p class="${l.kind === 'crit' ? 'brass' : l.kind === 'intro' ? 'dim' : l.kind}">${esc(l.text)}</p>`).join('');
    $('#battle-log').innerHTML = logs;

    const can = b.canAct();
    const root = [
      { cmd: 'attack', label: '攻击', hint: '邮杖' },
      { cmd: 'skills', label: '技能', hint: '消耗精力' },
      { cmd: 'items', label: '物品', hint: '消耗品' },
      { cmd: 'guard', label: '守备', hint: '减伤 50%' },
      { cmd: 'flee', label: '逃跑', hint: b.boss ? '无法逃离' : '速度影响成功率' },
    ];
    let html = '';
    if (b.phase === 'player') {
      if (this.battleMode === 'skills') {
        html += '<div class="cmd-title">选择技能</div>';
        for (const sk of b.skillList()) {
          const cd = b.cooldownOf(sk.id);
          html += `<button class="cmd-btn" data-skill="${sk.id}" ${this.game.hero.mp < sk.cost || cd > 0 ? 'disabled' : ''}>${sk.name}<span class="cost">${sk.cost} 精力</span>${cd ? `<span class="cd">CD ${cd}</span>` : ''}</button>`;
        }
        html += '<button class="cmd-back" data-cmd="back">← 返回</button>';
      } else if (this.battleMode === 'items') {
        const items = b.itemList();
        html += '<div class="cmd-title">选择物品</div>';
        for (const b2 of items) {
          const it = ITEMS[b2.id];
          html += `<button class="cmd-btn" data-item="${b2.id}">${it.name} ×${b2.qty}<span class="cost">${it.effect?.hp ? `+${it.effect.hp} HP` : it.effect?.mp ? `+${it.effect.mp} MP` : '状态'}</span></button>`;
        }
        if (!items.length) html += '<p class="cmd-desc">没有可用的消耗品。</p>';
        html += '<button class="cmd-back" data-cmd="back">← 返回</button>';
      } else if (this.battleMode === 'target') {
        html += `<div class="cmd-title">选择目标</div><p class="cmd-desc">点击上方的敌人，或将目标交给雾。<button class="cmd-back" data-cmd="back">← 返回</button></p>`;
      } else {
        html += '<div class="cmd-title">你的回合</div>';
        for (const c of root) html += `<button class="cmd-btn" data-cmd="${c.cmd}">${c.label}<span class="cost">${c.hint}</span></button>`;
      }
    } else if (b.phase === 'won') {
      html += '<div class="cmd-title">战斗结束</div><p class="cmd-desc">雾散开了一点。</p>';
    } else if (b.phase === 'lost') {
      html += '<div class="cmd-title">你倒下了</div>';
    } else if (b.phase === 'fled') {
      html += '<div class="cmd-title">已逃离</div>';
    } else {
      html += '<div class="cmd-title">雾在流动……</div>';
    }
    $('#battle-commands').innerHTML = html;

    if (b.phase === 'won' && !this.victoryShown) { this.victoryShown = true; this.showBattleResult(true, b); }
    if (b.phase === 'lost' && !this.defeatShown) { this.defeatShown = true; this.game.finishBattle('lose'); }
    if (b.phase === 'fled' && !this.fledShown) { this.fledShown = true; b.finishFlee(); }
    this.refreshHud();
  }

  showBattleResult(win, b) {
    const r = b.result || {};
    const el = document.createElement('div');
    el.id = 'battle-result';
    el.className = 'battle-result';
    const drops = (r.drops || []).map(([id, n]) => `${ITEMS[id]?.name || id} ×${n}`).join('、');
    el.innerHTML = `<div class="panel result-panel">
      <h2>${win ? '战斗胜利' : '战斗失败'}</h2>
      <p>${win ? '雾退开一步。' : '你倒在潮湿的石板上。'}</p>
      ${win ? `<div class="result-stats"><div><b>${r.exp || 0}</b>经验</div><div><b>${r.gold || 0}</b>金币</div></div>
        ${drops ? `<p class="item-sub">获得：${esc(drops)}</p>` : ''}` : ''}
      <button class="btn primary" id="btn-result-continue">${win ? '继续' : '醒来'}</button>
    </div>`;
    $('#battle').appendChild(el);
    $('#btn-result-continue').addEventListener('click', () => {
      this.game.audio?.sfx('confirm');
      el.remove();
      if (win) b.finishWin();
      else b.finishLose();
    });
  }

  showDefeat() {
    this.hideBattle();
    const el = document.createElement('div');
    el.id = 'defeat-panel';
    el.className = 'battle-result';
    el.innerHTML = `<div class="panel result-panel">
      <h2>雾把你送回了邮局</h2>
      <p>你可以读取最近的一个自动存档，或者回到邮局大厅醒来——后者会损失一半金币。</p>
      <div class="menu-actions" style="justify-content:center">
        <button class="btn" id="def-load">读取自动存档</button>
        <button class="btn primary" id="def-revive">回邮局醒来</button>
      </div></div>`;
    $('#stage').appendChild(el);
    $('#def-load').addEventListener('click', () => {
      const saves = this.game.allSaves();
      const auto = ['auto2', 'auto1', 'manual3', 'manual2', 'manual1'].find((s) => saves[s]?.state);
      el.remove();
      if (auto && this.game.loadSlot(auto)) this.showGame();
      else this.backToTitle();
    });
    $('#def-revive').addEventListener('click', () => {
      this.game.reviveAtPostOffice();
      el.remove();
      this.showGame();
    });
  }

  hideDefeat() { $('#defeat-panel')?.remove(); }

  // ---------- 结局 ----------
  showEndingChoice() {
    const g = this.game;
    const canBurn = g.questStatus('q16_unsent') === 'done' && g.hasItem('letter');
    const el = document.createElement('div');
    el.id = 'ending-choice';
    el.className = 'battle-result';
    el.innerHTML = `<div class="panel result-panel">
      <h2>最后一封信</h2>
      <p>塔顶的风把雾吹开一条缝。信在你手里，很轻，又很重。</p>
      <div class="menu-actions" style="flex-direction:column">
        <button class="btn" data-end="truth">公开真相——把信念给整座城听</button>
        <button class="btn" data-end="sink">沉信保港——让雾继续替城市守着</button>
        <button class="btn ghost" data-end="burn" ${canBurn ? '' : 'disabled'}>焚信断链——烧掉未寄出的名字${canBurn ? '' : '（需完成「未寄出的信」）'}</button>
      </div></div>`;
    $('#stage').appendChild(el);
    el.querySelectorAll('[data-end]').forEach((btn) => btn.addEventListener('click', () => {
      el.remove();
      this.game.startEnding(btn.dataset.end);
    }));
  }

  showEnding(e) {
    this.hideBattle(); this.hideDefeat(); this.hide('#menu'); this.hide('#shop');
    const ec = $('#ending-choice'); if (ec) ec.remove();
    if (!e) e = ENDINGS.truth;
    $('#ending-title').textContent = e.name;
    $('#ending-text').innerHTML = String(e.text).split('\n\n').map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
    const g = this.game;
    const done = Object.keys(g.state.quests).filter((id) => g.state.quests[id].status === 'done').length;
    $('#ending-stats').innerHTML = `<div><b>${g.hero.level}</b>等级</div><div><b>${done}/16</b>任务</div><div><b>${fmtTime(g.state.playtime)}</b>旅程</div><div><b>${g.state.stats.battles}</b>战斗</div>`;
    this.show('#ending');
    this.game.audio?.ending();
  }

  // ---------- 素材 ----------
  creditsTable() {
    const rows = ASSET_REGISTRY.map((a) => `<div>${esc(a.pack)}</div><div>${esc(a.author)}</div><div>${esc(a.license)}</div><div><a href="${a.url}" target="_blank" rel="noopener">${esc(a.url.replace(/^https?:\/\//, ''))}</a><br><span class="item-sub">${esc(a.use)}</span></div>`).join('');
    return `<div class="credits-table"><div class="th">素材包</div><div class="th">作者</div><div class="th">许可证</div><div class="th">来源与用途</div>${rows}</div>`;
  }

  showCredits(from = 'title') {
    this.creditsReturn = from;
    $('#credits-table').innerHTML = this.creditsTable();
    this.show('#credits');
  }
}
