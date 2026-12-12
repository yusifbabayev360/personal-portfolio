(() => {
  const soundButtons = [...document.querySelectorAll("[data-sound-toggle]")];
  const ambientButton = document.querySelector("[data-ambient-toggle]");
  const storageKey = "portfolio-sound-muted";
  const ambientTempo = 88;
  const ambientStepDuration = 60 / ambientTempo / 2;
  // Eight 2/4 bars, with each entry representing one eighth-note slot.
  const ambientMelody = [
    659.25, null, 783.99, 659.25,
    440, 523.25, 659.25, null,
    440, 523.25, 698.46, 523.25,
    392, 493.88, 587.33, null,
    587.33, 523.25, 659.25, 783.99,
    659.25, 523.25, 440, null,
    523.25, 440, 349.23, 440,
    493.88, 587.33, 783.99, null
  ];
  const ambientBass = [
    130.81, 110, 87.31, 98,
    130.81, 110, 87.31, 98
  ];

  let muted = false;
  let audioContext;
  let walking = false;
  let stepTimer;
  let ambientEnabled = false;
  let ambientTimer;
  let ambientVoices = new Set();
  let ambientStep = 0;
  let ambientStartTime = 0;
  let lastUnlockTime = 0;

  try {
    muted = window.localStorage.getItem(storageKey) === "true";
  } catch {
    muted = false;
  }

  const getAudioContext = () => {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      return null;
    }

    try {
      if (!audioContext || audioContext.state === "closed") {
        audioContext = new AudioContextConstructor();
      }
      if (audioContext.state === "suspended") {
        audioContext.resume().catch(() => {});
      }
      return audioContext;
    } catch {
      return null;
    }
  };

  const playTone = (frequency, duration, volume, type = "sine", endFrequency = frequency, delay = 0) => {
    if (muted) {
      return;
    }
    const context = getAudioContext();
    if (!context) {
      return;
    }

    try {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const startTime = context.currentTime + delay;
      const peak = Math.max(volume, 0.0002);
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, startTime);
      if (endFrequency !== frequency) {
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(endFrequency, 1), startTime + duration);
      }
      envelope.gain.setValueAtTime(0.0001, startTime);
      envelope.gain.exponentialRampToValueAtTime(peak, startTime + Math.min(0.01, duration / 3));
      envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      oscillator.connect(envelope);
      envelope.connect(context.destination);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration + 0.01);
    } catch {
      return;
    }
  };

  const playTap = () => playTone(740, 0.04, 0.02, "sine", 560);
  const playSwitch = () => {
    playTone(1080, 0.026, 0.022, "square", 700);
    playTone(290, 0.065, 0.028, "triangle", 165, 0.008);
  };
  const playFootstep = () => playTone(125, 0.075, 0.03, "triangle", 72);
  const playUnlock = () => {
    const now = performance.now();
    if (now - lastUnlockTime < 120) {
      return;
    }
    lastUnlockTime = now;
    playTone(660, 0.16, 0.024, "sine", 880);
    playTone(880, 0.22, 0.02, "sine", 1175, 0.075);
  };

  const startFootsteps = () => {
    if (muted || !walking || stepTimer) {
      return;
    }
    playFootstep();
    stepTimer = window.setInterval(playFootstep, 420);
  };

  const stopFootsteps = () => {
    window.clearInterval(stepTimer);
    stepTimer = undefined;
  };

  const stopAmbient = () => {
    window.clearInterval(ambientTimer);
    ambientTimer = undefined;
    ambientStep = 0;
    ambientStartTime = 0;
    const voices = [...ambientVoices];
    ambientVoices.clear();
    if (!audioContext || audioContext.state === "closed") {
      return;
    }

    const stopTime = audioContext.currentTime;
    voices.forEach(({ source, envelope }) => {
      try {
        const gain = envelope.gain;
        if (typeof gain.cancelAndHoldAtTime === "function") {
          gain.cancelAndHoldAtTime(stopTime);
        } else {
          const currentGain = Math.max(gain.value, 0.0001);
          gain.cancelScheduledValues(stopTime);
          gain.setValueAtTime(currentGain, stopTime);
        }
        gain.linearRampToValueAtTime(0.0001, stopTime + 0.012);
        source.stop(stopTime + 0.015);
      } catch {
        return;
      }
    });
  };

  const disableAmbient = () => {
    ambientEnabled = false;
    if (ambientButton) {
      ambientButton.textContent = "Music: Off";
      ambientButton.setAttribute("aria-pressed", "false");
      ambientButton.disabled = true;
    }
    stopAmbient();
  };

  const trackAmbientVoice = (source, envelope, extraNodes = []) => {
    const voice = { source, envelope };
    ambientVoices.add(voice);
    source.onended = () => {
      ambientVoices.delete(voice);
      [source, ...extraNodes, envelope].forEach((node) => node.disconnect());
    };
  };

  const scheduleAmbientTone = (frequency, startTime, duration, volume, type, decayLevel) => {
    const context = audioContext;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const decayTime = startTime + Math.min(duration * 0.35, 0.12);
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startTime);
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.linearRampToValueAtTime(volume, startTime + 0.009);
    envelope.gain.exponentialRampToValueAtTime(Math.max(volume * decayLevel, 0.0001), decayTime);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.01);
    trackAmbientVoice(oscillator, envelope);
  };

  const scheduleAmbientTick = (startTime, volume) => {
    const context = audioContext;
    const bufferLength = Math.ceil(context.sampleRate * 0.035);
    const noiseBuffer = context.createBuffer(1, bufferLength, context.sampleRate);
    const noise = noiseBuffer.getChannelData(0);
    for (let index = 0; index < noise.length; index += 1) {
      noise[index] = Math.random() * 2 - 1;
    }

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = noiseBuffer;
    filter.type = "highpass";
    filter.frequency.setValueAtTime(5600, startTime);
    filter.Q.setValueAtTime(0.7, startTime);
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.linearRampToValueAtTime(volume, startTime + 0.003);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.03);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(context.destination);
    source.start(startTime);
    source.stop(startTime + 0.035);
    trackAmbientVoice(source, envelope, [filter]);
  };

  const startAmbient = () => {
    if (!ambientEnabled || muted || ambientVoices.size) {
      return;
    }
    const context = getAudioContext();
    if (!context) {
      return;
    }

    ambientStartTime = context.currentTime + 0.04;
    ambientStep = 0;

    const scheduleUpcomingNotes = () => {
      try {
        const scheduleThrough = context.currentTime + 0.12;
        const earliestStep = Math.ceil((context.currentTime - ambientStartTime) / ambientStepDuration);
        ambientStep = Math.max(ambientStep, earliestStep);

        while (ambientStartTime + ambientStep * ambientStepDuration < scheduleThrough) {
          const slot = ambientStep % ambientMelody.length;
          const startTime = ambientStartTime + ambientStep * ambientStepDuration;
          const melodyNote = ambientMelody[slot];
          if (melodyNote) {
            const noteDuration = ambientStepDuration * 0.82;
            scheduleAmbientTone(melodyNote, startTime, noteDuration, 0.02, "sine", 0.32);
            scheduleAmbientTone(melodyNote * 2, startTime, noteDuration * 0.72, 0.0035, "triangle", 0.18);
          }

          if (slot % 2 === 0) {
            const beat = slot / 2;
            scheduleAmbientTick(startTime, beat % 2 === 0 ? 0.002 : 0.0015);
            if (beat % 2 === 0) {
              const bar = Math.floor(beat / 2);
              scheduleAmbientTone(ambientBass[bar], startTime, ambientStepDuration * 3.4, 0.014, "triangle", 0.58);
            }
          }
          ambientStep += 1;
        }
      } catch (error) {
        stopAmbient();
        console.warn("The ambient music loop stopped unexpectedly.", error);
      }
    };

    scheduleUpcomingNotes();
    ambientTimer = window.setInterval(scheduleUpcomingNotes, 25);
  };

  const syncSoundButtons = () => {
    soundButtons.forEach((button) => {
      button.textContent = muted ? "Sound: Off" : "Sound: On";
      button.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
      button.setAttribute("aria-pressed", String(muted));
    });
  };

  const setMuted = (isMuted) => {
    muted = Boolean(isMuted);
    try {
      window.localStorage.setItem(storageKey, String(muted));
    } catch {
      // The sound preference still applies for this page when storage is unavailable.
    }
    syncSoundButtons();

    if (muted) {
      stopFootsteps();
      stopAmbient();
    } else {
      startFootsteps();
      startAmbient();
    }
  };

  soundButtons.forEach((button) => {
    button.addEventListener("click", () => setMuted(!muted));
  });
  syncSoundButtons();

  if (ambientButton) {
    ambientButton.addEventListener("click", () => {
      ambientEnabled = !ambientEnabled;
      ambientButton.textContent = `Music: ${ambientEnabled ? "On" : "Off"}`;
      ambientButton.setAttribute("aria-pressed", String(ambientEnabled));
      if (ambientEnabled) {
        startAmbient();
      } else {
        stopAmbient();
      }
    });
  }

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    const control = event.target.closest("button, a, [role='button'], .project-card");
    if (!control || control.matches("[data-stage-input]")) {
      return;
    }
    if (control.matches(".logic-switch")) {
      playSwitch();
      return;
    }
    playTap();
  });

  window.addEventListener("logic-lab:input", (event) => {
    const { gate, input, isOn } = event.detail || {};
    if (["and", "or", "not"].includes(gate) && ["a", "b"].includes(input) && typeof isOn === "boolean") {
      playSwitch();
    }
  });

  const gateOutputs = new Map();
  window.addEventListener("logic-lab:statechange", (event) => {
    const { gate, output } = event.detail || {};
    if (!["and", "or", "not"].includes(gate) || typeof output !== "boolean") {
      return;
    }
    const wasUnlocked = gateOutputs.get(gate) === true;
    gateOutputs.set(gate, output);
    if (output && !wasUnlocked) {
      playUnlock();
    }
  });

  window.portfolioSound = Object.freeze({
    setWalking(isWalking) {
      const wasWalking = walking;
      walking = Boolean(isWalking);
      if (walking) {
        startFootsteps();
      } else if (wasWalking || stepTimer) {
        stopFootsteps();
      }
    },
    disableAmbient() {
      disableAmbient();
    }
  });
})();
