"use client";

/**
 * NotesPanel — shell that wraps NotesEditor.
 *
 * Layout contract (driven by FocusRoom.tsx):
 *  - On lg+ screens: rendered as a fixed right column, always visible.
 *  - On sm/md screens: rendered as an overlay drawer triggered by a button in
 *    the header. `isOpen` / `onClose` props control visibility.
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

      {/*
       * Panel container.
       * lg+: always visible flex column, no z-index tricks needed.
       * sm/md: fixed right drawer that slides in when isOpen === true.
       */}
      <aside
        aria-label="Notes panel"
        className={[
          // Shared styles
          "flex flex-col gap-3 rounded-2xl border border-white/10 bg-slate-950/70 p-4 backdrop-blur-md",
          // Wide screen: static column, min-height fills the timer area
          "lg:static lg:flex lg:flex-1 lg:translate-x-0 lg:rounded-2xl lg:min-h-[300px]",
          // Narrow screen: fixed right drawer
          "fixed inset-y-0 right-0 z-30 w-80 max-w-[90vw] rounded-r-none transition-transform duration-300",
          isOpen ? "translate-x-0" : "translate-x-full",
          // On lg, always show regardless of isOpen
          "lg:w-auto lg:transition-none",
        ].join(" ")}
      >
        {/* Panel header with close button (narrow only) */}
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Notes
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes panel"
            className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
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

        {/* Content */}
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
