class AudioService {
    private ctx: AudioContext | null = null;
    private enabled: boolean = true; // Default ON
  
    constructor() {
      try {
        const stored = localStorage.getItem('rtl_sound');
        this.enabled = stored === null ? true : stored === 'true'; 
      } catch (e) {
        this.enabled = true;
      }
    }
  
    private getCtx() {
      if (!this.ctx) {
        const CtxClass = window.AudioContext || (window as any).webkitAudioContext;
        if (CtxClass) {
            this.ctx = new CtxClass({ latencyHint: 'interactive', sampleRate: 44100 });
        }
      }
      return this.ctx;
    }
    
    warmup() {
        if (!this.enabled) return;
        const ctx = this.getCtx();
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        // Silent burst to wake up audio thread
        if (ctx) {
            const buffer = ctx.createBuffer(1, 1, 22050);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            source.start(0);
        }
    }
  
    toggle(enable: boolean) {
      this.enabled = enable;
      localStorage.setItem('rtl_sound', String(enable));
      if (enable && this.ctx?.state === 'suspended') {
        this.ctx.resume();
      }
    }
  
    isEnabled() { return this.enabled; }
  
    play(type: 'tick' | 'success' | 'error') {
      if (!this.enabled) return;
      const ctx = this.getCtx();
      if (!ctx) return;

      if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
      }
      
      const t = ctx.currentTime;

      if (type === 'tick') {
        // Soft "Woodblock" Click
        // Shortened to ~40ms to prevent overlap perception
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(800, t);
        osc.frequency.exponentialRampToValueAtTime(300, t + 0.04);
        osc.type = 'sine';
        
        // Envelope: Instant attack, very fast decay
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.3, t + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        
        osc.start(t);
        osc.stop(t + 0.05);

      } else if (type === 'success') {
        // "Premium Chime" - Major Chord (A + C# + E)
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        // A5 (880Hz) and E6 (1318Hz)
        osc1.frequency.setValueAtTime(880, t);
        osc2.frequency.setValueAtTime(1318.51, t);
        
        osc1.type = 'sine';
        osc2.type = 'sine';

        // Envelope: Soft attack, long pleasant decay
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.15, t + 0.03); 
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

        osc1.start(t);
        osc2.start(t);
        osc1.stop(t + 0.5);
        osc2.stop(t + 0.5);

      } else if (type === 'error') {
        // Soft "Thud"
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(50, t + 0.2);
        osc.type = 'sine';
        
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.25, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        
        osc.start(t);
        osc.stop(t + 0.25);
      }
    }
}
  
export const audio = new AudioService();