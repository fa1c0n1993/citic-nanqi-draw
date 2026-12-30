'use strict';

let audioCtx = null;

function getAudioCtx() {
  if (audioCtx) return audioCtx;
  try {
    if (typeof wx !== 'undefined' && typeof wx.createWebAudioContext === 'function') {
      audioCtx = wx.createWebAudioContext();
    }
  } catch (e) {
    audioCtx = null;
  }
  return audioCtx;
}

function playTone(freq, durationSec, volume, type, delaySec) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + (delaySec || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume || 0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch (e) {
    // Gracefully ignore audio errors on older clients or simulators
  }
}

function vibrate(type) {
  try {
    if (typeof wx === 'undefined') return;
    if (type === 'heavy' && typeof wx.vibrateLong === 'function') {
      wx.vibrateLong();
    } else if (typeof wx.vibrateShort === 'function') {
      wx.vibrateShort({ type: type === 'medium' ? 'medium' : 'light' });
    }
  } catch (e) {
    // Ignore unsupported vibration APIs
  }
}

function playTick(cfg, step) {
  if (!cfg || cfg.soundEnabled !== false) {
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    const freq = notes[(step || 0) % notes.length];
    playTone(freq, 0.055, 0.045, 'triangle', 0);
  }
}

function playWhoosh(cfg) {
  if (!cfg || cfg.soundEnabled !== false) {
    playTone(392, 0.14, 0.05, 'sine', 0);
    playTone(587.33, 0.18, 0.045, 'triangle', 0.06);
  }
}

function playLand(cfg, isLeader) {
  if (!cfg || cfg.soundEnabled !== false) {
    if (isLeader) {
      playTone(523.25, 0.24, 0.08, 'triangle', 0);
      playTone(659.25, 0.28, 0.08, 'triangle', 0.07);
      playTone(783.99, 0.36, 0.09, 'sine', 0.14);
    } else {
      playTone(659.25, 0.18, 0.065, 'triangle', 0);
      playTone(880.0, 0.22, 0.06, 'sine', 0.05);
    }
  }
  if (!cfg || cfg.vibrateEnabled !== false) {
    vibrate(isLeader ? 'medium' : 'light');
  }
}

function playFanfare(cfg) {
  if (!cfg || cfg.soundEnabled !== false) {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      playTone(f, 0.42, 0.075, 'triangle', idx * 0.085);
    });
  }
  if (!cfg || cfg.vibrateEnabled !== false) {
    vibrate('medium');
  }
}

function playSwap(cfg) {
  if (!cfg || cfg.soundEnabled !== false) {
    playTone(440, 0.11, 0.055, 'sine', 0);
    playTone(659.25, 0.14, 0.06, 'triangle', 0.06);
  }
  if (!cfg || cfg.vibrateEnabled !== false) {
    vibrate('light');
  }
}

function playUndo(cfg) {
  if (!cfg || cfg.soundEnabled !== false) {
    playTone(587.33, 0.11, 0.05, 'sine', 0);
    playTone(440, 0.14, 0.045, 'sine', 0.06);
  }
  if (!cfg || cfg.vibrateEnabled !== false) {
    vibrate('light');
  }
}

module.exports = {
  playTick,
  playWhoosh,
  playLand,
  playFanfare,
  playSwap,
  playUndo
};
