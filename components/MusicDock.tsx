"use client";

import {
  useCallback,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { FormEvent } from "react";
import { getPresetSource, MUSIC_PRESETS } from "@/lib/music/presets";
import { parseMusicSource } from "@/lib/music/parse-source";
import {
  getMusicSettingsSnapshot,
  getServerMusicSettingsSnapshot,
  saveMusicSettings,
  subscribeMusic,
} from "@/lib/storage";
import type {
  MusicSource,
  SoundSettings,
  StudyThemeId,
} from "@/lib/types";

const YOUTUBE_API_URL = "https://www.youtube.com/iframe_api";
const YOUTUBE_ERROR_CODES = new Set([2, 5, 100, 101, 150]);

let youtubeApiPromise: Promise<NonNullable<Window["YT"]>> | null = null;

function loadYouTubeIframeApi(): Promise<NonNullable<Window["YT"]>> {
  if (window.YT) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      if (window.YT) resolve(window.YT);
      else reject(new Error("YouTube player API did not initialize."));
    };

    const script = document.createElement("script");
    script.src = YOUTUBE_API_URL;
    script.async = true;
    script.onerror = () => {
      youtubeApiPromise = null;
      reject(new Error("YouTube player API could not be loaded."));
    };
    document.head.appendChild(script);
  });

  return youtubeApiPromise;
}

function cueSource(player: YouTubePlayer, source: MusicSource | null): void {
  if (!source) return;
  if (source.type === "video") {
    player.cueVideoById(source.videoId);
  } else {
    player.cuePlaylist({
      listType: "playlist",
      list: source.playlistId,
      index: 0,
    });
  }
}

function applyVolume(
  player: YouTubePlayer,
  musicVolume: number,
  soundSettings: SoundSettings,
): void {
  const volume = Math.round(musicVolume * soundSettings.volume * 100);
  if (soundSettings.muted || volume === 0) {
    player.mute();
    return;
  }
  player.unMute();
  player.setVolume(volume);
}

function safeVideoTitle(title: unknown): string {
  if (typeof title !== "string") return "Video ready";
  const trimmed = title.trim().slice(0, 160);
  return trimmed || "Video ready";
}

export interface MusicDockHandle {
  startFromTimer(): void;
  openDuringFocus(): void;
  pauseForClose(): void;
}

interface MusicDockProps {
  isOpen: boolean;
  isFocusRunning: boolean;
  soundSettings: SoundSettings;
  theme: StudyThemeId;
  onHintChange: (hint: string | null) => void;
  onClose: () => void;
}

export const MusicDock = forwardRef<MusicDockHandle, MusicDockProps>(
  function MusicDock(
    {
      isOpen,
      isFocusRunning,
      soundSettings,
      theme,
      onHintChange,
      onClose,
    },
    ref,
  ) {
    const musicSettings = useSyncExternalStore(
      subscribeMusic,
      getMusicSettingsSnapshot,
      getServerMusicSettingsSnapshot,
    );
    const [hasOpened, setHasOpened] = useState(false);
    const [playerReady, setPlayerReady] = useState(false);
    const [playerVisible, setPlayerVisible] = useState(false);
    const [documentVisible, setDocumentVisible] = useState(true);
    const [isPlaying, setIsPlaying] = useState(false);
    const [title, setTitle] = useState("Nothing playing");
    const [error, setError] = useState<string | null>(null);
    const [sourceInput, setSourceInput] = useState("");
    const playerHostRef = useRef<HTMLDivElement>(null);
    const playerFrameRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<YouTubePlayer | null>(null);
    const visibleRef = useRef(false);
    const documentVisibleRef = useRef(true);
    const isOpenRef = useRef(isOpen);
    const isFocusRunningRef = useRef(isFocusRunning);
    const musicSettingsRef = useRef(musicSettings);
    const soundSettingsRef = useRef(soundSettings);
    const onHintChangeRef = useRef(onHintChange);
    const authorizedPlaybackRef = useRef(false);
    const pendingStartRef = useRef(false);
    const skipPendingRef = useRef(false);

    isOpenRef.current = isOpen;
    isFocusRunningRef.current = isFocusRunning;
    musicSettingsRef.current = musicSettings;
    soundSettingsRef.current = soundSettings;
    onHintChangeRef.current = onHintChange;

    const sourceKey = musicSettings.source
      ? musicSettings.source.type === "video"
        ? `video:${musicSettings.source.videoId}`
        : `playlist:${musicSettings.source.playlistId}`
      : "";

    const showVisibilityHint = useCallback(() => {
      const hint =
        "Music is paused because the player isn't visible. Keep the player open and in view to listen.";
      setError(null);
      onHintChangeRef.current(hint);
    }, []);

    const tryStartPlayback = useCallback((): boolean => {
      const source = musicSettingsRef.current.source;
      if (!source || !isOpenRef.current) return false;
      if (
        !visibleRef.current ||
        !documentVisibleRef.current ||
        document.visibilityState !== "visible"
      ) {
        showVisibilityHint();
        return false;
      }

      const player = playerRef.current;
      if (!player) {
        pendingStartRef.current = true;
        return false;
      }

      pendingStartRef.current = false;
      setError(null);
      onHintChangeRef.current(null);
      if (player.getPlayerState() !== window.YT?.PlayerState.PLAYING) {
        player.playVideo();
      }
      return true;
    }, [showVisibilityHint]);

    useImperativeHandle(
      ref,
      () => ({
        startFromTimer() {
          const current = musicSettingsRef.current;
          if (!current.followTimer || !current.source) return;
          authorizedPlaybackRef.current = true;
          if (!isOpenRef.current) {
            onHintChangeRef.current(
              "Open Music to play your saved source during this focus session.",
            );
            return;
          }
          pendingStartRef.current = true;
          tryStartPlayback();
        },
        openDuringFocus() {
          const current = musicSettingsRef.current;
          if (
            !isFocusRunningRef.current ||
            !current.followTimer ||
            !current.source
          ) {
            return;
          }
          authorizedPlaybackRef.current = true;
          pendingStartRef.current = true;
        },
        pauseForClose() {
          pendingStartRef.current = false;
          playerRef.current?.pauseVideo();
          setIsPlaying(false);
        },
      }),
      [tryStartPlayback],
    );

    useEffect(() => {
      if (isOpen) setHasOpened(true);
      else {
        pendingStartRef.current = false;
        playerRef.current?.pauseVideo();
      }
    }, [isOpen]);

    useEffect(() => {
      if (!hasOpened) return;
      let cancelled = false;

      void loadYouTubeIframeApi()
        .then((api) => {
          if (
            cancelled ||
            !musicSettingsRef.current.source ||
            !playerHostRef.current ||
            playerRef.current
          ) {
            return;
          }
          setError(null);
          const player = new api.Player(playerHostRef.current, {
            width: 356,
            height: 200,
            playerVars: {
              autoplay: 0,
              controls: 1,
              playsinline: 1,
              rel: 0,
              origin: window.location.origin,
            },
            events: {
              onReady(event) {
                playerRef.current = event.target;
                setPlayerReady(true);
                applyVolume(
                  event.target,
                  musicSettingsRef.current.volume,
                  soundSettingsRef.current,
                );
                cueSource(event.target, musicSettingsRef.current.source);
                if (
                  pendingStartRef.current &&
                  isFocusRunningRef.current &&
                  musicSettingsRef.current.followTimer
                ) {
                  tryStartPlayback();
                }
              },
              onStateChange(event) {
                const playerState = window.YT?.PlayerState;
                if (!playerState) return;
                if (
                  event.data === playerState.CUED ||
                  event.data === playerState.PLAYING
                ) {
                  skipPendingRef.current = false;
                  setTitle(safeVideoTitle(event.target.getVideoData().title));
                }
                if (event.data === playerState.PLAYING) {
                  if (
                    !isOpenRef.current ||
                    !visibleRef.current ||
                    !documentVisibleRef.current
                  ) {
                    event.target.pauseVideo();
                    setIsPlaying(false);
                    showVisibilityHint();
                    return;
                  }
                  authorizedPlaybackRef.current = true;
                  setIsPlaying(true);
                } else if (
                  event.data === playerState.PAUSED ||
                  event.data === playerState.ENDED ||
                  event.data === playerState.CUED
                ) {
                  setIsPlaying(false);
                }
              },
              onError(event) {
                if (!YOUTUBE_ERROR_CODES.has(event.data)) return;
                const playlist =
                  musicSettingsRef.current.source?.type === "playlist";
                setError(
                  playlist
                    ? "This video can't be played here. Skipping to the next item."
                    : "This video can't be played here.",
                );
                setIsPlaying(false);
                if (playlist && !skipPendingRef.current) {
                  skipPendingRef.current = true;
                  event.target.nextVideo();
                } else {
                  event.target.pauseVideo();
                }
              },
            },
          });
          playerRef.current = player;
        })
        .catch(() => {
          if (!cancelled && musicSettingsRef.current.source) {
            setError("YouTube player couldn't load. Check your connection.");
          }
        });

      return () => {
        cancelled = true;
      };
    }, [hasOpened, showVisibilityHint, sourceKey, tryStartPlayback]);

    useEffect(() => {
      const player = playerRef.current;
      if (player) {
        applyVolume(player, musicSettings.volume, soundSettings);
      }
    }, [musicSettings.volume, soundSettings]);

    useEffect(() => {
      const player = playerRef.current;
      if (!player) return;
      authorizedPlaybackRef.current = false;
      pendingStartRef.current = false;
      setError(null);
      const source = musicSettingsRef.current.source;
      setTitle(source ? "Video ready" : "Nothing playing");
      setIsPlaying(false);
      if (source) {
        cueSource(player, source);
      } else {
        player.stopVideo();
      }
    }, [sourceKey]);

    useEffect(() => {
      if (
        !musicSettings.followTimer ||
        !sourceKey ||
        !isFocusRunning ||
        !isOpen ||
        !authorizedPlaybackRef.current
      ) {
        if (musicSettings.followTimer && !isFocusRunning) {
          pendingStartRef.current = false;
          playerRef.current?.pauseVideo();
          setIsPlaying(false);
        }
        return;
      }

      if (playerVisible && documentVisible) {
        pendingStartRef.current = true;
        tryStartPlayback();
      }
    }, [
      documentVisible,
      isFocusRunning,
      isOpen,
      musicSettings.followTimer,
      sourceKey,
      playerVisible,
      tryStartPlayback,
    ]);

    useEffect(() => {
      if (!isOpen || !hasOpened || !playerFrameRef.current) {
        visibleRef.current = false;
        setPlayerVisible(false);
        return;
      }
      if (typeof IntersectionObserver === "undefined") {
        visibleRef.current = false;
        setPlayerVisible(false);
        return;
      }

      const observer = new IntersectionObserver(([entry]) => {
        const visible = entry.intersectionRatio > 0.5;
        visibleRef.current = visible;
        setPlayerVisible(visible);
        if (!visible && isPlaying) {
          playerRef.current?.pauseVideo();
          setIsPlaying(false);
          showVisibilityHint();
        }
      });
      observer.observe(playerFrameRef.current);
      return () => observer.disconnect();
    }, [hasOpened, isOpen, isPlaying, showVisibilityHint]);

    useEffect(() => {
      function handleVisibilityChange() {
        const visible = document.visibilityState === "visible";
        documentVisibleRef.current = visible;
        setDocumentVisible(visible);
        if (!visible) {
          playerRef.current?.pauseVideo();
          setIsPlaying(false);
          if (musicSettingsRef.current.source) showVisibilityHint();
        }
      }
      document.addEventListener("visibilitychange", handleVisibilityChange);
      return () =>
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange,
        );
    }, [showVisibilityHint]);

    useEffect(
      () => () => {
        playerRef.current?.pauseVideo();
        playerRef.current?.destroy();
        playerRef.current = null;
      },
      [],
    );

    function updateSource(source: MusicSource): void {
      authorizedPlaybackRef.current = false;
      pendingStartRef.current = false;
      setError(null);
      setTitle("Video ready");
      onHintChange(null);
      saveMusicSettings({ ...musicSettings, source });
    }

    function handleSubmitSource(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const source = parseMusicSource(sourceInput);
      if (!source) {
        setError("Paste a valid YouTube video or playlist link.");
        return;
      }
      updateSource(source);
      setSourceInput("");
    }

    function handleClear() {
      if (!musicSettings.source) return;
      authorizedPlaybackRef.current = false;
      pendingStartRef.current = false;
      playerRef.current?.stopVideo();
      setTitle("Nothing playing");
      setError(null);
      onHintChange(null);
      saveMusicSettings({ ...musicSettings, source: null });
    }

    function handlePlayPause() {
      const player = playerRef.current;
      if (!player) {
        setError("YouTube player is still loading.");
        return;
      }
      if (player.getPlayerState() === window.YT?.PlayerState.PLAYING) {
        player.pauseVideo();
        setIsPlaying(false);
        return;
      }
      if (!musicSettings.source) {
        setError("Add a YouTube video or playlist first.");
        return;
      }
      authorizedPlaybackRef.current = true;
      tryStartPlayback();
    }

    const presetButtons = MUSIC_PRESETS.map((preset) => (
      <button
        key={preset.title}
        type="button"
        onClick={() => updateSource(getPresetSource(preset))}
        className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 type-caption text-slate-200 transition-colors hover:bg-white/10"
      >
        {preset.title}
      </button>
    ));

    return (
      <aside
        id="focusroom-music-dock"
        aria-label="Music player"
        aria-hidden={!isOpen}
        className={`music-dock fixed bottom-3 right-3 z-[120] w-[min(23rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/95 p-3 text-white shadow-2xl backdrop-blur-xl sm:bottom-5 sm:right-5 sm:p-4 ${
          isOpen ? "" : "hidden"
        }`}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="type-body text-white">Music</h2>
              {theme === "pixel-room" && (
                <span
                  className={`music-mini-record ${isPlaying ? "is-playing" : ""}`}
                  aria-hidden="true"
                >
                  <span className="music-mini-record-disc" />
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate type-caption text-slate-300">
              {title}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playerRef.current?.pauseVideo();
              pendingStartRef.current = false;
              setIsPlaying(false);
              onHintChange(null);
              onClose();
            }}
            className="shrink-0 rounded-full border border-white/15 px-2.5 py-1 type-caption text-slate-200 hover:bg-white/10"
          >
            Close
          </button>
        </div>

        <div
          ref={playerFrameRef}
          className="music-player-frame mb-3"
          aria-label="YouTube embedded music player"
        >
          <div ref={playerHostRef} className="music-player-host" />
          {!musicSettings.source && (
            <div className="music-player-empty">
              <span>{playerReady ? "Add a source to begin" : "YouTube player"}</span>
            </div>
          )}
        </div>

        <p className="mb-3 min-h-5 type-caption text-amber-100" role="status">
          {error}
        </p>
        {playerVisible === false && musicSettings.source && (
          <p className="mb-3 type-caption text-slate-300">
            Keep more than half of the player in view to play.
          </p>
        )}

        <form onSubmit={handleSubmitSource} className="flex gap-2">
          <label className="sr-only" htmlFor="music-source-link">
            YouTube video or playlist link
          </label>
          <input
            id="music-source-link"
            type="text"
            autoComplete="url"
            maxLength={2048}
            value={sourceInput}
            onChange={(event) => {
              setSourceInput(event.currentTarget.value);
              setError(null);
            }}
            placeholder="Paste a YouTube link"
            className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 type-caption text-white placeholder:text-slate-400 outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          />
          <button
            type="submit"
            className="rounded-xl bg-white px-3 py-2 type-caption text-slate-950 hover:bg-slate-100"
          >
            Add
          </button>
        </form>

        {presetButtons.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2" aria-label="Music presets">
            {presetButtons}
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePlayPause}
            disabled={!musicSettings.source}
            className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 type-caption text-white hover:bg-white/15 disabled:opacity-40"
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
          {musicSettings.source?.type === "playlist" && (
            <>
              <button
                type="button"
                onClick={() => playerRef.current?.previousVideo()}
                aria-label="Previous playlist item"
                className="rounded-full border border-white/15 px-3 py-1.5 type-caption text-slate-200 hover:bg-white/10"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => playerRef.current?.nextVideo()}
                aria-label="Next playlist item"
                className="rounded-full border border-white/15 px-3 py-1.5 type-caption text-slate-200 hover:bg-white/10"
              >
                Next
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleClear}
            disabled={!musicSettings.source}
            className="ml-auto rounded-full border border-white/15 px-3 py-1.5 type-caption text-slate-300 hover:bg-white/10 disabled:opacity-40"
          >
            Clear
          </button>
        </div>

        <label className="mt-3 flex items-center justify-between gap-3 type-caption text-slate-200">
          <span>Volume {Math.round(musicSettings.volume * 100)}%</span>
          <input
            aria-label="Music volume"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={musicSettings.volume}
            onChange={(event) =>
              saveMusicSettings({
                ...musicSettings,
                volume: Number(event.currentTarget.value),
              })
            }
            className="w-32 accent-emerald-300"
          />
        </label>
        <label className="mt-2 flex items-center gap-2 type-caption text-slate-200">
          <input
            type="checkbox"
            checked={musicSettings.followTimer}
            onChange={(event) =>
              saveMusicSettings({
                ...musicSettings,
                followTimer: event.currentTarget.checked,
              })
            }
            className="accent-emerald-300"
          />
          Music follows my timer
        </label>
      </aside>
    );
  },
);
