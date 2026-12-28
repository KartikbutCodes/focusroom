import type { MusicSource } from "@/lib/types";

export type MusicPreset = { title: string } & (
  | { videoId: string; playlistId?: never }
  | { playlistId: string; videoId?: never }
);

// Add your favorites here by providing a title and either a videoId or playlistId.
export const MUSIC_PRESETS: readonly MusicPreset[] = [];

export function getPresetSource(preset: MusicPreset): MusicSource {
  return "videoId" in preset && preset.videoId
    ? { type: "video", videoId: preset.videoId }
    : { type: "playlist", playlistId: preset.playlistId! };
}
