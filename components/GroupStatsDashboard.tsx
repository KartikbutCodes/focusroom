"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { GroupDistractionSummary } from "@/components/GroupDistractionSummary";
import { SkyBackground } from "@/components/SkyBackground";
import {
  getStudyGroup,
  groupErrorMessage,
  listGroupMembers,
  listGroupSessions,
  type StudyGroup,
} from "@/lib/groups";
import {
  calculateGroupStats,
  formatGroupFocusedTime,
  getLocalWeekStart,
  getStreakWindowStart,
  type GroupStats,
} from "@/lib/group-stats";
import { computeSkyPalette } from "@/lib/sky";
import { useStudyTheme } from "@/hooks/useStudyTheme";

interface LoadedGroupStats {
  groupId: string;
  userId: string;
  group: StudyGroup | null;
  stats: GroupStats;
  metricsAvailable: boolean;
}

interface GroupStatsLoadError {
  groupId: string;
  userId: string;
  message: string;
}

export function GroupStatsDashboard({ groupId }: { groupId: string }) {
  const studyTheme = useStudyTheme();
  const { user, configured, loading: authLoading } = useAuth();
  const [loaded, setLoaded] = useState<LoadedGroupStats | null>(null);
  const [loadError, setLoadError] = useState<GroupStatsLoadError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user || !configured) return;
    let active = true;
    const now = new Date();
    const weekStart = getLocalWeekStart(now).toISOString();
    const streakStart = getStreakWindowStart(now).toISOString();

    void Promise.all([
      getStudyGroup(groupId),
      listGroupMembers(groupId),
      listGroupSessions(groupId, { since: weekStart }),
      listGroupSessions(groupId, { since: streakStart, completedOnly: true }),
    ])
      .then(([group, members, weeklySessions, completedSessions]) => {
        if (!active) return;
        if (!group) {
          setLoadError({
            groupId,
            userId: user.id,
            message: "This group could not be found or you no longer have access.",
          });
          return;
        }
        setLoaded({
          groupId,
          userId: user.id,
          group,
          stats: calculateGroupStats(
            weeklySessions.sessions,
            completedSessions.sessions,
            members,
            now,
          ),
          metricsAvailable:
            weeklySessions.metricsAvailable &&
            completedSessions.metricsAvailable,
        });
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError({
          groupId,
          userId: user.id,
          message: groupErrorMessage(error),
        });
      });

    return () => {
      active = false;
    };
  }, [groupId, user, configured, reloadKey]);

  const currentLoaded =
    loaded?.groupId === groupId && loaded.userId === user?.id ? loaded : null;
  const currentError =
    loadError?.groupId === groupId && loadError.userId === user?.id
      ? loadError.message
      : null;

  return (
    <>
      <SkyBackground
        palette={computeSkyPalette(0.35)}
        theme={studyTheme.theme}
      />
      <main className="app-page-main relative min-h-screen px-4 py-8 sm:px-6 sm:py-10">
        <header className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-300 shadow-[0_0_12px_rgba(165,180,252,0.8)]" />
            <h1 className="text-lg font-semibold text-white">Focusroom</h1>
          </Link>
          <nav className="flex items-center gap-2">
            <Link
              href={`/groups/${groupId}`}
              className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs text-slate-100"
            >
              Group
            </Link>
            <Link
              href="/"
              className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs text-slate-100"
            >
              Timer
            </Link>
          </nav>
        </header>

        <div className="mx-auto mt-8 max-w-4xl">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-indigo-200/75">
            Group stats
          </p>
          <h2 className="app-page-title mt-2 text-2xl font-semibold">
            {currentLoaded?.group?.name ?? "Your study group"}
          </h2>
          {authLoading ? (
            <p role="status" className="mt-6 text-sm text-slate-300">
              Checking account…
            </p>
          ) : !configured ? (
            <p className="mt-6 rounded-2xl border border-amber-200/15 bg-slate-950/60 p-5 text-sm text-amber-100">
              Group stats need Supabase configuration. Your solo timer is
              unaffected.
            </p>
          ) : !user ? (
            <p className="mt-6 rounded-2xl border border-white/12 bg-slate-950/60 p-5 text-sm text-slate-200">
              Log in to view this group&apos;s stats.
            </p>
          ) : currentError ? (
            <div className="mt-6 rounded-2xl border border-rose-200/15 bg-slate-950/60 p-5">
              <p role="alert" className="text-sm text-rose-200">{currentError}</p>
              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                className="mt-4 rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-100"
              >
                Try again
              </button>
            </div>
          ) : !currentLoaded ? (
            <p role="status" className="mt-6 text-sm text-slate-300">
              Loading group stats…
            </p>
          ) : (
            <>
              <p className="mt-2 text-sm text-slate-400">
                Week of{" "}
                {currentLoaded.stats.weekStart.toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
                {" · "}Local time
              </p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <section className="rounded-2xl border border-white/12 bg-slate-950/60 p-5 backdrop-blur-md">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Total focus this week
                  </p>
                  <p className="mt-3 text-3xl font-semibold text-white">
                    {formatGroupFocusedTime(
                      currentLoaded.stats.weeklyFocusedMs,
                    )}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Time focused by the whole group.
                  </p>
                </section>
                <section className="rounded-2xl border border-white/12 bg-slate-950/60 p-5 backdrop-blur-md">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Group streak
                  </p>
                  <p className="mt-3 text-3xl font-semibold text-white">
                    {currentLoaded.stats.streakDays}{" "}
                    <span className="text-base font-normal text-slate-300">
                      {currentLoaded.stats.streakDays === 1 ? "day" : "days"}
                    </span>
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Consecutive local days with a completed group session.
                  </p>
                </section>
              </div>

              <GroupDistractionSummary
                stats={currentLoaded.stats}
                userId={user.id}
                metricsAvailable={currentLoaded.metricsAvailable}
              />

              <section className="mt-5 rounded-2xl border border-white/12 bg-slate-950/60 p-5 backdrop-blur-md sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      This week&apos;s team focus
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      A friendly view of time spent showing up together.
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {currentLoaded.stats.memberStats.length}{" "}
                    {currentLoaded.stats.memberStats.length === 1
                      ? "member"
                      : "members"}
                  </span>
                </div>
                {currentLoaded.stats.memberStats.length === 0 ? (
                  <p className="mt-5 text-sm text-slate-300">
                    No members to show yet.
                  </p>
                ) : (
                  <ol className="mt-4 space-y-2">
                    {currentLoaded.stats.memberStats.map((member) => (
                      <li
                        key={member.user_id}
                        className="flex items-center justify-between gap-4 rounded-xl border border-white/8 bg-white/5 px-4 py-3"
                      >
                        <span className="truncate text-sm font-medium text-slate-100">
                          {member.nickname}
                        </span>
                        <span className="shrink-0 text-sm tabular-nums text-indigo-100">
                          {formatGroupFocusedTime(member.focusedMs)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </>
          )}
        </div>
      </main>
    </>
  );
}
