export {};

declare global {
  interface YouTubePlayer {
    cueVideoById(videoId: string): void;
    cuePlaylist(options: {
      listType: "playlist";
      list: string;
      index?: number;
    }): void;
    playVideo(): void;
    pauseVideo(): void;
    stopVideo(): void;
    nextVideo(): void;
    previousVideo(): void;
    getPlayerState(): number;
    getVideoData(): { title?: string };
    setVolume(volume: number): void;
    mute(): void;
    unMute(): void;
    destroy(): void;
  }

  interface YouTubePlayerOptions {
    width?: number | string;
    height?: number | string;
    playerVars?: {
      autoplay?: 0 | 1;
      controls?: 0 | 1;
      playsinline?: 0 | 1;
      rel?: 0 | 1;
      origin?: string;
    };
    events?: {
      onReady?: (event: { target: YouTubePlayer }) => void;
      onStateChange?: (event: {
        data: number;
        target: YouTubePlayer;
      }) => void;
      onError?: (event: { data: number; target: YouTubePlayer }) => void;
    };
  }

  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement,
        options: YouTubePlayerOptions,
      ) => YouTubePlayer;
      PlayerState: {
        PLAYING: number;
        PAUSED: number;
        ENDED: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}
