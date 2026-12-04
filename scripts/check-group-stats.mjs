import assert from "node:assert/strict";
import {
  calculateGroupStats,
  getLocalWeekStart,
  getStreakWindowStart,
} from "../lib/group-stats.ts";

// Ensure India Standard Time (UTC+05:30) for week-boundary and midnight checks.
process.env.TZ = "Asia/Kolkata";

function session(overrides) {
  return {
    user_id: "user-1",
    focused_ms: 25 * 60_000,
    completed: true,
    distractions: 0,
    away_ms: 0,
    ...overrides,
  };
}

const oneMember = [{ user_id: "user-1", nickname: "Asha" }];

// 1. Week boundaries in India time (IST, UTC+05:30)
{
  // Monday 2026-11-30 12:00:00 IST
  const nowIst = new Date("2026-11-30T12:00:00+05:30");
  const weekStart = getLocalWeekStart(nowIst);
  assert.equal(
    weekStart.toISOString(),
    "2026-11-29T18:30:00.000Z",
    "Monday 00:00 IST should equal Sunday 18:30 UTC",
  );

  const sundayNightIst = session({
    // 2026-11-29 23:59:00 IST (previous week)
    started_at: "2026-11-29T18:29:00.000Z",
    focused_ms: 30 * 60_000,
  });
  const mondayMorningIst = session({
    // 2026-11-30 00:01:00 IST (current week)
    started_at: "2026-11-29T18:31:00.000Z",
    focused_ms: 20 * 60_000,
  });

  const stats = calculateGroupStats(
    [sundayNightIst, mondayMorningIst],
    [sundayNightIst, mondayMorningIst],
    oneMember,
    nowIst,
  );
  assert.equal(
    stats.weeklyFocusedMs,
    20 * 60_000,
    "Only Monday IST session should count toward current week",
  );
  assert.equal(stats.sessionCount, 1);
}

// 2. Streak across midnight (and streak preserved when today has no session yet)
{
  const justBeforeMidnight = session({
    started_at: "2026-11-29T23:50:00+05:30",
  });
  const justAfterMidnight = session({
    started_at: "2026-11-30T00:10:00+05:30",
  });

  const statsToday = calculateGroupStats(
    [justAfterMidnight],
    [justBeforeMidnight, justAfterMidnight],
    oneMember,
    new Date("2026-11-30T09:00:00+05:30"),
  );
  assert.equal(
    statsToday.streakDays,
    2,
    "Sessions at 23:50 yesterday and 00:10 today should form a 2-day streak",
  );

  // Tomorrow morning before any new session is completed: yesterday's streak still holds.
  const statsNextMorning = calculateGroupStats(
    [justAfterMidnight],
    [justBeforeMidnight, justAfterMidnight],
    oneMember,
    new Date("2026-12-01T08:00:00+05:30"),
  );
  assert.equal(
    statsNextMorning.streakDays,
    2,
    "Streak should not break before today's first completed session",
  );
}

// 3. Zero-session days
{
  const now = new Date("2026-12-04T15:00:00+05:30");
  const emptyStats = calculateGroupStats([], [], oneMember, now);
  assert.equal(emptyStats.weeklyFocusedMs, 0);
  assert.equal(emptyStats.streakDays, 0);
  assert.equal(emptyStats.sessionCount, 0);

  // Gap on Dec 3 breaks streak between Dec 2 and Dec 4.
  const dec2 = session({ started_at: "2026-12-02T10:00:00+05:30" });
  const dec4 = session({ started_at: "2026-12-04T10:00:00+05:30" });
  const gappedStats = calculateGroupStats([dec2, dec4], [dec2, dec4], oneMember, now);
  assert.equal(
    gappedStats.streakDays,
    1,
    "A zero-session day in between must break the streak",
  );
}

// 4. Single member + former member / missing nickname safety
{
  const now = new Date("2026-12-04T15:00:00+05:30");
  const s1 = session({ user_id: "user-1", started_at: "2026-12-04T09:00:00+05:30" });
  const singleStats = calculateGroupStats([s1], [s1], oneMember, now);
  assert.equal(singleStats.memberStats.length, 1);
  assert.equal(singleStats.memberStats[0].nickname, "Asha");
  assert.equal(singleStats.memberStats[0].focusedMs, 25 * 60_000);

  const leftMemberSession = session({
    user_id: "user-left",
    started_at: "2026-12-04T11:00:00+05:30",
    focused_ms: 15 * 60_000,
  });
  const missingNickMember = [{ user_id: "user-1", nickname: "   " }];
  const safeStats = calculateGroupStats(
    [s1, leftMemberSession],
    [s1, leftMemberSession],
    missingNickMember,
    now,
  );
  assert.equal(safeStats.memberStats.length, 2);
  assert.ok(
    safeStats.memberStats.some((m) => m.user_id === "user-1" && m.nickname === "Member"),
    "Blank nickname should fall back to Member",
  );
  assert.ok(
    safeStats.memberStats.some(
      (m) => m.user_id === "user-left" && m.nickname === "Former member",
    ),
    "Member who left should appear as Former member",
  );
}

// 5. Incomplete sessions
{
  const now = new Date("2026-12-04T15:00:00+05:30");
  const incomplete = session({
    started_at: "2026-12-04T10:00:00+05:30",
    focused_ms: 12 * 60_000,
    completed: false,
  });
  const stats = calculateGroupStats([incomplete], [incomplete], oneMember, now);
  assert.equal(
    stats.weeklyFocusedMs,
    12 * 60_000,
    "Incomplete session should still count toward weekly focused time",
  );
  assert.equal(
    stats.streakDays,
    0,
    "Incomplete session must not count toward streak days",
  );

  // Streak window helper sanity check
  const streakStart = getStreakWindowStart(now, 30);
  assert.ok(streakStart.getTime() < now.getTime());
}

console.log(
  "All group-stats checks passed (IST, midnight streak, zero-session days, single/former member, incomplete sessions).",
);
