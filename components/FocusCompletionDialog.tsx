"use client";

import { useEffect, useRef } from "react";

export type IntentionResult = "yes" | "partly" | "no";

interface FocusCompletionDialogProps {
  intention: string;
  onChoose: (result: IntentionResult) => void;
}

const OPTIONS: { result: IntentionResult; label: string }[] = [
  { result: "yes", label: "Yes" },
  { result: "partly", label: "Partly" },
  { result: "no", label: "No" },
];

export function FocusCompletionDialog({
  intention,
  onChoose,
}: FocusCompletionDialogProps) {
  const firstButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstButtonRef.current?.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-completion-title"
        className="app-theme-surface w-full max-w-sm rounded-2xl border border-white/15 bg-slate-950 p-5 text-slate-100 shadow-2xl"
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const buttons = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>("button"),
          );
          const currentIndex = buttons.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const nextIndex = event.shiftKey
            ? (currentIndex <= 0 ? buttons.length : currentIndex) - 1
            : (currentIndex + 1) % buttons.length;
          event.preventDefault();
          buttons[nextIndex]?.focus();
        }}
      >
        <h2
          id="focus-completion-title"
          className="text-sm font-semibold text-white"
        >
          Did you finish it?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-emerald-100">
          {intention}
        </p>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {OPTIONS.map(({ result, label }, index) => (
            <button
              key={result}
              ref={index === 0 ? firstButtonRef : undefined}
              type="button"
              onClick={() => onChoose(result)}
              className="rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-900/50"
            >
              {label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
