// Tiny WebAudio synth: every sound is generated, no audio files.
export function createAudioBank() {
  let ctx = null;
  let muted = false;
  function ensureContext() {
    if (ctx) return ctx;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }
  function tone(freq, seconds, type, gainValue, slideTo) {
    if (muted) return;
    const audio = ensureContext();
    if (!audio) return;
    if (audio.state === 'suspended') audio.resume();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(gainValue || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }
  return {
    unlock() {
      ensureContext();
    },
    setMuted(value) {
      muted = Boolean(value);
    },
    isMuted() {
      return muted;
    },
    play(eventType) {
      if (eventType === 'gem') tone(880, 0.16, 'sine', 0.07, 1320);
      else if (eventType === 'key') { tone(660, 0.14, 'triangle', 0.09); tone(990, 0.22, 'triangle', 0.07); }
      else if (eventType === 'door') tone(180, 0.4, 'sawtooth', 0.05, 90);
      else if (eventType === 'locked' || eventType === 'bump') tone(140, 0.09, 'square', 0.03);
      else if (eventType === 'trap' || eventType === 'caught') tone(320, 0.35, 'sawtooth', 0.08, 70);
      else if (eventType === 'chalk') tone(520, 0.08, 'triangle', 0.04);
      else if (eventType === 'compass') tone(1040, 0.3, 'sine', 0.06, 1560);
      else if (eventType === 'waypoint') tone(740, 0.12, 'sine', 0.05);
      else if (eventType === 'win') {
        tone(523, 0.22, 'triangle', 0.09);
        tone(659, 0.22, 'triangle', 0.09);
        tone(784, 0.34, 'triangle', 0.1);
        tone(1046, 0.5, 'triangle', 0.1);
      } else if (eventType === 'click') tone(600, 0.06, 'sine', 0.04);
    },
  };
}
