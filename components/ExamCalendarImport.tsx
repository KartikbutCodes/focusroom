"use client";

import { useState } from "react";
import { parseIcsEvents, type CalendarExamEvent } from "@/lib/ics";
import type { ExamGoal } from "@/lib/types";

interface ExamCalendarImportProps {
  onUseEvent: (goal: ExamGoal) => void;
}

const MAX_ICS_BYTES = 1_000_000;

export function ExamCalendarImport({ onUseEvent }: ExamCalendarImportProps) {
  const [events, setEvents] = useState<CalendarExamEvent[]>([]);
  const [selectedUid, setSelectedUid] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function readFile(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    setEvents([]);
    setSelectedUid("");
    if (file.size > MAX_ICS_BYTES) {
      setMessage("That calendar file is larger than 1 MB.");
      return;
    }
    setBusy(true);
    try {
      const result = parseIcsEvents(await file.text());
      setEvents(result.events);
      setSelectedUid(result.events[0]?.uid ?? "");
      setMessage(result.events.length
        ? `${result.events.length} event${result.events.length === 1 ? "" : "s"} found${result.skippedCount ? `; ${result.skippedCount} invalid event${result.skippedCount === 1 ? " was" : "s were"} skipped` : ""}.`
        : "No usable exam events were found. Choose an .ics file with VEVENT, SUMMARY, and DTSTART fields.");
    } catch {
      setMessage("This calendar file could not be read. Try exporting it again as .ics.");
    } finally {
      setBusy(false);
    }
  }

  const selected = events.find((event) => event.uid === selectedUid);

  return (
    <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.025] p-3">
      <label className="block text-xs font-medium text-slate-200">
        Import exam from calendar (.ics)
        <input
          className="mt-1.5 block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-300/15 file:px-3 file:py-1.5 file:text-xs file:text-indigo-100"
          type="file"
          accept=".ics,text/calendar"
          aria-describedby="ics-import-status"
          disabled={busy}
          onChange={(event) => void readFile(event.currentTarget.files?.[0])}
        />
      </label>
      {events.length > 0 && (
        <>
          <label className="block text-xs text-slate-300">
            Choose an event
            <select value={selectedUid} onChange={(event) => setSelectedUid(event.currentTarget.value)} className="mt-1 w-full rounded-lg border border-white/12 bg-slate-950 px-3 py-2 text-xs text-white">
              {events.map((event, index) => <option key={`${event.uid}-${index}`} value={event.uid}>{event.summary} · {event.targetDate} {event.targetTime}</option>)}
            </select>
          </label>
          <button type="button" disabled={!selected} onClick={() => selected && onUseEvent({ name: selected.summary, targetDate: selected.targetDate, targetTime: selected.targetTime })} className="rounded-lg bg-indigo-300/15 px-3 py-2 text-xs font-medium text-indigo-100 hover:bg-indigo-300/25 disabled:opacity-50">
            Use selected exam
          </button>
        </>
      )}
      {message && <p id="ics-import-status" role="status" className="text-[11px] leading-relaxed text-slate-300">{busy ? "Reading calendar…" : message}</p>}
    </div>
  );
}
