import { ImageResponse } from "next/og";
import { PwaIconArt } from "@/components/PwaIconArt";

export function GET() {
  return new ImageResponse(<PwaIconArt size={192} />, {
    width: 192,
    height: 192,
    headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
