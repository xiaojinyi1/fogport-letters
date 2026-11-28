// Canvas 世界渲染：地形、物件、角色、雾与灯光。
import { images, TILE_DEFS, CHAR_BASES, SPRITES, charCanvas, spriteCanvas, enemyCanvas, TILE, SCALE, PX_W, PX_H } from './assets.js';
import { QUESTS, ENCOUNTERS } from './data.js';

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
    this.enemySprites = new Map();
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
    const reduce = this.game.settings?.reduceMotion;
    // 室内以 2 倍像素缩放整幅地图（32px/格），不滚动；室外 3 倍跟随。
    const zoom = scene.indoor ? (TILE * 2) / TS : 1;
    this.zoom = zoom;
    const viewW = PX_W / zoom;
    const viewH = PX_H / zoom;
    const mapW = scene.map[0].length * TS;
    const mapH = scene.map.length * TS;
    const maxX = mapW - viewW;
    const maxY = mapH - viewH;
    const px = Number.isFinite(st.px) ? st.px : st.x + 0.5;
    const py = Number.isFinite(st.py) ? st.py : st.y + 0.5;
    const vx = this.game.vel?.x || 0;
    const vy = this.game.vel?.y || 0;
    const lead = reduce ? 0 : 0.42;
    const lookX = Math.max(-1, Math.min(1, vx / 4.6)) * lead;
    const lookY = Math.max(-1, Math.min(1, vy / 4.6)) * lead;
    const targetX = maxX > 0 ? Math.max(0, Math.min(maxX, (px + lookX) * TS - viewW / 2)) : maxX / 2;
    const targetY = maxY > 0 ? Math.max(0, Math.min(maxY, (py + lookY) * TS - viewH / 2)) : maxY / 2;
    if (!this.camReady || this.camScene !== scene.id) {
      this.cam.x = targetX; this.cam.y = targetY;
      this.camReady = true; this.camScene = scene.id;
      this.dist = 0; this.walkAmt = 0;
    }
    const k = 1 - Math.exp(-dt * 9);
    this.cam.x += (targetX - this.cam.x) * k;
    this.cam.y += (targetY - this.cam.y) * k;

    // 行走距离驱动动画帧，不用秒表，速度变化时脚步不会打滑
    const moved = Math.hypot(px - (this.lastPx ?? px), py - (this.lastPy ?? py));
    this.lastPx = px; this.lastPy = py;
    this.dist = (this.dist || 0) + Math.min(moved, 0.5);
    this.walkAmt = Math.min(1, this.walkAmt + (st.moving ? dt * 10 : -dt * 6));
    if (this.walkAmt < 0) this.walkAmt = 0;

    // 脚步扬尘：室外每走半格留下一点尘土，强化地面接触感
    this.dust = this.dust || [];
    this.dustAcc = (this.dustAcc || 0) + moved;
    if (!scene.indoor && moved > 0.001 && this.dustAcc > 0.5) {
      this.dustAcc = 0;
      this.dust.push({ x: px + (Math.random() - 0.5) * 0.3, y: py + 0.28, t: 0, r: 3 + Math.random() * 3 });
      if (this.dust.length > 24) this.dust.shift();
    }

    ctx.fillStyle = '#0a1013';
    ctx.fillRect(0, 0, PX_W, PX_H);
    ctx.save();
    ctx.scale(zoom, zoom);
    ctx.translate(-Math.round(this.cam.x), -Math.round(this.cam.y));

    this.drawTiles(scene, ctx);
    this.drawBorderHedge(scene, ctx);
    this.drawRugs(scene, ctx);
    this.drawDepth(scene, ctx);
    this.drawAmbientLights(scene, ctx);
    this.drawEntities(scene, ctx);
    this.drawParticles(scene, ctx);
    ctx.restore();

    this.drawGrade(scene, ctx);
    this.drawFrameGrass(scene, ctx);
    this.drawFog(scene, ctx);
    this.drawVignette(ctx);
  }

  // 画面下缘的近景草叶：静止时也有一层“镜头前”的纵深
  drawFrameGrass(scene, ctx) {
    if (scene.indoor || this.game.settings?.reduceMotion) return;
    const bottom = scene.map[scene.map.length - 1] || '';
    let soft = 0;
    for (const ch of bottom) if ('.,fdS'.includes(ch)) soft++;
    if (soft < bottom.length * 0.5) return;
    const n = 26;
    const shift = (this.cam.x * 0.16) % 140;
    for (let i = 0; i < n; i++) {
      const h = ((i * 2654435761) >>> 0) % 1000 / 1000;
      const x = ((i / n) * (PX_W + 200) - 100 - shift + PX_W) % (PX_W + 200) - 100;
      const base = 14 + h * 26;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(14,34,20,0.6)' : 'rgba(20,46,26,0.45)';
      for (let k = 0; k < 3; k++) {
        const hgt = base * (0.6 + 0.25 * k) + h * 6;
        const lean = (h - 0.5) * 14 + k * 4 - 4;
        ctx.beginPath();
        ctx.moveTo(x + k * 3 - 1, PX_H + 2);
        ctx.quadraticCurveTo(x + k * 3 + lean * 0.3, PX_H - hgt * 0.55, x + k * 3 + lean, PX_H - hgt);
        ctx.quadraticCurveTo(x + k * 3 + lean * 0.2, PX_H - hgt * 0.5, x + k * 3 + 1, PX_H + 2);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  isWalkChar(ch) { return WALK_TILES.has(ch); }

  // 墙面高度感：沿街墙面朝地面投一层渐隐阴影，并在墙顶压一道高光
  drawDepth(scene, ctx) {
    const zoom = this.zoom || 1;
    const x0 = Math.max(0, Math.floor(this.cam.x / TS) - 1);
    const y0 = Math.max(0, Math.floor(this.cam.y / TS) - 1);
    const x1 = Math.min(scene.map[0].length - 1, Math.ceil((this.cam.x + PX_W / zoom) / TS) + 1);
    const y1 = Math.min(scene.map.length - 1, Math.ceil((this.cam.y + PX_H / zoom) / TS) + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const ch = scene.map[y][x];
        if (ch !== '#' && ch !== 'B' && ch !== 'W' && ch !== 'G') continue;
        const dx = x * TS, dy = y * TS;
        const below = scene.map[y + 1]?.[x] || '#';
        if (this.isWalkChar(below)) {
          const g = ctx.createLinearGradient(0, dy + TS, 0, dy + TS + 20);
          g.addColorStop(0, 'rgba(4,8,11,0.55)');
          g.addColorStop(1, 'rgba(4,8,11,0)');
          ctx.fillStyle = g;
          ctx.fillRect(dx, dy + TS, TS, 20);
          const g2 = ctx.createLinearGradient(0, dy + TS - 8, 0, dy + TS);
          g2.addColorStop(0, 'rgba(0,0,0,0)');
          g2.addColorStop(1, 'rgba(0,0,0,0.4)');
          ctx.fillStyle = g2;
          ctx.fillRect(dx, dy + TS - 8, TS, 8);
        }
        ctx.fillStyle = 'rgba(255,240,210,0.05)';
        ctx.fillRect(dx, dy, TS, 3);
      }
    }
  }

  // 水岸浪花：水格若挨着可行走面，在交界处画动态白沫
  drawFoam(scene, x, y, ctx) {
    const dx = x * TS, dy = y * TS;
    const sides = [];
    if (this.isWalkChar(scene.map[y - 1]?.[x] || '~')) sides.push([0, -1]);
    if (this.isWalkChar(scene.map[y + 1]?.[x] || '~')) sides.push([0, 1]);
    if (this.isWalkChar(scene.map[y]?.[x - 1] || '~')) sides.push([-1, 0]);
    if (this.isWalkChar(scene.map[y]?.[x + 1] || '~')) sides.push([1, 0]);
    if (!sides.length) return;
    const t = this.time * 1.4 + x * 0.6 + y * 0.9;
    const a = 0.18 + Math.sin(t) * 0.1;
    ctx.fillStyle = `rgba(214,240,240,${a.toFixed(3)})`;
    for (const [sx, sy] of sides) {
      if (sy === -1) ctx.fillRect(dx, dy + 1, TS, 5);
      else if (sy === 1) ctx.fillRect(dx, dy + TS - 6, TS, 5);
      else if (sx === -1) ctx.fillRect(dx + 1, dy, 5, TS);
      else ctx.fillRect(dx + TS - 6, dy, 5, TS);
    }
  }

  // 海水用程序化波纹，避免 64px 图集缩放发虚
  drawWater(ctx, dx, dy, x, y) {
    const t = this.time;
    ctx.fillStyle = '#2c5560';
    ctx.fillRect(dx, dy, TS, TS);
    const depth = 1 - (y / 24);
    ctx.fillStyle = `rgba(16,34,42,${(0.10 + depth * 0.16).toFixed(3)})`;
    ctx.fillRect(dx, dy, TS, TS);
    for (let i = 0; i < 3; i++) {
      const wy = dy + 10 + i * 14 + Math.sin(t * 1.1 + x * 0.7 + y * 0.45 + i) * 3;
      const wx = dx + ((t * 8 + i * 17 + x * 5) % TS);
      ctx.fillStyle = 'rgba(176,214,214,0.16)';
      ctx.fillRect((wx + dx) % (dx + TS), wy, 16, 2);
      ctx.fillStyle = 'rgba(120,170,176,0.12)';
      ctx.fillRect(dx + ((wx + 22) % TS), wy + 5, 10, 2);
    }
  }

  drawParticles(scene, ctx) {
    if (this.game.settings?.reduceMotion) { this.dust = []; return; }
    if (this.dust && this.dust.length) {
      ctx.save();
      for (const d of this.dust) {
        d.t += 0.016;
        const a = Math.max(0, 0.28 - d.t * 0.5);
        if (a <= 0) continue;
        ctx.fillStyle = `rgba(158,140,104,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(d.x * TS, d.y * TS, d.r + d.t * 9, (d.r + d.t * 9) * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      this.dust = this.dust.filter((d) => d.t < 0.6);
      ctx.restore();
    }
    if (this.partsScene !== scene.id) {
      this.partsScene = scene.id;
      this.parts = [];
      const n = scene.indoor ? 34 : 54;
      for (let i = 0; i < n; i++) {
        this.parts.push({
          x: Math.random() * PX_W, y: Math.random() * PX_H,
          r: scene.indoor ? 0.6 + Math.random() * 1.3 : 1 + Math.random() * 2,
          vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.2) * 10,
          a: 0.1 + Math.random() * 0.25,
        });
      }
    }
    ctx.save();
    const zoom = this.zoom || 1;
    const viewW = PX_W / zoom, viewH = PX_H / zoom;
    const cx = this.cam.x, cy = this.cam.y;
    for (const p of this.parts) {
      p.x += p.vx * 0.016; p.y += p.vy * 0.016;
      if (p.y > viewH + 20) { p.y = -20; p.x = Math.random() * viewW; }
      if (p.x < -20) p.x = viewW + 20;
      if (p.x > viewW + 20) p.x = -20;
      if (p.y < -20) p.y = viewH + 20;
      const wobble = Math.sin(this.time * 0.8 + p.r * 10) * 3;
      ctx.fillStyle = scene.indoor
        ? `rgba(236,224,196,${(p.a * 0.55).toFixed(3)})`
        : `rgba(206,228,230,${p.a.toFixed(3)})`;
      if (scene.indoor) ctx.fillRect(cx + p.x + wobble, cy + p.y, p.r, p.r);
      else ctx.fillRect(cx + p.x + wobble, cy + p.y, p.r * 0.7, p.r * 2.4);
    }
    ctx.restore();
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
        if (def.proc) {
          this.drawFloor(ctx, dx, dy, def.proc, x, y);
          continue;
        }
        if (ch === '~') {
          this.drawWater(ctx, dx, dy, x, y);
          this.drawFoam(scene, x, y, ctx);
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
          // 水面微光 + 岸边浪花
          const shimmer = 0.04 + Math.sin(this.time * 1.6 + x * 0.7 + y * 0.4) * 0.03;
          ctx.fillStyle = `rgba(160,220,230,${shimmer})`;
          ctx.fillRect(dx, dy + (y % 2 ? 2 : 6), TS, 2);
          this.drawFoam(scene, x, y, ctx);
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
        ctx.fillStyle = 'rgba(20,48,26,0.16)';
        for (let i = 0; i < 3; i++) {
          const ex = dx + 10 + ((h >> (i * 4)) % (TS - 20));
          const ey = dy + 12 + ((h >> (i * 5)) % (TS - 22));
          ctx.beginPath();
          ctx.ellipse(ex, ey, 10 + (i * 3), 7 + (i * 2), 0.4 * i, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }
    if (ch === 'd') {
      // 与草地相接处生出一圈杂草，弱化硬边
      const scene = this.game.scene();
      if (scene) {
        const grassAt = (tx, ty) => '.,f'.includes((scene.map[ty] || '')[tx] || '#');
        const sides = [];
        if (grassAt(x, y - 1)) sides.push([0, -1]);
        if (grassAt(x, y + 1)) sides.push([0, 1]);
        if (grassAt(x - 1, y)) sides.push([-1, 0]);
        if (grassAt(x + 1, y)) sides.push([1, 0]);
        ctx.strokeStyle = 'rgba(34,74,40,0.5)';
        ctx.lineWidth = 2;
        for (const [sx, sy] of sides) {
          const count = 3 + (h % 3);
          for (let i = 0; i < count; i++) {
            const u = 5 + ((h >> (i * 3)) % (TS - 12));
            const bx = sx === -1 ? dx + 3 + (i % 2) * 2 : sx === 1 ? dx + TS - 3 - (i % 2) * 2 : dx + u;
            const by = sy === -1 ? dy + 3 + (i % 2) * 2 : sy === 1 ? dy + TS - 3 - (i % 2) * 2 : dy + u;
            const len = 3 + ((h >> (i * 5)) % 4);
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + (sy ? (i % 2 ? -3 : 2) : 3), by + (sy ? (i % 2 ? -2 : 0) : 0) - len);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + (sy ? (i % 2 ? 2 : -3) : -2), by + (sy ? (i % 2 ? -1 : 0) : 0) - len + 1);
            ctx.stroke();
          }
        }
      }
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

  drawBorderHedge(scene, ctx) {
    const h = scene.map.length, w = scene.map[0].length;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (scene.map[y][x] !== 'x') continue;
        this.drawHedge(ctx, x * TS, y * TS, x, y);
      }
    }
  }

  drawHedge(ctx, dx, dy, tx, ty) {
    const h = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
    const dark = h % 3 === 0;
    ctx.fillStyle = dark ? '#1e3a22' : '#264a28';
    ctx.beginPath();
    ctx.ellipse(dx + TS / 2, dy + TS * 0.62, TS * 0.52, TS * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark ? '#2c5230' : '#356038';
    ctx.beginPath();
    ctx.ellipse(dx + TS / 2, dy + TS * 0.5, TS * 0.44, TS * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,190,120,0.18)';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(dx + 8 + ((h >> (i * 4)) % (TS - 16)), dy + TS * 0.4 + (i % 2) * 6, 3, 3);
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
    const tallKinds = new Set(['stall', 'boat', 'counter', 'lamp', 'crate', 'barrel', 'chest', 'mailbox', 'sign', 'lens']);
    for (const d of scene.decor || []) {
      list.push({ y: d.y + 0.62, x: d.x + 0.5, tall: d.kind === 'tree', draw: () => this.drawDecor(d, ctx) });
    }
    for (const o of scene.objects) {
      list.push({
        y: o.y + 0.66, x: o.x + 0.5, tall: tallKinds.has(o.kind),
        draw: () => this.drawObject(scene, o, ctx),
      });
    }
    for (const p of this.game.activeEncounters()) {
      list.push({ y: p.y + 0.55, x: p.x + 0.5, tall: true, draw: () => this.drawEncounter(p, ctx) });
    }
    for (const n of scene.npcs) {
      if (!this.game.checkCond(n.cond)) continue;
      list.push({ y: n.y + 0.7, x: n.x + 0.5, draw: () => this.drawNpc(n, ctx) });
    }
    const st = this.game.state;
    const ppx = Number.isFinite(st.px) ? st.px : st.x + 0.5;
    const ppy = Number.isFinite(st.py) ? st.py : st.y + 0.5;
    list.push({ y: ppy + 0.02, x: ppx, draw: () => this.drawPlayer(ctx) });
    list.sort((a, b) => a.y - b.y);

    const target = this.game.targetInteraction();
    if (target) this.drawHighlight(target, ctx);

    for (const item of list) {
      // 前景高物挡住玩家时自动半透明，保证角色始终可读
      const occludes = item.tall && item.y > ppy + 0.35 && item.y - ppy < 2.2 && Math.abs(item.x - ppx) < 0.95;
      if (occludes) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        item.draw();
        ctx.restore();
      } else {
        item.draw();
      }
    }
    this.drawForeground(scene, ctx);
  }

  drawForeground(scene, ctx) {
    if (this.game.settings?.reduceMotion) return;
    // 近景雾带与画面下缘的暗角，制造镜头前有空气的层次
    const zoom = this.zoom || 1;
    const viewW = PX_W / zoom, viewH = PX_H / zoom;
    const t = this.time;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const y = viewH * (0.72 + i * 0.08) + Math.sin(t * 0.25 + i) * 6;
      const g = ctx.createLinearGradient(0, y - 30, 0, viewH);
      const a = scene.indoor ? 0.05 : 0.1 + i * 0.03;
      g.addColorStop(0, 'rgba(196,214,218,0)');
      g.addColorStop(1, `rgba(196,214,218,${a.toFixed(3)})`);
      ctx.fillStyle = g;
      const drift = ((t * (6 + i * 4)) % (viewW + 200)) - 100;
      ctx.fillRect(drift - viewW / 2, y - 30, viewW * 1.6, viewH);
    }
    ctx.restore();
  }

  drawPlayer(ctx) {
    const st = this.game.state;
    const px = Number.isFinite(st.px) ? st.px : st.x + 0.5;
    const py = Number.isFinite(st.py) ? st.py : st.y + 0.5;
    const moving = this.walkAmt > 0.08;
    const frame = moving ? Math.floor(this.dist * 3.2) % 3 : 1;
    this.drawCharacter(ctx, 'player', st.dir, frame, px, py, this.walkAmt);
  }

  drawNpc(npc, ctx) {
    const bob = Math.sin(this.time * 1.8 + npc.x) * 1.2;
    this.drawCharacter(ctx, npc.npc, npc.dir || 'down', 1, npc.x + 0.5, npc.y + 0.5, 0, bob);
    const marker = this.markerFor(npc.npc);
    if (marker) this.drawMarker(ctx, npc.x * TS + TS / 2, npc.y * TS - 4, marker);
  }

  drawCharacter(ctx, who, dir, frame, px, py, walk = 0, bob = 0) {
    const x = (px - 0.5) * TS;
    const y = (py - 0.5) * TS + (walk > 0.15 ? -Math.abs(Math.sin(this.dist * Math.PI * 2.1)) * 2.2 : 0) + bob;
    const def = CHAR_BASES[who] || CHAR_BASES.player;
    ctx.save();
    ctx.globalAlpha = def.ghost ? 0.6 : 1;
    // 影子：速度越快阴影略微拉长
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x + TS / 2, y + TS - 5, 13 + walk * 2, 5, 0, 0, Math.PI * 2);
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

  enemySprite(id) {
    if (!this.enemySprites) this.enemySprites = new Map();
    if (!this.enemySprites.has(id)) this.enemySprites.set(id, enemyCanvas(id));
    return this.enemySprites.get(id);
  }

  drawEncounter(p, ctx) {
    const def = ENCOUNTERS[p.enc];
    if (!def) return;
    const px = p.x * TS, py = p.y * TS;
    const size = p.boss ? TS * 2.15 : TS * 1.35;
    const ids = (def.enemies || []).slice(0, 3);
    const gap = size * 0.72;
    const total = gap * (ids.length - 1);
    const bob = this.game.settings?.reduceMotion ? 0 : Math.sin(this.time * 2.2 + p.x) * 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(px + TS / 2, py + TS + 6, size * 0.42, size * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p.boss) {
      const pulse = this.game.settings?.reduceMotion ? 0.35 : 0.28 + Math.sin(this.time * 3) * 0.12;
      const g = ctx.createRadialGradient(px + TS / 2, py + TS / 2, 4, px + TS / 2, py + TS / 2, size * 0.95);
      g.addColorStop(0, `rgba(150,40,36,${pulse})`);
      g.addColorStop(1, 'rgba(150,40,36,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - size, py - size, TS + size * 2, TS + size * 2);
    }
    ids.forEach((id, i) => {
      const c = this.enemySprite(id);
      if (!c) return;
      const cx = px + TS / 2 - total / 2 + gap * i;
      ctx.drawImage(c, 0, 0, 16, 16, cx - size / 2, py + TS - size + 4 + bob, size, size);
    });
    ctx.restore();
    const dist = this.game.encounterDistance(p);
    if (dist < 3.4) {
      const n = (def.enemies || []).length;
      ctx.font = '600 12px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(6,10,12,0.85)';
      const label = n > 1 ? `${def.name} ×${n}` : def.name;
      ctx.strokeText(label, px + TS / 2, py - 8);
      ctx.fillStyle = p.boss ? '#e0b464' : '#d8e2dd';
      ctx.fillText(label, px + TS / 2, py - 8);
      if (dist < 2.2 && !this.game.settings?.reduceMotion) {
        const t = Math.abs(Math.sin(this.time * 4));
        ctx.fillStyle = `rgba(232,192,96,${0.55 + t * 0.45})`;
        ctx.font = '700 14px "Noto Sans SC", sans-serif';
        ctx.strokeText('!', px + TS / 2, py - 26 - t * 3);
        ctx.fillText('!', px + TS / 2, py - 26 - t * 3);
      }
    }
  }

  drawDecor(d, ctx) {
    const x = d.x * TS, y = d.y * TS;
    if (d.kind === 'tree') {
      const sway = Math.sin(this.time * 0.7 + d.x * 0.9) * 1.5;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.ellipse(x + TS / 2, y + TS - 4, TS * 0.42, TS * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      const c = this.prop(d.v === 0 ? 'tree_green' : d.v === 1 ? 'tree_orange' : 'tree_green');
      if (c) {
        ctx.translate(sway, 0);
        ctx.drawImage(c, 0, 0, 16, 16, x - TS * 0.52, y - TS * 1.02, TS * 2.04, TS * 2.04);
      }
      ctx.restore();
      return;
    }
    if (d.kind === 'bush') {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + TS / 2, y + TS - 5, TS * 0.34, TS * 0.11, 0, 0, Math.PI * 2); ctx.fill();
      const c = this.prop('bush');
      if (c) ctx.drawImage(c, 0, 0, 16, 16, x - TS * 0.05, y + TS * 0.05 - TS * 1.1, TS * 1.15, TS * 1.15);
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
    if (this.game.settings?.reduceMotion) {
      ctx.fillStyle = `rgba(170,196,202,${(0.06 * fog).toFixed(3)})`;
      ctx.fillRect(0, 0, PX_W, PX_H);
      return;
    }
    const t = this.time;
    const layers = [
      { n: 3, speed: 0.35, r: 320, a: 0.05 * fog, y: 0.2 },
      { n: 4, speed: 0.75, r: 260, a: 0.07 * fog, y: 0.5 },
      { n: 3, speed: 1.25, r: 220, a: 0.09 * fog, y: 0.8 },
    ];
    ctx.save();
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      for (let i = 0; i < L.n; i++) {
        const px = ((i * 317 + t * 26 * L.speed + li * 150) % (PX_W + 600)) - 300;
        const py = PX_H * L.y + Math.sin(t * 0.22 * (li + 1) + i * 1.7) * 70;
        const g = ctx.createRadialGradient(px, py, 20, px, py, L.r);
        g.addColorStop(0, `rgba(188,208,212,${L.a.toFixed(3)})`);
        g.addColorStop(1, 'rgba(188,208,212,0)');
        ctx.fillStyle = g;
        ctx.fillRect(px - L.r, py - L.r, L.r * 2, L.r * 2);
      }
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
