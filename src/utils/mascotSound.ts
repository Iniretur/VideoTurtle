import type { AppMascot } from '../types';

export function playMascotSound(mascot: AppMascot): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (mascot === 'frog') {
      // Classic two-pulse frog ribbit ("kva-kva")
      [0, 0.16].forEach((offset) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(155, now + offset);
        osc.frequency.exponentialRampToValueAtTime(340, now + offset + 0.08);
        osc.frequency.exponentialRampToValueAtTime(190, now + offset + 0.12);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(520, now + offset);
        filter.Q.setValueAtTime(4.5, now + offset);

        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.22, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.14);
      });
    } else if (mascot === 'seal') {
      // Playful seal bark ("arf-arf")
      [0, 0.2].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        const base = idx === 0 ? 290 : 320;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(base, now + offset);
        osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + offset + 0.05);
        osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + offset + 0.15);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(720, now + offset);
        filter.Q.setValueAtTime(2.8, now + offset);

        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.28, now + offset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.17);
      });
    } else if (mascot === 'phimosis') {
      // Crisp medical monitor double-beep ("pik-pik!")
      [0, 0.16].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(idx === 0 ? 880 : 1046, now + offset);
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.12);
      });
    } else {
      // Cute turtle chirp + water bubble pop
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(360, now);
      osc1.frequency.exponentialRampToValueAtTime(590, now + 0.09);
      gain1.gain.setValueAtTime(0.001, now);
      gain1.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.13);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(480, now + 0.13);
      osc2.frequency.exponentialRampToValueAtTime(860, now + 0.21);
      gain2.gain.setValueAtTime(0.001, now + 0.13);
      gain2.gain.exponentialRampToValueAtTime(0.16, now + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.13);
      osc2.stop(now + 0.24);
    }

    setTimeout(() => {
      void ctx.close?.().catch(() => undefined);
    }, 650);
  } catch {
    // Ignore audio errors when blocked by browser autoplay policy
  }
}

export function playDiscordNotificationSound(): boolean {
  if (typeof window === 'undefined') return false;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return false;

  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume?.().catch(() => undefined);
      if (ctx.state === 'suspended') {
        void ctx.close?.().catch(() => undefined);
        return false;
      }
    }

    const now = ctx.currentTime;
    // Classic Discord-style two-note ascending chime (B5 -> E6)
    const notes = [
      { freq: 987.77, start: 0, dur: 0.085, peak: 0.16 },
      { freq: 1318.51, start: 0.075, dur: 0.16, peak: 0.2 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(n.peak, now + n.start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.01);
    }

    setTimeout(() => {
      void ctx.close?.().catch(() => undefined);
    }, 450);
    return true;
  } catch {
    return false;
  }
}
