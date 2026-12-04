import type { PersistedTimerState, StudySession } from "./types";

export function getSessionMetadata(
  state: Pick<PersistedTimerState, "sessionIntention" | "readingMode">,
): Pick<StudySession, "intention" | "mode"> {
  const intention = state.sessionIntention
    ?.replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return {
    ...(intention ? { intention } : {}),
    ...(state.readingMode ? { mode: "reading" as const } : {}),
  };
}
