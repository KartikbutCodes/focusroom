import type { StudySession } from "./types";

export interface ShareCardFacts {
  focusedMs: number;
  focusScore: number | null;
  streakDays: number;
  subjectName: string | null;
}

export function buildShareCardFacts(
  session: StudySession,
  streakDays: number,
  includeSubject: boolean,
  subjectName: string | null,
): ShareCardFacts {
  const focusedMs = Math.max(0, Number.isFinite(session.actualFocusedMs) ? session.actualFocusedMs : 0);
  const awayMs = Math.max(0, session.awayMs ?? 0);
  const idleMs = Math.max(0, session.idleMs ?? 0);
  const measuredMs = focusedMs + awayMs + idleMs;
  const computedScore =
    typeof session.focusScore === "number" && Number.isFinite(session.focusScore)
      ? Math.min(100, Math.max(0, Math.round(session.focusScore)))
      : measuredMs > 0 && session.distractions !== undefined && session.awayMs !== undefined && session.idleMs !== undefined
        ? Math.round((focusedMs / measuredMs) * 100)
        : null;
  return {
    focusedMs,
    focusScore: computedScore,
    streakDays: Math.max(0, Math.floor(Number.isFinite(streakDays) ? streakDays : 0)),
    subjectName: includeSubject && subjectName?.trim() ? subjectName.trim().slice(0, 80) : null,
  };
}

export function formatShareCaption(facts: ShareCardFacts): string {
  const hours = Math.floor(facts.focusedMs / 3_600_000);
  const minutes = Math.floor((facts.focusedMs % 3_600_000) / 60_000);
  const focusedTime = hours > 0
    ? `${hours}h${minutes > 0 ? ` ${minutes}m` : ""}`
    : `${Math.floor(facts.focusedMs / 60_000)}m`;
  return [
    `I focused for ${focusedTime} with Focusroom.`,
    facts.focusScore === null ? null : `Focus score: ${facts.focusScore}%.`,
    facts.streakDays > 0 ? `${facts.streakDays}-day streak.` : null,
    facts.subjectName ? `Subject: ${facts.subjectName}.` : null,
  ].filter(Boolean).join(" ");
}
