import type { AmbientSoundSettings } from "./types";

export const DEFAULT_AMBIENT_SOUND_SETTINGS: AmbientSoundSettings = {
  masterVolume: 0.35,
  muted: false,
  autoStartWithFocus: false,
  layers: {
    rain: 0.2,
    brownNoise: 0.12,
    fireplace: 0.08,
    wind: 0.08,
    cafe: 0.06,
  },
};

export function normalizeAmbientSoundSettings(
  value: Partial<AmbientSoundSettings> | null,
): AmbientSoundSettings {
  const normalizeVolume = (volume: unknown, fallback: number): number =>
    typeof volume === "number" && Number.isFinite(volume)
      ? Math.min(1, Math.max(0, volume))
      : fallback;
  const layers = value?.layers;

  return {
    masterVolume: normalizeVolume(
      value?.masterVolume,
      DEFAULT_AMBIENT_SOUND_SETTINGS.masterVolume,
    ),
    muted:
      typeof value?.muted === "boolean"
        ? value.muted
        : DEFAULT_AMBIENT_SOUND_SETTINGS.muted,
    autoStartWithFocus:
      typeof value?.autoStartWithFocus === "boolean"
        ? value.autoStartWithFocus
        : DEFAULT_AMBIENT_SOUND_SETTINGS.autoStartWithFocus,
    layers: {
      rain: normalizeVolume(
        layers?.rain,
        DEFAULT_AMBIENT_SOUND_SETTINGS.layers.rain,
      ),
      brownNoise: normalizeVolume(
        layers?.brownNoise,
        DEFAULT_AMBIENT_SOUND_SETTINGS.layers.brownNoise,
      ),
      fireplace: normalizeVolume(
        layers?.fireplace,
        DEFAULT_AMBIENT_SOUND_SETTINGS.layers.fireplace,
      ),
      wind: normalizeVolume(
        layers?.wind,
        DEFAULT_AMBIENT_SOUND_SETTINGS.layers.wind,
      ),
      cafe: normalizeVolume(
        layers?.cafe,
        DEFAULT_AMBIENT_SOUND_SETTINGS.layers.cafe,
      ),
    },
  };
}
