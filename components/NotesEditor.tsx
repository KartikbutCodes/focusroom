"use client";

/**
 * NotesEditor — textarea + Edit/Preview toggle with autosave.
 *
 * Design decisions:
 *  - Local `draft` state keeps the textarea snappy; storage writes are debounced.
 *  - Each subject gets its own editor instance, initialized from storage; pending
 *    edits are flushed when that instance is unmounted.
 *  - visibilitychange → "hidden" triggers an extra save (covers browser close / tab switch).
 *  - StorageFullError is caught and shown in-band; the textarea stays editable
 *    so the user can copy their text out before the error persists.
 *  - Preview HTML comes from our own renderer (lib/markdown.ts) which escapes all
 *    user content through esc(), so dangerouslySetInnerHTML is safe here.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { renderMarkdown } from "@/lib/markdown";
import {
  getNoteForSubject,
  StorageFullError,
  writeNoteContent,
} from "@/lib/storage";

type Mode = "edit" | "preview";

interface Props {
  subjectId: string;
  subjectName: string;
  subjectColor: string;
}

const DEBOUNCE_MS = 500;
const SAVED_FLASH_MS = 2000;

export function NotesEditor({ subjectId, subjectName, subjectColor }: Props) {
  const [draft, setDraft] = useState<string>(
    () => getNoteForSubject(subjectId)?.content ?? "",
  );
  const [mode, setMode] = useState<Mode>("edit");
  const [savedFlash, setSavedFlash] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  // Refs that always point to the latest values without stale-closure issues.
  // draftRef is updated inside effects and event handlers only (not during render)
  // so the ESLint refs rule is satisfied.
  const draftRef = useRef(draft);
  const dirtyRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep ref in sync with state — done in a layout effect so it runs after
  // render (outside the render body), satisfying the react-hooks/refs rule.
  useEffect(() => {
    draftRef.current = draft;
  });

  // --- Save helper ---

  const persist = useCallback(
    (id: string, content: string) => {
      if (!dirtyRef.current) return;

      try {
        writeNoteContent(id, content);
        dirtyRef.current = false;
        setStorageError(null);
        setSavedFlash(true);
        if (savedFlashTimerRef.current)
          clearTimeout(savedFlashTimerRef.current);
        savedFlashTimerRef.current = setTimeout(
          () => setSavedFlash(false),
          SAVED_FLASH_MS,
        );
      } catch (err) {
        if (err instanceof StorageFullError) {
          setStorageError(
            "Your browser storage is full. Free up some space or clear old data, then try again. Your text is still here.",
          );
        } else {
          setStorageError("Could not save your note. Please copy your text to keep it safe.");
        }
      }
    },
    [],
  );

  /** Cancel any pending debounce and flush immediately. */
  const flushSave = useCallback(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    persist(subjectId, draftRef.current);
  }, [persist, subjectId]);

  // --- Visibility-based extra save ---

  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === "hidden") {
        flushSave();
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [flushSave]);

  // --- Flush edits and clean up timers on unmount ---

  useEffect(() => {
    return () => {
      flushSave();
      if (savedFlashTimerRef.current) clearTimeout(savedFlashTimerRef.current);
    };
  }, [flushSave]);

  // --- Textarea handlers ---

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const value = e.target.value;
    setDraft(value);
    draftRef.current = value;
    dirtyRef.current = true;
    setStorageError(null);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      persist(subjectId, draftRef.current);
      debounceRef.current = null;
    }, DEBOUNCE_MS);
  }

  function handleBlur() {
    // Flush on blur in addition to debounce.
    flushSave();
  }

  // --- Preview HTML (safe: our renderer escapes all user content) ---

  const previewHtml = mode === "preview" ? renderMarkdown(draft) : "";

  // Colour swatch for the subject label.
  const swatchStyle = { backgroundColor: subjectColor };

  return (
    <div className="flex h-full flex-col gap-2">
      {/* Toolbar: subject label + mode toggle + saved indicator */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
            style={swatchStyle}
            aria-hidden="true"
          />
          <span className="truncate text-xs font-medium text-slate-300">
            {subjectName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Saved indicator */}
          <span
            className={`text-[11px] text-emerald-400 transition-opacity duration-300 ${
              savedFlash ? "opacity-100" : "opacity-0"
            }`}
            aria-live="polite"
            aria-atomic="true"
          >
            Saved
          </span>

          {/* Edit / Preview toggle */}
          <div
            role="group"
            aria-label="Editor mode"
            className="flex rounded-full border border-white/10 bg-white/5 p-0.5 text-[11px]"
          >
            <button
              type="button"
              onClick={() => setMode("edit")}
              className={`rounded-full px-2.5 py-0.5 transition-colors ${
                mode === "edit"
                  ? "bg-indigo-500/80 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                flushSave();
                setMode("preview");
              }}
              className={`rounded-full px-2.5 py-0.5 transition-colors ${
                mode === "preview"
                  ? "bg-indigo-500/80 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Preview
            </button>
          </div>
        </div>
      </div>

      <p className="text-[10px] leading-relaxed text-slate-400">
        Make break flashcards with one per line: <code className="text-indigo-200">term :: definition</code>
      </p>

      {/* Storage error banner */}
      {storageError && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-900/30 px-3 py-2 text-xs text-red-300"
        >
          ⚠ {storageError}
        </div>
      )}

      {/* Editor / Preview area */}
      {mode === "edit" ? (
        <textarea
          className="flex-1 resize-none rounded-xl border border-white/10 bg-slate-900/60 p-3 font-mono text-sm leading-relaxed text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/40"
          placeholder={`Notes for ${subjectName}…\n\nSupports **bold**, *italic*, # headings, lists, \`code\`, and [links](https://...)`}
          value={draft}
          onChange={handleChange}
          onBlur={handleBlur}
          spellCheck
          aria-label={`Notes for ${subjectName}`}
        />
      ) : (
        <div
          className={`prose-notes flex-1 overflow-y-auto rounded-xl border border-white/10 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-100 ${
            !draft.trim() ? "flex items-center justify-center" : ""
          }`}
        >
          {draft.trim() ? (
            /* Safe: our markdown renderer escapes all user content */
            <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
          ) : (
            <p className="text-slate-500 italic">Nothing to preview yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
