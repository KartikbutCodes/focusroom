"use client";

import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";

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
    saveNickname,
  } = useAuth();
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
      className="z-[100] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/95 p-5 text-left shadow-2xl backdrop-blur-xl"
    >
      <div className="mb-4 flex justify-between">
        <h2 className="text-sm font-semibold">{user ? "Your account" : "Account"}</h2>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-slate-300">Close</button>
      </div>
      {!configured ? (
        <p className="text-sm text-amber-100">Account features need Supabase configuration. Solo mode works normally.</p>
      ) : loading ? (
        <p role="status" className="text-sm text-slate-300">Checking account…</p>
      ) : user ? (
        <div className="space-y-4">
          {user.isAnonymous && (
            <div className="space-y-2">
              <span className="inline-flex rounded-full border border-amber-200/20 bg-amber-200/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-100">
                Guest
              </span>
              <p className="text-xs leading-5 text-amber-100">
                Guest accounts are lost if you clear your browser data or switch
                device.
              </p>
            </div>
          )}
          {user.email && (
            <p className="break-all text-xs text-slate-300">{user.email}</p>
          )}
          {user.profileError && (
            <p role="alert" className="text-xs leading-5 text-rose-200">
              Nickname could not be saved to your profile: {user.profileError}
            </p>
          )}
          {user.nickname ? (
            <p className="text-sm text-slate-200">Signed in as <strong>{user.nickname}</strong></p>
          ) : (
            <form onSubmit={updateNickname} className="space-y-3">
              <label className="block text-xs text-slate-300">
                Nickname (2-20 characters)
                <input required minLength={2} maxLength={20} value={nickname} onChange={(event) => setNickname(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
              </label>
              <button disabled={busy} className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 text-sm text-indigo-100 disabled:opacity-50">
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
                  className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 text-sm text-indigo-100 disabled:opacity-50"
                >
                  Save my account
                </button>
              ) : (
                <form onSubmit={submitSaveAccount} className="space-y-3">
                  <label className="block text-xs text-slate-300">
                    Email
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="block text-xs text-slate-300">
                    Password
                    <input
                      required
                      type="password"
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <button
                    disabled={busy}
                    className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 text-sm text-indigo-100 disabled:opacity-50"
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
            className="w-full rounded-lg border border-white/12 px-3 py-2 text-sm text-slate-200"
          >
            Log out
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex rounded-lg border border-white/10 p-1">
            {(["login", "signup"] as const).map((nextMode) => (
              <button key={nextMode} type="button" onClick={() => { setMode(nextMode); setMessage(null); }} className={`flex-1 rounded-md px-3 py-1.5 text-xs ${mode === nextMode ? "bg-white/12 text-white" : "text-slate-400"}`}>
                {nextMode === "login" ? "Log in" : "Sign up"}
              </button>
            ))}
          </div>
          {mode === "guest" ? (
            <form onSubmit={submitGuest} className="space-y-3">
              <label className="block text-xs text-slate-300">
                Nickname (2-20 characters)
                <input
                  required
                  minLength={2}
                  maxLength={20}
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white"
                />
              </label>
              <button
                disabled={busy}
                className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 text-sm text-indigo-100 disabled:opacity-50"
              >
                {busy ? "Please wait…" : "Continue as guest"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setMessage(null);
                }}
                className="w-full text-xs text-slate-400 hover:text-slate-200"
              >
                Back to log in
              </button>
            </form>
          ) : (
            <>
              <form onSubmit={submit} className="space-y-3">
                {mode === "signup" && (
                  <label className="block text-xs text-slate-300">Nickname (2-20 characters)
                    <input required minLength={2} maxLength={20} value={nickname} onChange={(event) => setNickname(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
                  </label>
                )}
                <label className="block text-xs text-slate-300">Email
                  <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
                </label>
                <label className="block text-xs text-slate-300">Password
                  <input required type="password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
                </label>
                <button disabled={busy} className="w-full rounded-lg bg-indigo-400/20 px-3 py-2 text-sm text-indigo-100 disabled:opacity-50">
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
                className="w-full rounded-lg border border-white/12 px-3 py-2 text-sm text-slate-200 disabled:opacity-50"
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
          className={`mt-3 text-xs leading-5 ${
            messageIsSuccess ? "text-emerald-200" : "text-rose-200"
          }`}
        >
          {message}
        </p>
      )}
    </section>
  );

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
        className="max-w-40 truncate rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-slate-100 backdrop-blur-md transition hover:bg-white/18"
      >
        {loading ? "Account" : user?.nickname || user?.email || "Account"}
      </button>
      {typeof document !== "undefined" && popup
        ? createPortal(popup, document.body)
        : null}
    </>
  );
}
