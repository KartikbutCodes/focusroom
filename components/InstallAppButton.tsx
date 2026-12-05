"use client";

import { useEffect, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    function handlePrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
      setMessage("");
    }
    function handleInstalled() {
      setInstallPrompt(null);
      setMessage("Focusroom is installed.");
    }
    window.addEventListener("beforeinstallprompt", handlePrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function install() {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setMessage("Focusroom is installing.");
    } catch {
      setMessage("The install prompt could not be opened. Try your browser menu instead.");
    } finally {
      setInstallPrompt(null);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      {installPrompt && (
        <button
          type="button"
          onClick={() => void install()}
          className="rounded-full border border-indigo-200/20 bg-indigo-300/10 px-3 py-1.5 font-medium text-indigo-100 transition-colors hover:bg-indigo-300/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-200"
        >
          Install app
        </button>
      )}
      {message && <span role="status" className="text-[10px] text-slate-400">{message}</span>}
    </span>
  );
}
