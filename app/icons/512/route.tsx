import { ImageResponse } from "next/og";
import { PwaIconArt } from "@/components/PwaIconArt";

export function GET() {
  return new ImageResponse(<PwaIconArt size={512} />, {
    width: 512,
    height: 512,
    headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
