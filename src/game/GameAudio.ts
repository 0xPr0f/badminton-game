import type { ContactQuality } from "../simulation/shuttlecock";
import type { StrokeType } from "../simulation/strokeProfiles";

type AudioContextConstructor = typeof AudioContext;

export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private flightSource: AudioBufferSourceNode | null = null;
  private flightFilter: BiquadFilterNode | null = null;
  private flightGain: GainNode | null = null;

  constructor(private readonly volume: number) {}

  private ensureContext() {
    if (this.context) return this.context;
    const AudioContextClass =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: AudioContextConstructor })
        .webkitAudioContext;
    if (!AudioContextClass || this.volume <= 0) return null;

    const context = new AudioContextClass();
    const master = context.createGain();
    master.gain.value = (this.volume / 100) * 0.7;
    master.connect(context.destination);
    this.context = context;
    this.master = master;
    return context;
  }

  resume() {
    const context = this.ensureContext();
    if (context?.state === "suspended") void context.resume();
  }

  playRacketImpact(type: StrokeType | "serve", quality: ContactQuality) {
    const context = this.ensureContext();
    if (!context || !this.master) return;
    this.resume();

    const strength =
      type === "smash" ? 1 : type === "clear" ? 0.78 : type === "drive" ? 0.7 : 0.55;
    const qualityScale = quality === "ideal" ? 1 : quality === "good" ? 0.78 : 0.55;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const impactGain = context.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(185 + strength * 115, now);
    oscillator.frequency.exponentialRampToValueAtTime(72, now + 0.065);
    impactGain.gain.setValueAtTime(0.0001, now);
    impactGain.gain.exponentialRampToValueAtTime(
      0.16 * strength * qualityScale,
      now + 0.004,
    );
    impactGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    oscillator.connect(impactGain);
    impactGain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + 0.1);
  }

  playFloorImpact() {
    this.playTransient(78, 0.07, 0.13, "sine");
  }

  playNetImpact() {
    this.playTransient(520, 0.045, 0.055, "square");
  }

  private playTransient(
    frequency: number,
    gainValue: number,
    duration: number,
    type: OscillatorType,
  ) {
    const context = this.ensureContext();
    if (!context || !this.master) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  updateFlight(speedMps: number, inFlight: boolean) {
    const context = this.ensureContext();
    if (!context || !this.master) return;
    if (!this.flightSource) this.createFlightNoise(context);
    if (!this.flightGain || !this.flightFilter) return;

    const normalized = Math.min(1, Math.max(0, (speedMps - 4) / 34));
    const now = context.currentTime;
    this.flightGain.gain.setTargetAtTime(
      inFlight ? normalized * normalized * 0.025 : 0,
      now,
      0.04,
    );
    this.flightFilter.frequency.setTargetAtTime(850 + normalized * 2650, now, 0.05);
  }

  private createFlightNoise(context: AudioContext) {
    if (!this.master) return;
    const frameCount = Math.floor(context.sampleRate * 0.5);
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    filter.type = "bandpass";
    filter.Q.value = 1.8;
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    this.flightSource = source;
    this.flightFilter = filter;
    this.flightGain = gain;
  }

  dispose() {
    try {
      this.flightSource?.stop();
    } catch {
      // The source may already have stopped during context shutdown.
    }
    void this.context?.close();
    this.context = null;
    this.master = null;
    this.flightSource = null;
    this.flightFilter = null;
    this.flightGain = null;
  }
}

