import assert from "node:assert/strict";
import { parseIcsEvents } from "../lib/ics.ts";

const text = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT",
  "UID:date-only",
  "SUMMARY:Biology Exam",
  "DTSTART;VALUE=DATE:20260509",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:local-time",
  "SUMMARY:Calculus Fin\r\n al",
  "DTSTART;TZID=Asia/Kolkata:20260510T143000",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:utc-time",
  "SUMMARY:History\\, Final",
  "DTSTART:20260511T120000Z",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "SUMMARY:<b>Unsafe</b>",
  "DTSTART:20260512T090000Z",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "SUMMARY:Missing date",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

const parsed = parseIcsEvents(text);
assert.equal(parsed.events.length, 3);
assert.equal(parsed.skippedCount, 2);
assert.equal(parsed.events[0].summary, "Biology Exam");
assert.equal(parsed.events[0].targetDate, "2026-05-09");
assert.equal(parsed.events[0].targetTime, "09:00");
assert.equal(parsed.events[1].summary, "Calculus Final");
const zonedAsLocal = new Date(Date.UTC(2026, 4, 10, 9, 0));
assert.equal(parsed.events[1].targetDate, `${zonedAsLocal.getFullYear()}-${String(zonedAsLocal.getMonth() + 1).padStart(2, "0")}-${String(zonedAsLocal.getDate()).padStart(2, "0")}`);
assert.equal(parsed.events[1].targetTime, `${String(zonedAsLocal.getHours()).padStart(2, "0")}:${String(zonedAsLocal.getMinutes()).padStart(2, "0")}`);
assert.equal(parsed.events[2].summary, "History, Final");
const utcAsLocal = new Date(Date.UTC(2026, 4, 11, 12, 0));
assert.equal(parsed.events[2].targetDate, `${utcAsLocal.getFullYear()}-${String(utcAsLocal.getMonth() + 1).padStart(2, "0")}-${String(utcAsLocal.getDate()).padStart(2, "0")}`);
assert.equal(parsed.events[2].targetTime, `${String(utcAsLocal.getHours()).padStart(2, "0")}:${String(utcAsLocal.getMinutes()).padStart(2, "0")}`);
assert.deepEqual(parseIcsEvents("BEGIN:VCALENDAR\nEND:VCALENDAR"), { events: [], skippedCount: 0 });
console.log("Phase 3 calendar import checks passed.");
