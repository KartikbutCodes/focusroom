import assert from "node:assert/strict";
import {
  DEFAULT_AMBIENT_SOUND_SETTINGS,
  normalizeAmbientSoundSettings,
} from "../lib/ambient-sound.ts";
import { computeBestStreak } from "../lib/stats.ts";
import { getThemeUnlock, isNightInLocalTime } from "../lib/themes.ts";

process.env.TZ = "Asia/Kolkata";

function session(date, completed = true) {
  return {
    startedAt: Date.parse(`${date}T12:00:00+05:30`),
    completed,
  };
}

// Best streak counts unique completed local dates, independent of ordering.
{
  const best = computeBestStreak([
    session("2026-12-01"),
    session("2026-12-02"),
    session("2026-12-02"),
    session("2026-12-03"),
    session("2026-12-05"),
    session("2026-12-04", false),
  ]);
  assert.equal(best, 3);
  assert.equal(
    computeBestStreak([
      session("2026-12-02"),
      session("2026-12-01"),
      session("2026-12-03"),
    ]),
    3,
  );
  assert.equal(computeBestStreak([session("2026-12-01", false)]), 0);
  assert.equal(computeBestStreak([]), 0);
}

// Unlocks use the historical best, with exact boundaries and safe invalid input.
{
  assert.deepEqual(getThemeUnlock("night-sky", 0), {
    unlocked: true,
    requiredStreak: 0,
    daysRemaining: 0,
  });
  assert.equal(getThemeUnlock("rainy-window", 2).unlocked, false);
  assert.equal(getThemeUnlock("rainy-window", 3).unlocked, true);
  assert.equal(getThemeUnlock("pixel-room", 6).daysRemaining, 1);
  assert.equal(getThemeUnlock("pixel-room", 7).unlocked, true);
  assert.equal(getThemeUnlock("pixel-room", Number.NaN).daysRemaining, 7);
}

// Pixel Room local-time transition thresholds.
{
  assert.equal(isNightInLocalTime(5), true);
  assert.equal(isNightInLocalTime(6), false);
  assert.equal(isNightInLocalTime(18), false);
  assert.equal(isNightInLocalTime(19), true);
  assert.equal(isNightInLocalTime(Number.NaN), true);
}

// Missing values from an older or partial settings record get safe defaults.
{
  assert.deepEqual(normalizeAmbientSoundSettings(null), DEFAULT_AMBIENT_SOUND_SETTINGS);
  const normalized = normalizeAmbientSoundSettings({
    masterVolume: 2,
    muted: true,
    layers: { rain: -1, brownNoise: Number.NaN },
  });
  assert.equal(normalized.masterVolume, 1);
  assert.equal(normalized.muted, true);
  assert.equal(normalized.layers.rain, 0);
  assert.equal(normalized.layers.brownNoise, DEFAULT_AMBIENT_SOUND_SETTINGS.layers.brownNoise);
  assert.equal(normalized.layers.cafe, DEFAULT_AMBIENT_SOUND_SETTINGS.layers.cafe);
  assert.equal(normalized.autoStartWithFocus, false);
}

console.log("Phase 2 checks passed.");
