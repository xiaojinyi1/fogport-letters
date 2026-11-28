// 启动与主循环：加载素材、连接 Game / UI / Renderer / Audio，并处理键盘输入。
import { loadImages } from './assets.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';

const MOVE_KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', a: 'left', s: 'down', d: 'right',
  W: 'up', A: 'left', S: 'down', D: 'right',
};

async function boot() {
  await loadImages();
  const audio = new Audio();
  const game = new Game({ audio });
  const ui = new UI(game);
  game.ui = ui;
  ui.init();

  const renderer = new Renderer(document.getElementById('world'), game);
  game.renderer = renderer;

  // 设置恢复
  audio.setVolume(game.settings.volume);
  document.body.classList.toggle('reduce-motion', !!game.settings.reduceMotion);

  ui.showTitle();
  ui.refreshHud();

  const keys = new Set();
  let lastMove = 0;
  let audioReady = false;

  const ensureAudio = () => {
    if (audioReady) return;
    audioReady = true;
    audio.init();
    audio.setVolume(game.settings.volume);
  };
  window.addEventListener('pointerdown', ensureAudio, { once: true });
  window.addEventListener('keydown', ensureAudio, { once: true });

  window.addEventListener('keydown', (e) => {
    if (e.repeat && MOVE_KEYS[e.key]) return;
    if (e.key === 'Tab' || e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
    if (ui.handleKey(e)) return;
    if (ui.blockingInput()) return;
    if (ui.screen !== 'game' || !game.state) return;

    const dir = MOVE_KEYS[e.key];
    if (dir) {
      keys.add(dir);
      game.tryMove(dir);
      lastMove = performance.now();
      return;
    }
    if (e.key === 'e' || e.key === 'E' || e.key === ' ') {
      game.interact();
      return;
    }
    if (e.key === 'Enter') game.interact();
  });

  window.addEventListener('keyup', (e) => {
    const dir = MOVE_KEYS[e.key];
    if (dir) keys.delete(dir);
  });

  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('resize', () => renderer.resize());

  let last = performance.now();
  let moveClock = 0;
  let hidden = false;
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!hidden) {
      // 按住方向键时连续移动
      if (ui.screen === 'game' && game.state && !ui.blockingInput() && keys.size) {
        moveClock += dt;
        if (moveClock > 0.16) {
          const dir = [...keys][keys.size - 1];
          game.tryMove(dir);
          moveClock = 0;
        }
      } else moveClock = 0;

      if (ui.screen === 'game' && game.state && !ui.isOpen('#title-screen')) {
        game.state.playtime = (game.state.playtime || 0) + dt;
      }
      renderer.render(dt);
      if (ui.screen === 'game') ui.updatePrompt();
    }
  }
  requestAnimationFrame(frame);

  // 供调试
  window.__fogport = { game, ui, renderer, audio };
}

boot().catch((err) => {
  console.error('[Fogport] 启动失败', err);
  const el = document.createElement('div');
  el.className = 'boot-error';
  el.innerHTML = `<h1>雾太浓了</h1><p>游戏启动失败：${String(err && err.message || err)}</p>
    <p>请确认以本地服务器（而不是直接双击 index.html）打开本页。<br>例如：<code>python -m http.server 8080</code> 后访问 <code>http://localhost:8080/</code>。</p>`;
  document.body.appendChild(el);
});
