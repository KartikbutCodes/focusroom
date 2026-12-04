"use client";

import { useRef, useState } from "react";
import { createBackup, MAX_BACKUP_BYTES, mergeBackupData, parseBackupText, type BackupData } from "@/lib/backup";
import { getLocalBackupDataSnapshot, replaceLocalBackupData } from "@/lib/storage";
import type { Subject } from "@/lib/types";

interface DataToolsProps { subjects: Subject[] }
type ImportMode = "merge" | "replace";

function downloadText(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a"); link.href = url; link.download = filename; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function summarize(data: BackupData): string[] {
  return [
    `${data.subjects.length} subject${data.subjects.length === 1 ? "" : "s"}`,
    `${data.sessions.length} session${data.sessions.length === 1 ? "" : "s"}`,
    `${Object.keys(data.notes).length} note${Object.keys(data.notes).length === 1 ? "" : "s"}`,
    data.exam ? `Exam: ${data.exam.name}` : "No exam countdown",
  ];
}

export function DataTools({ subjects }: DataToolsProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupData | null>(null);
  const [pendingCreatedAt, setPendingCreatedAt] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function exportBackup() {
    const backup = createBackup(getLocalBackupDataSnapshot());
    downloadText(`focusroom-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2), "application/json");
    setMessage("Backup downloaded.");
  }

  async function selectBackup(file: File | undefined) {
    setPending(null); setPendingCreatedAt(null); setMessage("");
    if (!file) return;
    if (fileRef.current) fileRef.current.value = "";
    if (file.size > MAX_BACKUP_BYTES) { setMessage("That backup is larger than 5 MB."); return; }
    setBusy(true);
    try {
      const result = parseBackupText(await file.text());
      if (!result.ok) { setMessage(result.error); return; }
      setPending(result.backup.data);
      setPendingCreatedAt(result.backup.createdAt);
    } catch {
      setMessage("That backup could not be read. Your saved data was not changed.");
    } finally { setBusy(false); }
  }

  function importBackup(mode: ImportMode) {
    if (!pending) return;
    const local = getLocalBackupDataSnapshot();
    if (mode === "replace") {
      const hasLocalData = local.subjects.length > 0 || local.sessions.length > 0 || Object.values(local.notes).some((note) => note.content.trim()) || local.exam !== null;
      if (hasLocalData && !window.confirm("Replace your current subjects, sessions, notes, exam, and settings with this backup? This cannot be undone.")) return;
    }
    try {
      replaceLocalBackupData(mode === "merge" ? mergeBackupData(local, pending) : pending);
      setPending(null);
      if (fileRef.current) fileRef.current.value = "";
      setMessage(mode === "merge" ? "Backup merged. Existing settings and non-empty notes were kept." : "Backup restored.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The backup could not be saved.");
    }
  }

  function downloadNotes(subject: Subject) {
    const data = getLocalBackupDataSnapshot();
    const note = data.notes[subject.id]?.content ?? "";
    const safeName = subject.name.replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-|-$/g, "") || "subject";
    const markdown = `# ${subject.name}\n\n${note}`;
    downloadText(`${safeName}-notes.md`, markdown, "text/markdown;charset=utf-8");
  }

  return (
    <section aria-labelledby="data-tools-title" className="rounded-2xl border border-white/12 bg-slate-950/45 p-5 backdrop-blur-xl">
      <div>
        <h2 id="data-tools-title" className="text-sm font-semibold text-white">Your local data</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-300/75">Export or restore your solo study data. Group and account data are not included.</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={exportBackup} className="rounded-xl bg-indigo-300/15 px-3.5 py-2 text-xs font-medium text-indigo-100 hover:bg-indigo-300/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-200">Export backup</button>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/8 disabled:opacity-50">Import backup</button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(event) => void selectBackup(event.currentTarget.files?.[0])} />
      </div>
      {pending && (
        <div className="mt-4 rounded-xl border border-indigo-200/20 bg-indigo-300/[0.06] p-4">
          <h3 className="text-xs font-semibold text-indigo-100">Backup preview</h3>
          <p className="mt-1 text-[11px] text-slate-400">Created {pendingCreatedAt ? new Date(pendingCreatedAt).toLocaleString() : "unknown date"}</p>
          <ul className="mt-2 space-y-1 text-xs text-slate-200">{summarize(pending).map((item) => <li key={item}>• {item}</li>)}</ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => importBackup("merge")} className="rounded-lg bg-indigo-300/20 px-3 py-2 text-xs text-indigo-100">Merge</button>
            <button type="button" onClick={() => importBackup("replace")} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-200">Replace</button>
            <button type="button" onClick={() => { setPending(null); if (fileRef.current) fileRef.current.value = ""; }} className="rounded-lg px-3 py-2 text-xs text-slate-400">Cancel</button>
          </div>
        </div>
      )}
      {subjects.length > 0 && <div className="mt-4 border-t border-white/8 pt-3"><h3 className="text-xs font-medium text-slate-200">Download notes as Markdown</h3><ul className="mt-2 space-y-1">{subjects.map((subject) => <li key={subject.id} className="flex items-center justify-between gap-3 text-xs"><span className="truncate text-slate-400">{subject.name}</span><button type="button" onClick={() => downloadNotes(subject)} className="shrink-0 rounded-lg px-2.5 py-1.5 text-indigo-200 hover:bg-indigo-300/10">Download .md</button></li>)}</ul></div>}
      {(message || busy) && <p role="status" className="mt-3 text-xs text-slate-300">{busy ? "Checking backup…" : message}</p>}
    </section>
  );
}
