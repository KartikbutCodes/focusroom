import { getSoundSettingsSnapshot } from "./storage";
import type { FocusTone } from "./types";

interface SoundNote {
  frequency: number;
  startAt: number;
  duration: number;
  gain: number;
  waveform?: OscillatorType;
}

interface WelcomeBackDefinition {
  baseFrequency: number;
  frequencyPerIntensity: number;
  duration: number;
  baseGain: number;
  gainPerIntensity: number;
  triangleThreshold: number;
  overtoneThreshold: number;
  overtoneFrequencyMultiplier: number;
  overtoneFrequencyPerIntensity: number;
  overtoneDuration: number;
  overtoneBaseGain: number;
  overtoneGainPerIntensity: number;
  midFrequency: number;
  midFrequencyPerIntensity: number;
  midDuration: number;
  midGain: number;
}

interface SoundDefinitions {
  focusStart: readonly SoundNote[];
  pause: readonly SoundNote[];
  resume: readonly SoundNote[];
  breakStart: readonly SoundNote[];
  sessionComplete: readonly SoundNote[];
  stoppedEarly: readonly SoundNote[];
  welcomeBack: WelcomeBackDefinition;
  streakDay: readonly SoundNote[];
}

const SOUND_DEFINITIONS: SoundDefinitions = {
  focusStart: [
    { frequency: 523.25, startAt: 0, duration: 0.13, gain: 0.4 },
    { frequency: 659.25, startAt: 0.11, duration: 0.18, gain: 0.42 },
  ],
  pause: [{ frequency: 392, startAt: 0, duration: 0.16, gain: 0.38 }],
  resume: [
    { frequency: 440, startAt: 0, duration: 0.12, gain: 0.36 },
    { frequency: 554.37, startAt: 0.1, duration: 0.17, gain: 0.4 },
  ],
  breakStart: [
    { frequency: 392, startAt: 0, duration: 0.17, gain: 0.38 },
    { frequency: 493.88, startAt: 0.12, duration: 0.22, gain: 0.4 },
  ],
  sessionComplete: [
    { frequency: 523.25, startAt: 0, duration: 0.2, gain: 0.42 },
    { frequency: 659.25, startAt: 0.13, duration: 0.22, gain: 0.44 },
    { frequency: 783.99, startAt: 0.27, duration: 0.25, gain: 0.46 },
    { frequency: 1046.5, startAt: 0.42, duration: 0.4, gain: 0.48 },
  ],
  stoppedEarly: [
    {
      frequency: 196,
      startAt: 0,
      duration: 0.2,
      gain: 0.42,
      waveform: "triangle",
    },
  ],
  welcomeBack: {
    baseFrequency: 76,
    frequencyPerIntensity: 6,
    duration: 0.18,
    baseGain: 0.56,
    gainPerIntensity: 0.025,
    triangleThreshold: 2,
    overtoneThreshold: 2,
    overtoneFrequencyMultiplier: 2.15,
    overtoneFrequencyPerIntensity: 5,
    overtoneDuration: 0.08,
    overtoneBaseGain: 0.12,
    overtoneGainPerIntensity: 0.02,
    midFrequency: 440,
    midFrequencyPerIntensity: 16,
    midDuration: 0.1,
    midGain: 0.72,
  },
  streakDay: [
    { frequency: 659.25, startAt: 0, duration: 0.17, gain: 0.36 },
    { frequency: 783.99, startAt: 0.12, duration: 0.19, gain: 0.4 },
    { frequency: 987.77, startAt: 0.25, duration: 0.24, gain: 0.42 },
    { frequency: 1318.51, startAt: 0.4, duration: 0.36, gain: 0.44 },
  ],
};

const MAX_OUTPUT_GAIN = 0.22;

let audioContext: AudioContext | null = null;
let audioUnlocked = false;

function resumeAudioContextFromGesture(): void {
  if (typeof window === "undefined") return;
  if (audioContext?.state === "closed") {
    audioContext = null;
  }
  if (audioContext === null) {
    const AudioContextConstructor =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextConstructor) return;

    try {
      audioContext = new AudioContextConstructor();
    } catch {
      return;
    }
  }

  if (audioContext.state === "suspended") {
    try {
      void audioContext.resume().catch(() => {});
    } catch {
      return;
    }
  }
}

export function unlockAudioAfterInteraction(): () => void {
  if (typeof window === "undefined") return () => {};

  function unlock() {
    audioUnlocked = true;
    resumeAudioContextFromGesture();
  }

  window.addEventListener("click", unlock, true);
  window.addEventListener("keydown", unlock, true);
  return () => {
    window.removeEventListener("click", unlock, true);
    window.removeEventListener("keydown", unlock, true);
  };
}

function playNotes(
  notes: readonly SoundNote[],
  intensity = 1,
): boolean {
  const settings = getSoundSettingsSnapshot();
  if (settings.muted || settings.volume <= 0) return true;

  if (!audioUnlocked || audioContext === null || audioContext.state === "closed") {
    return false;
  }
  const context = audioContext;

  try {
    const baseTime = context.currentTime;

    for (const note of notes) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const startAt = baseTime + note.startAt;
      const endAt = startAt + note.duration;
      const peakGain = Math.min(
        MAX_OUTPUT_GAIN,
        MAX_OUTPUT_GAIN * settings.volume * note.gain * intensity,
      );

      oscillator.type = note.waveform ?? "sine";
      oscillator.frequency.setValueAtTime(note.frequency, startAt);
      envelope.gain.setValueAtTime(0.0001, startAt);
      envelope.gain.linearRampToValueAtTime(
        Math.max(0.0001, peakGain),
        startAt + Math.min(0.025, note.duration / 3),
      );
      envelope.gain.exponentialRampToValueAtTime(0.0001, endAt);

      oscillator.connect(envelope);
      envelope.connect(context.destination);
      oscillator.onended = () => {
        try {
          oscillator.disconnect();
          envelope.disconnect();
        } catch {
          // A disconnected audio node needs no further cleanup.
        }
      };
      oscillator.start(startAt);
      oscillator.stop(endAt + 0.02);
    }
    return true;
  } catch {
    // Audio is optional; unsupported or blocked playback should never interrupt the timer.
    return false;
  }
}

export function playFocusStartSound(): void {
  playNotes(SOUND_DEFINITIONS.focusStart);
}

export function playPauseSound(): void {
  playNotes(SOUND_DEFINITIONS.pause);
}

export function playResumeSound(): void {
  playNotes(SOUND_DEFINITIONS.resume);
}

export function playBreakStartSound(): void {
  playNotes(SOUND_DEFINITIONS.breakStart);
}

export function playSessionCompleteSound(): void {
  playNotes(SOUND_DEFINITIONS.sessionComplete);
}

export function playStoppedEarlySound(): void {
  playNotes(SOUND_DEFINITIONS.stoppedEarly);
}

export async function playWelcomeBackSound(
  tone: FocusTone,
  distractions: number,
): Promise<void> {
  const settings = getSoundSettingsSnapshot();
  if (settings.muted || settings.volume <= 0) return;

  const context = audioContext;
  if (!audioUnlocked || context === null || context.state === "closed") {
    console.warn(
      "Focusroom could not play the welcome-back sound because audio playback is blocked.",
    );
    return;
  }

  try {
    await context.resume();
    if (context.state !== "running") {
      console.warn(
        "Focusroom could not play the welcome-back sound because audio playback is blocked.",
      );
      return;
    }
  } catch {
    console.warn(
      "Focusroom could not play the welcome-back sound because audio playback is blocked.",
    );
    return;
  }

  const definition = SOUND_DEFINITIONS.welcomeBack;
  const toneIntensity = { gentle: 0, strict: 1, savage: 2 }[tone];
  const intensity = Math.min(
    4,
    toneIntensity + Math.max(0, distractions - 1),
  );
  const baseFrequency =
    definition.baseFrequency + definition.frequencyPerIntensity * intensity;
  const notes: SoundNote[] = [
    {
      frequency: baseFrequency,
      startAt: 0,
      duration: definition.duration,
      gain: definition.baseGain + definition.gainPerIntensity * intensity,
      waveform:
        intensity >= definition.triangleThreshold ? "triangle" : "sine",
    },
    {
      frequency:
        definition.midFrequency +
        definition.midFrequencyPerIntensity * intensity,
      startAt: 0.012,
      duration: definition.midDuration,
      gain: definition.midGain,
      waveform: "triangle",
    },
  ];

  if (intensity >= definition.overtoneThreshold) {
    notes.push({
      frequency:
        baseFrequency * definition.overtoneFrequencyMultiplier +
        definition.overtoneFrequencyPerIntensity * intensity,
      startAt: 0.008,
      duration: definition.overtoneDuration,
      gain:
        definition.overtoneBaseGain +
        definition.overtoneGainPerIntensity * intensity,
      waveform: "triangle",
    });
  }
  if (!playNotes(notes)) {
    console.warn(
      "Focusroom could not play the welcome-back sound because audio playback is blocked.",
    );
  }
}

export function playStreakDaySound(delayMs = 0): void {
  if (delayMs <= 0 || typeof window === "undefined") {
    playNotes(SOUND_DEFINITIONS.streakDay);
    return;
  }
  window.setTimeout(
    () => playNotes(SOUND_DEFINITIONS.streakDay),
    delayMs,
  );
}

export function playPhaseChime(nextPhase: "focus" | "break"): void {
  if (nextPhase === "break") {
    playSessionCompleteSound();
  } else {
    playFocusStartSound();
  }
}
