// The score is a slow six-note buoy motif over two low organ pipes.
export class Sound {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.playing = false;
    this.note = 0;
    this.timer = null;
    this.failed = false;
    this.suspended = false;
    this.scoreVoices = new Set();
  }
  unlock() {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -18;
        limiter.ratio.value = 6;
        this.master.connect(limiter).connect(this.ctx.destination);
      }
      this.suspended = false;
      this.level();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch { this.failed = true; }
  }
  level() {
    if (!this.ctx) return;
    const gain = this.settings.muted || this.suspended ? 0 : (this.settings.volume/100) ** 1.5 * .52;
    this.master.gain.setTargetAtTime(gain, this.ctx.currentTime, .035);
  }
  tone(hz, duration, level, delay = 0, wave = 'sine', slide = 1, score = false) {
    if (!this.ctx || this.suspended || this.settings.muted || this.settings.volume === 0) return;
    const t = this.ctx.currentTime + delay;
    const voice = this.ctx.createOscillator(), envelope = this.ctx.createGain();
    voice.type = wave;
    voice.frequency.setValueAtTime(hz, t);
    voice.frequency.exponentialRampToValueAtTime(hz*slide, t+duration);
    envelope.gain.setValueAtTime(.0001,t);
    envelope.gain.exponentialRampToValueAtTime(level,t+Math.min(.06,duration*.18));
    envelope.gain.exponentialRampToValueAtTime(.0001,t+duration);
    voice.connect(envelope).connect(this.master);
    const note = {voice,envelope};
    if (score) this.scoreVoices.add(note);
    voice.onended = () => { this.scoreVoices.delete(note); voice.disconnect(); envelope.disconnect(); };
    voice.start(t); voice.stop(t+duration+.01);
  }
  effect(key) {
    if (key === 'beam') { this.tone(610,.22,.23,0,'triangle',1.8); this.tone(915,.35,.08,.04); }
    else if (key === 'echo') this.tone(920,.32,.067,.08,'sine',.87);
    else if (key === 'wind') { this.tone(165,.32,.17,0,'triangle',1.5); this.tone(330,.22,.09,.13); }
    else if (key === 'bell') { for (const [i,h] of [147,294,391,623].entries()) this.tone(h,.95-i*.11,.22/(i+1)); }
    else if (key === 'breach') this.tone(100,.53,.27,0,'triangle',.47);
    else if (key === 'tide') this.tone(76,.65,.14,.08,'sine',.75);
    else if (key === 'won' || key === 'lost' || key === 'salvage') {
      const phrase = key==='lost' ? [220,196,147] : key==='won' ? [196,294,349,440,587] : [261,329,392];
      phrase.forEach((f,i) => this.tone(f,.85,.18,i*.17));
    } else this.tone(392,.13,.09);
  }
  ambient(on) {
    if (this.playing === on) return;
    this.playing = on;
    clearInterval(this.timer);
    if (!on) {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        for (const {voice,envelope} of this.scoreVoices) {
          envelope.gain.cancelAndHoldAtTime(now);
          envelope.gain.setTargetAtTime(.0001,now,.012);
          voice.stop(now+.065);
        }
        this.scoreVoices.clear();
      }
      return;
    }
    const tick = () => {
      const notes=[146.83,220,261.63,196,174.61,220,130.81,196];
      const i=this.note++ % notes.length;
      this.tone(notes[i],1.9,.072,0,'sine',1,true);
      if (i%2===0) this.tone(i<4?73.42:65.41,3.8,.11,0,'sine',1,true);
      if (i===3 || i===7) this.tone(notes[i]*2,1.3,.047,.45,'sine',1,true);
    };
    tick(); this.timer=setInterval(tick,2200);
  }
  silence() {
    this.ambient(false);
    this.suspended = true;
    if (this.ctx) {
      this.level();
      this.ctx.suspend().catch(() => {});
    }
  }
}
