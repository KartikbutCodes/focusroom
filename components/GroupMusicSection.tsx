"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { parseMusicSource } from "@/lib/music/parse-source";
import {
  addGroupQueueItem,
  listGroupQueue,
  removeGroupQueueItem,
  setGroupQueueVote,
} from "@/lib/music/group-queue";
import {
  groupQueueErrorMessage,
  type GroupQueueItem,
} from "@/lib/music/queue-order";
import type { GroupMember } from "@/lib/groups";

interface GroupMusicSectionProps {
  groupId: string;
  currentUserId: string;
  ownerId: string;
  members: readonly GroupMember[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readMetaTitle(value: unknown): string | null {
  if (!isRecord(value) || typeof value.title !== "string") return null;
  const title = value.title.trim();
  return title.length > 0 && title.length <= 120 ? title : null;
}

function metaErrorMessage(status: number): string {
  return status === 429
    ? "Too many music requests. Wait a minute and try again."
    : "This video can't be added.";
}

export function GroupMusicSection({
  groupId,
  currentUserId,
  ownerId,
  members,
}: GroupMusicSectionProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [queue, setQueue] = useState<GroupQueueItem[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const mountedRef = useRef(false);
  const loadingRef = useRef(false);
  const queueLoadedRef = useRef(false);

  const loadQueue = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    if (!queueLoadedRef.current) setLoading(true);

    try {
      const nextQueue = await listGroupQueue(groupId);
      if (!mountedRef.current) return;
      setQueue(nextQueue);
      setLoadError(null);
    } catch (error: unknown) {
      if (mountedRef.current) {
        setLoadError(groupQueueErrorMessage(error));
      }
    } finally {
      loadingRef.current = false;
      queueLoadedRef.current = true;
      if (mountedRef.current) setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let intervalId: number | null = null;

    function stopPolling() {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    }

    function startPolling() {
      if (document.visibilityState !== "visible") return;
      void loadQueue();
      intervalId = window.setInterval(() => {
        if (document.visibilityState === "visible") void loadQueue();
      }, 5_000);
    }

    function handleVisibilityChange() {
      stopPolling();
      if (document.visibilityState === "visible") startPolling();
    }

    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      stopPolling();
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };
  }, [isOpen, loadQueue]);

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding) return;
    setActionError(null);

    const source = parseMusicSource(input);
    if (!source) {
      setActionError("Paste a valid YouTube video link.");
      return;
    }
    if (source.type !== "video") {
      setActionError("Add one video at a time; playlists aren't supported here.");
      return;
    }

    setAdding(true);
    const controller = new AbortController();
    try {
      const query = new URLSearchParams({ id: source.videoId });
      const response = await fetch(`/api/music/meta?${query.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error(metaErrorMessage(response.status));
      }
      if (!response.ok) throw new Error(metaErrorMessage(response.status));

      const title = readMetaTitle(payload);
      if (!title) throw new Error("This video can't be added.");

      await addGroupQueueItem(groupId, source.videoId, title, currentUserId);
      if (!mountedRef.current) return;
      setInput("");
      await loadQueue();
    } catch (error: unknown) {
      if (mountedRef.current) {
        setActionError(
          error instanceof Error && error.message === "This video can't be added."
            ? error.message
            : groupQueueErrorMessage(error),
        );
      }
    } finally {
      if (mountedRef.current) setAdding(false);
    }
  }

  async function handleVote(item: GroupQueueItem) {
    setBusyItemId(item.id);
    setActionError(null);
    try {
      await setGroupQueueVote(
        item.id,
        currentUserId,
        item.votes.includes(currentUserId),
      );
      await loadQueue();
    } catch (error: unknown) {
      if (mountedRef.current) {
        setActionError(groupQueueErrorMessage(error));
      }
    } finally {
      if (mountedRef.current) setBusyItemId(null);
    }
  }

  async function handleRemove(item: GroupQueueItem) {
    setBusyItemId(item.id);
    setActionError(null);
    try {
      await removeGroupQueueItem(groupId, item.id);
      await loadQueue();
    } catch (error: unknown) {
      if (mountedRef.current) {
        setActionError(groupQueueErrorMessage(error));
      }
    } finally {
      if (mountedRef.current) setBusyItemId(null);
    }
  }

  function getAdderNickname(userId: string): string {
    const member = members.find((candidate) => candidate.user_id === userId);
    return member?.nickname.trim().slice(0, 40) || "Former member";
  }

  return (
    <section className="mt-6 rounded-2xl border border-white/10 bg-white/4 p-4 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="type-subheading text-white">Music</h4>
          <p className="mt-1 type-caption text-slate-400">
            Add and vote on videos for the group queue.
          </p>
        </div>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="group-music-queue"
          onClick={() => setIsOpen((open) => !open)}
          className="rounded-full border border-white/15 px-3 py-1.5 type-caption text-slate-200 hover:bg-white/8"
        >
          {isOpen ? "Hide queue" : "Show queue"}
        </button>
      </header>

      {isOpen && (
        <div id="group-music-queue" className="mt-4">
          <form onSubmit={(event) => void handleAdd(event)} className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="group-music-link">
              YouTube video link
            </label>
            <input
              id="group-music-link"
              type="text"
              autoComplete="url"
              maxLength={2048}
              value={input}
              onChange={(event) => setInput(event.currentTarget.value)}
              placeholder="Paste a YouTube video link"
              className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 type-caption text-white placeholder:text-slate-400 outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            />
            <button
              type="submit"
              disabled={adding}
              className="rounded-xl bg-white px-4 py-2 type-caption text-slate-950 hover:bg-slate-100 disabled:cursor-wait disabled:opacity-50"
            >
              {adding ? "Adding…" : "Add video"}
            </button>
          </form>

          {(actionError || loadError) && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-amber-200/15 bg-amber-200/5 px-3 py-2 type-caption text-amber-100"
            >
              {actionError ?? loadError}
            </p>
          )}

          {loading && queue.length === 0 ? (
            <p role="status" className="mt-4 type-caption text-slate-300">
              Loading music queue…
            </p>
          ) : queue.length === 0 ? (
            <p className="mt-4 type-caption text-slate-400">
              No waiting songs yet.
            </p>
          ) : (
            <ol className="mt-4 space-y-2">
              {queue.map((item) => {
                const hasVoted = item.votes.includes(currentUserId);
                const canRemove =
                  item.addedBy === currentUserId || ownerId === currentUserId;
                const isBusy = busyItemId === item.id;
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border border-white/10 bg-slate-950/45 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="break-words type-body text-slate-100">
                        {item.title}
                      </p>
                      <p className="mt-1 type-caption text-slate-400">
                        Added by {getAdderNickname(item.addedBy)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={hasVoted}
                        disabled={isBusy}
                        onClick={() => void handleVote(item)}
                        className="rounded-full border border-white/15 px-3 py-1.5 type-caption text-slate-200 hover:bg-white/8 disabled:opacity-50"
                      >
                        {item.votes.length} · {hasVoted ? "Unvote" : "Vote"}
                      </button>
                      {canRemove && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRemove(item)}
                          className="rounded-full border border-rose-200/20 px-3 py-1.5 type-caption text-rose-100 hover:bg-rose-300/10 disabled:opacity-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
