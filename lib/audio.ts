export class BusAudio {
  private context: AudioContext | null = null;
  private engine: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private hornOsc: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private getContext() {
    if (typeof window === "undefined") return null;
    const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!this.context) this.context = new Ctx();
    if (this.context.state === "suspended") void this.context.resume();
    return this.context;
  }
  startEngine() {
    const ctx = this.getContext(); if (!ctx || this.engine) return;
    this.engine = ctx.createOscillator(); this.engineGain = ctx.createGain();
    this.engine.type = "sawtooth"; this.engine.frequency.value = 48;
    this.engineGain.gain.value = 0.0001;
    this.engine.connect(this.engineGain); this.engineGain.connect(ctx.destination); this.engine.start();
  }
  setEngine(speed: number, rpm: number) {
    if (!this.engine || !this.engineGain || !this.context) return;
    this.engine.frequency.setTargetAtTime(38 + rpm / 24, this.context.currentTime, 0.12);
    this.engineGain.gain.setTargetAtTime(speed > 0 ? 0.018 : 0.006, this.context.currentTime, 0.18);
  }
  stopEngine() {
    try { this.engine?.stop(); } catch {}
    this.engine = null; this.engineGain = null;
  }
  horn() {
    const ctx = this.getContext(); if (!ctx) return;
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = "square"; osc.frequency.value = 360; gain.gain.value = 0.09;
    osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.32);
  }
  indicator() {
    const ctx = this.getContext(); if (!ctx) return;
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = "sine"; osc.frequency.value = 880; gain.gain.value = 0.035;
    osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.07);
  }
  dispose() { this.stopEngine(); void this.context?.close(); this.context = null; }
}
