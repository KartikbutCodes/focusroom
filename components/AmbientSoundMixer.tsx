"use client";

import { useEffect, useRef, useState } from "react";
import type {
  AmbientLayerId,
  AmbientSoundSettings,
  SoundSettings,
} from "@/lib/types";

interface AmbientSoundMixerProps {
  settings: AmbientSoundSettings;
  globalSoundSettings: SoundSettings;
  focusRunning: boolean;
  onSettingsChange: (settings: AmbientSoundSettings) => void;
}

interface AmbientLayerGraph {
  gain: GainNode;
  filter: BiquadFilterNode;
  source: AudioBufferSourceNode;
  modulation?: OscillatorNode;
  modulationGain?: GainNode;
}

interface AmbientGraph {
  context: AudioContext;
  master: GainNode;
  layers: Record<AmbientLayerId, AmbientLayerGraph>;
}

const LAYER_LABELS: Record<AmbientLayerId, string> = {
  rain: "Rain",
  brownNoise: "Brown noise",
  fireplace: "Fireplace crackle",
  wind: "Wind",
  cafe: "Soft cafe murmur",
};

const LAYER_ORDER: AmbientLayerId[] = [
  "rain",
  "brownNoise",
  "fireplace",
  "wind",
  "cafe",
];

const FILTER_SETTINGS: Record<
  AmbientLayerId,
  { type: BiquadFilterType; frequency: number; q: number }
> = {
  rain: { type: "lowpass", frequency: 5200, q: 0.6 },
  brownNoise: { type: "lowpass", frequency: 320, q: 0.7 },
  fireplace: { type: "bandpass", frequency: 740, q: 0.8 },
  wind: { type: "lowpass", frequency: 720, q: 0.45 },
  cafe: { type: "bandpass", frequency: 1150, q: 0.45 },
};

function createNoiseBuffer(
  context: AudioContext,
  layer: AmbientLayerId,
): AudioBuffer {
  const length = context.sampleRate * 2;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let brownSample = 0;

  for (let index = 0; index < length; index += 1) {
    const whiteSample = Math.random() * 2 - 1;
    if (layer === "brownNoise") {
      brownSample = (brownSample + 0.025 * whiteSample) / 1.025;
      samples[index] = brownSample * 3.5;
    } else {
      samples[index] = whiteSample;
    }
  }
  return buffer;
}

function createAmbientGraph(
  settings: AmbientSoundSettings,
): AmbientGraph {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  const layers = {} as Record<AmbientLayerId, AmbientLayerGraph>;

  for (const id of LAYER_ORDER) {
    const source = context.createBufferSource();
    source.buffer = createNoiseBuffer(context, id);
    source.loop = true;

    const filter = context.createBiquadFilter();
    const filterSettings = FILTER_SETTINGS[id];
    filter.type = filterSettings.type;
    filter.frequency.value = filterSettings.frequency;
    filter.Q.value = filterSettings.q;

    const gain = context.createGain();
    gain.gain.value = settings.layers[id];
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();

    const layer: AmbientLayerGraph = { gain, filter, source };
    if (id === "fireplace") {
      const modulation = context.createOscillator();
      const modulationGain = context.createGain();
      modulation.frequency.value = 4.2;
      modulationGain.gain.value = 0.08;
      modulation.connect(modulationGain);
      modulationGain.connect(gain.gain);
      modulation.start();
      layer.modulation = modulation;
      layer.modulationGain = modulationGain;
    }
    layers[id] = layer;
  }

  return { context, master, layers };
}

function setGainWithFade(
  param: AudioParam,
  target: number,
  context: AudioContext,
  durationSeconds = 1,
) {
  const now = context.currentTime;
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.linearRampToValueAtTime(target, now + durationSeconds);
}

export function AmbientSoundMixer({
  settings,
  globalSoundSettings,
  focusRunning,
  onSettingsChange,
}: AmbientSoundMixerProps) {
  const graphRef = useRef<AmbientGraph | null>(null);
  const [manualPreview, setManualPreview] = useState(false);
  const [supported, setSupported] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const shouldPlay =
    manualPreview || (settings.autoStartWithFocus && focusRunning);

  async function activateAudio() {
    if (typeof window === "undefined" || !("AudioContext" in window)) {
      setSupported(false);
      setNotice("Ambient sound is not supported in this browser.");
      return;
    }

    try {
      if (!graphRef.current) {
        graphRef.current = createAmbientGraph(settings);
      }
      await graphRef.current.context.resume();
      setSupported(true);
      setNotice(null);
    } catch {
      setSupported(false);
      setNotice("Ambient sound could not start. Check browser audio permissions.");
    }
  }

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;

    for (const id of LAYER_ORDER) {
      graph.layers[id].gain.gain.setTargetAtTime(
        settings.layers[id],
        graph.context.currentTime,
        0.08,
      );
    }

    const outputLevel =
      shouldPlay && !settings.muted && !globalSoundSettings.muted
        ? settings.masterVolume
        : 0;
    setGainWithFade(graph.master.gain, outputLevel, graph.context);
  }, [settings, globalSoundSettings, shouldPlay]);

  useEffect(
    () => () => {
      const graph = graphRef.current;
      if (!graph) return;
      setGainWithFade(graph.master.gain, 0, graph.context, 0.2);
      window.setTimeout(() => {
        for (const layer of Object.values(graph.layers)) {
          try {
            layer.source.stop();
            layer.modulation?.stop();
            layer.source.disconnect();
            layer.filter.disconnect();
            layer.gain.disconnect();
            layer.modulation?.disconnect();
            layer.modulationGain?.disconnect();
          } catch {
            // Nodes can already be stopped if the audio context was closed.
          }
        }
        void graph.context.close().catch(() => undefined);
      }, 250);
      graphRef.current = null;
    },
    [],
  );

  function updateLayer(id: AmbientLayerId, value: number) {
    void activateAudio();
    onSettingsChange({
      ...settings,
      layers: { ...settings.layers, [id]: value },
    });
  }

  function updateMasterVolume(value: number) {
    void activateAudio();
    onSettingsChange({ ...settings, masterVolume: value });
  }

  function toggleMuted() {
    void activateAudio();
    onSettingsChange({ ...settings, muted: !settings.muted });
  }

  function toggleAutoStart() {
    void activateAudio();
    onSettingsChange({
      ...settings,
      autoStartWithFocus: !settings.autoStartWithFocus,
    });
  }

  return (
    <details className="w-full max-w-md rounded-2xl border border-white/12 bg-slate-950/45 p-3 text-slate-200 backdrop-blur-xl">
      <summary className="cursor-pointer rounded-lg text-xs font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-emerald-300">
        Ambient sounds
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (!manualPreview) void activateAudio();
              setManualPreview((playing) => !playing);
            }}
            className="rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-[11px] text-white hover:bg-white/12"
          >
            {manualPreview ? "Stop preview" : "Play preview"}
          </button>
          <button
            type="button"
            aria-pressed={settings.muted}
            onClick={toggleMuted}
            className="rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-[11px] text-white hover:bg-white/12"
          >
            {settings.muted ? "Ambient muted" : "Mute ambient"}
          </button>
          <label className="inline-flex items-center gap-2 text-[11px] text-slate-300">
            <input
              type="checkbox"
              checked={settings.autoStartWithFocus}
              onChange={toggleAutoStart}
              className="accent-emerald-300"
            />
            Play with focus
          </label>
        </div>

        <label className="flex items-center justify-between gap-3 text-[11px] text-slate-300">
          <span>Master volume</span>
          <input
            aria-label="Ambient master volume"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={settings.masterVolume}
            onChange={(event) =>
              updateMasterVolume(Number(event.currentTarget.value))
            }
            className="w-36 accent-emerald-300"
          />
        </label>

        {LAYER_ORDER.map((id) => (
          <label
            key={id}
            className="flex items-center justify-between gap-3 text-[11px] text-slate-300"
          >
            <span>{LAYER_LABELS[id]}</span>
            <input
              aria-label={`${LAYER_LABELS[id]} volume`}
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.layers[id]}
              onChange={(event) =>
                updateLayer(id, Number(event.currentTarget.value))
              }
              className="w-36 accent-emerald-300"
            />
          </label>
        ))}

        {globalSoundSettings.muted && (
          <p className="text-[11px] text-amber-100/85">
            App sound is muted; ambient audio is paused until unmuted.
          </p>
        )}
        {!supported && notice && (
          <p role="status" className="text-[11px] text-amber-100">
            {notice}
          </p>
        )}
        <p className="text-[10px] leading-relaxed text-slate-400">
          Sounds are synthesized in your browser and never play until you
          interact with this mixer.
        </p>
      </div>
    </details>
  );
}
