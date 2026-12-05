import type { MetadataRoute } from "next";

const THEME_COLOR = "#080d1b";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Focusroom — calm study space",
    short_name: "Focusroom",
    description: "A calm solo study space and focus room for friends.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
