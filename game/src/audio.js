// Gobble Rush — every sound is synthesised with WebAudio, so the game
// ships no audio files at all. A sound is a short envelope over one or two
// oscillators; the jingle is a tiny note queue.
const NOTES = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5 };

export function createAudio() {
  let context = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch (error) {
      context = null;
    }
    return context;
  }

  function tone(frequency, duration, type, volume, when = 0, slideTo = null) {
    const audio = ensure();
    if (!audio || muted) return;
    try {
      const start = audio.currentTime + when;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.05);
    } catch (error) {
      // A sound failing must never break the game.
    }
  }

  function noise(duration, volume) {
    const audio = ensure();
    if (!audio || muted) return;
    try {
      const length = Math.floor(audio.sampleRate * duration);
      const buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
      const source = audio.createBufferSource();
      const gain = audio.createGain();
      source.buffer = buffer;
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(audio.destination);
      source.start();
    } catch (error) {
      // Ignore audio failures.
    }
  }

  const MELODY = [NOTES.E5, NOTES.G5, NOTES.A5, NOTES.C6, NOTES.A5, NOTES.G5, NOTES.E5, NOTES.D5];
  return {
    unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopMusic();
      return muted;
    },
    jump() {
      tone(280, 0.18, 'sine', 0.16, 0, 620);
    },
    doubleJump() {
      tone(420, 0.16, 'sine', 0.14, 0, 880);
    },
    dash() {
      noise(0.18, 0.12);
      tone(900, 0.14, 'sawtooth', 0.05, 0, 240);
    },
    corn(combo) {
      const base = 660 + Math.min(combo, 8) * 40;
      tone(base, 0.09, 'triangle', 0.16);
      tone(base * 1.5, 0.12, 'triangle', 0.14, 0.07);
    },
    feather() {
      tone(NOTES.C6, 0.1, 'triangle', 0.16);
      tone(NOTES.E5, 0.1, 'triangle', 0.16, 0.08);
      tone(NOTES.G5, 0.16, 'triangle', 0.16, 0.16);
    },
    hit() {
      noise(0.22, 0.25);
      tone(140, 0.25, 'square', 0.16, 0, 60);
    },
    gobble() {
      tone(340, 0.07, 'square', 0.12, 0, 260);
      tone(300, 0.07, 'square', 0.12, 0.09, 220);
      tone(360, 0.09, 'square', 0.12, 0.18, 240);
    },
    stage() {
      tone(NOTES.C5, 0.12, 'triangle', 0.14);
      tone(NOTES.E5, 0.12, 'triangle', 0.14, 0.1);
      tone(NOTES.G5, 0.2, 'triangle', 0.14, 0.2);
    },
    fanfare() {
      [0, 1, 2, 3, 4, 5].forEach((step, index) => {
        tone(MELODY[step], 0.16, 'triangle', 0.16, index * 0.11);
      });
      tone(NOTES.C6, 0.5, 'triangle', 0.16, 0.68);
    },
    caught() {
      tone(320, 0.3, 'sawtooth', 0.14, 0, 90);
      tone(220, 0.4, 'sawtooth', 0.12, 0.22, 70);
    },
    startMusic() {
      const audio = ensure();
      if (!audio || muted || musicTimer !== null) return;
      musicTimer = window.setInterval(() => {
        if (muted) return;
        const note = MELODY[musicStep % MELODY.length];
        tone(note, 0.22, 'sine', 0.045);
        musicStep += 1;
      }, 300);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
