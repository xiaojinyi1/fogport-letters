// 音频：CC0 音效 + 程序化雾声环境（WebAudio 生成，不引入外部素材）。
const SFX = {
  click: 'click', select: 'select', back: 'back', confirm: 'confirm', error: 'error',
  open: 'open', scroll: 'scroll', drop: 'drop', step: 'step1', step2: 'step2',
  door: 'door', coins: 'coins', hit: 'hit', page: 'page', metal: 'metal',
  'jingle-victory': 'jingle-victory', 'jingle-chapter': 'jingle-chapter', 'jingle-ending': 'jingle-ending',
};

export class Audio {
  constructor() {
    this.volume = 0.7;
    this.muted = false;
    this.buffers = {};
    this.ctx = null;
    this.ambient = null;
    this.ambientGain = null;
    this.musicName = null;
    this.loaded = false;
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { this.ctx = null; }
    for (const [key, file] of Object.entries(SFX)) {
      const a = new Audio(`assets/audio/${file}.ogg`);
      a.preload = 'auto';
      a.volume = this.volume;
      this.buffers[key] = a;
    }
    this.loaded = true;
    this.startAmbient();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  sfx(name) {
    if (!this.loaded || this.muted) return;
    this.resume();
    const a = this.buffers[name];
    if (!a) return;
    try {
      const n = a.cloneNode();
      n.volume = Math.min(1, this.volume * 0.55);
      n.play().catch(() => {});
    } catch (e) { /* 忽略音频失败 */ }
  }

  // 雾声：低频噪声 + 缓慢起伏，全部实时合成
  startAmbient() {
    if (!this.ctx || this.ambient) return;
    const ctx = this.ctx;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.06 * this.volume;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    lfo.start();
    this.ambient = src;
    this.ambientGain = gain;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ambientGain) this.ambientGain.gain.value = this.muted ? 0 : 0.06 * this.volume;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.ambientGain) this.ambientGain.gain.value = this.muted ? 0 : 0.06 * this.volume;
  }

  sceneMusic(name) {
    // 章节切换时给一个短提示音；环境声持续
    if (name === this.musicName) return;
    this.musicName = name;
    this.sfx('jingle-chapter');
  }

  victory() { this.sfx('jingle-victory'); }
  ending() { this.sfx('jingle-ending'); }
}
