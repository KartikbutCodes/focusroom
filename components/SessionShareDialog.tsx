"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { buildShareCardFacts, formatShareCaption } from "@/lib/share-card";
import type { StudySession } from "@/lib/types";

interface SessionShareDialogProps {
  session: StudySession;
  streakDays: number;
  subjectName: string | null;
  onClose: () => void;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function SessionShareDialog({ session, streakDays, subjectName, onClose }: SessionShareDialogProps) {
  const [includeSubject, setIncludeSubject] = useState(false);
  const [image, setImage] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const facts = buildShareCardFacts(session, streakDays, includeSubject, subjectName);
  const caption = formatShareCaption(facts);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let cancelled = false;
    const createCard = async () => {
      const resolveCanvasRole = (role: string) => {
        const probe = document.createElement("span");
        probe.className = role;
        probe.style.position = "absolute";
        probe.style.visibility = "hidden";
        document.body.appendChild(probe);
        const style = getComputedStyle(probe);
        const canvasRole = {
          family: style.fontFamily,
          size: Number.parseFloat(style.fontSize),
          weight: style.fontWeight,
        };
        probe.remove();
        return canvasRole;
      };
      const display = resolveCanvasRole("type-display");
      const heading = resolveCanvasRole("type-heading");
      const body = resolveCanvasRole("type-body");
      const small = resolveCanvasRole("type-small");
      const eyebrow = resolveCanvasRole("type-eyebrow");
      const timer = resolveCanvasRole("type-timer");
      const canvasFont = (role: typeof body, scale: number) =>
        `${role.weight} ${Math.round(role.size * scale)}px ${role.family}`;
      await Promise.all([
        document.fonts.load(canvasFont(display, 1.5)),
        document.fonts.load(canvasFont(heading, 1.8)),
        document.fonts.load(canvasFont(body, 2.4)),
        document.fonts.load(canvasFont(small, 2.4)),
        document.fonts.load(canvasFont(eyebrow, 2.3)),
        document.fonts.load(canvasFont(timer, 1.5)),
      ]);
      const logo = new window.Image();
      logo.src = "/focusroom-logo.png";
      let logoLoaded = true;
      try {
        await logo.decode();
      } catch {
        logoLoaded = false;
      }
      if (cancelled) return;
      const gradient = ctx.createLinearGradient(0, 0, 1080, 1920);
      gradient.addColorStop(0, "#050a08");
      gradient.addColorStop(0.58, "#0b1610");
      gradient.addColorStop(1, "#0b1d14");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 1080, 1920);
      let seed = Math.floor(session.startedAt) >>> 0;
      for (let i = 0; i < 180; i += 1) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const x = (seed / 0xffffffff) * 1080;
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const y = (seed / 0xffffffff) * 1920;
        const radius = 1 + (seed % 3);
        ctx.fillStyle = `rgba(220,255,235,${0.14 + (seed % 38) / 100})`;
        ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
      }
      const glow = ctx.createRadialGradient(820, 370, 20, 820, 370, 650);
      glow.addColorStop(0, "rgba(77,242,161,.22)");
      glow.addColorStop(1, "rgba(77,242,161,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, 1080, 1100);
      ctx.save();
      ctx.strokeStyle = "rgba(77,242,161,.10)";
      ctx.lineWidth = 2;
      for (let row = 0; row < 9; row += 1) {
        const y = 1460 + row * 58;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(270, y - 30, 420, y + 34, 650, y);
        ctx.bezierCurveTo(840, y - 26, 930, y + 24, 1080, y - 3);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = "#a7f3d0"; ctx.font = canvasFont(heading, 1.8);
      if (logoLoaded) ctx.drawImage(logo, 100, 96, 180, 105);
      ctx.fillText("Focusroom", logoLoaded ? 310 : 100, 155);
      ctx.fillStyle = "#ffffff"; ctx.font = canvasFont(display, 1.5);
      ctx.fillText("A little more", 100, 430); ctx.fillText("locked in.", 100, 530);
      roundedRect(ctx, 76, 650, 928, 760, 42);
      ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.fill();
      ctx.strokeStyle = "rgba(167,243,208,.22)"; ctx.lineWidth = 2; ctx.stroke();
      const hours = Math.floor(facts.focusedMs / 3_600_000);
      const minutes = Math.floor((facts.focusedMs % 3_600_000) / 60_000);
      const focusText = hours ? `${hours}h ${minutes}m` : `${minutes}m`;
      ctx.fillStyle = "#86efac"; ctx.font = canvasFont(eyebrow, 2.3);
      ctx.fillText("Focused time", 132, 770);
      ctx.fillStyle = "#ffffff"; ctx.font = canvasFont(timer, 1.5);
      ctx.fillText(focusText, 132, 900);
      ctx.fillStyle = "#cbd5e1"; ctx.font = canvasFont(small, 2.4);
      ctx.fillText("Focus score", 132, 1040);
      ctx.fillStyle = "#ffffff"; ctx.font = canvasFont(heading, 1.8);
      ctx.fillText(facts.focusScore === null ? "—" : `${facts.focusScore}%`, 790, 1042);
      ctx.fillStyle = "#cbd5e1"; ctx.font = canvasFont(small, 2.4);
      ctx.fillText("Study streak", 132, 1160);
      ctx.fillStyle = "#ffffff"; ctx.font = canvasFont(heading, 1.8);
      ctx.fillText(`${facts.streakDays} ${facts.streakDays === 1 ? "day" : "days"}`, 790, 1162);
      if (facts.subjectName) {
        ctx.fillStyle = "#a7f3d0"; ctx.font = canvasFont(body, 2.4);
        ctx.fillText(facts.subjectName.slice(0, 40), 132, 1290);
      }
      ctx.fillStyle = "#cbd5e1"; ctx.font = canvasFont(body, 2.4);
      ctx.fillText("One session at a time.", 100, 1640);
      ctx.fillStyle = "rgba(226,232,240,.55)"; ctx.font = canvasFont(eyebrow, 2);
      ctx.fillText("Focusroom · make space to focus", 100, 1770);
      canvas.toBlob((blob) => {
        if (cancelled) return;
        if (!blob) { setStatus("Your browser could not create the share card."); return; }
        setImage(blob);
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        setStatus("");
      }, "image/png");
    };
    void createCard();
    return () => { cancelled = true; };
  }, [session.startedAt, facts.focusedMs, facts.focusScore, facts.streakDays, facts.subjectName]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  async function download() {
    if (!image) return;
    const url = URL.createObjectURL(image);
    const link = document.createElement("a"); link.href = url; link.download = "focusroom-session.png"; link.click();
    URL.revokeObjectURL(url); setStatus("Share card downloaded.");
  }

  async function share() {
    if (!image) return;
    const file = new File([image], "focusroom-session.png", { type: "image/png" });
    try {
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "My Focusroom session", text: caption });
      } else if (navigator.share) {
        await navigator.share({ title: "My Focusroom session", text: caption });
      } else {
        setStatus("Image sharing is not available here. Download the card to share it.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus("The share sheet could not be opened. You can still download the card.");
    }
  }

  async function copy() {
    if (!image) return;
    try {
      if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
        setStatus("Image copied to clipboard.");
      } else {
        await navigator.clipboard.writeText(caption);
        setStatus("Caption copied. Image clipboard is not supported in this browser.");
      }
    } catch {
      setStatus("Clipboard access was unavailable. Download the card instead.");
    }
  }

  return (
    <div className="fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="share-card-title" className="app-theme-surface my-4 w-full max-w-md rounded-2xl border border-white/15 bg-slate-950 p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div><h2 id="share-card-title" className="type-body ">Share this session</h2><p className="mt-1 type-caption text-slate-400">A quiet little record of showing up.</p></div>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 type-caption text-slate-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300">Close</button>
        </div>
        {previewUrl ? <Image src={previewUrl} alt="Preview of your Focusroom session share card" width={270} height={480} unoptimized className="mx-auto mt-4 max-h-[52dvh] w-auto rounded-xl border border-white/10 object-contain" /> : <div className="mt-4 h-56 rounded-xl bg-white/5" aria-label="Creating share card" />}
        {subjectName && <label className="mt-4 flex items-center gap-2 type-caption text-slate-300"><input type="checkbox" checked={includeSubject} onChange={(event) => setIncludeSubject(event.currentTarget.checked)} />Include subject name</label>}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button type="button" disabled={!image} onClick={() => void download()} className="app-primary-button rounded-xl px-3 py-2.5 type-caption  disabled:opacity-50">Download</button>
          <button type="button" disabled={!image} onClick={() => void share()} className="rounded-xl border border-indigo-200/20 bg-indigo-300/15 px-3 py-2.5 type-caption  text-indigo-100 disabled:opacity-50">Share</button>
          <button type="button" disabled={!image} onClick={() => void copy()} className="rounded-xl border border-white/15 px-3 py-2.5 type-caption  text-slate-200 disabled:opacity-50">Copy</button>
        </div>
        {status && <p role="status" className="mt-3 type-caption text-slate-300">{status}</p>}
      </section>
    </div>
  );
}
