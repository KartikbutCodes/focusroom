import type { PersistedTimerState, StudySession } from "./types";

export function getSessionMetadata(
  state: Pick<PersistedTimerState, "sessionIntention">,
): Pick<StudySession, "intention"> {
  const intention = state.sessionIntention
    ?.replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return {
    ...(intention ? { intention } : {}),
  };
}
