"use client";

import { useState } from "react";
import type { Subject, TimerPhase, TimerStatus } from "@/lib/types";

const SUBJECT_COLORS = [
  "#818cf8", // Indigo
  "#38bdf8", // Sky
  "#34d399", // Emerald
  "#fbbf24", // Amber
  "#fb7185", // Rose
  "#a78bfa", // Violet
  "#2dd4bf", // Teal
  "#f97316", // Orange
] as const;

interface SubjectSelectorProps {
  subjects: Subject[];
  selectedSubjectId: string | null;
  phase: TimerPhase;
  status: TimerStatus;
  onSelectSubject: (id: string) => void;
  onCreateSubject: (name: string, color: string) => void;
  onUpdateSubject: (id: string, patch: { name?: string; color?: string }) => void;
  onDeleteSubject: (id: string) => void;
}

export function SubjectSelector({
  subjects,
  selectedSubjectId,
  phase,
  status,
  onSelectSubject,
  onCreateSubject,
  onUpdateSubject,
  onDeleteSubject,
}: SubjectSelectorProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isManaging, setIsManaging] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(SUBJECT_COLORS[0]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState<string>(SUBJECT_COLORS[0]);

  // Lock changing the active session's tag once a focus session has started.
  const isLocked = phase === "focus" && status !== "idle";

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateSubject(trimmed, newColor);
    setNewName("");
    setIsAdding(false);
  }

  function startEditing(subject: Subject) {
    setEditingId(subject.id);
    setEditName(subject.name);
    setEditColor(subject.color);
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    const trimmed = editName.trim();
    if (!trimmed) return;
    onUpdateSubject(editingId, { name: trimmed, color: editColor });
    setEditingId(null);
  }

  return (
    <section
      aria-label="Study subject"
      className="w-full max-w-md px-1 py-1"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold tracking-[0.18em] text-slate-400 uppercase">
          {isLocked ? "Session subject" : "Subject"}
        </span>
        <div className="flex items-center gap-2">
          {subjects.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setIsManaging((prev) => !prev);
                setIsAdding(false);
                setEditingId(null);
              }}
              className="text-xs text-slate-300/80 transition-colors hover:text-white"
            >
              {isManaging ? "Done" : "Manage"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsAdding((prev) => !prev);
              setIsManaging(false);
            }}
            className="min-h-9 rounded-full px-3 py-1 text-xs font-medium text-emerald-100 transition-colors hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 motion-reduce:transition-none"
          >
            {isAdding ? "Close" : "+ New"}
          </button>
        </div>
      </div>

      {/* Subject pills */}
      {!isManaging && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {subjects.length === 0 && !isAdding && (
            <p className="text-xs text-slate-300/80">
              Create a subject to tag and track your focus sessions.
            </p>
          )}

          {subjects.map((subject) => {
            const active = subject.id === selectedSubjectId;
            return (
              <button
                key={subject.id}
                type="button"
                disabled={isLocked}
                aria-pressed={active}
                onClick={() => onSelectSubject(subject.id)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-full border border-transparent px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 motion-reduce:transition-none disabled:cursor-not-allowed ${
                  active
                    ? "bg-white/[0.08] text-white"
                    : "bg-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 disabled:opacity-45"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: subject.color }}
                />
                <span className="max-w-36 truncate">{subject.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Create form */}
      {isAdding && (
        <form
          onSubmit={handleCreate}
          className="mt-3 flex flex-col gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3"
        >
          <input
            type="text"
            required
            maxLength={40}
            placeholder="Subject name (e.g., Linear Algebra)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-slate-950/60 px-3 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none focus:border-indigo-300/60"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Subject color">
              {SUBJECT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Select color ${color}`}
                  aria-pressed={newColor === color}
                  onClick={() => setNewColor(color)}
                  className={`h-5 w-5 rounded-full transition-transform ${
                    newColor === color
                      ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-950"
                      : "opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-950 transition-colors hover:bg-slate-100"
            >
              Add
            </button>
          </div>
        </form>
      )}

      {/* Manage (rename, recolor, delete) */}
      {isManaging && (
        <ul className="mt-3 flex flex-col gap-2">
          {subjects.map((subject) => {
            const isEditingThis = editingId === subject.id;
            return (
              <li
                key={subject.id}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2"
              >
                {isEditingThis ? (
                  <form onSubmit={handleSaveEdit} className="flex flex-col gap-2">
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-slate-950/60 px-2.5 py-1 text-xs text-white outline-none focus:border-indigo-300/60"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {SUBJECT_COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            aria-label={`Select color ${color}`}
                            aria-pressed={editColor === color}
                            onClick={() => setEditColor(color)}
                            className={`h-4 w-4 rounded-full ${
                              editColor === color
                                ? "ring-2 ring-white ring-offset-2 ring-offset-slate-950"
                                : "opacity-80 hover:opacity-100"
                            }`}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="text-xs text-slate-400 hover:text-white"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-slate-950 hover:bg-slate-100"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: subject.color }}
                      />
                      <span className="truncate text-xs font-medium text-white">
                        {subject.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => startEditing(subject)}
                        className="text-xs text-slate-300 hover:text-white"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSubject(subject.id)}
                        className="text-xs text-rose-300/85 hover:text-rose-200"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
