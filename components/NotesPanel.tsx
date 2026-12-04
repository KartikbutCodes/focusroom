"use client";

/**
 * NotesPanel — shell that wraps NotesEditor.
 *
 * Layout contract (driven by FocusRoom.tsx):
 *  - `isOpen` / `onClose` control the desktop panel and narrow-screen drawer.
 *
 * When no subject is selected the panel shows a placeholder instead of the editor.
 */

import { NotesEditor } from "@/components/NotesEditor";

interface Props {
  subjectId: string | null;
  subjectName: string;
  subjectColor: string;
  /** Whether the drawer is open (narrow-screen only). */
  isOpen: boolean;
  onClose: () => void;
}

export function NotesPanel({
  subjectId,
  subjectName,
  subjectColor,
  isOpen,
  onClose,
}: Props) {
  return (
    <>
      {/* ── Narrow-screen overlay backdrop ── */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 backdrop-blur-sm lg:hidden"
          aria-hidden="true"
          onClick={onClose}
        />
      )}

      <aside
        aria-label="Notes panel"
        className={[
          "flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-950/70 p-4 backdrop-blur-md",
          "fixed inset-y-0 right-0 z-30 w-80 max-w-[90vw] rounded-r-none transition-transform duration-300",
          isOpen
            ? "translate-x-0 lg:static lg:flex lg:min-h-[300px] lg:w-auto lg:flex-1 lg:translate-x-0 lg:rounded-2xl lg:transition-none"
            : "translate-x-full lg:hidden",
        ].join(" ")}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Notes
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes panel"
            className="rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            {/* × icon */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        </div>

        {subjectId === null ? (
          <div className="flex flex-1 items-center justify-center">
            <p className="text-center text-xs text-slate-500">
              Select or create a subject
              <br />
              to start taking notes.
            </p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col min-h-0">
            <NotesEditor
              key={subjectId}
              subjectId={subjectId}
              subjectName={subjectName}
              subjectColor={subjectColor}
            />
          </div>
        )}
      </aside>
    </>
  );
}
