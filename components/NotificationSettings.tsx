"use client";

import { useSyncExternalStore, useState } from "react";

type NotificationPermissionView = NotificationPermission | "checking" | "unsupported";
const subscribers = new Set<() => void>();

function getPermissionSnapshot(): NotificationPermissionView {
  if (typeof window === "undefined" || !window.isSecureContext || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

function getServerPermissionSnapshot(): NotificationPermissionView {
  return "checking";
}

function subscribeToPermission(callback: () => void) {
  subscribers.add(callback);
  window.addEventListener("focus", callback);
  document.addEventListener("visibilitychange", callback);
  return () => {
    subscribers.delete(callback);
    window.removeEventListener("focus", callback);
    document.removeEventListener("visibilitychange", callback);
  };
}

function notifyPermissionChange() {
  subscribers.forEach((callback) => callback());
}

export function NotificationSettings() {
  const permission = useSyncExternalStore(
    subscribeToPermission,
    getPermissionSnapshot,
    getServerPermissionSnapshot,
  );
  const [message, setMessage] = useState("");

  async function enableNotifications() {
    if (permission !== "default") return;
    setMessage("");
    try {
      await Notification.requestPermission();
      notifyPermissionChange();
    } catch {
      setMessage("Your browser could not open the notification permission prompt.");
    }
  }

  return (
    <div className="mt-3 flex min-h-7 flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[10px] text-slate-400">
      {permission === "default" ? (
        <button
          type="button"
          onClick={() => void enableNotifications()}
          className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 font-medium text-slate-200 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-200"
        >
          Enable notifications
        </button>
      ) : permission === "granted" ? (
        <p role="status" className="text-indigo-100/80">Notifications enabled for hidden timer phases.</p>
      ) : permission === "denied" ? (
        <p role="status">Notifications are blocked. Allow them in your browser’s site settings.</p>
      ) : permission === "unsupported" ? (
        <p role="status">Notifications aren’t supported in this browser or connection.</p>
      ) : (
        <span aria-hidden="true" className="h-1 w-24 rounded-full bg-white/10" />
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
