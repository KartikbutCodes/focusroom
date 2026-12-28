"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { BrandLogo } from "@/components/BrandLogo";
import { GroupMusicSection } from "@/components/GroupMusicSection";
import { SkyBackground } from "@/components/SkyBackground";
import { useStudyTheme } from "@/hooks/useStudyTheme";
import { useAuth } from "@/components/AuthProvider";
import { useGroupPresence } from "@/components/GroupPresenceProvider";
import {
  createStudyGroup,
  groupErrorMessage,
  joinStudyGroup,
  leaveStudyGroup,
  listGroupMembers,
  listStudyGroups,
  removeGroupMember,
  rotateGroupInviteCode,
  type GroupMember,
  type StudyGroup,
} from "@/lib/groups";
import {
  detachJoinedGroupSession,
  getActiveGroupSnapshot,
  getJoinedGroupSessionSnapshot,
  getMutedMembersSnapshot,
  getSelectedSubjectSnapshot,
  getServerActiveGroupSnapshot,
  getServerMutedMembersSnapshot,
  getServerSelectedSubjectSnapshot,
  getServerShareSubjectWithGroupSnapshot,
  getServerSubjectsSnapshot,
  getShareSubjectWithGroupSnapshot,
  getSubjectsSnapshot,
  getTimerSnapshot,
  setActiveGroupId,
  setSelectedSubjectId,
  setShareSubjectWithGroup,
  startJoinedGroupSession,
  subscribeActiveGroup,
  subscribeMutedMembers,
  subscribeSelectedSubject,
  subscribeShareSubjectWithGroup,
  subscribeSubjects,
  toggleMutedMember,
} from "@/lib/storage";
import { computeSkyPalette } from "@/lib/sky";
import {
  formatLastSeen,
  formatPhaseElapsed,
  type GroupPresenceStatus,
} from "@/lib/presence";
import { createJoinedFocusState } from "@/lib/timer";
import { useSyncExternalStore } from "react";

function presenceLabel(status: GroupPresenceStatus): string {
  if (status === "focusing") return "Focusing";
  if (status === "break") return "On break";
  return "Idle";
}

export function GroupsDashboard({ groupId }: { groupId?: string }) {
  const studyTheme = useStudyTheme();
  const router = useRouter();
  const { user, configured, loading } = useAuth();
  const {
    presenceByUserId,
    lastSeenByUserId,
    connection,
    clockOffsetMs,
    error: presenceError,
  } = useGroupPresence();
  const shareSubject = useSyncExternalStore(
    subscribeShareSubjectWithGroup,
    getShareSubjectWithGroupSnapshot,
    getServerShareSubjectWithGroupSnapshot,
  );
  const subjects = useSyncExternalStore(
    subscribeSubjects,
    getSubjectsSnapshot,
    getServerSubjectsSnapshot,
  );
  const storedSelectedSubjectId = useSyncExternalStore(
    subscribeSelectedSubject,
    getSelectedSubjectSnapshot,
    getServerSelectedSubjectSnapshot,
  );
  const selectedSubject =
    subjects.find((subject) => subject.id === storedSelectedSubjectId) ?? null;
  const activeGroupId = useSyncExternalStore(
    subscribeActiveGroup,
    getActiveGroupSnapshot,
    getServerActiveGroupSnapshot,
  );
  const mutedMemberIds = useSyncExternalStore(
    subscribeMutedMembers,
    getMutedMembersSnapshot,
    getServerMutedMembersSnapshot,
  );
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [groupsLoaded, setGroupsLoaded] = useState(false);
  const [removedFromGroup, setRemovedFromGroup] = useState(false);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [membersForGroupId, setMembersForGroupId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [joiningUserId, setJoiningUserId] = useState<string | null>(null);
  const selectedId = groupId ?? activeGroupId;
  const selected = groups.find((group) => group.id === selectedId) ?? null;
  const isOwner = Boolean(user && selected && selected.owner_id === user.id);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!user) {
      return;
    }
    let active = true;
    void listStudyGroups()
      .then((nextGroups) => {
        if (!active) return;
        setGroups(nextGroups);
        setGroupsLoaded(true);
        if (groupId && !nextGroups.some((group) => group.id === groupId)) {
          setRemovedFromGroup(true);
          if (activeGroupId === groupId) {
            setActiveGroupId(nextGroups[0]?.id ?? null);
          }
          if (getJoinedGroupSessionSnapshot()?.groupId === groupId) {
            detachJoinedGroupSession();
          }
          return;
        }
        setRemovedFromGroup(false);
        if (!groupId && !activeGroupId && nextGroups[0]) {
          setActiveGroupId(nextGroups[0].id);
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(groupErrorMessage(requestError));
      });
    return () => {
      active = false;
    };
  }, [user, groupId, activeGroupId]);

  useEffect(() => {
    setMembersForGroupId(null);
    if (!selected || !user) {
      return;
    }
    let active = true;
    void listGroupMembers(selected.id)
      .then((nextMembers) => {
        if (!active) return;
        if (!nextMembers.some((member) => member.user_id === user.id)) {
          setRemovedFromGroup(true);
          const remaining = groups.filter((group) => group.id !== selected.id);
          setGroups(remaining);
          if (activeGroupId === selected.id) {
            setActiveGroupId(remaining[0]?.id ?? null);
          }
          if (getJoinedGroupSessionSnapshot()?.groupId === selected.id) {
            detachJoinedGroupSession();
          }
          return;
        }
        setMembers(nextMembers);
        setMembersForGroupId(selected.id);
      })
      .catch((requestError: unknown) => {
        if (active) setError(groupErrorMessage(requestError));
      });
    return () => {
      active = false;
    };
  }, [selected?.id, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // If presence loses permission (e.g. removed mid-session), re-check membership immediately.
  useEffect(() => {
    if (
      !user ||
      !selected ||
      !presenceError ||
      (!presenceError.toLowerCase().includes("removed") &&
        !presenceError.toLowerCase().includes("permission"))
    ) {
      return;
    }
    let active = true;
    void listGroupMembers(selected.id)
      .then((nextMembers) => {
        if (!active) return;
        if (!nextMembers.some((member) => member.user_id === user.id)) {
          setRemovedFromGroup(true);
          const remaining = groups.filter((group) => group.id !== selected.id);
          setGroups(remaining);
          if (activeGroupId === selected.id) {
            setActiveGroupId(remaining[0]?.id ?? null);
          }
          if (getJoinedGroupSessionSnapshot()?.groupId === selected.id) {
            detachJoinedGroupSession();
          }
        }
      })
      .catch(() => {
        if (!active) return;
        setRemovedFromGroup(true);
        if (activeGroupId === selected.id) {
          setActiveGroupId(null);
        }
      });
    return () => {
      active = false;
    };
  }, [presenceError, selected?.id, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleCreate() {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      setError("Group name must be between 2 and 40 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = await createStudyGroup(trimmed);
      setActiveGroupId(id);
      setName("");
      const nextGroups = await listStudyGroups();
      setGroups(nextGroups);
      router.push(`/groups/${id}`);
    } catch (requestError: unknown) {
      setError(groupErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    if (!code.trim()) {
      setError("Enter an invite code.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = await joinStudyGroup(code.trim());
      setActiveGroupId(id);
      setCode("");
      setGroups(await listStudyGroups());
      router.push(`/groups/${id}`);
    } catch (requestError: unknown) {
      setError(groupErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await leaveStudyGroup(selected.id);
      const remaining = groups.filter((group) => group.id !== selected.id);
      setGroups(remaining);
      setActiveGroupId(remaining[0]?.id ?? null);
    } catch (requestError: unknown) {
      setError(groupErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleRotateInviteCode() {
    if (!selected || !isOwner) return;
    if (
      !window.confirm(
        "Change the invite code? The old code will stop working immediately.",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    setCopyMessage(null);
    try {
      const nextCode = await rotateGroupInviteCode(selected.id);
      setGroups((prev) =>
        prev.map((group) =>
          group.id === selected.id
            ? { ...group, invite_code: nextCode }
            : group,
        ),
      );
      setCopyMessage("Invite code changed. The old code no longer works.");
    } catch (requestError: unknown) {
      setError(groupErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(member: GroupMember) {
    if (!selected || !isOwner || !user || member.user_id === user.id) return;
    if (
      !window.confirm(
        `Remove ${member.nickname} from ${selected.name}? They will lose access immediately.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await removeGroupMember(selected.id, member.user_id);
      setMembers((prev) =>
        prev.filter((item) => item.user_id !== member.user_id),
      );
    } catch (requestError: unknown) {
      setError(groupErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  function handleJoinSession(member: GroupMember) {
    const shared = presenceByUserId[member.user_id];
    if (
      !selected ||
      !user ||
      member.user_id === user.id ||
      !shared ||
      shared.status !== "focusing" ||
      shared.phaseStartedAt === null ||
      shared.timeBase !== "server" ||
      clockOffsetMs === null
    ) {
      setError("This focus session isn't ready to join. Try again shortly.");
      return;
    }

    if (!selectedSubject) {
      setError(
        "Pick a subject first before joining a session so it can be saved to your stats.",
      );
      return;
    }

    setJoiningUserId(member.user_id);
    setError(null);
    try {
      const localStartedAt = shared.phaseStartedAt - clockOffsetMs;
      const remainingMs = localStartedAt + shared.phaseDurationMs - Date.now();
      if (remainingMs <= 1000) {
        setError("This focus session is nearly finished. Wait for the next one.");
        return;
      }

      const joinedTimer = createJoinedFocusState(
        getTimerSnapshot(),
        localStartedAt,
        shared.phaseDurationMs,
        selectedSubject.id,
        shared.breakDurationMs,
        shared.completedFocusCount ?? 0,
      );
      if (!joinedTimer) {
        setError("This focus session has an unsupported duration.");
        return;
      }

      setActiveGroupId(selected.id);
      startJoinedGroupSession(selected.id, member.nickname, joinedTimer, {
        hostUserId: member.user_id,
        hostPhaseStartedAt: shared.phaseStartedAt,
        hostPhaseDurationMs: shared.phaseDurationMs,
        hostBreakDurationMs: shared.breakDurationMs,
      });
      router.push("/");
    } finally {
      setJoiningUserId(null);
    }
  }

  async function copyInviteCode() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.invite_code);
      setCopyMessage("Invite code copied.");
    } catch {
      setCopyMessage("Couldn't copy automatically. Select the code to copy it.");
    }
  }

  return (
    <>
      <SkyBackground
        palette={computeSkyPalette(0.35)}
        theme={studyTheme.theme}
      />
      <main data-study-theme={studyTheme.theme} className="app-page-main relative min-h-screen px-4 py-8 sm:px-6 sm:py-10">
        <header className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo className="h-auto w-10 shrink-0" />
            <span className="type-nav-link text-white">Focusroom</span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link href="/" className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 type-caption text-slate-100">Timer</Link>
            <AccountMenu />
          </nav>
        </header>

        <div className="mx-auto mt-8 max-w-5xl">
          <h1 className="app-page-title type-display">Study <em className="accent-italic">groups</em></h1>
          {loading ? (
            <p role="status" className="mt-6 type-body text-slate-300">Checking account…</p>
          ) : !configured ? (
            <p className="mt-6 rounded-2xl border border-amber-200/15 bg-slate-950/60 p-5 type-body text-amber-100">
              Groups need Supabase configuration. Your solo timer is unaffected.
            </p>
          ) : !user ? (
            <div className="mt-6 rounded-2xl border border-white/12 bg-slate-950/60 p-6">
              <p className="type-body text-slate-200">Log in or create an account to create or join a study group.</p>
              <p className="mt-2 type-caption text-slate-400">You can keep using the timer in solo mode.</p>
            </div>
          ) : (
            <div className="mt-6 grid gap-5 lg:grid-cols-[260px_1fr]">
              <aside className="space-y-3">
                <div className="rounded-2xl border border-white/12 bg-slate-950/60 p-4 backdrop-blur-md">
                  <p className="type-eyebrow text-slate-400">Your groups</p>
                  {groups.length === 0 ? (
                    <p className="mt-3 type-body text-slate-300">No groups yet.</p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {groups.map((group) => (
                        <Link
                          key={group.id}
                          href={`/groups/${group.id}`}
                          onClick={() => setActiveGroupId(group.id)}
                          className={`block rounded-xl px-3 py-2 type-body transition ${
                            selected?.id === group.id
                              ? "bg-indigo-400/20 text-indigo-100"
                              : "text-slate-200 hover:bg-white/8"
                          }`}
                        >
                          {group.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
                {!user.isAnonymous && (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void handleCreate();
                    }}
                    className="rounded-2xl border border-white/12 bg-slate-950/60 p-4 backdrop-blur-md"
                  >
                    <label className="block type-caption text-slate-300">
                      Create a group (2–40 characters)
                      <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={40} placeholder="Study room" className="mt-2 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 type-body text-white" />
                    </label>
                    <button disabled={busy} className="mt-3 w-full rounded-lg bg-indigo-400/20 px-3 py-2 type-caption  text-indigo-100 disabled:opacity-50">Create</button>
                  </form>
                )}
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleJoin();
                  }}
                  className="rounded-2xl border border-white/12 bg-slate-950/60 p-4 backdrop-blur-md"
                >
                  <label className="block type-caption text-slate-300">
                    Join with code
                    <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="Invite code" className="mt-2 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 type-body code-input-uppercase text-white" />
                  </label>
                  <button disabled={busy} className="mt-3 w-full rounded-lg border border-white/12 px-3 py-2 type-caption text-slate-100 disabled:opacity-50">Join</button>
                </form>
              </aside>

              <section className="min-h-72 rounded-2xl border border-white/12 bg-slate-950/60 p-5 backdrop-blur-md sm:p-6">
                {removedFromGroup || (groupId && groupsLoaded && !selected) ? (
                  <div>
                    <h3 className="type-subheading text-white">
                      You were removed from this group
                    </h3>
                    <p className="mt-2 type-body text-slate-300">
                      You no longer have access to this group&apos;s members or live presence.
                    </p>
                    <Link
                      href="/groups"
                      onClick={() => setRemovedFromGroup(false)}
                      className="mt-4 inline-flex rounded-lg border border-white/15 px-3 py-1.5 type-caption text-slate-100 hover:bg-white/8"
                    >
                      Back to your groups
                    </Link>
                  </div>
                ) : !selected ? (
                  <div>
                    <h3 className="type-subheading  text-white">Select or create a group</h3>
                    <p className="mt-2 type-body text-slate-300">Create a private study room or join a friend&apos;s room with an invite code.</p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h3 className="type-heading  text-white">{selected.name}</h3>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Link
                            href={`/groups/${selected.id}/stats`}
                            className="inline-flex rounded-lg border border-white/12 px-3 py-1.5 type-caption text-slate-200 transition hover:bg-white/8"
                          >
                            Group stats
                          </Link>
                          <button type="button" onClick={() => void copyInviteCode()} className="rounded-lg border border-white/12 px-3 py-1.5 type-caption text-slate-200">
                            Invite: <strong>{selected.invite_code}</strong> · Copy
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRotateInviteCode()}
                              className="rounded-lg border border-indigo-200/20 px-3 py-1.5 type-caption text-indigo-100 hover:bg-indigo-300/10 disabled:opacity-50"
                            >
                              Change invite code
                            </button>
                          )}
                        </div>
                        {copyMessage && <p role="status" className="mt-2 type-caption text-emerald-200">{copyMessage}</p>}
                      </div>
                      <button type="button" disabled={busy} onClick={() => void handleLeave()} className="rounded-lg border border-rose-200/20 px-3 py-1.5 type-caption text-rose-200 disabled:opacity-50">
                        Leave group
                      </button>
                    </div>
                    <div className="mt-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="type-eyebrow text-slate-400">Members</p>
                        <p role="status" className="type-caption text-slate-400">
                          {connection === "connected"
                            ? "Live presence connected"
                            : connection === "connecting"
                              ? "Connecting to live presence…"
                              : connection === "reconnecting"
                                ? "Reconnecting live presence…"
                                : "Live presence offline"}
                        </p>
                      </div>
                      {presenceError && (
                        <p className="mt-2 type-caption text-amber-200">{presenceError}</p>
                      )}
                      <label className="mt-4 flex items-start gap-2.5 rounded-xl border border-white/8 bg-white/5 px-3 py-2.5 type-caption text-slate-300">
                        <input
                          type="checkbox"
                          checked={shareSubject}
                          onChange={(event) =>
                            setShareSubjectWithGroup(event.target.checked)
                          }
                          className="mt-0.5 accent-indigo-300"
                        />
                        <span>
                          <span className="block  text-slate-200">
                            Share subject name with my group
                          </span>
                          <span className="mt-1 block text-slate-400">
                            Off by default. When off, your group sees “Studying”.
                          </span>
                        </span>
                      </label>
                      {!selectedSubject && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/20 bg-amber-300/10 px-3 py-2 type-caption text-amber-100">
                          {subjects.length > 0 ? (
                            <>
                              <span>Pick a subject before joining a session:</span>
                              <select
                                aria-label="Pick a subject before joining"
                                value=""
                                onChange={(event) => {
                                  if (event.target.value) {
                                    setSelectedSubjectId(event.target.value);
                                    setError(null);
                                  }
                                }}
                                className="rounded-lg border border-white/15 bg-slate-950/70 px-2.5 py-1 type-caption text-white"
                              >
                                <option value="">Select subject…</option>
                                {subjects.map((subject) => (
                                  <option key={subject.id} value={subject.id}>
                                    {subject.name}
                                  </option>
                                ))}
                              </select>
                            </>
                          ) : (
                            <>
                              <span>
                                Create and select a subject on the Timer page before joining a session.
                              </span>
                              <Link
                                href="/"
                                className="rounded-full border border-amber-200/30 px-2.5 py-0.5 type-caption  text-amber-50 hover:bg-amber-200/10"
                              >
                                Go to Timer
                              </Link>
                            </>
                          )}
                        </div>
                      )}
                      {members.length === 0 ? (
                        <p className="mt-3 type-body text-slate-300">No members found.</p>
                      ) : (
                        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                          {members.map((member) => {
                            const isSelf = Boolean(user && member.user_id === user.id);
                            const isMuted = !isSelf && mutedMemberIds.includes(member.user_id);
                            const live = isMuted ? undefined : presenceByUserId[member.user_id];
                            const lastSeen = lastSeenByUserId[member.user_id];
                            return (
                              <li
                                key={member.user_id}
                                className={`rounded-xl border border-white/8 bg-white/5 px-3 py-2.5 ${
                                  live ? "" : "opacity-55"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="type-body  text-slate-100">
                                    {member.nickname}
                                  </p>
                                  <span
                                    className={`type-caption ${
                                      isMuted
                                        ? "text-slate-400"
                                        : live?.status === "focusing"
                                          ? "text-emerald-200"
                                          : live?.status === "break"
                                            ? "text-amber-200"
                                            : "text-slate-400"
                                    }`}
                                  >
                                    {isMuted
                                      ? "Muted"
                                      : live
                                        ? presenceLabel(live.status)
                                        : "Offline"}
                                  </span>
                                </div>
                                {isMuted ? (
                                  <p className="mt-1 type-caption text-slate-400">
                                    Muted on this device (cheers, nudges, and buddy banners hidden).
                                  </p>
                                ) : live ? (
                                  <p className="mt-1 type-caption text-slate-400">
                                    {live.phaseStartedAt !== null
                                      ? `${formatPhaseElapsed(live.phaseStartedAt, now)} in this phase`
                                      : live.status === "idle"
                                        ? "Not currently focusing"
                                        : "Phase time unavailable"}
                                    {live.status === "focusing" && (
                                      <> · {live.subjectName ?? "Studying"}</>
                                    )}
                                  </p>
                                ) : (
                                  <p className="mt-1 type-caption text-slate-400">
                                    {lastSeen !== undefined
                                      ? `Last seen ${formatLastSeen(lastSeen, now)}`
                                      : `Last seen unavailable · joined ${new Date(member.joined_at).toLocaleDateString()}`}
                                  </p>
                                )}
                                {!isMuted &&
                                  live?.status === "focusing" &&
                                  user &&
                                  !isSelf && (
                                    <div className="mt-2 flex items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={
                                          joiningUserId !== null ||
                                          connection !== "connected" ||
                                          clockOffsetMs === null ||
                                          live.phaseStartedAt === null ||
                                          (live.phaseStartedAt !== null &&
                                            live.phaseStartedAt +
                                              live.phaseDurationMs -
                                              (now - clockOffsetMs) <=
                                              1000)
                                        }
                                        onClick={() =>
                                          handleJoinSession(member)
                                        }
                                        className="rounded-full border border-indigo-200/20 bg-indigo-300/10 px-3 py-1 type-caption  text-indigo-100 disabled:cursor-not-allowed disabled:opacity-45"
                                      >
                                        {joiningUserId === member.user_id
                                          ? "Joining…"
                                          : "Join"}
                                      </button>
                                      {clockOffsetMs === null && (
                                        <span className="type-caption text-slate-400">
                                          Syncing clock…
                                        </span>
                                      )}
                                    </div>
                                  )}
                                {user && !isSelf && (
                                  <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => toggleMutedMember(member.user_id)}
                                      className="rounded-full border border-white/12 px-2.5 py-0.5 text-[11px] text-slate-300 hover:bg-white/8"
                                    >
                                      {isMuted ? "Unmute" : "Mute this member"}
                                    </button>
                                    {isOwner && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleRemoveMember(member)}
                                        className="rounded-full border border-rose-200/20 px-2.5 py-0.5 text-[11px] text-rose-200 hover:bg-rose-300/10 disabled:opacity-50"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                    {user &&
                      membersForGroupId === selected.id &&
                      members.some((member) => member.user_id === user.id) && (
                        <GroupMusicSection
                          key={selected.id}
                          groupId={selected.id}
                          currentUserId={user.id}
                          ownerId={selected.owner_id}
                          members={members}
                        />
                      )}
                  </>
                )}
              </section>
            </div>
          )}
          {error && <p role="alert" className="mt-5 rounded-xl border border-rose-200/15 bg-slate-950/70 px-4 py-3 type-body text-rose-200">{error}</p>}
        </div>
      </main>
    </>
  );
}
