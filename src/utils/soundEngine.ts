export type SoundVolumeLevel = 'quiet' | 'standard' | 'rich';
export type AmbientSoundMode = 'off' | 'vinyl' | 'rain' | 'hearth';

const VOLUME_GAINS: Record<SoundVolumeLevel, number> = {
  quiet: 0.42,
  standard: 0.94,
  rich: 1.32,
};

class ArchivalSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: AudioNode | null = null;
  private outputGainNode: GainNode | null = null;
  private reverbSend: AudioNode | null = null;
  private paperBuffer: AudioBuffer | null = null;
  private ambientBuffer: AudioBuffer | null = null;
  private muted = false;
  private volumeLevel: SoundVolumeLevel = 'standard';
  private ambientMode: AmbientSoundMode = 'off';
  private ambientLoopStarted = false;
  private ambientGain: GainNode | null = null;
  private ambientLowpass: BiquadFilterNode | null = null;
  private ambientHighpass: BiquadFilterNode | null = null;
  private lastHoverAt = 0;
  private lastKeyAt = 0;
  private lastSlideSoundAt = 0;

  // Continuous velocity-modulated physical motion bed (no spammy overlapping bursts)
  private motionLoopStarted = false;
  private motionBodyGain: GainNode | null = null;
  private motionAirGain: GainNode | null = null;
  private motionBodyFilter: BiquadFilterNode | null = null;
  private motionAirFilter: BiquadFilterNode | null = null;
  private motionPanner: StereoPannerNode | null = null;
  private motionIdleTimer: number | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('mafia-sound');
      this.muted = saved === 'off';
      const savedVol = window.localStorage.getItem('mafia-sound-volume');
      if (savedVol === 'quiet' || savedVol === 'standard' || savedVol === 'rich') {
        this.volumeLevel = savedVol;
      }
      const savedAmbient = window.localStorage.getItem('mafia-sound-ambient');
      if (savedAmbient === 'vinyl' || savedAmbient === 'rain' || savedAmbient === 'hearth') {
        this.ambientMode = savedAmbient;
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.silenceMotionBed();
          this.syncAmbientGain(true);
        } else {
          this.syncAmbientGain(false);
        }
      });
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mafia-sound', muted ? 'off' : 'on');
    }
    if (muted) {
      this.silenceMotionBed();
    } else if (this.ambientMode !== 'off') {
      const graph = this.ensureGraph();
      if (graph) {
        this.ensureAmbientBed(graph.ctx, graph.dry, graph.wet);
      }
    }
    this.syncAmbientGain(muted);
  }

  public getVolumeLevel(): SoundVolumeLevel {
    return this.volumeLevel;
  }

  public setVolumeLevel(level: SoundVolumeLevel): void {
    this.volumeLevel = level;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mafia-sound-volume', level);
    }
    if (this.ctx && this.outputGainNode) {
      this.outputGainNode.gain.setTargetAtTime(VOLUME_GAINS[level], this.ctx.currentTime, 0.04);
    }
  }

  public getAmbientMode(): AmbientSoundMode {
    return this.ambientMode;
  }

  public setAmbientMode(mode: AmbientSoundMode): void {
    this.ambientMode = mode;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mafia-sound-ambient', mode);
    }
    if (mode !== 'off' && !this.muted) {
      const graph = this.ensureGraph();
      if (graph) {
        this.ensureAmbientBed(graph.ctx, graph.dry, graph.wet);
      }
    }
    this.syncAmbientGain(false);
  }

  /** Unlock / wake AudioContext on first user gesture so continuous motion audio works cleanly */
  public unlock(): void {
    if (this.muted) return;
    const graph = this.ensureGraph();
    if (graph) {
      this.ensureMotionBed(graph.ctx, graph.dry, graph.wet);
      if (this.ambientMode !== 'off') {
        this.ensureAmbientBed(graph.ctx, graph.dry, graph.wet);
        this.syncAmbientGain(false);
      }
    }
  }

  private getAmbienceBuffer(ctx: AudioContext): AudioBuffer {
    if (this.ambientBuffer && this.ambientBuffer.sampleRate === ctx.sampleRate) {
      return this.ambientBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 4);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let brown = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        const pink = (b0 + b1 + b2 + white * 0.1848) * 0.14;
        brown = (brown + 0.025 * white) / 1.025;
        const crackle = Math.random() > 0.9988 ? (Math.random() * 2 - 1) * 0.34 : 0;
        data[i] = Math.max(-1, Math.min(1, pink * 0.55 + brown * 1.45 + crackle));
      }
      const fade = Math.min(2048, Math.floor(length / 8));
      for (let i = 0; i < fade; i++) {
        const k = i / fade;
        const tailIdx = length - fade + i;
        const blended = data[i] * k + data[tailIdx] * (1 - k);
        data[i] = blended;
        data[tailIdx] = blended;
      }
    }
    this.ambientBuffer = buffer;
    return buffer;
  }

  private ensureAmbientBed(ctx: AudioContext, dry: AudioNode, wet: AudioNode): void {
    if (this.ambientLoopStarted) return;
    this.ambientLoopStarted = true;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.getAmbienceBuffer(ctx);
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(140, ctx.currentTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, ctx.currentTime);
      lp.Q.setValueAtTime(0.65, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(dry);
      gain.connect(wet);
      src.start(0);

      this.ambientHighpass = hp;
      this.ambientLowpass = lp;
      this.ambientGain = gain;
    } catch {
      this.ambientLoopStarted = false;
    }
  }

  private syncAmbientGain(forceSilence: boolean): void {
    if (!this.ctx || !this.ambientGain) return;
    const t = this.ctx.currentTime;
    const hidden = typeof document !== 'undefined' && document.hidden;
    if (forceSilence || hidden || this.muted || this.ambientMode === 'off') {
      this.ambientGain.gain.setTargetAtTime(0.0001, t, 0.14);
      return;
    }
    if (this.ambientMode === 'vinyl') {
      this.ambientHighpass?.frequency.setTargetAtTime(240, t, 0.12);
      this.ambientLowpass?.frequency.setTargetAtTime(2200, t, 0.12);
      this.ambientGain.gain.setTargetAtTime(0.045, t, 0.2);
    } else if (this.ambientMode === 'hearth') {
      this.ambientHighpass?.frequency.setTargetAtTime(68, t, 0.15);
      this.ambientLowpass?.frequency.setTargetAtTime(640, t, 0.15);
      this.ambientGain.gain.setTargetAtTime(0.086, t, 0.26);
    } else {
      this.ambientHighpass?.frequency.setTargetAtTime(110, t, 0.12);
      this.ambientLowpass?.frequency.setTargetAtTime(1150, t, 0.12);
      this.ambientGain.gain.setTargetAtTime(0.068, t, 0.25);
    }
  }

  private silenceMotionBed(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.motionBodyGain?.gain.setTargetAtTime(0.0001, t, 0.04);
    this.motionAirGain?.gain.setTargetAtTime(0.0001, t, 0.04);
  }

  private ensureGraph(): {
    ctx: AudioContext;
    dry: AudioNode;
    wet: AudioNode;
  } | null {
    if (this.muted || typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-16, ctx.currentTime);
        compressor.knee.setValueAtTime(14, ctx.currentTime);
        compressor.ratio.setValueAtTime(3.6, ctx.currentTime);
        compressor.attack.setValueAtTime(0.003, ctx.currentTime);
        compressor.release.setValueAtTime(0.18, ctx.currentTime);

        const master = ctx.createGain();
        master.gain.setValueAtTime(VOLUME_GAINS[this.volumeLevel], ctx.currentTime);
        this.outputGainNode = master;

        // Subtle warm archive room body shelf + silk ceiling
        const bodyShelf = ctx.createBiquadFilter();
        bodyShelf.type = 'lowshelf';
        bodyShelf.frequency.setValueAtTime(210, ctx.currentTime);
        bodyShelf.gain.setValueAtTime(1.6, ctx.currentTime);

        const warmth = ctx.createBiquadFilter();
        warmth.type = 'lowpass';
        warmth.frequency.setValueAtTime(7200, ctx.currentTime);
        warmth.Q.setValueAtTime(0.5, ctx.currentTime);

        bodyShelf.connect(warmth);
        warmth.connect(compressor);
        compressor.connect(master);
        master.connect(ctx.destination);

        // Warm 0.52s oak-and-velvet study room convolution reverb
        const reverbLen = Math.floor(ctx.sampleRate * 0.52);
        const ir = ctx.createBuffer(2, reverbLen, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const channel = ir.getChannelData(ch);
          let lp = 0;
          for (let i = 0; i < reverbLen; i++) {
            const env = Math.pow(1 - i / reverbLen, 2.55);
            const raw = (Math.random() * 2 - 1) * env;
            lp = lp * 0.62 + raw * 0.38;
            // Subtle early reflection cluster in first 45ms
            const early = i < ctx.sampleRate * 0.045 && i % 420 < 8 ? 0.25 : 1;
            channel[i] = lp * early;
          }
        }

        const convolver = ctx.createConvolver();
        convolver.buffer = ir;

        const reverbReturn = ctx.createGain();
        reverbReturn.gain.setValueAtTime(0.26, ctx.currentTime);
        convolver.connect(reverbReturn);
        reverbReturn.connect(bodyShelf);

        this.ctx = ctx;
        this.masterGain = bodyShelf;
        this.reverbSend = convolver;
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.masterGain || !this.reverbSend) return null;
    return { ctx: this.ctx, dry: this.masterGain, wet: this.reverbSend };
  }

  /** Stereo organic heavy-parchment / linen fiber noise buffer with subtle fiber crackles */
  private getPaperBuffer(ctx: AudioContext): AudioBuffer {
    if (this.paperBuffer && this.paperBuffer.sampleRate === ctx.sampleRate) {
      return this.paperBuffer;
    }

    const length = Math.floor(ctx.sampleRate * 3);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let brown = 0;
      let smooth = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        brown = (brown + 0.032 * white) / 1.032;
        const angle = (i / length) * Math.PI * 2;
        const fiber =
          0.76 +
          0.24 * Math.sin(angle * (19 + ch * 4)) * Math.cos(angle * (47 - ch * 7));
        // Occasional soft cotton-paper grain pop
        const crackle = Math.random() > 0.9965 ? (Math.random() * 2 - 1) * 0.22 : 0;
        const sample = (brown * 2.55 + white * 0.14 + crackle) * fiber;
        smooth = smooth * 0.42 + sample * 0.58;
        data[i] = Math.max(-1, Math.min(1, smooth * 0.46));
      }

      // Crossfade start & end 2048 samples for click-free seamless looping
      const fade = Math.min(2048, Math.floor(length / 8));
      for (let i = 0; i < fade; i++) {
        const k = i / fade;
        const tailIdx = length - fade + i;
        const blended = data[i] * k + data[tailIdx] * (1 - k);
        data[i] = blended;
        data[tailIdx] = blended;
      }
    }

    this.paperBuffer = buffer;
    return buffer;
  }

  private ensureMotionBed(ctx: AudioContext, dry: AudioNode, wet: AudioNode): void {
    if (this.motionLoopStarted) return;
    this.motionLoopStarted = true;

    try {
      const src = ctx.createBufferSource();
      src.buffer = this.getPaperBuffer(ctx);
      src.loop = true;

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(220, ctx.currentTime);
      bodyFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.setValueAtTime(720, ctx.currentTime);
      airFilter.Q.setValueAtTime(0.9, ctx.currentTime);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      let outNode: AudioNode = dry;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(0, ctx.currentTime);
        panner.connect(dry);
        panner.connect(wet);
        this.motionPanner = panner;
        outNode = panner;
      }

      src.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      bodyGain.connect(outNode);

      src.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(outNode);

      if (outNode === dry) {
        bodyGain.connect(wet);
        airGain.connect(wet);
      }

      src.start(ctx.currentTime);

      this.motionBodyFilter = bodyFilter;
      this.motionAirFilter = airFilter;
      this.motionBodyGain = bodyGain;
      this.motionAirGain = airGain;
    } catch {
      this.motionLoopStarted = false;
    }
  }

  private routeWithPan(
    ctx: AudioContext,
    source: AudioNode,
    dry: AudioNode,
    wet: AudioNode,
    panX = 0,
  ): void {
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(panX) > 0.01) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.75, Math.min(0.75, panX)), ctx.currentTime);
      source.connect(panner);
      panner.connect(dry);
      panner.connect(wet);
    } else {
      source.connect(dry);
      source.connect(wet);
    }
  }

  /**
   * Continuous, spatial physical glide sound driven by mouse or phone movement speed.
   * Smoothly fades to silence when still — never spams overlapping clips.
   */
  public updatePhysicalMotion(speed: number, panX = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (!this.masterGain || !this.reverbSend) return;

    this.ensureMotionBed(this.ctx, this.masterGain, this.reverbSend);
    if (!this.motionBodyGain || !this.motionAirGain || !this.motionBodyFilter || !this.motionAirFilter) {
      return;
    }

    const t = this.ctx.currentTime;
    const activeSpeed = Math.max(0, speed - 0.004);
    const norm = Math.min(1, activeSpeed / 0.09);

    const targetBodyGain = norm > 0.01 ? 0.004 + norm * 0.072 : 0.0001;
    const targetAirGain = norm > 0.01 ? 0.001 + norm * 0.032 : 0.0001;
    const targetBodyFreq = 200 + norm * 540;
    const targetAirFreq = 680 + norm * 1300;
    const clampedPan = Math.max(-0.55, Math.min(0.55, panX * 0.45));

    this.motionBodyGain.gain.setTargetAtTime(targetBodyGain, t, 0.055);
    this.motionAirGain.gain.setTargetAtTime(targetAirGain, t, 0.055);
    this.motionBodyFilter.frequency.setTargetAtTime(targetBodyFreq, t, 0.06);
    this.motionAirFilter.frequency.setTargetAtTime(targetAirFreq, t, 0.06);
    this.motionPanner?.pan.setTargetAtTime(clampedPan, t, 0.07);

    if (this.motionIdleTimer !== null) {
      window.clearTimeout(this.motionIdleTimer);
    }
    this.motionIdleTimer = window.setTimeout(() => {
      this.silenceMotionBed();
    }, 110);
  }

  /** Helper: warm felt-piano / muted bell note with gentle harmonic bloom */
  private playFeltNote(
    ctx: AudioContext,
    dry: AudioNode,
    wet: AudioNode,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    panX = 0,
  ): void {
    const fundamental = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const fifth = ctx.createOscillator();
    fundamental.type = 'sine';
    harmonic.type = 'triangle';
    fifth.type = 'sine';

    fundamental.frequency.setValueAtTime(freq, startTime);
    harmonic.frequency.setValueAtTime(freq * 2, startTime);
    fifth.frequency.setValueAtTime(freq * 3, startTime);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(Math.min(2800, freq * 3.3), startTime);
    toneFilter.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.2), startTime + duration);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, startTime);
    harmGain.gain.exponentialRampToValueAtTime(0.015, startTime + duration * 0.55);

    const fifthGain = ctx.createGain();
    fifthGain.gain.setValueAtTime(0.045, startTime);
    fifthGain.gain.exponentialRampToValueAtTime(0.003, startTime + duration * 0.35);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.014);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.32, startTime + duration * 0.38);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    fundamental.connect(toneFilter);
    harmonic.connect(harmGain);
    harmGain.connect(toneFilter);
    fifth.connect(fifthGain);
    fifthGain.connect(toneFilter);
    toneFilter.connect(env);

    this.routeWithPan(ctx, env, dry, wet, panX);

    fundamental.start(startTime);
    harmonic.start(startTime);
    fifth.start(startTime);
    fundamental.stop(startTime + duration + 0.02);
    harmonic.stop(startTime + duration + 0.02);
    fifth.stop(startTime + duration + 0.02);
  }

  /** Helper: antique brass / jewel-pivot metallic resonance using inharmonic modal partials */
  private playBrassResonance(
    ctx: AudioContext,
    dry: AudioNode,
    wet: AudioNode,
    baseFreq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    panX = 0,
  ): void {
    const modes = [
      { ratio: 1, amp: 1.0, decay: 1.0 },
      { ratio: 2.756, amp: 0.42, decay: 0.58 },
      { ratio: 5.404, amp: 0.14, decay: 0.28 },
    ];
    for (const mode of modes) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * mode.ratio, startTime);

      const env = ctx.createGain();
      const modeDur = Math.max(0.035, duration * mode.decay);
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain * mode.amp, startTime + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + modeDur);

      osc.connect(env);
      this.routeWithPan(ctx, env, dry, wet, panX);
      osc.start(startTime);
      osc.stop(startTime + modeDur + 0.015);
    }
  }

  /** Helper: solid damped oak wood / brass knock */
  private playWoodKnock(
    ctx: AudioContext,
    dry: AudioNode,
    wet: AudioNode,
    startTime: number,
    pitch: number,
    gainAmount: number,
    crispness = 0.4,
    panX = 0,
  ): void {
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(pitch, startTime);
    body.frequency.exponentialRampToValueAtTime(Math.max(36, pitch * 0.46), startTime + 0.038);

    const bodyEnv = ctx.createGain();
    bodyEnv.gain.setValueAtTime(0.0001, startTime);
    bodyEnv.gain.linearRampToValueAtTime(gainAmount, startTime + 0.002);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.052);

    body.connect(bodyEnv);
    this.routeWithPan(ctx, bodyEnv, dry, wet, panX);
    body.start(startTime);
    body.stop(startTime + 0.06);

    if (crispness > 0) {
      const click = ctx.createBufferSource();
      click.buffer = this.getPaperBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2150 + pitch * 1.4, startTime);
      hp.Q.setValueAtTime(1.45, startTime);

      const clickEnv = ctx.createGain();
      clickEnv.gain.setValueAtTime(gainAmount * crispness, startTime);
      clickEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.018);

      click.connect(hp);
      hp.connect(clickEnv);
      this.routeWithPan(ctx, clickEnv, dry, wet, panX);
      click.start(startTime, Math.random() * 0.6, 0.028);
    }
  }

  /** Whisper-soft paper brush on discrete button hover (heavily throttled so it never chatters) */
  public playHoverTick(): void {
    const graph = this.ensureGraph();
    if (!graph) return;

    const now = performance.now();
    if (now - this.lastHoverAt < 140) return;
    this.lastHoverAt = now;

    const { ctx, dry } = graph;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, t);
    filter.Q.setValueAtTime(0.85, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.018, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    src.start(t, Math.random() * 1.2, 0.028);
  }

  /** Clean, tactile camera-shutter / leather-bound mechanical tap */
  public playTapDetent(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, 142, 0.125, 0.45);
    this.playBrassResonance(ctx, dry, wet, 920, t + 0.002, 0.045, 0.011);
  }

  /** Crisp vintage mechanical typewriter keystroke click when typing in search/inputs */
  public playKeystroke(stepMod = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const now = performance.now();
    if (now - this.lastKeyAt < 38) return;
    this.lastKeyAt = now;

    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const pitchJitter = ((stepMod % 5) - 2) * 14;
    this.playWoodKnock(ctx, dry, wet, t, 240 + pitchJitter, 0.052, 0.72);
    this.playBrassResonance(ctx, dry, wet, 1380 + pitchJitter * 6, t + 0.006, 0.032, 0.006);
  }

  /** Two-stage mechanical brass latch + tonal daylight/nocturnal shimmer for theme toggles */
  public playToggleSwitch(bright = true): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, bright ? 210 : 148, 0.085, 0.58);
    this.playWoodKnock(ctx, dry, wet, t + 0.022, bright ? 275 : 122, 0.11, 0.42);
    this.playBrassResonance(ctx, dry, wet, bright ? 1046 : 740, t + 0.018, 0.12, 0.014);
    if (bright) {
      this.playFeltNote(ctx, dry, wet, 523.25, t + 0.015, 0.28, 0.026);
      this.playFeltNote(ctx, dry, wet, 783.99, t + 0.045, 0.34, 0.022);
    } else {
      this.playFeltNote(ctx, dry, wet, 293.66, t + 0.015, 0.26, 0.024);
      this.playFeltNote(ctx, dry, wet, 196.0, t + 0.045, 0.34, 0.028);
    }
  }

  /** Subtle wooden roller tooth click while dragging/pulling the scroll */
  public playPullTick(progress = 0.5): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const pitch = 135 + Math.max(0, Math.min(1, progress)) * 80;
    this.playWoodKnock(ctx, dry, wet, ctx.currentTime, pitch, 0.075, 0.52);
  }

  /** Crisp mechanical detent when pull drag crosses the open/close release threshold */
  public playThresholdSnap(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, 220, 0.11, 0.72);
    this.playWoodKnock(ctx, dry, wet, t + 0.018, 310, 0.075, 0.6);
    this.playBrassResonance(ctx, dry, wet, 1180, t + 0.014, 0.11, 0.016);
  }

  /** Wax clasp release + wooden roller teeth + rich dual-layer parchment unroll + noir felt chord */
  public playScrollUnfurl(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime + (ctx.state === 'suspended' ? 0.018 : 0);

    // 1. Crisp wax seal crack + brass clasp release
    this.playWoodKnock(ctx, dry, wet, t, 125, 0.19, 0.72);
    this.playWoodKnock(ctx, dry, wet, t + 0.028, 210, 0.085, 0.85);
    this.playBrassResonance(ctx, dry, wet, 880, t + 0.02, 0.16, 0.015);

    // Subtle mahogany roller spooling clicks during unroll
    for (let i = 0; i < 4; i++) {
      this.playWoodKnock(ctx, dry, wet, t + 0.12 + i * 0.16, 155 + i * 18, 0.036, 0.45, (i - 1.5) * 0.14);
    }

    // 2. Heavy vellum parchment unroll with gentle stereo breath
    const bodyNoise = ctx.createBufferSource();
    bodyNoise.buffer = this.getPaperBuffer(ctx);
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(340, t + 0.05);
    bodyFilter.frequency.exponentialRampToValueAtTime(1020, t + 0.45);
    bodyFilter.frequency.exponentialRampToValueAtTime(420, t + 1.05);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, t + 0.04);
    bodyGain.gain.linearRampToValueAtTime(0.22, t + 0.24);
    bodyGain.gain.linearRampToValueAtTime(0.14, t + 0.68);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.12);

    bodyNoise.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    if (typeof ctx.createStereoPanner === 'function') {
      const bodyPan = ctx.createStereoPanner();
      bodyPan.pan.setValueAtTime(-0.18, t + 0.04);
      bodyPan.pan.linearRampToValueAtTime(0.12, t + 1.05);
      bodyGain.connect(bodyPan);
      bodyPan.connect(dry);
      bodyPan.connect(wet);
    } else {
      bodyGain.connect(dry);
      bodyGain.connect(wet);
    }
    bodyNoise.start(t + 0.04, 0.15, 1.15);

    const airNoise = ctx.createBufferSource();
    airNoise.buffer = this.getPaperBuffer(ctx);
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(1800, t + 0.08);
    airFilter.frequency.exponentialRampToValueAtTime(2650, t + 0.5);
    airFilter.frequency.exponentialRampToValueAtTime(1200, t + 1.0);
    airFilter.Q.setValueAtTime(0.7, t);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, t + 0.06);
    airGain.gain.linearRampToValueAtTime(0.058, t + 0.26);
    airGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);

    airNoise.connect(airFilter);
    airFilter.connect(airGain);
    if (typeof ctx.createStereoPanner === 'function') {
      const airPan = ctx.createStereoPanner();
      airPan.pan.setValueAtTime(0.22, t + 0.06);
      airPan.pan.linearRampToValueAtTime(-0.14, t + 1.0);
      airGain.connect(airPan);
      airPan.connect(dry);
    } else {
      airGain.connect(dry);
    }
    airNoise.start(t + 0.06, 0.4, 1.05);

    // 3. Subtle noir felt-piano fifth shimmer underneath (D3 + A3)
    this.playFeltNote(ctx, dry, wet, 146.83, t + 0.08, 0.98, 0.045, -0.1);
    this.playFeltNote(ctx, dry, wet, 220.0, t + 0.16, 0.92, 0.032, 0.1);

    // 4. Mahogany bottom rod settling softly into rest
    this.playWoodKnock(ctx, dry, wet, t + 0.96, 84, 0.13, 0.22);
  }

  /** Smooth parchment roll-up + wooden spool clicks + settled clasp lock */
  public playScrollRollUp(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime + (ctx.state === 'suspended' ? 0.018 : 0);

    // 1. Soft bottom rod lift
    this.playWoodKnock(ctx, dry, wet, t, 148, 0.11, 0.35);

    // Subtle mahogany spool clicks gathering upward
    for (let i = 0; i < 3; i++) {
      this.playWoodKnock(ctx, dry, wet, t + 0.12 + i * 0.15, 190 - i * 22, 0.035, 0.4, (1 - i) * 0.12);
    }

    // 2. Heavy vellum parchment gathering upward
    const bodyNoise = ctx.createBufferSource();
    bodyNoise.buffer = this.getPaperBuffer(ctx);
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(940, t + 0.02);
    bodyFilter.frequency.exponentialRampToValueAtTime(290, t + 0.74);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, t + 0.01);
    bodyGain.gain.linearRampToValueAtTime(0.19, t + 0.16);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);

    bodyNoise.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    if (typeof ctx.createStereoPanner === 'function') {
      const bodyPan = ctx.createStereoPanner();
      bodyPan.pan.setValueAtTime(0.15, t + 0.01);
      bodyPan.pan.linearRampToValueAtTime(0, t + 0.74);
      bodyGain.connect(bodyPan);
      bodyPan.connect(dry);
      bodyPan.connect(wet);
    } else {
      bodyGain.connect(dry);
      bodyGain.connect(wet);
    }
    bodyNoise.start(t + 0.01, 0.25, 0.82);

    const airNoise = ctx.createBufferSource();
    airNoise.buffer = this.getPaperBuffer(ctx);
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(2200, t + 0.03);
    airFilter.frequency.exponentialRampToValueAtTime(1020, t + 0.7);
    airFilter.Q.setValueAtTime(0.75, t);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, t + 0.02);
    airGain.gain.linearRampToValueAtTime(0.048, t + 0.14);
    airGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);

    airNoise.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(dry);
    airNoise.start(t + 0.02, 0.6, 0.76);

    // 3. Subtle descending noir felt cadence (A3 -> D3)
    this.playFeltNote(ctx, dry, wet, 220.0, t + 0.03, 0.48, 0.028);
    this.playFeltNote(ctx, dry, wet, 146.83, t + 0.14, 0.56, 0.036);

    // 4. Settled brass clasp lock
    this.playWoodKnock(ctx, dry, wet, t + 0.68, 108, 0.17, 0.58);
    this.playBrassResonance(ctx, dry, wet, 760, t + 0.69, 0.12, 0.012);
  }

  /** Crisp ledger page rustle for rank filters & roster refresh */
  public playPageTurn(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, t);
    filter.frequency.exponentialRampToValueAtTime(1950, t + 0.11);
    filter.Q.setValueAtTime(0.9, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.068, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 0.8, 0.18);
  }

  /** Delicate parchment fold + soft brass detent when expanding or collapsing a member dossier */
  public playDossierFold(opening = true): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, opening ? 175 : 138, 0.065, 0.45);
    this.playBrassResonance(ctx, dry, wet, opening ? 1020 : 810, t + 0.004, 0.06, 0.009);

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(opening ? 950 : 1550, t);
    filter.frequency.exponentialRampToValueAtTime(opening ? 1680 : 880, t + 0.14);
    filter.Q.setValueAtTime(0.85, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.058, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 0.9, 0.19);
  }

  /** Warm muted felt-piano dyad when copying a member username */
  public playCopyChime(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 150, 0.07, 0.35);
    this.playFeltNote(ctx, dry, wet, 440.0, t + 0.01, 0.36, 0.062, -0.08);
    this.playFeltNote(ctx, dry, wet, 659.25, t + 0.065, 0.44, 0.052, 0.08);
  }

  /** Refined open-fifth felt shimmer when opening Discord invite */
  public playLinkDepart(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 165, 0.09, 0.45);
    this.playFeltNote(ctx, dry, wet, 293.66, t + 0.01, 0.42, 0.055);
    this.playFeltNote(ctx, dry, wet, 440.0, t + 0.05, 0.48, 0.045);
  }

  /** Dual-beat Swiss watch escapement tick-tock + delicate brass minute repeater harmonic */
  public playClockTick(isMinuteBoundary = false, tickParity = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    if (ctx.state !== 'running') return;
    const t = ctx.currentTime;

    const isTick = tickParity % 2 === 0;
    const basePitch = isTick ? 1980 : 1590;
    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(basePitch, t);
    click.frequency.exponentialRampToValueAtTime(basePitch * 0.42, t + 0.013);

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(isTick ? 2650 : 2180, t);
    hp.Q.setValueAtTime(2.4, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(isTick ? 0.032 : 0.025, t + 0.0014);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.021);

    click.connect(hp);
    hp.connect(gain);
    gain.connect(dry);
    click.start(t);
    click.stop(t + 0.028);

    // Subtle jewel balance-wheel body ping
    this.playBrassResonance(ctx, dry, wet, isTick ? 3120 : 2640, t, 0.025, 0.0045, -0.2);

    if (isMinuteBoundary) {
      this.playFeltNote(ctx, dry, wet, 587.33, t + 0.01, 0.42, 0.032, -0.2);
      this.playBrassResonance(ctx, dry, wet, 1174.66, t + 0.012, 0.24, 0.01, -0.2);
    }
  }

  /** Precision brass caliper tick when dragging edges to resize or scale the scroll */
  public playResizeTick(norm = 0.5): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const pitch = 175 + Math.max(0, Math.min(1, norm)) * 115;
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, pitch, 0.06, 0.65);
    this.playBrassResonance(ctx, dry, wet, 1100 + norm * 380, t, 0.035, 0.007);
  }

  /** Subtle wheel-scroll parchment friction tick when gradually unrolling closed scroll */
  public playWheelUnfurlStep(progress = 0.5): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, progress));

    this.playWoodKnock(ctx, dry, wet, t, 118 + clamped * 95, 0.055 + clamped * 0.04, 0.45);

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750 + clamped * 1100, t);
    filter.Q.setValueAtTime(1.0, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.038 + clamped * 0.035, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 1.1, 0.09);
  }

  /** Feather-light quill nib scratch across cotton rag paper */
  public playQuillScratch(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const now = performance.now();
    if (now - this.lastHoverAt < 90) return;
    this.lastHoverAt = now;

    const { ctx, dry } = graph;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, t);
    filter.frequency.exponentialRampToValueAtTime(3200, t + 0.045);
    filter.Q.setValueAtTime(1.8, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.026, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    src.start(t, Math.random() * 1.4, 0.06);
  }

  /** Heavy archival seal stamp when opening rules or snapping scroll size reset */
  public playRuleStamp(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 112, 0.14, 0.62);
    this.playBrassResonance(ctx, dry, wet, 540, t + 0.01, 0.18, 0.014);
    this.playFeltNote(ctx, dry, wet, 196.0, t + 0.015, 0.44, 0.042);
  }

  /** Precision brass slider/tab click for timeframe & sort switches */
  public playBrassDetent(pitchOffset = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, 230 + pitchOffset * 28, 0.095, 0.72);
    this.playBrassResonance(ctx, dry, wet, 1120 + pitchOffset * 85, t + 0.004, 0.08, 0.011);
    this.playFeltNote(ctx, dry, wet, 587.33 + pitchOffset * 44, t + 0.008, 0.16, 0.022);
  }

  /** Silky linen/velvet bookmark ribbon slide */
  public playRibbonPull(intensity = 0.5): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const norm = Math.max(0.1, Math.min(1, intensity));

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(640, t);
    filter.frequency.exponentialRampToValueAtTime(1480 + norm * 500, t + 0.16);
    filter.Q.setValueAtTime(1.15, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.05 + norm * 0.04, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 0.7, 0.24);
  }

  /** Deep desk blotter thud + wax crack + resonant seal chord for ledger endorsement */
  public playWaxSealPress(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, t);
    sub.frequency.exponentialRampToValueAtTime(40, t + 0.15);

    const subEnv = ctx.createGain();
    subEnv.gain.setValueAtTime(0.0001, t);
    subEnv.gain.linearRampToValueAtTime(0.28, t + 0.006);
    subEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);

    sub.connect(subEnv);
    subEnv.connect(dry);
    subEnv.connect(wet);
    sub.start(t);
    sub.stop(t + 0.21);

    this.playWoodKnock(ctx, dry, wet, t + 0.015, 190, 0.13, 0.85);
    this.playBrassResonance(ctx, dry, wet, 620, t + 0.018, 0.22, 0.016);
    this.playFeltNote(ctx, dry, wet, 146.83, t + 0.03, 0.78, 0.055, -0.1);
    this.playFeltNote(ctx, dry, wet, 220.0, t + 0.05, 0.74, 0.042, 0.1);
    this.playFeltNote(ctx, dry, wet, 293.66, t + 0.08, 0.82, 0.034, 0);
  }

  /** Swiss pocket-watch crown winding ratchet + crystal bell harmonic */
  public playChronometerChime(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 310, 0.06, 0.75, -0.22);
    this.playWoodKnock(ctx, dry, wet, t + 0.036, 355, 0.065, 0.75, -0.22);
    this.playWoodKnock(ctx, dry, wet, t + 0.072, 410, 0.07, 0.8, -0.22);

    this.playBrassResonance(ctx, dry, wet, 1174.66, t + 0.088, 0.48, 0.022, -0.22);
    this.playFeltNote(ctx, dry, wet, 587.33, t + 0.09, 0.65, 0.048, -0.22);
    this.playFeltNote(ctx, dry, wet, 880.0, t + 0.16, 0.72, 0.035, -0.22);
  }

  /** Soft cascading mechanical counter rattle when stats transition */
  public playOdometerCascade(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    for (let i = 0; i < 3; i++) {
      this.playWoodKnock(ctx, dry, wet, t + i * 0.038, 250 + i * 42, 0.042, 0.55);
    }
  }

  /** Wooden roller stop detent when scroll width/height hits physical edge */
  public playElasticLimit(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, 96, 0.15, 0.45);
  }

  /** Broad linen sheet turn across the archive when switching main sections */
  public playParchmentFlip(forward = true): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, forward ? 185 : 145, 0.07, 0.5);

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(forward ? 820 : 1680, t);
    filter.frequency.exponentialRampToValueAtTime(forward ? 1920 : 760, t + 0.18);
    filter.Q.setValueAtTime(0.8, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.082, t + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

    src.connect(filter);
    filter.connect(gain);
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(forward ? -0.25 : 0.25, t);
      panner.pan.linearRampToValueAtTime(forward ? 0.25 : -0.25, t + 0.2);
      gain.connect(panner);
      panner.connect(dry);
      panner.connect(wet);
    } else {
      gain.connect(dry);
      gain.connect(wet);
    }
    src.start(t, Math.random() * 0.85, 0.24);
  }

  /** Crisp brass optical loupe click & glass ring resonance */
  public playLoupeToggle(active = true): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, active ? 290 : 195, 0.085, 0.78);
    this.playBrassResonance(ctx, dry, wet, active ? 1568 : 1046, t + 0.006, 0.14, 0.015);
    this.playFeltNote(ctx, dry, wet, active ? 783.99 : 523.25, t + 0.015, 0.28, 0.025);
  }

  /** Crisp linen index card draw + gentle brass reveal note */
  public playCardDraw(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 185, 0.07, 0.55);

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.13);
    filter.Q.setValueAtTime(1.1, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.068, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 0.9, 0.18);

    this.playFeltNote(ctx, dry, wet, 587.33, t + 0.04, 0.34, 0.032);
  }

  /** Warm rising analog resonance while pressing & charging the wax seal plunger */
  public playSealCharge(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(196, t + 0.32);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.048, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);

    osc.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    osc.start(t);
    osc.stop(t + 0.38);
  }

  /** Crisp dry parchment corner bend & fold friction */
  public playCornerRustle(progress = 0.5): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const p = Math.max(0, Math.min(1, progress));

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1350 + p * 1200, t);
    filter.Q.setValueAtTime(1.2, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.034 + p * 0.028, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 0.85, 0.075);
  }

  /** Crisp linen card swipe release snap for roster row gestures */
  public playSwipeSnap(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 275, 0.075, 0.7);
    this.playFeltNote(ctx, dry, wet, 587.33, t + 0.012, 0.22, 0.024);
  }

  /** Soft muffled vellum desk tap when pressing anywhere on the scroll parchment */
  public playPaperTap(panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(56, t + 0.048);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.058, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.058);

    osc.connect(gain);
    this.routeWithPan(ctx, gain, dry, wet, panX * 0.45);
    osc.start(t);
    osc.stop(t + 0.068);

    // Light paper fiber crispness
    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1350, t);
    filter.Q.setValueAtTime(1.1, t);
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.02, t);
    pGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
    src.connect(filter);
    filter.connect(pGain);
    this.routeWithPan(ctx, pGain, dry, wet, panX * 0.45);
    src.start(t, Math.random() * 0.8, 0.04);
  }

  /** Delicate silk ribbon snap & chime when pinning or jumping to a bookmark */
  public playBookmarkPin(pinned = true): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, pinned ? 250 : 190, 0.055, 0.55);
    this.playFeltNote(ctx, dry, wet, pinned ? 523.25 : 392.0, t + 0.01, 0.3, 0.028);
    if (pinned) {
      this.playFeltNote(ctx, dry, wet, 783.99, t + 0.06, 0.28, 0.022);
    }
  }

  /** Realistic fountain-pen nib scratching strokes across heavy cotton parchment */
  public playQuillWrite(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    const strokeOffsets = [0, 0.11, 0.22, 0.35, 0.49];
    strokeOffsets.forEach((offset, idx) => {
      const start = t + offset;
      const src = ctx.createBufferSource();
      src.buffer = this.getPaperBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200 + idx * 180, start);
      filter.frequency.exponentialRampToValueAtTime(1650 + idx * 120, start + 0.09);
      filter.Q.setValueAtTime(2.2, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.052, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.095);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dry);
      gain.connect(wet);
      src.start(start, Math.random() * 0.75, 0.105);
    });

    this.playFeltNote(ctx, dry, wet, 329.63, t + 0.54, 0.45, 0.032);
    this.playFeltNote(ctx, dry, wet, 493.88, t + 0.6, 0.52, 0.028);
  }

  /** Elastic weighted silk cord & brass plumb-bob pluck when tugging the scroll tassel */
  public playCordPluck(tension = 0.5): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const norm = Math.max(0, Math.min(1, tension));

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = 165 + norm * 145;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, t + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400 + norm * 900, t);
    filter.frequency.exponentialRampToValueAtTime(360, t + 0.16);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.075 + norm * 0.035, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    osc.start(t);
    osc.stop(t + 0.2);

    this.playWoodKnock(ctx, dry, wet, t + 0.01, 280 + norm * 120, 0.045, 0.65);
    this.playBrassResonance(ctx, dry, wet, 980 + norm * 260, t + 0.012, 0.09, 0.012);
  }

  /** Gentle brass pendulum air-brush tick when the plumb-bob swings after release */
  public playPendulumSwing(energy = 0.5, panX = 0.2): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const clamped = Math.max(0.08, Math.min(1, energy));
    this.playBrassResonance(ctx, dry, wet, 1280 + clamped * 240, t, 0.08, 0.011 * clamped, panX);
    this.playWoodKnock(ctx, dry, wet, t, 220, 0.028 * clamped, 0.35, panX);
  }

  /** Heavy felt-bottomed brass desk compass sliding across archival linen/oak */
  public playPaperweightSlide(speed = 0.5, panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const now = performance.now();
    if (now - this.lastSlideSoundAt < 58) return;
    this.lastSlideSoundAt = now;

    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const norm = Math.max(0.05, Math.min(1, speed));

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(380 + norm * 620, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.022 + norm * 0.042, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);

    src.connect(filter);
    filter.connect(gain);
    this.routeWithPan(ctx, gain, dry, wet, panX);
    src.start(t, Math.random() * 1.1, 0.085);
  }

  /** Heavy solid brass paperweight impact against desk rim / scroll border */
  public playPaperweightImpact(strength = 0.6, panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const norm = Math.max(0.15, Math.min(1, strength));

    this.playWoodKnock(ctx, dry, wet, t, 92 + norm * 42, 0.14 * norm, 0.5, panX);
    this.playBrassResonance(ctx, dry, wet, 580 + norm * 160, t + 0.003, 0.19, 0.024 * norm, panX);
  }

  /** Precision compass jewel-bearing ratchet click during needle flick-spin */
  public playCompassSpinStep(speedNorm = 0.5, panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const norm = Math.max(0.1, Math.min(1, speedNorm));

    this.playWoodKnock(ctx, dry, wet, t, 320 + norm * 180, 0.036 + norm * 0.028, 0.75, panX);
    this.playBrassResonance(ctx, dry, wet, 1620 + norm * 420, t, 0.035, 0.01 * norm, panX);
  }

  /** Magnetic North detent + soft crystal chime when resetting or locking the desk compass */
  public playCompassLock(panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 240, 0.095, 0.65, panX);
    this.playBrassResonance(ctx, dry, wet, 1046.5, t + 0.01, 0.24, 0.018, panX);
    this.playFeltNote(ctx, dry, wet, 659.25, t + 0.018, 0.36, 0.026, panX);
  }

  /** Crisp linen folio slide + heavy embossed seal for issuing an archival credential */
  public playCredentialStamp(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 145, 0.14, 0.65);
    this.playWoodKnock(ctx, dry, wet, t + 0.045, 215, 0.1, 0.72);
    this.playBrassResonance(ctx, dry, wet, 740, t + 0.02, 0.2, 0.016);
    this.playFeltNote(ctx, dry, wet, 293.66, t + 0.03, 0.55, 0.042);
    this.playFeltNote(ctx, dry, wet, 440.0, t + 0.08, 0.62, 0.032);
  }

  /** Subtle felt-table shift when opening or closing a modal sheet */
  public playDrawerShift(open = true): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, open ? 180 : 132, 0.075, 0.45);
    this.playFeltNote(ctx, dry, wet, open ? 392.0 : 293.66, t + 0.015, 0.34, 0.025);
  }

  /** Crisp oak gavel / brass latch confirmation for moderation actions */
  public playGavelStrike(heavy = false): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, heavy ? 98 : 162, heavy ? 0.2 : 0.12, heavy ? 0.68 : 0.55);
    this.playBrassResonance(ctx, dry, wet, heavy ? 490 : 760, t + 0.01, 0.22, 0.015);
    if (heavy) {
      this.playWoodKnock(ctx, dry, wet, t + 0.065, 134, 0.14, 0.52);
      this.playFeltNote(ctx, dry, wet, 146.83, t + 0.02, 0.56, 0.042);
    } else {
      this.playFeltNote(ctx, dry, wet, 329.63, t + 0.015, 0.3, 0.028);
    }
  }

  /** Brass lock release + warm two-note chime when Owner signs in */
  public playAccessGranted(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 220, 0.1, 0.72);
    this.playBrassResonance(ctx, dry, wet, 880, t + 0.02, 0.32, 0.018);
    this.playFeltNote(ctx, dry, wet, 440.0, t + 0.03, 0.42, 0.038);
    this.playFeltNote(ctx, dry, wet, 659.25, t + 0.1, 0.52, 0.036);
  }

  /** Crisp silver/brass Syndicate coin flick-spin ring into the air */
  public playCoinFlip(panX = 0.55): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    // Thumbnail snap + bright metallic ring partials
    this.playWoodKnock(ctx, dry, wet, t, 460, 0.065, 0.85, panX);
    this.playBrassResonance(ctx, dry, wet, 2180, t + 0.002, 0.46, 0.026, panX);
    this.playBrassResonance(ctx, dry, wet, 3290, t + 0.004, 0.34, 0.014, panX);

    // Subtle rising airborne spin flutter
    const flutter = ctx.createOscillator();
    flutter.type = 'sine';
    flutter.frequency.setValueAtTime(1480, t);
    flutter.frequency.exponentialRampToValueAtTime(1860, t + 0.32);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.012, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    flutter.connect(gain);
    this.routeWithPan(ctx, gain, dry, wet, panX);
    flutter.start(t);
    flutter.stop(t + 0.38);
  }

  /** Multi-bounce heavy coin landing & settling onto archival blotter */
  public playCoinLand(panX = 0.55): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    const bounces = [
      { offset: 0, gain: 0.12, pitch: 185, ringFreq: 1680 },
      { offset: 0.082, gain: 0.072, pitch: 235, ringFreq: 1840 },
      { offset: 0.145, gain: 0.038, pitch: 290, ringFreq: 1980 },
    ];
    for (const b of bounces) {
      this.playWoodKnock(ctx, dry, wet, t + b.offset, b.pitch, b.gain, 0.65, panX);
      this.playBrassResonance(ctx, dry, wet, b.ringFreq, t + b.offset + 0.002, 0.08, b.gain * 0.13, panX);
    }
  }

  /** Crisp ledger roulette ratchet step while spinning Draw Member */
  public playRouletteTick(progress = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const norm = Math.max(0, Math.min(1, progress));
    this.playWoodKnock(ctx, dry, wet, t, 220 + norm * 140, 0.068, 0.72);
    this.playBrassResonance(ctx, dry, wet, 1080 + norm * 420, t, 0.045, 0.009);
  }

  /** Smooth rising parchment & air glide when returning to top of scroll */
  public playScrollReturn(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(1750, t + 0.34);
    filter.Q.setValueAtTime(0.95, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.062, t + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 0.8, 0.4);

    this.playFeltNote(ctx, dry, wet, 392.0, t + 0.02, 0.36, 0.028);
    this.playFeltNote(ctx, dry, wet, 587.33, t + 0.09, 0.42, 0.024);
  }

  /** Resonant cast-brass service desk bell strike with inharmonic bronze partials */
  public playDeskBellStrike(panX = -0.35, combo = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    // Metallic striker clapper impact
    this.playWoodKnock(ctx, dry, wet, t, 420 + Math.min(4, combo) * 18, 0.11, 0.85, panX);

    // Cast bronze bell partials (inharmonic overtones with natural long shimmer)
    const partials: Array<{ freq: number; dur: number; amp: number }> = [
      { freq: 1174.66, dur: 1.45, amp: 0.044 },
      { freq: 1409.59, dur: 1.05, amp: 0.022 },
      { freq: 1762.0, dur: 0.85, amp: 0.018 },
      { freq: 2349.32, dur: 0.62, amp: 0.016 },
      { freq: 3135.96, dur: 0.38, amp: 0.009 },
    ];

    for (const p of partials) {
      this.playBrassResonance(ctx, dry, wet, p.freq, t + 0.002, p.dur, p.amp, panX);
    }
  }

  /** Crisp brass push-pin latch into archival cork & parchment */
  public playPinLatch(pinned = true): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, pinned ? 295 : 210, 0.09, 0.78);
    this.playBrassResonance(ctx, dry, wet, pinned ? 1640 : 1120, t + 0.006, 0.14, 0.014);
    this.playFeltNote(ctx, dry, wet, pinned ? 659.25 : 440.0, t + 0.012, 0.22, 0.022);
  }

  /** Layered card deck riffle when switching to Dossier Cards view */
  public playCardShuffle(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    for (let i = 0; i < 4; i += 1) {
      const start = t + i * 0.032;
      const pan = -0.22 + i * 0.15;
      this.playWoodKnock(ctx, dry, wet, start, 210 + i * 32, 0.045, 0.68, pan);

      const src = ctx.createBufferSource();
      src.buffer = this.getPaperBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450 + i * 240, start);
      filter.Q.setValueAtTime(1.15, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.038, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.055);

      src.connect(filter);
      filter.connect(gain);
      this.routeWithPan(ctx, gain, dry, wet, pan);
      src.start(start, Math.random() * 0.9, 0.065);
    }
    this.playFeltNote(ctx, dry, wet, 523.25, t + 0.12, 0.28, 0.024);
  }

  /** Crisp typewriter carriage-return bell chime when signing or submitting */
  public playTypewriterBell(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 310, 0.07, 0.85, 0.18);
    this.playBrassResonance(ctx, dry, wet, 1975.5, t + 0.004, 0.56, 0.026, 0.18);
    this.playBrassResonance(ctx, dry, wet, 3951.0, t + 0.006, 0.34, 0.011, 0.18);
  }

  /** Subtle warm pulse chord when cycling Chronometer to Guild Pulse mode */
  public playGuildPulsePing(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 200, 0.06, 0.5, -0.2);
    this.playFeltNote(ctx, dry, wet, 392.0, t + 0.01, 0.36, 0.032, -0.2);
    this.playFeltNote(ctx, dry, wet, 587.33, t + 0.055, 0.42, 0.026, -0.2);
  }

  /** Mechanical pocket chronometer balance-wheel tick / tock */
  public playChronometerTick(isTock: boolean, panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, isTock ? 420 : 495, 0.028, 0.65, panX);
    this.playBrassResonance(ctx, dry, wet, isTock ? 2480 : 2920, t, 0.036, 0.009, panX);
  }

  /** Tactile brass crown button press for chronometer start/pause/reset */
  public playChronometerToggle(started: boolean, panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, started ? 330 : 240, 0.08, 0.72, panX);
    this.playBrassResonance(ctx, dry, wet, started ? 1860 : 1240, t + 0.004, 0.14, 0.014, panX);
  }

  /** Crisp index-drawer latch when opening the archival command palette */
  public playPaletteOpen(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, 260, 0.055, 0.62);
    this.playBrassResonance(ctx, dry, wet, 1520, t + 0.005, 0.11, 0.01);
  }

  /** Multi-bounce weighted ivory & brass syndicate die roll on oak blotter */
  public playDiceRoll(panX = 0.25): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    const taps = [
      { offset: 0, pitch: 440, gain: 0.085, ring: 1480, panOffset: -0.06 },
      { offset: 0.09, pitch: 380, gain: 0.095, ring: 1320, panOffset: 0.04 },
      { offset: 0.19, pitch: 495, gain: 0.072, ring: 1620, panOffset: -0.02 },
      { offset: 0.295, pitch: 315, gain: 0.055, ring: 1180, panOffset: 0.03 },
      { offset: 0.39, pitch: 540, gain: 0.032, ring: 1740, panOffset: 0 },
    ];
    for (const tap of taps) {
      const p = Math.max(-0.9, Math.min(0.9, panX + tap.panOffset));
      this.playWoodKnock(ctx, dry, wet, t + tap.offset, tap.pitch, tap.gain, 0.85, p);
      this.playBrassResonance(ctx, dry, wet, tap.ring, t + tap.offset + 0.002, 0.075, tap.gain * 0.14, p);
    }
    this.playFeltNote(ctx, dry, wet, 587.33, t + 0.42, 0.24, 0.022, panX);
  }

  /** Heavy brass & ebony seal stamp plunge onto warm wax and desk blotter */
  public playDeskStampPress(panX = 0.05, styleIdx = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    const basePitch = 94 + (styleIdx % 3) * 14;
    // Heavy desk blotter thump
    this.playWoodKnock(ctx, dry, wet, t, basePitch, 0.19, 0.72, panX);
    // Warm wax compression crisp crackle
    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1180, t);
    bp.Q.setValueAtTime(1.4, t);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, t);
    nGain.gain.linearRampToValueAtTime(0.048, t + 0.012);
    nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(bp);
    bp.connect(nGain);
    this.routeWithPan(ctx, nGain, dry, wet, panX);
    src.start(t, Math.random() * 0.6, 0.11);

    // Brass handle spring-release snap + resonant seal ring
    this.playWoodKnock(ctx, dry, wet, t + 0.075, 240 + (styleIdx % 3) * 28, 0.075, 0.75, panX);
    this.playBrassResonance(ctx, dry, wet, 780 + (styleIdx % 3) * 110, t + 0.008, 0.26, 0.022, panX);
    this.playFeltNote(ctx, dry, wet, 293.66 + (styleIdx % 3) * 32, t + 0.02, 0.34, 0.028, panX);
  }

  /** Clean desk foley audition cadence for Settings modal volume preview */
  public playFoleyAudition(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 220, 0.11, 0.75, -0.2);
    this.playBrassResonance(ctx, dry, wet, 1174.66, t + 0.09, 0.42, 0.024, 0);
    this.playFeltNote(ctx, dry, wet, 587.33, t + 0.18, 0.46, 0.032, 0.2);
  }

  /** Brass telegraph Morse tone */
  public playMorseBeep(isDash = false, panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const dur = isDash ? 0.19 : 0.07;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, t);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.065, t + 0.008);
    g.gain.setValueAtTime(0.06, t + Math.max(0.012, dur - 0.014));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    this.routeWithPan(ctx, g, dry, wet, panX);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Mechanical chess clock toggle lever clack */
  public playChessClockSwitch(side: 'a' | 'b', panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const pitch = side === 'a' ? 310 : 255;
    this.playWoodKnock(ctx, dry, wet, t, pitch, 0.15, 0.8, panX);
    this.playBrassResonance(ctx, dry, wet, side === 'a' ? 1280 : 1090, t + 0.004, 0.12, 0.022, panX);
  }

  /** Mechanical brass metronome escapement tick (beat 1 accented) */
  public playMetronomeTick(accent = false, panX = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, accent ? 540 : 390, accent ? 0.16 : 0.105, 0.9, panX);
    if (accent) {
      this.playBrassResonance(ctx, dry, wet, 1520, t + 0.002, 0.09, 0.022, panX);
    }
  }
}

export const soundEngine = new ArchivalSoundEngine();
