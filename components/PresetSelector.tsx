"use client";

import { useState } from "react";
import { TIMER_PRESETS } from "@/lib/timer";
import type { CustomDurations, TimerPresetId, TimerStatus } from "@/lib/types";

interface PresetSelectorProps {
  presetId: TimerPresetId;
  customDurations: CustomDurations;
  status: TimerStatus;
  onSelectPreset: (presetId: TimerPresetId) => void;
  onUpdateCustom: (custom: CustomDurations) => void;
}

const PRESET_ORDER: TimerPresetId[] = ["pomodoro", "deep-work", "custom"];

export function PresetSelector({
  presetId,
  customDurations,
  status,
  onSelectPreset,
  onUpdateCustom,
}: PresetSelectorProps) {
  const isCustom = presetId === "custom";
  // Track raw input strings locally while editing so users can clear & retype numbers cleanly.
  const [focusDraft, setFocusDraft] = useState<string | null>(null);
  const [breakDraft, setBreakDraft] = useState<string | null>(null);

  function handleNumericChange(
    raw: string,
    field: "focusMinutes" | "breakMinutes",
    max: number,
  ) {
    if (field === "focusMinutes") setFocusDraft(raw);
    else setBreakDraft(raw);

    const parsed = Number(raw);
    if (raw.trim() !== "" && Number.isFinite(parsed) && parsed >= 1) {
      onUpdateCustom({
        ...customDurations,
        [field]: Math.min(max, Math.round(parsed)),
      });
    }
  }

  function handleNumericBlur(field: "focusMinutes" | "breakMinutes") {
    if (field === "focusMinutes") setFocusDraft(null);
    else setBreakDraft(null);
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        role="group"
        aria-label="Timer presets"
        className="app-preset-selector inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-1.5 backdrop-blur-md"
      >
        {PRESET_ORDER.map((id) => {
          const preset = TIMER_PRESETS[id];
          const active = presetId === id;
          const subtitle =
            id === "custom"
              ? `${customDurations.focusMinutes}/${customDurations.breakMinutes}m`
              : `${preset.focusMinutes}/${preset.breakMinutes}m`;

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectPreset(id)}
              aria-pressed={active}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-all sm:text-sm ${
                active
                  ? "bg-white/18 text-white shadow-sm ring-1 ring-white/25"
                  : "text-slate-300 hover:bg-white/8 hover:text-white"
              }`}
            >
              <span>{preset.label}</span>
              <span className="ml-1.5 font-mono text-[11px] text-slate-300/80">
                {subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {isCustom && (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-white/10 bg-slate-950/45 px-4 py-2.5 text-xs text-slate-200 backdrop-blur-md">
          <label className="flex items-center gap-2">
            <span className="text-slate-300">Focus (min)</span>
            <input
              type="number"
              min={1}
              max={180}
              value={focusDraft ?? String(customDurations.focusMinutes)}
              onChange={(e) =>
                handleNumericChange(e.target.value, "focusMinutes", 180)
              }
              onBlur={() => handleNumericBlur("focusMinutes")}
              className="w-16 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-center font-mono text-white outline-none focus:border-indigo-300/60"
            />
          </label>
          <span className="text-white/25" aria-hidden="true">
            /
          </span>
          <label className="flex items-center gap-2">
            <span className="text-slate-300">Break (min)</span>
            <input
              type="number"
              min={1}
              max={60}
              value={breakDraft ?? String(customDurations.breakMinutes)}
              onChange={(e) =>
                handleNumericChange(e.target.value, "breakMinutes", 60)
              }
              onBlur={() => handleNumericBlur("breakMinutes")}
              className="w-16 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-center font-mono text-white outline-none focus:border-indigo-300/60"
            />
          </label>
          {status !== "idle" && (
            <span className="text-[11px] text-slate-400">
              Applies on next phase or reset
            </span>
          )}
        </div>
      )}
    </div>
  );
}
