"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { deriveProgressBadges } from "@/lib/progress";
import { getBadgeTitleSnapshot, getSessionsSnapshot, getServerBadgeTitleSnapshot, getServerSessionsSnapshot, subscribeBadgeTitle, subscribeSessions } from "@/lib/storage";

interface PopupPosition {
  top: number;
  right: number;
}

export function AccountMenu() {
  const {
    user,
    loading,
    configured,
    signUp,
    signIn,
    continueAsGuest,
    saveAccount,
    signOut,
    signOutAndEraseLocalData,
    saveNickname,
  } = useAuth();
  const selectedBadgeTitle = useSyncExternalStore(subscribeBadgeTitle, getBadgeTitleSnapshot, getServerBadgeTitleSnapshot);
  const sessions = useSyncExternalStore(subscribeSessions, getSessionsSnapshot, getServerSessionsSnapshot);
  const selectedBadge = selectedBadgeTitle
    ? deriveProgressBadges(sessions).find((badge) => badge.id === selectedBadgeTitle && badge.earned)
    : undefined;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "signup" | "guest">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageIsSuccess, setMessageIsSuccess] = useState(false);
  const [position, setPosition] = useState<PopupPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLElement>(null);

  function updatePosition() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const top = Math.min(rect.bottom + 8, window.innerHeight - 16);
    setPosition({
      top: Math.max(8, top),
      right: Math.max(16, window.innerWidth - rect.right),
    });
  }

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (
        target instanceof Node &&
        !triggerRef.current?.contains(target) &&
        !popupRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setMessageIsSuccess(false);
    const error =
      mode === "signup"
        ? await signUp(email, password, nickname)
        : await signIn(email, password);
    setMessage(error);
    setBusy(false);
  }

  async function submitGuest(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setMessageIsSuccess(false);
    setMessage(await continueAsGuest(nickname));
    setBusy(false);
  }

  async function submitSaveAccount(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setMessageIsSuccess(false);
    const result = await saveAccount(email, password);
    setMessage(result.error ?? result.message);
    setMessageIsSuccess(result.message !== null);
    setBusy(false);
  }

  async function updateNickname(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(await saveNickname(nickname));
    setMessageIsSuccess(false);
    setBusy(false);
  }

  const popup = open && position && (
    <section
      ref={popupRef}
      style={{
        position: "fixed",
        top: position.top,
        right: position.right,
        maxHeight: `calc(100dvh - ${position.top + 16}px)`,
      }}
      className="app-theme-surface z-[100] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/95 p-5 text-left shadow-2xl backdrop-blur-xl"
    >
      <div className="mb-4 flex justify-between">
        <h2 className="type-body ">{user ? "Your account" : "Account"}</h2>
        <button type="button" onClick={() => setOpen(false)} className="type-caption text-slate-300">Close</button>
      </div>
      {!configured ? (
        <p className="type-body text-amber-100">Account features need Supabase configuration. Solo mode works normally.</p>
      ) : loading ? (
        <p role="status" className="type-body text-slate-300">Checking account…</p>
      ) : user ? (
        <div className="space-y-4">
          {user.isAnonymous && (
            <div className="space-y-2">
              <span className="inline-flex rounded-full border border-amber-200/20 bg-amber-200/10 px-2 py-0.5 type-caption  type-eyebrow  text-amber-100">
                Guest
              </span>
              <p className="type-caption  text-amber-100">
                Guest accounts are lost if you clear your browser data or switch
                device.
              </p>
            </div>
          )}
          {user.email && (
            <p className="break-all type-caption text-slate-300">{user.email}</p>
          )}
          {user.profileError && (
            <p role="alert" className="type-caption  text-rose-200">
              Nickname could not be saved to your profile: {user.profileError}
            </p>
          )}
          {user.nickname ? (
            <p className="type-body text-slate-200">Signed in as <strong>{user.nickname}</strong></p>
          ) : (
            <form onSubmit={updateNickname} className="space-y-3">
              <label className="block type-caption text-slate-300">
                Nickname (2-20 characters)
                <input required minLength={2} maxLength={20} value={nickname} onChange={(event) => setNickname(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 type-body text-white" />
              </label>
              <button disabled={busy} className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 type-body text-indigo-100 disabled:opacity-50">
                Save nickname
              </button>
            </form>
          )}
          {user.isAnonymous && (
            <div className="space-y-3">
              {!savingAccount ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setSavingAccount(true);
                    setMessage(null);
                  }}
                  className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 type-body text-indigo-100 disabled:opacity-50"
                >
                  Save my account
                </button>
              ) : (
                <form onSubmit={submitSaveAccount} className="space-y-3">
                  <label className="block type-caption text-slate-300">
                    Email
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 type-body text-white"
                    />
                  </label>
                  <label className="block type-caption text-slate-300">
                    Password
                    <input
                      required
                      type="password"
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 type-body text-white"
                    />
                  </label>
                  <button
                    disabled={busy}
                    className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 type-body text-indigo-100 disabled:opacity-50"
                  >
                    {busy ? "Saving…" : "Save account"}
                  </button>
                </form>
              )}
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (
                user.isAnonymous &&
                !window.confirm(
                  "Logging out will permanently lose this guest account. Continue?",
                )
              ) {
                return;
              }
              setBusy(true);
              setMessageIsSuccess(false);
              setMessage(await signOut());
              setBusy(false);
            }}
            className="w-full rounded-lg border border-white/12 px-3 py-2 type-body text-slate-200"
          >
            Log out
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (
                !window.confirm(
                  "Sign out and erase all Focusroom data and account session from this device? This cannot be undone.",
                )
              ) {
                return;
              }
              setBusy(true);
              setMessageIsSuccess(false);
              const error = await signOutAndEraseLocalData();
              setEmail("");
              setPassword("");
              setNickname("");
              setSavingAccount(false);
              setMessage(error);
              setBusy(false);
            }}
            className="w-full rounded-lg border border-rose-200/20 px-3 py-2 type-caption text-rose-200 hover:bg-rose-300/10 disabled:opacity-50"
          >
            Sign out and erase local data on this device
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex rounded-lg border border-white/10 p-1">
            {(["login", "signup"] as const).map((nextMode) => (
              <button key={nextMode} type="button" onClick={() => { setMode(nextMode); setMessage(null); }} className={`flex-1 rounded-md px-3 py-1.5 type-caption ${mode === nextMode ? "bg-white/12 text-white" : "text-slate-400"}`}>
                {nextMode === "login" ? "Log in" : "Sign up"}
              </button>
            ))}
          </div>
          {mode === "guest" ? (
            <form onSubmit={submitGuest} className="space-y-3">
              <label className="block type-caption text-slate-300">
                Nickname (2-20 characters)
                <input
                  required
                  minLength={2}
                  maxLength={20}
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 type-body text-white"
                />
              </label>
              <button
                disabled={busy}
                className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 type-body text-indigo-100 disabled:opacity-50"
              >
                {busy ? "Please wait…" : "Continue as guest"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setMessage(null);
                }}
                className="w-full type-caption text-slate-400 hover:text-slate-200"
              >
                Back to log in
              </button>
            </form>
          ) : (
            <>
              <form onSubmit={submit} className="space-y-3">
                {mode === "signup" && (
                  <label className="block type-caption text-slate-300">Nickname (2-20 characters)
                    <input required minLength={2} maxLength={20} value={nickname} onChange={(event) => setNickname(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 type-body text-white" />
                  </label>
                )}
                <label className="block type-caption text-slate-300">Email
                  <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 type-body text-white" />
                </label>
                <label className="block type-caption text-slate-300">Password
                  <input required type="password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 type-body text-white" />
                </label>
                <button disabled={busy} className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 type-body text-indigo-100 disabled:opacity-50">
                  {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Log in"}
                </button>
              </form>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setMode("guest");
                  setMessage(null);
                }}
                className="w-full rounded-lg border border-white/12 px-3 py-2 type-body text-slate-200 disabled:opacity-50"
              >
                Continue as guest
              </button>
            </>
          )}
        </div>
      )}
      {message && (
        <p
          role={messageIsSuccess ? "status" : "alert"}
          className={`mt-3 type-caption  ${
            messageIsSuccess ? "text-emerald-200" : "text-rose-200"
          }`}
        >
          {message}
        </p>
      )}
    </section>
  );

  const loginName = user?.nickname.trim() || user?.email || "guest";
  const accountLabel = loading
    ? "Checking account…"
    : user
      ? `Signed in as ${loginName}`
      : "Account";
  const accountStatus = user?.isAnonymous ? "Guest" : "Signed in";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (open) {
            setOpen(false);
            return;
          }
          updatePosition();
          setOpen(true);
        }}
        aria-label={
          user ? `Account menu, ${accountLabel}` : accountLabel
        }
        aria-expanded={open}
        title={accountLabel}
        className={`inline-flex max-w-52 items-center gap-2 rounded-full border px-2 py-1 text-left type-caption text-slate-100 backdrop-blur-md transition focus-visible:ring-2 focus-visible:ring-emerald-300 ${
          user
            ? "border-emerald-200/30 bg-emerald-300/10 shadow-[0_0_18px_rgba(16,185,129,0.12)] hover:bg-emerald-300/15"
            : "border-white/15 bg-white/8 px-3.5 py-1.5  hover:bg-white/18"
        }`}
      >
        {user ? (
          <>
            <span
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-emerald-100/25 bg-emerald-200/15 type-body  text-emerald-100"
            >
              {loginName.charAt(0).toUpperCase()}
            </span>
            <span className="flex min-w-0 flex-col items-start ">
              <span className="type-caption   text-emerald-100/75 type-eyebrow">
                {accountStatus}
              </span>
              <span className="max-w-32 truncate  text-white">
                {loginName}
              </span>
              {selectedBadge && <span className="max-w-32 truncate type-caption  text-indigo-200">{selectedBadge.title}</span>}
            </span>
            <svg
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 text-emerald-100/80"
              viewBox="0 0 16 16"
              fill="none"
            >
              <path
                d="m4 6 4 4 4-4"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
              />
            </svg>
          </>
        ) : (
          accountLabel
        )}
      </button>
      {typeof document !== "undefined" && popup
        ? createPortal(popup, document.body)
        : null}
    </>
  );
}
