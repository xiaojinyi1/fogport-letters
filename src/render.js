// Canvas 世界渲染：地形、物件、角色、雾与灯光。
import { images, TILE_DEFS, CHAR_BASES, SPRITES, charCanvas, spriteCanvas, TILE, SCALE, PX_W, PX_H } from './assets.js';
import { QUESTS } from './data.js';

const TS = TILE * SCALE;
const WALK_TILES = new Set(['.', ',', 'f', 'd', 'S', 's', 'w', 'p', '=', '+']);

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.time = 0;
    this.cam = { x: 0, y: 0 };
    this.camReady = false;
    this.camScene = null;
    this.sprites = new Map();
    this.lastPos = { x: 0, y: 0 };
    this.walk = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = PX_W * dpr;
    this.canvas.height = PX_H * dpr;
    this.canvas.style.aspectRatio = `${PX_W} / ${PX_H}`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  get scene() { return this.game.scene(); }

  char(who, dir, frame) {
    const key = `c:${who}:${dir}:${frame}`;
    let c = this.sprites.get(key);
    if (!c) { c = charCanvas(who, dir, frame, 16); this.sprites.set(key, c); }
    return c;
  }

  prop(name) {
    const key = `p:${name}`;
    let c = this.sprites.get(key);
    if (!c) { c = spriteCanvas(name, 16); this.sprites.set(key, c); }
    return c;
  }

  resetCamera() { this.camReady = false; }

  render(dt) {
    this.time += dt;
    const { ctx } = this;
    if (!this.game.state) return;
    const scene = this.scene;
    if (!scene) return;
    const st = this.game.state;
    // 室内以 2 倍像素缩放整幅地图（32px/格），不滚动；室外 3 倍跟随。
    const zoom = scene.indoor ? (TILE * 2) / TS : 1;
    this.zoom = zoom;
    const viewW = PX_W / zoom;
    const viewH = PX_H / zoom;
    const mapW = scene.map[0].length * TS;
    const mapH = scene.map.length * TS;
    const maxX = mapW - viewW;
    const maxY = mapH - viewH;
    const targetX = maxX > 0 ? Math.max(0, Math.min(maxX, (st.x + 0.5) * TS - viewW / 2)) : maxX / 2;
    const targetY = maxY > 0 ? Math.max(0, Math.min(maxY, (st.y + 0.5) * TS - viewH / 2)) : maxY / 2;
    if (!this.camReady || this.camScene !== scene.id) { this.cam.x = targetX; this.cam.y = targetY; this.camReady = true; this.camScene = scene.id; }
    const k = Math.min(1, dt * 7);
    this.cam.x += (targetX - this.cam.x) * k;
    this.cam.y += (targetY - this.cam.y) * k;

    if (st.x !== this.lastPos.x || st.y !== this.lastPos.y) {
      this.walk = 1;
      this.lastPos = { x: st.x, y: st.y };
    } else {
      this.walk = Math.max(0, this.walk - dt * 4);
    }

    ctx.fillStyle = '#0a1013';
    ctx.fillRect(0, 0, PX_W, PX_H);
    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-Math.round(this.cam.x), -Math.round(this.cam.y));

    this.drawTiles(scene, ctx);
    this.drawRugs(scene, ctx);
    this.drawAmbientLights(scene, ctx);
    this.drawEntities(scene, ctx);
    this.drawWeather(scene, ctx);
    ctx.restore();

    this.drawGrade(scene, ctx);
    this.drawFog(scene, ctx);
    this.drawVignette(ctx);
  }

  drawFloor(ctx, dx, dy, kind, tx, ty) {
    if (kind === 'wood') {
      ctx.fillStyle = '#4a3526';
      ctx.fillRect(dx, dy, TS, TS);
      for (let i = 0; i < 3; i++) {
        const yy = dy + i * (TS / 3);
        ctx.fillStyle = i % 2 ? '#523c2b' : '#46311f';
        ctx.fillRect(dx, yy, TS, TS / 3 - 2);
        ctx.fillStyle = 'rgba(24,14,8,0.55)';
        ctx.fillRect(dx, yy + TS / 3 - 2, TS, 2);
        // 木纹
        ctx.fillStyle = 'rgba(30,18,10,0.28)';
        const off = ((tx * 13 + ty * 7 + i * 5) % 3) * 8;
        ctx.fillRect(dx + 6 + off, yy + 4, 12, 2);
        ctx.fillRect(dx + 26 - off, yy + 9, 8, 1);
      }
      ctx.fillStyle = 'rgba(255,220,170,0.05)';
      ctx.fillRect(dx, dy, TS, 2);
      return;
    }
    // 栈桥木板：纵向
    ctx.fillStyle = '#5c5145';
    ctx.fillRect(dx, dy, TS, TS);
    for (let i = 0; i < 4; i++) {
      const xx = dx + i * (TS / 4);
      ctx.fillStyle = i % 2 ? '#6a5c4c' : '#57493c';
      ctx.fillRect(xx, dy, TS / 4 - 2, TS);
      ctx.fillStyle = 'rgba(20,16,12,0.45)';
      ctx.fillRect(xx + TS / 4 - 2, dy, 2, TS);
    }
    ctx.fillStyle = 'rgba(20,16,12,0.5)';
    ctx.fillRect(dx + TS / 2 - 1, dy + 6, 2, TS - 12);
  }

  drawTiles(scene, ctx) {
    const zoom = this.zoom || 1;
    const viewW = PX_W / zoom;
    const viewH = PX_H / zoom;
    const x0 = Math.max(0, Math.floor(this.cam.x / TS) - 1);
    const y0 = Math.max(0, Math.floor(this.cam.y / TS) - 1);
    const x1 = Math.min(scene.map[0].length - 1, Math.ceil((this.cam.x + viewW) / TS) + 1);
    const y1 = Math.min(scene.map.length - 1, Math.ceil((this.cam.y + viewH) / TS) + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const ch = scene.map[y][x];
        const dx = x * TS, dy = y * TS;
        const def = TILE_DEFS[ch] || TILE_DEFS['#'];
        if (def.fence) {
          this.drawFence(ctx, dx, dy);
          continue;
        }
        if (def.proc) {
          this.drawFloor(ctx, dx, dy, def.proc, x, y);
          continue;
        }
        const img = images[def.sheet];
        if (!img) continue;
        if (def.big) {
          ctx.drawImage(img, def.c * 64, def.r * 64, 64, 64, dx, dy, TS, TS);
        } else if (ch === '.') {
          // 草地用两帧纹理交错，避免大片重复
          const alt = ((x * 7 + y * 13) % 5) === 0;
          const d2 = alt ? TILE_DEFS[','] : TILE_DEFS['.'];
          ctx.drawImage(images[d2.sheet], d2.c * 16, d2.r * 16, 16, 16, dx, dy, TS, TS);
        } else {
          ctx.drawImage(img, def.c * 16, def.r * 16, 16, 16, dx, dy, TS, TS);
        }
        if (def.shade) {
          ctx.fillStyle = def.shade;
          ctx.fillRect(dx, dy, TS, TS);
        }
        if (ch === '=') {
          ctx.fillStyle = 'rgba(30,42,48,0.25)';
          ctx.fillRect(dx, dy, TS, 3);
        }
        if (ch === 'w') {
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.fillRect(dx, dy + TS - 2, TS, 2);
        }
        if (scene.indoor && (ch === '=' || ch === 's')) {
          ctx.fillStyle = 'rgba(16,24,30,0.24)';
          ctx.fillRect(dx, dy, TS, TS);
        }
        if (ch === '#') {
          ctx.fillStyle = 'rgba(10,16,20,0.18)';
          ctx.fillRect(dx, dy, TS, 4);
          ctx.fillRect(dx, dy, 2, TS);
          this.drawFacade(ctx, scene, x, y, dx, dy);
        }
        if (ch === 'T' || ch === 't' || ch === 'b') {
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.beginPath();
          ctx.ellipse(dx + TS / 2, dy + TS - 5, TS * 0.36, TS * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (ch === '~') {
          // 水面微光
          const shimmer = 0.04 + Math.sin(this.time * 1.6 + x * 0.7 + y * 0.4) * 0.03;
          ctx.fillStyle = `rgba(160,220,230,${shimmer})`;
          ctx.fillRect(dx, dy + (y % 2 ? 2 : 6), TS, 2);
        }
        this.drawDetail(ctx, dx, dy, ch, x, y);
      }
    }
  }

  drawFacade(ctx, scene, x, y, dx, dy) {
    // 只在朝向街道的墙面开窗/门，让整排墙体读起来像临街建筑
    if (!scene.facade) return;
    const walk = (tx, ty) => {
      const row = scene.map[ty];
      if (!row) return false;
      return '.,fdsSp+=w'.includes(row[tx] || '#');
    };
    const south = walk(x, y + 1);
    const north = walk(x, y - 1);
    if (!south && !north) return;
    const h = ((x * 2654435761) ^ (y * 40503)) >>> 0;
    if (h % 5 === 0) {
      const win = images.tt;
      if (win) ctx.drawImage(win, 4 * 16, 7 * 16, 16, 16, dx + 4, dy + 8, TS - 8, TS - 8);
    } else if (h % 13 === 0) {
      const door = images.tt;
      if (door) ctx.drawImage(door, 1 * 16, 7 * 16, 16, 16, dx + 6, dy + 10, TS - 12, TS - 10);
    } else if (h % 17 === 0) {
      // 雨棚
      ctx.save();
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#8e3630' : '#ded2b4';
        ctx.fillRect(dx + i * (TS / 6), dy + TS - 14, TS / 6 + 1, 12);
      }
      ctx.fillStyle = 'rgba(12,10,8,0.55)';
      ctx.fillRect(dx, dy + TS - 3, TS, 3);
      ctx.restore();
    }
  }

  drawDetail(ctx, dx, dy, ch, x, y) {
    const h = ((x * 73856093) ^ (y * 19349663) ^ (x * y * 83492791)) >>> 0;
    if (ch === '.' || ch === ',' || ch === 'f') {
      ctx.strokeStyle = 'rgba(28,66,34,0.5)';
      ctx.lineWidth = 2;
      const n = 2 + (h % 3);
      for (let i = 0; i < n; i++) {
        const bx = dx + 4 + ((h >> (i * 3)) % 38);
        const by = dy + 6 + ((h >> (i * 2 + 1)) % 36);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 2, by - 5);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 3, by - 4);
        ctx.stroke();
      }
      if (h % 11 === 0) {
        ctx.fillStyle = 'rgba(232,226,180,0.85)';
        ctx.fillRect(dx + (h % 34) + 6, dy + (h >> 4) % 34 + 6, 3, 3);
      }
      if (h % 17 === 0) {
        ctx.fillStyle = 'rgba(20,48,26,0.18)';
        ctx.fillRect(dx + 4, dy + 4, TS - 8, TS - 8);
      }
      return;
    }
    if (ch === 'd') {
      ctx.fillStyle = 'rgba(120,86,54,0.55)';
      for (let i = 0; i < 2; i++) {
        const px = dx + 6 + ((h >> (i * 4)) % 34);
        const py = dy + 8 + ((h >> (i * 3)) % 30);
        ctx.fillRect(px, py, 3, 2);
      }
      if (h % 7 === 0) {
        ctx.strokeStyle = 'rgba(88,104,60,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dx + 12, dy + 30); ctx.lineTo(dx + 10, dy + 24);
        ctx.moveTo(dx + 12, dy + 30); ctx.lineTo(dx + 16, dy + 25);
        ctx.stroke();
      }
      return;
    }
    if (ch === 'S') {
      ctx.fillStyle = 'rgba(196,172,128,0.5)';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(dx + 5 + ((h >> (i * 5)) % 36), dy + 5 + ((h >> (i * 2)) % 36), 2, 2);
      }
      return;
    }
    if (ch === 's' || ch === '=') {
      if (h % 9 === 0) {
        ctx.strokeStyle = 'rgba(32,44,50,0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const ox = dx + 8 + (h % 24), oy = dy + 8 + ((h >> 3) % 24);
        ctx.moveTo(ox, oy); ctx.lineTo(ox + 8, oy + 5); ctx.lineTo(ox + 3, oy + 11);
        ctx.stroke();
      }
      if (h % 23 === 0) {
        ctx.fillStyle = 'rgba(60,92,64,0.18)';
        ctx.fillRect(dx + 2, dy + TS - 8, 10, 6);
      }
    }
  }

  drawFence(ctx, dx, dy) {
    ctx.fillStyle = '#5b3a2a';
    ctx.fillRect(dx + 4, dy + 12, TS - 8, 8);
    ctx.fillRect(dx + 4, dy + 26, TS - 8, 8);
    ctx.fillStyle = '#7a5138';
    ctx.fillRect(dx + 6, dy + 12, TS - 12, 3);
    ctx.fillRect(dx + 6, dy + 26, TS - 12, 3);
    ctx.fillStyle = '#3b241a';
    ctx.fillRect(dx + 10, dy + 8, 6, TS - 14);
    ctx.fillRect(dx + TS - 16, dy + 8, 6, TS - 14);
  }

  drawAmbientLights(scene, ctx) {
    const light = scene.ambient?.light || 'dim';
    const glow = light === 'warm' ? 'rgba(255,196,92,' : 'rgba(120,210,220,';
    for (const o of scene.objects) {
      if (o.kind !== 'lamp') continue;
      const cx = o.x * TS + TS / 2, cy = o.y * TS + TS / 2;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 120);
      g.addColorStop(0, glow + '0.22)');
      g.addColorStop(1, glow + '0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 120, cy - 120, 240, 240);
    }
  }

  drawRugs(scene, ctx) {
    for (const r of scene.rugs || []) {
      const x = r.x * TS, y = r.y * TS, w = r.w * TS, h = r.h * TS;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + 3, y + 5, w, h);
      ctx.fillStyle = '#5a2b2b';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#c9a227';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
      ctx.strokeStyle = 'rgba(201,162,39,0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 14, y + 14, w - 28, h - 28);
      ctx.fillStyle = 'rgba(201,162,39,0.10)';
      for (let i = 0; i < w; i += 18) ctx.fillRect(x + i, y + 6, 2, h - 12);
      ctx.restore();
    }
  }

  drawEntities(scene, ctx) {
    const list = [];
    for (const d of scene.decor || []) {
      list.push({ y: d.y + 0.55, draw: () => this.drawDecor(d, ctx) });
    }
    for (const o of scene.objects) list.push({ y: o.y + 0.6, draw: () => this.drawObject(scene, o, ctx) });
    for (const n of scene.npcs) {
      if (!this.game.checkCond(n.cond)) continue;
      list.push({ y: n.y + 0.7, draw: () => this.drawNpc(n, ctx) });
    }
    const st = this.game.state;
    list.push({ y: st.y + 0.7, draw: () => this.drawPlayer(ctx) });
    list.sort((a, b) => a.y - b.y);

    const target = this.game.targetInteraction();
    if (target) this.drawHighlight(target, ctx);

    for (const item of list) item.draw();
  }

  drawPlayer(ctx) {
    const st = this.game.state;
    const frame = this.walk > 0.35 ? Math.floor(this.time * 9) % 3 : 1;
    this.drawCharacter(ctx, 'player', st.dir, frame, st.x, st.y, this.walk);
  }

  drawNpc(npc, ctx) {
    const bob = Math.sin(this.time * 1.8 + npc.x) * 1.2;
    const frame = Math.floor(this.time * 2 + npc.x) % 3 === 0 ? 1 : 1;
    this.drawCharacter(ctx, npc.npc, npc.dir || 'down', frame, npc.x, npc.y, 0, bob);
    const marker = this.markerFor(npc.npc);
    if (marker) this.drawMarker(ctx, npc.x * TS + TS / 2, npc.y * TS - 4, marker);
  }

  drawCharacter(ctx, who, dir, frame, tx, ty, walk, bob = 0) {
    const x = tx * TS, y = ty * TS + (walk > 0.2 ? -Math.abs(Math.sin(this.time * 10)) * 2 : 0) + bob;
    const def = CHAR_BASES[who] || CHAR_BASES.player;
    ctx.save();
    ctx.globalAlpha = def.ghost ? 0.6 : 1;
    // 影子
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x + TS / 2, y + TS - 5, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const c = this.char(who, dir, frame);
    if (c) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(c, 0, 0, 16, 16, x, y - 4, TS, TS);
    }
    ctx.restore();
  }

  markerFor(npcId) {
    const qs = this.game.state.quests;
    for (const q of Object.values(QUESTS)) {
      const st = qs[q.id]?.status;
      if (q.deliver === npcId && st === 'return') return '?';
    }
    for (const q of Object.values(QUESTS)) {
      const st = qs[q.id]?.status;
      if (q.giver !== npcId) continue;
      if (!st) {
        if (q.ch === this.game.state.chapter) return '!';
      } else if (st === 'active') return '…';
    }
    return null;
  }

  drawMarker(ctx, cx, cy, kind) {
    const colors = { '!': ['#e9c25a', '#2a2010'], '?': ['#5fd0c6', '#0c2422'], '…': ['#b9c7cc', '#151d20'] };
    const [bg, fg] = colors[kind] || colors['!'];
    const bob = Math.sin(this.time * 3 + cx) * 3;
    const y = cy + bob;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    this.roundRect(ctx, cx - 11, y - 24, 22, 24, 5);
    ctx.fill();
    ctx.fillStyle = bg;
    this.roundRect(ctx, cx - 10, y - 26, 20, 22, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 4, y - 4); ctx.lineTo(cx + 4, y - 4); ctx.lineTo(cx, y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = '700 15px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kind, cx, y - 14);
    ctx.restore();
  }

  drawObject(scene, o, ctx) {
    const x = o.x * TS, y = o.y * TS;
    switch (o.kind) {
      case 'counter': return this.drawCounter(ctx, x, y);
      case 'mailbox': return this.drawMailbox(ctx, x, y, o);
      case 'crate': return this.drawProp(ctx, 'crate', x, y);
      case 'barrel': return this.drawProp(ctx, 'barrel', x, y);
      case 'chest': return this.drawChest(ctx, x, y, o);
      case 'item': return this.drawPickup(ctx, x, y, o);
      case 'sign': return this.drawSign(ctx, x, y);
      case 'lore': return this.drawLore(ctx, x, y);
      case 'lamp': return this.drawLamp(ctx, x, y);
      case 'stall': return this.drawStall(ctx, x, y);
      case 'boat': return this.drawBoat(ctx, x, y);
      case 'manhole': return this.drawManhole(ctx, x, y);
      case 'lens': return this.drawLens(ctx, x, y);
      default: return null;
    }
  }

  drawDecor(d, ctx) {
    const x = d.x * TS, y = d.y * TS;
    if (d.kind === 'tree') {
      const sway = Math.sin(this.time * 0.7 + d.x * 0.9) * 1.5;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath(); ctx.ellipse(x + TS / 2, y + TS - 4, TS * 0.34, TS * 0.12, 0, 0, Math.PI * 2); ctx.fill();
      const c = this.prop(d.v === 0 ? 'tree_green' : d.v === 1 ? 'tree_orange' : 'tree_green');
      if (c) {
        ctx.translate(sway, 0);
        ctx.drawImage(c, 0, 0, 16, 16, x - TS * 0.3, y - TS * 0.6, TS * 1.6, TS * 1.6);
      }
      ctx.restore();
      return;
    }
    if (d.kind === 'bush') {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + TS / 2, y + TS - 6, TS * 0.3, TS * 0.1, 0, 0, Math.PI * 2); ctx.fill();
      const c = this.prop('bush');
      if (c) ctx.drawImage(c, 0, 0, 16, 16, x, y, TS, TS);
      ctx.restore();
      return;
    }
    // 小花/草簇
    if (d.kind === 'flower') {
      ctx.save();
      const ox = x + 10 + ((d.v * 7 + d.x * 5) % 22);
      const oy = y + 18 + ((d.v * 11 + d.y * 3) % 18);
      ctx.strokeStyle = 'rgba(40,84,48,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ox, oy + 8); ctx.lineTo(ox, oy); ctx.stroke();
      ctx.fillStyle = d.v === 0 ? '#e8e2a8' : d.v === 1 ? '#e8b06a' : '#d8d8e8';
      ctx.fillRect(ox - 3, oy - 2, 6, 5);
      ctx.fillStyle = '#f0ead0'; ctx.fillRect(ox - 1, oy, 2, 2);
      ctx.restore();
    }
  }

  drawProp(ctx, name, x, y) {
    const c = this.prop(name);
    if (!c) return;
    const scale = { crate: 1.45, barrel: 1.35, chest: 1.4, mailbox: 1.25, sign: 1.2, vase: 1.3, counter: 1.45 }[name] || 1.2;
    const w = TS * scale;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(x + TS / 2, y + TS - 6, w * 0.3, w * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(c, 0, 0, 16, 16, x + (TS - w) / 2, y + TS - w + 2, w, w);
    ctx.restore();
  }

  drawCounter(ctx, x, y) {
    ctx.save();
    ctx.fillStyle = '#20140d';
    this.roundRect(ctx, x - 1, y + 8, TS + 2, TS - 4, 4); ctx.fill();
    ctx.fillStyle = '#5a3620';
    this.roundRect(ctx, x, y + 12, TS, TS - 10, 3); ctx.fill();
    ctx.fillStyle = '#7a4c2c';
    ctx.fillRect(x + 3, y + 14, TS - 6, 6);
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(x + 3, y + 12, TS - 6, 3);
    ctx.fillStyle = '#3a2417';
    ctx.fillRect(x + 6, y + 26, TS - 12, TS - 30);
    ctx.restore();
  }

  drawMailbox(ctx, x, y, o) {
    const used = this.game.state.flags.yard_mailbox_used;
    this.drawProp(ctx, 'mailbox', x, y - 2);
    ctx.save();
    // 红色小旗
    ctx.fillStyle = used ? '#6d4a30' : '#c0392b';
    ctx.fillRect(x + 30, y + 8, 6, 18);
    ctx.fillRect(x + 30, y + 8, 16, 7);
    if (!used) {
      const g = ctx.createRadialGradient(x + TS / 2, y + TS / 2, 4, x + TS / 2, y + TS / 2, 50);
      g.addColorStop(0, 'rgba(233,194,90,0.28)');
      g.addColorStop(1, 'rgba(233,194,90,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 30, y - 30, TS + 60, TS + 60);
    }
    ctx.restore();
  }

  drawChest(ctx, x, y, o) {
    const opened = this.game.state.world.chests.includes(o.id);
    this.drawProp(ctx, 'chest', x, y);
    if (!opened) {
      ctx.save();
      const g = ctx.createRadialGradient(x + TS / 2, y + TS / 2, 2, x + TS / 2, y + TS / 2, 40);
      g.addColorStop(0, 'rgba(233,194,90,0.35)');
      g.addColorStop(1, 'rgba(233,194,90,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 40, y - 40, TS + 80, TS + 80);
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(5,8,10,0.5)';
      ctx.fillRect(x + 8, y + 16, TS - 16, 18);
      ctx.restore();
    }
  }

  drawPickup(ctx, x, y, o) {
    const taken = this.game.state.world.taken.includes(o.id);
    if (taken) return;
    ctx.save();
    const pulse = 0.6 + Math.sin(this.time * 3 + x) * 0.4;
    const g = ctx.createRadialGradient(x + TS / 2, y + TS / 2, 2, x + TS / 2, y + TS / 2, 42);
    g.addColorStop(0, `rgba(120,220,210,${0.3 * pulse + 0.1})`);
    g.addColorStop(1, 'rgba(120,220,210,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 42, y - 42, TS + 84, TS + 84);
    // 一个小纸卷
    ctx.translate(x + TS / 2, y + TS / 2 + Math.sin(this.time * 2 + x) * 3);
    ctx.fillStyle = '#e6dcc3';
    this.roundRect(ctx, -10, -8, 20, 16, 3); ctx.fill();
    ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(6, -2); ctx.moveTo(-6, 3); ctx.lineTo(4, 3); ctx.stroke();
    ctx.restore();
  }

  drawSign(ctx, x, y) {
    this.drawProp(ctx, 'sign', x, y);
  }

  drawLore(ctx, x, y) {
    ctx.save();
    ctx.translate(x + TS / 2, y + TS / 2);
    const bob = Math.sin(this.time * 1.5 + x * 0.3) * 2;
    ctx.translate(0, bob);
    ctx.fillStyle = '#d8cdb2';
    this.roundRect(ctx, -13, -12, 26, 24, 2); ctx.fill();
    ctx.fillStyle = '#a89a7c';
    this.roundRect(ctx, -13, -12, 8, 24, 2); ctx.fill();
    ctx.strokeStyle = '#6b5f48'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(-1, -6 + i * 6); ctx.lineTo(9, -6 + i * 6); ctx.stroke();
    }
    ctx.restore();
  }

  drawLamp(ctx, x, y) {
    const cx = x + TS / 2;
    ctx.save();
    ctx.fillStyle = '#1c2226';
    ctx.fillRect(cx - 3, y + 10, 6, TS - 12);
    ctx.fillStyle = '#2c363c';
    ctx.fillRect(cx - 9, y + 6, 18, 8);
    ctx.fillStyle = '#e9c25a';
    ctx.beginPath(); ctx.arc(cx, y + 9, 5, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(cx, y + 9, 2, cx, y + 9, 55);
    g.addColorStop(0, 'rgba(255,214,128,0.5)');
    g.addColorStop(1, 'rgba(255,214,128,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 55, y - 46, 110, 110);
    ctx.restore();
  }

  drawStall(ctx, x, y) {
    const w = TS * 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + TS + 6, w * 0.46, 9, 0, 0, Math.PI * 2); ctx.fill();
    // 支柱
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(x + 6, y + 6, 5, TS + 8);
    ctx.fillRect(x + w - 11, y + 6, 5, TS + 8);
    // 雨棚
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? '#8e3a34' : '#ded2b4';
      ctx.fillRect(x - 2 + i * (w / 10), y - 14, w / 10 + 1, 24);
    }
    ctx.fillStyle = 'rgba(20,14,10,0.35)';
    ctx.fillRect(x - 2, y + 8, w + 4, 3);
    // 台面
    ctx.fillStyle = '#20140d';
    ctx.fillRect(x + 2, y + TS - 16, w - 4, 20);
    ctx.fillStyle = '#7a4c2c';
    ctx.fillRect(x + 5, y + TS - 14, w - 10, 7);
    ctx.fillStyle = '#5a3620';
    ctx.fillRect(x + 5, y + TS - 6, w - 10, 8);
    // 货物
    ctx.fillStyle = '#c9a227'; ctx.fillRect(x + 12, y + TS - 22, 14, 8);
    ctx.fillStyle = '#5fa8a0'; ctx.fillRect(x + 32, y + TS - 22, 12, 8);
    ctx.fillStyle = '#b4552f'; ctx.fillRect(x + 50, y + TS - 22, 10, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(x + 12, y + TS - 22, 14, 2);
    ctx.restore();
  }

  drawBoat(ctx, x, y) {
    const img = images.ship;
    ctx.save();
    const bob = Math.sin(this.time * 0.9) * 4;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x + TS / 2 + 10, y + TS + 4, 60, 12, 0, 0, Math.PI * 2); ctx.fill();
    if (img) {
      const w = 66 * 1.05, h = 113 * 1.05;
      ctx.drawImage(img, x + TS / 2 - w / 2 + 8, y + TS - h + 20 + bob, w, h);
    }
    ctx.restore();
  }

  drawManhole(ctx, x, y) {
    ctx.save();
    const cx = x + TS / 2, cy = y + TS / 2;
    ctx.fillStyle = '#2a3338';
    ctx.beginPath(); ctx.ellipse(cx, cy, 20, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#55666e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy, 20, 17, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#38464c'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(cx + i * 8, cy - 12); ctx.lineTo(cx + i * 8, cy + 12); ctx.stroke();
    }
    ctx.restore();
  }

  drawLens(ctx, x, y) {
    const cx = x + TS / 2, cy = y + TS / 2;
    ctx.save();
    const pulse = 0.5 + Math.sin(this.time * 2) * 0.5;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 90);
    g.addColorStop(0, `rgba(140,240,255,${0.45 + pulse * 0.2})`);
    g.addColorStop(1, 'rgba(90,200,220,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 90, cy - 90, 180, 180);
    ctx.fillStyle = '#bfefff';
    ctx.beginPath(); ctx.arc(cx, cy, 10 + pulse * 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(220,250,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 20 + pulse * 5, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + this.time * 0.4;
      ctx.strokeStyle = `rgba(190,240,255,${0.3 + pulse * 0.3})`;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
      ctx.lineTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawHighlight(target, ctx) {
    const x = target.x * TS, y = target.y * TS;
    const pulse = 0.5 + Math.sin(this.time * 4) * 0.5;
    ctx.save();
    ctx.strokeStyle = `rgba(233,194,90,${0.35 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    this.roundRect(ctx, x + 3, y + 3, TS - 6, TS - 6, 8);
    ctx.stroke();
    ctx.restore();
  }

  drawWeather(scene, ctx) {
    const fog = scene.ambient?.fog ?? 0.4;
    if (fog < 0.5) return;
    ctx.save();
    const viewW = PX_W / (this.zoom || 1);
    const viewH = PX_H / (this.zoom || 1);
    for (let i = 0; i < 10; i++) {
      const px = ((i * 137 + this.time * (8 + i * 2)) % (viewW + 200)) - 100 + this.cam.x * 0.3;
      const py = (i * 71 + Math.sin(this.time * 0.5 + i) * 40 + this.cam.y * 0.2) % (viewH + 100) - 50;
      const r = 60 + (i % 3) * 30;
      const g = ctx.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, `rgba(210,228,232,${0.045 + fog * 0.03})`);
      g.addColorStop(1, 'rgba(210,228,232,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  drawGrade(scene, ctx) {
    const light = scene.ambient?.light || 'dim';
    const colors = {
      warm: 'rgba(64,38,10,0.16)',
      cold: 'rgba(8,26,34,0.24)',
      dim: 'rgba(4,10,14,0.30)',
    };
    ctx.fillStyle = colors[light] || colors.dim;
    ctx.fillRect(0, 0, PX_W, PX_H);
    if (scene.indoor) {
      const f = scene.ambient?.fog ?? 0.35;
      ctx.fillStyle = `rgba(6,10,14,${(0.1 + f * 0.2).toFixed(3)})`;
      ctx.fillRect(0, 0, PX_W, PX_H);
    }
    if (scene.dark) {
      ctx.fillStyle = 'rgba(3,7,10,0.34)';
      ctx.fillRect(0, 0, PX_W, PX_H);
    }
  }

  drawFog(scene, ctx) {
    const fog = scene.ambient?.fog ?? 0.4;
    if (fog <= 0.02) return;
    const t = this.time;
    ctx.save();
    const viewW = PX_W / (this.zoom || 1);
    const viewH = PX_H / (this.zoom || 1);
    for (let i = 0; i < 7; i++) {
      const speed = 0.02 + i * 0.004;
      const px = ((i * 211 + t * 26 * (1 + i * 0.2)) % (viewW + 400)) - 200;
      const py = (i * 149 + Math.sin(t * 0.3 + i * 1.7) * 90) % (viewH + 200) - 100;
      const r = 220 + (i % 3) * 90;
      const g = ctx.createRadialGradient(px, py, 30, px, py, r);
      g.addColorStop(0, `rgba(188,208,212,${0.06 * fog + 0.02})`);
      g.addColorStop(1, 'rgba(188,208,212,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  drawVignette(ctx) {
    const g = ctx.createRadialGradient(PX_W / 2, PX_H / 2, PX_H * 0.35, PX_W / 2, PX_H / 2, PX_H * 0.85);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, PX_W, PX_H);
  }

  roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}
