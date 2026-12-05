"use client";

import { useEffect, useRef } from "react";

interface ShortcutsDialogProps {
  onClose: () => void;
}

const SHORTCUTS = [
  ["Space", "Start or pause"],
  ["R", "Reset timer"],
  ["B", "Switch focus or break"],
  ["M", "Mute or unmute sounds"],
  ["N", "Show or hide notes"],
  ["Z", "Toggle zen mode"],
  ["?", "Open this guide"],
] as const;

export function ShortcutsDialog({ onClose }: ShortcutsDialogProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();
    return () => previousFocus?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="app-theme-surface w-full max-w-sm rounded-2xl border border-white/15 bg-slate-950 p-5 text-slate-100 shadow-2xl"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
            return;
          }
          if (event.key === "Tab") {
            event.preventDefault();
            closeButtonRef.current?.focus();
          }
        }}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="shortcuts-title" className="text-sm font-semibold text-white">
            Keyboard shortcuts
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/15 px-3 py-1 text-xs text-slate-200 hover:bg-white/10"
          >
            Close
          </button>
        </div>
        <dl className="mt-4 flex flex-col gap-2">
          {SHORTCUTS.map(([key, action]) => (
            <div key={key} className="flex items-center justify-between gap-4">
              <dt className="text-xs text-slate-300">{action}</dt>
              <dd>
                <kbd className="rounded-md border border-white/15 bg-white/5 px-2 py-1 font-mono text-[11px] text-emerald-100">
                  {key}
                </kbd>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
          Shortcuts pause while you type in a field or edit notes.
        </p>
      </section>
    </div>
  );
}
